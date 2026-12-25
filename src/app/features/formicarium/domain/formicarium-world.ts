import { SeededRandom } from '../../../shared/simulation/seeded-random';
import type {
  InteractiveWorld,
  WorldAudioCue,
  WorldHistoryPoint,
  WorldMetric,
} from '../../../shared/world-experience/world-protocol';

export const WIDTH = 1200;
export const HEIGHT = 760;
export const SURFACE = 142;
export const MAX_WORKERS = 420;
export const MAX_NODES = 82;
const DT = 1 / 20;
const NX = 120;
const NY = 16;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const distance = (x: number, y: number, xx: number, yy: number) => Math.hypot(x - xx, y - yy);
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export type Job = 'forage' | 'excavate' | 'nurse';
export interface Chamber {
  id: number;
  parent: number;
  children: number[];
  x: number;
  y: number;
  radius: number;
  targetRadius: number;
  heading: number;
  bend: number;
  width: number;
  progress: number;
  work: number;
  traffic: number;
  phase: number;
  chamber: boolean;
}
export interface Worker {
  id: number;
  colony: number;
  age: number;
  lifespan: number;
  size: number;
  speed: number;
  bias: number;
  job: Job;
  x: number;
  y: number;
  angle: number;
  node: number;
  target: number;
  travel: number;
  wait: number;
  carried: number;
  soilLoad: boolean;
  outside: boolean;
  offset: number;
  workSite: number;
  broodId: number;
  nurseryTarget: number;
}
export interface Brood {
  id: number;
  node: number;
  carriedBy: number;
  age: number;
  care: number;
  x: number;
  y: number;
}
export interface FoodPatch {
  x: number;
  y: number;
  amount: number;
  capacity: number;
  phase: number;
}
export interface Colony {
  id: number;
  nodes: Chamber[];
  workers: Worker[];
  brood: Brood[];
  trail: Float32Array;
  food: number;
  births: number;
  deaths: number;
  lostBrood: number;
  collected: number;
  eggs: number;
  care: number;
  careByNode: Float32Array;
  digging: number;
  nurses: number;
  foragers: number;
  eggClock: number;
}
export interface SoilPatch {
  x: number;
  y: number;
  radius: number;
  strength: number;
  type: 'moisture' | 'hardness';
}

/** The same curved tunnel centreline is used by traffic and the renderer. */
export function tunnelPoint(parent: Chamber, child: Chamber, t: number) {
  const d = Math.hypot(child.x - parent.x, child.y - parent.y) || 1;
  const offset = Math.sin(Math.PI * t) * child.bend;
  return {
    x: parent.x + (child.x - parent.x) * t - ((child.y - parent.y) / d) * offset,
    y: parent.y + (child.y - parent.y) * t + ((child.x - parent.x) / d) * offset,
  };
}

function segmentDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return distance(x, y, ax + t * dx, ay + t * dy);
}

/** Two demographic colonies share surface food but excavate their own local graph.
 * Workers are individuals, brood must receive care, and excavated space is persistent.
 * This is a compressed, dimensionless social-insect model, not a species calibration. */
export class FormicariumWorld implements InteractiveWorld {
  readonly width = WIDTH;
  readonly height = HEIGHT;
  readonly colonies: Colony[] = [];
  readonly food: FoodPatch[] = [];
  readonly soil: SoilPatch[] = [];
  readonly history: WorldHistoryPoint[] = [];
  readonly audioCues: WorldAudioCue[] = [];
  readonly initialWorkers = 260;
  private readonly random: SeededRandom;
  private elapsed = 0;
  private reservoir = 0;
  private tick = 0;
  private nextId = 0;
  private cueId = 0;
  revision = 0;
  architectureRevision = 0;
  activity = 0;
  detail = 0;
  pan = 0;

  constructor(readonly seed: number) {
    this.random = new SeededRandom(seed);
    for (let i = 0; i < 13; i++) {
      this.food.push({
        x: 45 + (i * (WIDTH - 90)) / 12 + this.random.range(-22, 22),
        y: this.random.range(34, SURFACE - 24),
        amount: this.random.range(30, 65),
        capacity: 75,
        phase: this.random.range(0, 6.28),
      });
    }
    for (const id of [0, 1]) {
      const x = (id ? 0.73 : 0.27) * WIDTH + this.random.range(-22, 22);
      const c: Colony = {
        id,
        nodes: [],
        workers: [],
        brood: [],
        trail: new Float32Array(NX * NY),
        food: 135,
        births: 0,
        deaths: 0,
        lostBrood: 0,
        collected: 0,
        eggs: 0,
        care: 0,
        careByNode: new Float32Array(MAX_NODES),
        digging: 0,
        nurses: 0,
        foragers: 0,
        eggClock: 0,
      };
      this.colonies.push(c);
      const root = this.makeNode(c, -1, x, SURFACE - 2, 8, Math.PI / 2, true);
      const chamber = this.makeNode(
        c,
        root.id,
        x + this.random.range(-10, 10),
        SURFACE + 94,
        37,
        Math.PI / 2,
        true,
      );
      this.makeNode(c, chamber.id, chamber.x - 78, chamber.y + 44, 24, 2.45, true);
      this.makeNode(c, chamber.id, chamber.x + 73, chamber.y + 51, 22, 0.68, true);
      for (let i = 0; i < 130; i++) {
        const job: Job = i < 50 ? 'excavate' : i < 86 ? 'nurse' : 'forage';
        const start = job === 'forage' ? root : job === 'excavate' ? c.nodes[2 + (i % 2)] : chamber;
        const ant = this.newWorker(c, start, job, this.random.range(0, 65));
        if (job === 'forage' && i % 2 === 0) {
          ant.outside = true;
          ant.y = this.random.range(30, SURFACE - 12);
          ant.x = clamp(x + this.random.range(-145, 145), 8, WIDTH - 8);
        }
      }
      for (let i = 0; i < 27; i++) this.lay(c, this.random.range(0, 20));
    }
    this.record();
  }

  get population() {
    return this.colonies.reduce((n, c) => n + c.workers.length, 0);
  }
  get excavated() {
    return this.colonies.reduce((n, c) => n + c.nodes.filter((v) => v.progress >= 1).length - 1, 0);
  }
  get broodCount() {
    return this.colonies.reduce((n, c) => n + c.brood.length, 0);
  }

  step(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.reservoir += Math.min(dt, 0.25);
    while (this.reservoir + 1e-8 >= DT) {
      this.reservoir -= DT;
      this.advance();
    }
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (![x, y, dx, dy].every(Number.isFinite)) return;
    x = clamp(x, 12, WIDTH - 12);
    y = clamp(y, 15, HEIGHT - 15);
    if (kind === 'food') {
      const sy = clamp(y, 24, SURFACE - 20);
      const patch = this.food.find((f) => distance(x, sy, f.x, f.y) < 36);
      if (patch) patch.amount = Math.min(patch.capacity, patch.amount + 22);
      else if (this.food.length < 36)
        this.food.push({ x, y: sy, amount: 48, capacity: 64, phase: this.random.range(0, 6.28) });
      this.cue('scatter', x, 0.45);
    } else if (kind === 'moisture' || kind === 'compact') {
      if (this.soil.length >= 24) this.soil.shift();
      this.soil.push({
        x,
        y: Math.max(SURFACE + 12, y),
        radius: 95,
        strength: 1,
        type: kind === 'moisture' ? 'moisture' : 'hardness',
      });
      this.cue(kind === 'moisture' ? 'rain' : 'tack', x, 0.36);
    } else return;
    this.revision++;
  }

  metrics(): readonly WorldMetric[] {
    const [a, b] = this.colonies;
    return [
      {
        label: 'WORKERS',
        value: String(this.population),
        note: `Amber ${a.workers.length} · obsidian ${b.workers.length}`,
        tone: 'gold',
      },
      {
        label: 'BROOD',
        value: String(this.broodCount),
        note: 'Eggs, larvae and pupae',
        tone: 'mint',
      },
      {
        label: 'GALLERIES',
        value: String(this.excavated),
        note: 'Completed underground passages',
        tone: 'coral',
      },
      {
        label: 'FOOD STORES',
        value: (a.food + b.food).toFixed(0),
        note: `${a.births + b.births} emerged · ${a.deaths + b.deaths} died`,
        tone: 'blue',
      },
    ];
  }

  private makeNode(
    c: Colony,
    parent: number,
    x: number,
    y: number,
    radius: number,
    heading: number,
    complete: boolean,
  ): Chamber {
    const node: Chamber = {
      id: c.nodes.length,
      parent,
      children: [],
      x,
      y,
      radius: complete ? radius : 1,
      targetRadius: radius,
      heading,
      bend: parent < 0 ? 0 : this.random.range(-11, 11),
      width: this.random.range(7, 11),
      progress: complete ? 1 : 0,
      work: 0,
      traffic: 0,
      phase: this.random.range(0, 6.28),
      chamber: radius >= 23,
    };
    c.nodes.push(node);
    if (parent >= 0) c.nodes[parent].children.push(node.id);
    this.architectureRevision++;
    return node;
  }

  private newWorker(c: Colony, node: Chamber, job: Job, age: number): Worker {
    const ant: Worker = {
      id: ++this.nextId,
      colony: c.id,
      age,
      lifespan: this.random.range(85, 180),
      size: this.random.range(0.82, 1.17),
      speed: this.random.range(37, 60),
      bias: this.random.next(),
      job,
      x: node.x + this.random.range(-1, 1) * node.radius * 0.62,
      y: node.y + this.random.range(-1, 1) * node.radius * 0.46,
      angle: this.random.range(-Math.PI, Math.PI),
      node: node.id,
      target: -1,
      travel: 0,
      wait: this.random.range(0.05, 0.5),
      carried: 0,
      soilLoad: false,
      outside: false,
      offset: this.random.range(-4.4, 4.4),
      workSite: -1,
      broodId: -1,
      nurseryTarget: -1,
    };
    c.workers.push(ant);
    return ant;
  }

  private lay(c: Colony, age = 0) {
    const spot = c.nodes[1];
    const theta = this.random.range(0, Math.PI * 2);
    const r = Math.sqrt(this.random.next()) * spot.radius * 0.72;
    c.brood.push({
      id: ++this.nextId,
      node: spot.id,
      carriedBy: -1,
      age,
      care: age > 0 ? age * 0.65 : 0,
      x: spot.x + Math.cos(theta) * r,
      y: spot.y + Math.sin(theta) * r * 0.63,
    });
    c.eggs++;
  }

  private advance() {
    this.tick++;
    this.elapsed += DT;
    for (const f of this.food) f.amount = Math.min(f.capacity, f.amount + DT * 0.72);
    for (const p of this.soil) p.strength = Math.max(0, p.strength - DT * 0.015);
    if (this.tick % 20 === 0) {
      for (let i = this.soil.length - 1; i >= 0; i--)
        if (this.soil[i].strength <= 0) this.soil.splice(i, 1);
    }
    for (const c of this.colonies) {
      c.care = 0;
      c.careByNode.fill(0);
      c.digging = 0;
      c.nurses = c.workers.filter((a) => a.job === 'nurse').length;
      c.foragers = c.workers.filter((a) => a.job === 'forage').length;
      for (const node of c.nodes) {
        node.work = 0;
        node.traffic *= 0.985;
      }
      for (let i = 0; i < c.trail.length; i++) c.trail[i] *= 0.996;
      for (let i = c.workers.length - 1; i >= 0; i--) {
        const ant = c.workers[i];
        ant.age += DT * (c.food < 5 ? 1.65 : 1);
        if (ant.age >= ant.lifespan || (c.food < 0.5 && this.random.next() < DT * 0.025)) {
          if (ant.broodId >= 0) {
            const b = c.brood.find((item) => item.id === ant.broodId);
            if (b) this.placeBrood(b, c.nodes[ant.node]);
          }
          c.workers.splice(i, 1);
          c.deaths++;
          continue;
        }
        if (ant.outside) this.surfaceMove(c, ant);
        else this.underground(c, ant);
        if (ant.broodId >= 0) {
          const b = c.brood.find((item) => item.id === ant.broodId);
          if (b) {
            b.x = ant.x + Math.cos(ant.angle) * 6;
            b.y = ant.y + Math.sin(ant.angle) * 6;
          } else ant.broodId = -1;
        }
      }
      c.food = Math.max(0, c.food - DT * (c.workers.length * 0.013 + c.brood.length * 0.025));
      this.grow(c);
      this.reproduce(c);
    }
    const workers = this.population;
    this.activity = clamp(workers / 520);
    this.detail = clamp(this.colonies.reduce((a, c) => a + c.digging, 0) / 70);
    this.pan = clamp(
      (this.colonies[1].workers.length - this.colonies[0].workers.length) / Math.max(1, workers),
      -1,
      1,
    );
    if (this.tick % 20 === 0) this.record();
    this.revision++;
  }

  private reproduce(c: Colony) {
    const support = clamp(c.food / 100);
    c.eggClock += DT * support * (c.workers.length > 0 ? 1 : 0) * (1.7 + c.workers.length * 0.007);
    if (c.eggClock >= 1 && c.brood.length < 96 && c.food > 8 && c.workers.length < MAX_WORKERS) {
      c.eggClock -= 1;
      c.food -= 0.6;
      this.lay(c);
    } else c.eggClock = Math.min(c.eggClock, 1);
    const occupancy = new Uint16Array(c.nodes.length);
    for (const b of c.brood) if (b.carriedBy < 0) occupancy[b.node]++;

    for (let i = c.brood.length - 1; i >= 0; i--) {
      const b = c.brood[i];
      b.age += DT;
      if (b.carriedBy < 0) {
        const care =
          clamp((c.careByNode[b.node] * 8) / Math.max(3, occupancy[b.node]), 0, 1.4) * support;
        b.care += DT * care;
      }
      if (b.age >= 24 && b.care >= 13 && b.carriedBy < 0 && c.workers.length < MAX_WORKERS) {
        this.newWorker(c, c.nodes[b.node], 'nurse', 0);
        c.brood.splice(i, 1);
        c.births++;
        if (c.births % 5 === 1) this.cue('division', b.x, 0.28);
      } else if (b.age > 65) {
        c.brood.splice(i, 1);
        c.lostBrood++;
      }
    }
  }

  private chooseJob(c: Colony, a: Worker): Job {
    if (c.foragers < c.workers.length * 0.24) return 'forage';
    const available = c.nodes.filter((n) => n.progress < 1).length;
    const forage = clamp(0.38 + (100 - c.food) * 0.003, 0.28, 0.72);
    const nurse = clamp((c.brood.length / Math.max(1, c.workers.length)) * 0.7, 0.13, 0.33);
    const roll = this.random.next() * 0.82 + a.bias * 0.18;
    if (roll < forage) return 'forage';
    if (roll < forage + nurse || (c.nodes.length >= MAX_NODES && available === 0)) return 'nurse';
    return 'excavate';
  }

  private underground(c: Colony, a: Worker) {
    if (a.workSite >= 0 && c.nodes[a.workSite].progress >= 1) {
      a.node = a.workSite;
      a.workSite = -1;
      a.soilLoad = this.random.next() < 0.3;
      a.wait = 0.05;
    }
    const n = c.nodes[a.node];
    if (a.target >= 0) {
      const target = c.nodes[a.target];
      const child = target.parent === n.id ? target : n;
      const parent = c.nodes[child.parent];
      const backwards = target.id === parent.id;
      const d = distance(n.x, n.y, target.x, target.y);
      a.travel = Math.min(1, a.travel + (DT * a.speed) / Math.max(1, d));
      const t = backwards ? 1 - a.travel : a.travel;
      const point = tunnelPoint(parent, child, t);
      const prev = tunnelPoint(parent, child, clamp(t + (backwards ? -0.02 : 0.02)));
      const heading = Math.atan2(prev.y - point.y, prev.x - point.x);
      a.angle += angleDiff(heading, a.angle) * 0.55;
      a.x = point.x - Math.sin(a.angle) * a.offset * Math.sin(Math.PI * a.travel);
      a.y = point.y + Math.cos(a.angle) * a.offset * Math.sin(Math.PI * a.travel);
      if (a.travel >= 1) {
        a.node = a.target;
        a.target = -1;
        a.wait = this.random.range(0.04, 0.22);
      }
      return;
    }
    n.traffic = Math.min(20, n.traffic + 0.08);
    if (a.wait > 0) {
      a.wait -= DT;
      if (a.job === 'nurse' && a.broodId < 0 && n.chamber) {
        c.care += 1;
        c.careByNode[n.id] += 1;
        a.angle += DT * 0.9;
        a.x = n.x + Math.cos(a.angle + a.bias * 19) * (4 + a.bias * n.radius * 0.6);
        a.y = n.y + Math.sin(a.angle + a.bias * 19) * (3 + a.bias * n.radius * 0.43);
      }
      return;
    }
    if (a.node === 1 && a.carried > 0) {
      c.food = Math.min(320, c.food + a.carried);
      c.collected += a.carried;
      a.carried = 0;
      if (this.random.next() < 0.07) this.cue('food-contact', a.x, 0.22);
      a.job = this.chooseJob(c, a);
    } else if (a.node === 1 && !a.soilLoad && a.broodId < 0 && this.random.next() < 0.12) {
      a.job = this.chooseJob(c, a);
    }
    if (a.job === 'excavate' && a.workSite < 0 && c.food < 50 && this.random.next() < 0.02) {
      a.job = this.chooseJob(c, a);
    }
    if (a.soilLoad) {
      if (a.node === 0) {
        a.soilLoad = false;
        a.job = this.chooseJob(c, a);
        a.wait = 0.12;
      } else this.go(c, a, n.parent);
      return;
    }
    if (a.job === 'forage') {
      if (a.carried > 0) this.go(c, a, a.node === 0 ? 1 : n.parent);
      else if (a.node === 0) {
        a.outside = true;
        a.y = SURFACE - 4;
        a.angle = -Math.PI / 2 + this.random.range(-1.3, 1.3);
      } else this.go(c, a, n.parent);
    } else if (a.job === 'nurse') {
      this.nurse(c, a, n);
    } else {
      this.excavate(c, a, n);
    }
  }

  private placeBrood(b: Brood, n: Chamber) {
    b.node = n.id;
    b.carriedBy = -1;
    const theta = this.random.range(0, Math.PI * 2);
    const r = Math.sqrt(this.random.next()) * n.radius * 0.65;
    b.x = n.x + Math.cos(theta) * r;
    b.y = n.y + Math.sin(theta) * r * 0.65;
  }

  private route(c: Colony, start: number, destination: number): number {
    if (start === destination) return -1;
    let child = destination;
    let parent = c.nodes[child].parent;
    while (parent >= 0 && parent !== start) {
      child = parent;
      parent = c.nodes[child].parent;
    }
    return parent === start ? child : c.nodes[start].parent;
  }

  private nurse(c: Colony, a: Worker, n: Chamber) {
    if (a.broodId >= 0) {
      const b = c.brood.find((item) => item.id === a.broodId);
      if (!b) {
        a.broodId = -1;
        return;
      }
      if (n.id === a.nurseryTarget) {
        this.placeBrood(b, n);
        a.broodId = -1;
        a.wait = 0.4;
      } else this.go(c, a, this.route(c, n.id, a.nurseryTarget));
      return;
    }
    const occupancy = new Uint16Array(c.nodes.length);
    for (const b of c.brood) if (b.carriedBy < 0) occupancy[b.node]++;
    if (n.id === 1 && occupancy[1] > 22) {
      const destination = c.nodes.find(
        (v) => v.id > 1 && v.chamber && v.progress >= 1 && occupancy[v.id] < 15,
      );
      const b = c.brood.find((item) => item.node === 1 && item.carriedBy < 0 && item.age < 18);
      if (destination && b && this.random.next() < 0.32) {
        b.carriedBy = a.id;
        a.broodId = b.id;
        a.nurseryTarget = destination.id;
        this.go(c, a, this.route(c, n.id, destination.id));
        return;
      }
    }
    if (n.chamber && occupancy[n.id] > 0) {
      a.wait = this.random.range(0.5, 1.4);
      return;
    }
    const target = c.nodes.filter((v) => v.chamber && v.progress >= 1 && occupancy[v.id] > 0);
    const destination = target.length
      ? target[Math.min(target.length - 1, Math.floor(a.bias * target.length))].id
      : 1;
    if (destination === n.id) a.wait = 0.5;
    else this.go(c, a, this.route(c, n.id, destination));
  }

  private go(c: Colony, a: Worker, target: number) {
    if (target < 0 || target === a.node || c.nodes[target].progress < 1) return;
    a.target = target;
    a.travel = 0;
  }

  private excavate(c: Colony, a: Worker, n: Chamber) {
    if (n.id === 0) {
      this.go(c, a, 1);
      return;
    }
    const open = n.children.filter((id) => c.nodes[id].progress < 1);
    if (open.length && c.food > 2) {
      const child = c.nodes[open[Math.floor(a.bias * open.length)]];
      if (child.work >= 13) {
        a.workSite = -1;
        const alternatives = n.children.filter((id) => c.nodes[id].progress >= 1);
        if (n.parent >= 1) alternatives.push(n.parent);
        if (alternatives.length && this.random.next() < 0.08) {
          this.go(c, a, alternatives[this.random.integer(0, alternatives.length)]);
        } else {
          a.wait = this.random.range(0.1, 0.3);
          const angle = a.id * 2.399;
          a.x = n.x + Math.cos(angle) * n.radius * 0.68;
          a.y = n.y + Math.sin(angle) * n.radius * 0.54;
        }
        return;
      }
      a.workSite = child.id;
      child.work++;
      c.digging++;
      const point = tunnelPoint(n, child, child.progress * 0.93);
      a.angle = Math.atan2(child.y - n.y, child.x - n.x);
      a.x = point.x - Math.sin(a.angle) * a.offset - Math.cos(a.angle) * (a.bias * 10);
      a.y = point.y + Math.cos(a.angle) * a.offset - Math.sin(a.angle) * (a.bias * 10);
      return;
    }
    a.workSite = -1;
    const pending = c.nodes.filter((k) => k.progress < 1).length;
    const demand = c.workers.length + c.brood.length * 0.7;
    // More workers create more excavation demand, but every tunnel requires work at its parent.
    const desired = Math.min(MAX_NODES, 8 + demand * 0.21 + this.elapsed * 0.06);
    const canBranch =
      c.nodes.length < desired &&
      pending < 5 &&
      c.food > 9 &&
      n.children.length < (n.chamber ? 3 : 2) &&
      n.y > SURFACE + 35;
    if (canBranch && this.random.next() < (n.children.length === 0 ? 0.055 : 0.009)) {
      if (this.foundFront(c, n)) return;
    }
    const neighbors = n.children.filter((id) => c.nodes[id].progress >= 1);
    if (n.parent >= 1) neighbors.push(n.parent);
    if (neighbors.length === 0) {
      a.wait = 0.2;
      return;
    }
    // Local congestion makes workers explore side branches rather than stack at one tip.
    const scores = neighbors.map((id) => {
      const k = c.nodes[id];
      return (
        this.random.next() * 2 +
        (k.parent === n.id ? 0.6 : 0.1) +
        (k.children.length === 0 ? 0.7 : 0) -
        k.traffic * 0.045
      );
    });
    this.go(c, a, neighbors[scores.indexOf(Math.max(...scores))]);
  }

  private foundFront(c: Colony, parent: Chamber) {
    const depth = (parent.y - SURFACE) / (HEIGHT - SURFACE);
    for (let attempt = 0; attempt < 13; attempt++) {
      const heading =
        parent.children.length === 0
          ? parent.heading + this.random.range(-0.9, 0.9)
          : parent.heading + (this.random.next() < 0.5 ? -1 : 1) * this.random.range(0.7, 2.15);
      const direction = heading + angleDiff(Math.PI / 2, heading) * (depth < 0.28 ? 0.3 : 0.09);
      const length = this.random.range(52, 86);
      const x = parent.x + Math.cos(direction) * length;
      const y = parent.y + Math.sin(direction) * length;
      const chamber = this.random.next() < 0.39;
      const radius = chamber ? this.random.range(24, 39) : this.random.range(10, 15);
      if (
        x < 32 + radius ||
        x > WIDTH - 32 - radius ||
        y < SURFACE + 42 ||
        y > HEIGHT - radius - 18
      )
        continue;
      let clear = true;
      for (const other of this.colonies) {
        for (const node of other.nodes) {
          if (other === c && node.id === parent.id) continue;
          if (
            distance(x, y, node.x, node.y) < radius + node.targetRadius + 14 ||
            segmentDistance(node.x, node.y, parent.x, parent.y, x, y) < node.targetRadius + 10
          ) {
            clear = false;
            break;
          }
          if (node.parent >= 0) {
            const p = other.nodes[node.parent];
            if (segmentDistance(x, y, p.x, p.y, node.x, node.y) < radius + 15) {
              clear = false;
              break;
            }
            // Two paths may share their origin, but cannot cross an existing gallery.
            if (
              !(
                other === c &&
                (node.id === parent.parent || node.parent === parent.id || node.id === parent.id)
              ) &&
              this.crosses(parent.x, parent.y, x, y, p.x, p.y, node.x, node.y)
            ) {
              clear = false;
              break;
            }
          }
        }
        if (!clear) break;
      }
      if (!clear) continue;
      this.makeNode(c, parent.id, x, y, radius, direction, false);
      return true;
    }
    return false;
  }

  private crosses(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    dx: number,
    dy: number,
  ) {
    const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
      (qx - px) * (ry - py) - (qy - py) * (rx - px);
    return (
      side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 &&
      side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0
    );
  }

  private grow(c: Colony) {
    for (const n of c.nodes) {
      if (n.progress >= 1 || n.work === 0) continue;
      let softness = 0.84 + Math.sin(n.x * 0.023 + n.y * 0.021) * 0.15;
      for (const p of this.soil) {
        const weight = Math.max(0, 1 - distance(n.x, n.y, p.x, p.y) / p.radius);
        softness += weight * p.strength * (p.type === 'moisture' ? 0.72 : -0.66);
      }
      n.progress = Math.min(
        1,
        n.progress + DT * Math.min(n.work, 13) * clamp(softness, 0.18, 1.55) * 0.028,
      );
      n.radius = 1 + (n.targetRadius - 1) * clamp((n.progress - 0.35) / 0.65);
      c.food = Math.max(0, c.food - DT * n.work * 0.009);
      this.architectureRevision++;
      if (n.progress >= 1) this.cue('growth', n.x, 0.37);
    }
  }

  private trailIndex(x: number, y: number) {
    return (
      Math.floor(clamp((y / SURFACE) * NY, 0, NY - 1)) * NX +
      Math.floor(clamp((x / WIDTH) * NX, 0, NX - 1))
    );
  }

  private surfaceMove(c: Colony, a: Worker) {
    const root = c.nodes[0];
    let heading = a.angle + this.random.range(-0.35, 0.35);
    if (a.carried > 0) {
      heading = Math.atan2(root.y - a.y, root.x - a.x);
      c.trail[this.trailIndex(a.x, a.y)] = Math.min(5, c.trail[this.trailIndex(a.x, a.y)] + 0.24);
      if (distance(a.x, a.y, root.x, root.y) < 12) {
        a.outside = false;
        a.node = 0;
        a.x = root.x;
        a.y = root.y;
        a.wait = 0;
        this.go(c, a, 1);
        return;
      }
    } else {
      let best: FoodPatch | undefined;
      let bestScore = 0;
      for (const f of this.food) {
        const d = distance(a.x, a.y, f.x, f.y);
        if (d < 12 && f.amount >= 1) {
          a.carried = Math.min(f.amount, 3.1);
          f.amount -= a.carried;
          return;
        }
        const score = f.amount > 0.9 && d < 145 ? f.amount / (d + 15) : 0;
        if (score > bestScore) {
          bestScore = score;
          best = f;
        }
      }
      if (best) heading = Math.atan2(best.y - a.y, best.x - a.x);
      else {
        const angles = [heading - 0.75, heading, heading + 0.75];
        const trails = angles.map(
          (theta) =>
            c.trail[this.trailIndex(a.x + Math.cos(theta) * 22, a.y + Math.sin(theta) * 22)] +
            this.random.next() * 0.22,
        );
        heading = angles[trails.indexOf(Math.max(...trails))];
      }
    }
    a.angle += angleDiff(heading, a.angle) * 0.35;
    a.x = clamp(a.x + Math.cos(a.angle) * a.speed * DT, 8, WIDTH - 8);
    a.y = clamp(a.y + Math.sin(a.angle) * a.speed * DT, 12, SURFACE - 3);
    if (a.x === 8 || a.x === WIDTH - 8 || a.y === 12 || a.y === SURFACE - 3)
      a.angle += this.random.range(0.4, 1.2);
  }

  private cue(kind: WorldAudioCue['kind'], x: number, strength: number) {
    this.audioCues.push({
      id: ++this.cueId,
      kind,
      strength,
      pan: clamp((x / WIDTH) * 2 - 1, -1, 1),
    });
    if (this.audioCues.length > 24) this.audioCues.shift();
  }

  private record() {
    this.history.push({
      time: this.elapsed,
      primary: this.colonies[0].workers.length,
      secondary: this.colonies[1].workers.length,
    });
    if (this.history.length > 180) this.history.shift();
  }
}
