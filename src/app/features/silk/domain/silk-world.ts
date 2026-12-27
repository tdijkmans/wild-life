import { clamp, LivingWorld } from '../../../shared/simulation/living-world';
import type { WorldMetric } from '../../../shared/world-experience/world-protocol';
import {
  createWeb,
  firstContact,
  inheritGenes,
  interpolate,
  webIntegrity,
  webRadius,
  type Point,
  type SilkGenes,
  type SilkWeb,
  type Strand,
} from './silk-web';

export const MAX_SPIDERS = 18;
export const MAX_PREY = 150;
const TAU = 2 * Math.PI;
const TOOL_IDS = ['blossom', 'dew', 'breeze'] as const;

export interface Spider extends Point {
  readonly id: number;
  readonly generation: number;
  readonly genes: SilkGenes;
  web: SilkWeb;
  energy: number;
  age: number;
  lifespan: number;
  heading: number;
  action: 'settle' | 'rest' | 'weave' | 'repair' | 'hunt';
  target?: Strand;
  hunting?: Insect;
  broodAt?: number;
  cooldown: number;
  catches: number;
  repairCheck: number;
}

export interface Insect extends Point {
  readonly id: number;
  readonly size: number;
  readonly color: number;
  heading: number;
  speed: number;
  life: number;
  trapped?: { spiderId: number; strand: Strand; until: number };
  immunity: number;
}

interface Relic {
  readonly web: SilkWeb;
  readonly start: number;
}

export interface SilkEvent extends Point {
  readonly kind: 'capture' | 'escape' | 'repair' | 'hatch' | 'death';
  readonly time: number;
}

export class SilkWorld extends LivingWorld {
  readonly spiders: Spider[] = [];
  readonly insects: Insect[] = [];
  readonly relics: Relic[] = [];
  readonly events: SilkEvent[] = [];
  readonly openings: Point[] = [];
  readonly sources: Point[] = [];
  readonly initialSpiders: number;
  births = 0;
  deaths = 0;
  catches = 0;
  escapes = 0;
  repairs = 0;
  laid = 0;
  preyArrivals = 0;
  preyDepartures = 0;
  private nextId = 0;
  private arrivalCredit = 0;

  constructor(seed: number) {
    super(seed);
    // Seeded irregular habitat: some vacant sites remain between occupied orbs.
    // The opening locations are not a population layout; descendants choose among them.
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 8; x++) {
        this.openings.push({
          x: 100 + x * (1000 / 7) + this.random.range(-37, 37),
          y: 92 + y * 134 + this.random.range(-35, 35),
        });
      }
    }
    for (let i = 0; i < 4; i++) {
      this.sources.push({ x: this.random.range(110, 1090), y: this.random.range(100, 620) });
    }
    // A few established adults and one or two incomplete webs provide a living starting scene.
    const founders: SilkGenes[] = [
      { span: 0.88, mesh: 0.37, strength: 0.54 },
      { span: 0.72, mesh: 0.79, strength: 0.35 },
      { span: 0.52, mesh: 0.18, strength: 0.83 },
      { span: 0.94, mesh: 0.65, strength: 0.74 },
      { span: 0.4, mesh: 0.9, strength: 0.35 },
      { span: 0.36, mesh: 0.36, strength: 0.57 },
      { span: 0.78, mesh: 0.58, strength: 0.42 },
      { span: 0.25, mesh: 0.68, strength: 0.62 },
      { span: 0.52, mesh: 0.48, strength: 0.66 },
    ];
    for (const genes of founders) {
      const site = this.chooseSite(genes);
      if (!site) continue;
      const spider = this.createSpider(site, genes, 1, site, this.random.range(50, 78));
      spider.age = this.random.range(12, 35);
      const completion =
        this.spiders.length < 6 ? this.random.range(0.86, 1) : this.random.range(0.48, 0.8);
      this.initializeSilk(spider.web, completion);
      spider.action = 'rest';
      this.spiders.push(spider);
    }
    this.initialSpiders = this.spiders.length;
    for (let i = 0; i < 46; i++) this.addInsect(true);
    this.sample(this.spiders.length, this.insects.length);
  }

  private createSpider(
    site: Point,
    genes: SilkGenes,
    generation: number,
    start: Point,
    energy: number,
  ): Spider {
    return {
      id: ++this.nextId,
      generation,
      genes,
      web: createWeb(site, genes, this.random),
      x: start.x,
      y: start.y,
      energy,
      age: 0,
      lifespan: this.random.range(115, 185),
      heading: this.random.range(0, TAU),
      action: 'settle',
      cooldown: this.random.range(8, 15),
      catches: 0,
      repairCheck: 0,
    };
  }

  private initializeSilk(web: SilkWeb, portion: number): void {
    for (let i = 0; i < Math.floor(web.strands.length * portion); i++) {
      const strand = web.strands[i];
      strand.built = 1;
      strand.integrity = this.random.range(0.78, 1);
      // A handful of initial tears are local and real.
      if (strand.kind === 'spiral' && this.random.next() < 0.045) strand.integrity = 0;
    }
  }

  private chooseSite(genes: SilkGenes, parent?: Point): Point | undefined {
    const radius = webRadius(genes);
    let best: Point | undefined;
    let score = -Infinity;
    for (const p of this.openings) {
      // Space is finite; even a hungry spider cannot overlap a rival's capturing area freely.
      if (!this.availableSite(p, radius)) continue;
      const insects = this.insects.reduce(
        (sum, insect) =>
          sum + (!insect.trapped && Math.hypot(p.x - insect.x, p.y - insect.y) < 200 ? 0.055 : 0),
        0,
      );
      const resource = this.sources.reduce(
        (sum, source) =>
          sum + Math.max(0, 1 - Math.hypot(p.x - source.x, p.y - source.y) / 360) * 0.48,
        0,
      );
      const dispersal = parent
        ? Math.max(0, 1 - Math.hypot(p.x - parent.x, p.y - parent.y) / 750) * 0.38
        : 0;
      const value =
        resource +
        insects +
        dispersal +
        clamp(this.fieldAt('blossom', p.x, p.y)) +
        this.random.range(0, 0.95);
      if (value > score) {
        best = p;
        score = value;
      }
    }
    return best;
  }

  private availableSite(p: Point, radius: number): boolean {
    return (
      p.x >= radius * 0.94 &&
      p.x <= this.width - radius * 0.94 &&
      p.y >= radius * 0.81 &&
      p.y <= this.height - radius * 0.81 &&
      this.spiders.every(
        (s) => Math.hypot(p.x - s.web.hub.x, p.y - s.web.hub.y) >= (radius + s.web.radius) * 0.91,
      )
    );
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (!this.field(kind, x, y, TOOL_IDS, dx, dy)) return;
    this.cue(kind === 'blossom' ? 'scatter' : kind === 'dew' ? 'shimmer' : 'flow', 0.42, x, {
      depth: y / this.height,
    });
    if (kind === 'breeze') {
      // A gentle push alters incoming prey and causes extra local strain during the gust.
      for (const insect of this.insects) {
        if (insect.trapped || Math.hypot(x - insect.x, y - insect.y) > 170) continue;
        if (Math.abs(dx) + Math.abs(dy) > 0.01) insect.heading = Math.atan2(dy, dx);
      }
    }
  }

  private addInsect(initial = false): void {
    if (this.insects.length >= MAX_PREY) return;
    let p: Point;
    const flowers = this.fields.filter((f) => f.kind === 'blossom');
    // Slowly changing local flight pressure, independent of spider state.
    const weights = this.sources.map((_, i) => 0.9 + 0.75 * Math.sin(this.time / 29 + i * 1.73));
    let choice = this.random.range(
      0,
      weights.reduce((sum, weight) => sum + weight, 0),
    );
    let index = 0;
    while (index < weights.length - 1 && choice > weights[index]) choice -= weights[index++];
    const source =
      flowers.length && this.random.next() < 0.52
        ? flowers[this.random.integer(0, flowers.length)]
        : this.sources[index];
    if (initial || this.random.next() < 0.57) {
      p = {
        x: clamp(source.x + this.random.range(-195, 195), 5, this.width - 5),
        y: clamp(source.y + this.random.range(-165, 165), 5, this.height - 5),
      };
    } else {
      const side = this.random.integer(0, 4);
      p =
        side < 2
          ? { x: side ? this.width - 2 : 2, y: this.random.range(0, this.height) }
          : { x: this.random.range(0, this.width), y: side === 2 ? 2 : this.height - 2 };
    }
    const size = this.random.range(0.55, 1.65);
    this.insects.push({
      ...p,
      id: ++this.nextId,
      size,
      color: this.random.next(),
      heading:
        Math.atan2(this.height / 2 - p.y, this.width / 2 - p.x) + this.random.range(-1.5, 1.5),
      speed: this.random.range(36, 90),
      life: this.random.range(14, 33),
      immunity: 0,
    });
    this.preyArrivals++;
  }

  step(dt: number): void {
    if (!this.advance(dt)) return;
    // Continuous replenishment rather than spawning prey in response to a struggling spider.
    const bloom = this.fields
      .filter((f) => f.kind === 'blossom')
      .reduce((n, f) => n + Math.min(1, f.life / 3), 0);
    this.arrivalCredit += dt * (3.8 + Math.min(5, bloom * 1.1));
    while (this.arrivalCredit >= 1) {
      this.arrivalCredit--;
      this.addInsect();
    }
    for (let i = this.insects.length - 1; i >= 0; i--) {
      const insect = this.insects[i];
      if (insect.trapped) {
        const spider = this.spiders.find((s) => s.id === insect.trapped?.spiderId);
        if (
          !spider ||
          insect.trapped.strand.integrity < 0.25 ||
          this.time >= insect.trapped.until
        ) {
          this.release(insect);
        }
        continue;
      }
      insect.life -= dt;
      insect.immunity -= dt;
      if (insect.life <= 0) {
        this.insects.splice(i, 1);
        this.preyDepartures++;
        continue;
      }
      // Individual meandering with smooth, seeded turns and local flower attraction.
      insect.heading +=
        dt * (Math.sin(insect.id * 2.43 + this.time * 2.1) * 1.5 + this.random.range(-1.4, 1.4));
      for (const field of this.fields) {
        if (
          field.kind !== 'blossom' ||
          Math.hypot(insect.x - field.x, insect.y - field.y) > field.radius
        )
          continue;
        const angle = Math.atan2(field.y - insect.y, field.x - insect.x);
        insect.heading += Math.sin(angle - insect.heading) * dt * 1.8;
      }
      const gust = clamp(this.fieldAt('breeze', insect.x, insect.y));
      const next = {
        x: insect.x + Math.cos(insect.heading) * insect.speed * (1 + gust * 0.8) * dt,
        y: insect.y + Math.sin(insect.heading) * insect.speed * (1 + gust * 0.8) * dt,
      };
      if (next.x < 0 || next.x > this.width || next.y < 0 || next.y > this.height) {
        this.insects.splice(i, 1);
        this.preyDepartures++;
        continue;
      }
      if (insect.immunity <= 0) {
        let first: { spider: Spider; strand: Strand; t: number } | undefined;
        for (const spider of this.spiders) {
          const web = spider.web;
          if (
            Math.abs(insect.x - web.hub.x) > web.radius * 1.35 ||
            Math.abs(insect.y - web.hub.y) > web.radius * 1.35
          )
            continue;
          const contact = firstContact(web, insect, next);
          if (contact && (!first || contact.t < first.t)) first = { spider, ...contact };
        }
        if (first) {
          const { spider, strand, t } = first;
          const hold = clamp(
            0.19 + spider.genes.strength * 0.35 + strand.integrity * 0.32 - insect.size * 0.12,
          );
          const impact = interpolate(insect, next, t);
          strand.integrity = clamp(
            strand.integrity - insect.size * (0.28 - 0.16 * spider.genes.strength),
          );
          strand.hitAt = this.time;
          if (this.random.next() < hold && strand.integrity >= 0.25) {
            Object.assign(insect, impact);
            insect.trapped = {
              spiderId: spider.id,
              strand,
              until: this.time + (3.7 + 4.5 * spider.genes.strength) / insect.size,
            };
            this.cue('tack', 0.34 + insect.size * 0.12, insect.x, {
              depth: insect.y / this.height,
            });
            continue;
          }
        }
      }
      insect.x = next.x;
      insect.y = next.y;
    }

    for (const spider of [...this.spiders]) {
      this.updateSpider(spider, dt);
      if (spider.energy <= 0 || spider.age >= spider.lifespan) this.removeSpider(spider);
    }
    while (this.relics.length && this.time - this.relics[0].start > 16) this.relics.shift();
    while (this.events.length && this.time - this.events[0].time > 3) this.events.shift();
    this.sample(this.spiders.length, this.insects.length);
  }

  private updateSpider(spider: Spider, dt: number): void {
    spider.age += dt;
    spider.cooldown -= dt;
    spider.repairCheck -= dt;
    const web = spider.web;
    const breeze = clamp(this.fieldAt('breeze', web.hub.x, web.hub.y));
    const dew = clamp(this.fieldAt('dew', web.hub.x, web.hub.y));
    spider.energy -= dt * (0.37 + web.radius * 0.0019 + spider.genes.strength * 0.15);
    // Local weather wears all laid silk down. Reinforced silk is more expensive, but lasts.
    for (const strand of web.strands) {
      if (strand.built <= 0 || strand.integrity <= 0) continue;
      const wear =
        (0.00135 + breeze * 0.026) * (1 - 0.62 * spider.genes.strength) * (1 - 0.68 * dew);
      strand.integrity = clamp(
        strand.integrity - dt * wear * (strand.kind === 'spiral' ? 1 : 0.45),
      );
    }

    if (spider.broodAt !== undefined && this.time >= spider.broodAt) {
      spider.broodAt = undefined;
      // Hatchlings inherit independently mutated strategy genes. A free site is essential.
      for (let i = 0; i < 2 && this.spiders.length < MAX_SPIDERS; i++) {
        const genes = inheritGenes(spider.genes, this.random);
        const site = this.chooseSite(genes, web.hub);
        if (!site) break;
        this.spiders.push(this.createSpider(site, genes, spider.generation + 1, web.hub, 67));
        this.births++;
        this.event('hatch', web.hub);
        this.cue('shimmer', 0.42, web.hub.x, { toX: site.x });
      }
      spider.cooldown = 16;
    }
    if (
      spider.age > 12 &&
      spider.energy > 83 &&
      spider.cooldown <= 0 &&
      spider.broodAt === undefined &&
      this.spiders.length < MAX_SPIDERS &&
      this.openings.some((p) =>
        this.availableSite(
          p,
          webRadius({ ...spider.genes, span: Math.max(0, spider.genes.span - 0.15) }),
        ),
      )
    ) {
      spider.energy -= 32;
      spider.broodAt = this.time + 5.5;
    }
    const trapped = this.insects.filter((i) => i.trapped?.spiderId === spider.id);
    // A live trapped insect is urgent. The spider has to reach it before the prey escapes.
    if (spider.hunting && !trapped.includes(spider.hunting)) spider.hunting = undefined;
    if (trapped.length && spider.action !== 'settle') {
      spider.hunting ??= trapped.reduce((a, b) =>
        Math.hypot(a.x - spider.x, a.y - spider.y) <= Math.hypot(b.x - spider.x, b.y - spider.y)
          ? a
          : b,
      );
      spider.action = 'hunt';
      const prey = spider.hunting;
      if (this.move(spider, prey, 142, dt)) {
        const index = this.insects.indexOf(prey);
        if (index >= 0) {
          this.insects.splice(index, 1);
          this.catches++;
          spider.catches++;
          spider.energy = Math.min(112, spider.energy + prey.size * 7.5);
          this.event('capture', prey);
          this.cue('prey-catch', 0.48, prey.x, { depth: prey.y / this.height });
        }
        spider.hunting = undefined;
        spider.action = 'rest';
      }
      return;
    }
    if (spider.action === 'settle') {
      if (this.move(spider, web.hub, 105, dt)) spider.action = 'rest';
      return;
    }
    // Finish current work, or seek a torn strand then extend the capture spiral.
    if (!spider.target && spider.repairCheck <= 0) {
      spider.repairCheck = 0.16;
      const torn = web.strands.find((s) => s.built >= 0.999 && s.integrity < 0.38);
      const unlaid = web.strands.find((s) => s.built < 0.999);
      spider.target = (unlaid && webIntegrity(web) < 0.46 ? unlaid : torn) ?? unlaid;
      if (spider.target) spider.action = spider.target.built >= 0.999 ? 'repair' : 'weave';
    }
    if (spider.target && spider.energy > 3) {
      const strand = spider.target;
      const repairing = strand.built >= 0.999;
      spider.action = repairing ? 'repair' : 'weave';
      const progress = repairing ? strand.integrity : strand.built;
      const start = interpolate(strand.a, strand.b, progress);
      if (!this.move(spider, start, 265, dt)) return;
      const amount = Math.min(1 - progress, (dt * 310) / Math.max(1, strand.length));
      const cost = strand.length * amount * (0.0024 + spider.genes.strength * 0.003);
      spider.energy -= cost;
      if (repairing) strand.integrity = clamp(strand.integrity + amount);
      else {
        strand.built = clamp(strand.built + amount);
        this.laid += strand.length * amount;
      }
      const end = interpolate(strand.a, strand.b, progress + amount);
      this.move(spider, end, 10000, dt);
      if (progress + amount >= 0.999999) {
        if (repairing) {
          strand.integrity = 1;
          this.repairs++;
          this.event('repair', end);
          this.cue('fiber', 0.22, end.x);
        } else {
          strand.built = 1;
        }
        spider.target = undefined;
        spider.repairCheck = 0;
      }
      return;
    }
    spider.action = 'rest';
    this.move(spider, web.hub, 105, dt);
  }

  private move(spider: Spider, destination: Point, speed: number, dt: number): boolean {
    const dx = destination.x - spider.x;
    const dy = destination.y - spider.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0.1) spider.heading = Math.atan2(dy, dx);
    const t = distance > 0 ? Math.min(1, (speed * dt) / distance) : 1;
    spider.x += dx * t;
    spider.y += dy * t;
    return t >= 1;
  }

  private release(insect: Insect): void {
    insect.trapped = undefined;
    insect.immunity = 1.5;
    this.escapes++;
    this.event('escape', insect);
    this.cue('snap', 0.25, insect.x);
  }

  private removeSpider(spider: Spider): void {
    this.spiders.splice(this.spiders.indexOf(spider), 1);
    this.deaths++;
    this.relics.push({ web: spider.web, start: this.time });
    if (this.relics.length > MAX_SPIDERS) this.relics.shift();
    for (const insect of this.insects) {
      if (insect.trapped?.spiderId === spider.id) this.release(insect);
    }
    this.event('death', spider);
    this.cue('hush', 0.3, spider.x);
  }

  private event(kind: SilkEvent['kind'], p: Point): void {
    this.events.push({ kind, x: p.x, y: p.y, time: this.time });
    if (this.events.length > 64) this.events.shift();
  }

  metrics(): readonly WorldMetric[] {
    const count = this.spiders.length;
    const integrity =
      this.spiders.reduce((sum, spider) => sum + webIntegrity(spider.web), 0) / Math.max(1, count);
    const mesh =
      this.spiders.reduce((sum, spider) => sum + spider.genes.mesh, 0) / Math.max(1, count);
    const generation = this.spiders.reduce((max, spider) => Math.max(max, spider.generation), 0);
    return [
      {
        label: 'SPIDERS',
        value: String(count),
        note: `${this.births} hatched · ${this.deaths} lost`,
        tone: 'gold',
      },
      {
        label: 'INSECTS',
        value: String(this.insects.length),
        note: `${this.catches} eaten · ${this.escapes} escaped`,
        tone: 'mint',
      },
      {
        label: 'WEB INTEGRITY',
        value: `${Math.round(integrity * 100)}%`,
        note: `${this.repairs} strands restored`,
        tone: 'blue',
      },
      {
        label: 'GENERATION',
        value: String(generation),
        note: `Mean mesh density ${Math.round(mesh * 100)}%`,
        tone: 'coral',
      },
    ];
  }
}
