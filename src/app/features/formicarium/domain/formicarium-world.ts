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
export const MAX_NODES = 164;
export const MAX_PASSAGES = 230;
export const STORE_CAPACITY = 135;
const DT = 1 / 20;
const NX = 120;
const NY = 16;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const distance = (x: number, y: number, xx: number, yy: number) => Math.hypot(x - xx, y - yy);
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export type Owner = -1 | 0 | 1;
export type Job = 'forage' | 'excavate' | 'nurse' | 'defend' | 'repair';
type Pair = [number, number];

export interface Territory {
  owner: Owner;
  lastOwner: Owner;
  control: number;
  condition: number;
  blocked: boolean;
  presence: Pair;
  guards: Pair;
  alarm: number;
  idle: number;
  repair: number;
  traffic: number;
  phase: number;
}
export interface Chamber extends Territory {
  id: number;
  links: number[];
  x: number;
  y: number;
  radius: number;
  targetRadius: number;
  heading: number;
  active: boolean;
  entrance: boolean;
  chamber: boolean;
  stock: number;
  origin: number;
}
export interface Passage extends Territory {
  id: number;
  a: number;
  b: number;
  bend: number;
  width: number;
  progress: number;
  work: number;
  builder: number;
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
  edge: number;
  travel: number;
  wait: number;
  carried: number;
  soilLoad: boolean;
  outside: boolean;
  offset: number;
  workSite: number;
  broodId: number;
  nurseryTarget: number;
  deliveryTarget: number;
  reassign: number;
  retreat: number;
}
export interface Brood {
  id: number;
  node: number;
  carriedBy: number;
  age: number;
  care: number;
  exposure: number;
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
export interface Queen {
  alive: boolean;
  node: number;
  target: number;
  edge: number;
  travel: number;
  destination: number;
  x: number;
  y: number;
  angle: number;
  exposure: number;
  relocations: number;
}
interface RepairSite {
  node: number;
  edge: number;
  chamber: number;
  urgency: number;
}
export interface Colony {
  id: number;
  root: number;
  queen: Queen;
  workers: Worker[];
  brood: Brood[];
  trail: Float32Array;
  food: number;
  births: number;
  deaths: number;
  conflictDeaths: number;
  lostBrood: number;
  collected: number;
  eggs: number;
  careByNode: Float32Array;
  digging: number;
  repairs: number;
  nurses: number;
  foragers: number;
  defenders: number;
  maintainers: number;
  eggClock: number;
  captures: number;
  seizedFood: number;
  reachable: Uint8Array;
  entry: number;
  fronts: number[];
  repairSites: RepairSite[];
  stores: number[];
}
export interface SoilPatch {
  x: number;
  y: number;
  radius: number;
  strength: number;
  type: 'moisture' | 'hardness';
}

/** A single physical curve shared by movement, excavation, and drawing. */
export function tunnelPoint(a: Chamber, b: Chamber, edge: Passage, t: number) {
  const d = distance(a.x, a.y, b.x, b.y) || 1;
  const offset = Math.sin(Math.PI * t) * edge.bend;
  return {
    x: a.x + (b.x - a.x) * t - ((b.y - a.y) / d) * offset,
    y: a.y + (b.y - a.y) * t + ((b.x - a.x) / d) * offset,
  };
}

export function traversable(edge: Passage): boolean {
  return edge.progress >= 1 && !edge.blocked;
}

function segmentDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return distance(x, y, ax + t * dx, ay + t * dy);
}

function crosses(a: Chamber, b: { x: number; y: number }, c: Chamber, d: Chamber) {
  const side = (
    p: { x: number; y: number },
    q: { x: number; y: number },
    r: { x: number; y: number },
  ) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Biology-inspired union of the two nests. Geometry has one identity independent
 * of ownership; excavation, occupation, transport and maintenance compete for
 * workers and energy. All biological changes are fixed-step and seeded. */
export class FormicariumWorld implements InteractiveWorld {
  readonly width = WIDTH;
  readonly height = HEIGHT;
  readonly colonies: Colony[] = [];
  readonly nodes: Chamber[] = [];
  readonly passages: Passage[] = [];
  readonly food: FoodPatch[] = [];
  readonly soil: SoilPatch[] = [];
  readonly history: WorldHistoryPoint[] = [];
  readonly audioCues: WorldAudioCue[] = [];
  readonly initialWorkers = 260;
  private readonly random: SeededRandom;
  private readonly routes = new Map<string, Int16Array>();
  private elapsed = 0;
  private reservoir = 0;
  private tick = 0;
  private nextId = 0;
  private cueId = 0;
  private networkDirty = true;
  revision = 0;
  architectureRevision = 0;
  activity = 0;
  detail = 0;
  pan = 0;
  breaches = 0;
  collapses = 0;
  reopened = 0;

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
    for (const id of [0, 1] as const) {
      // Distinct founder nests, close enough that expanding galleries can meet.
      const x = (id ? 0.635 : 0.365) * WIDTH + this.random.range(-22, 22);
      const root = this.makeNode(id, x, SURFACE - 2, 8, Math.PI / 2, true, true);
      const nursery = this.makeNode(
        id,
        x + this.random.range(-10, 10),
        SURFACE + 94,
        37,
        Math.PI / 2,
        true,
      );
      const left = this.makeNode(id, nursery.x - 78, nursery.y + 44, 24, 2.45, true);
      const right = this.makeNode(id, nursery.x + 73, nursery.y + 51, 22, 0.68, true);
      for (const [a, b] of [
        [root, nursery],
        [nursery, left],
        [nursery, right],
      ])
        this.makePassage(id, a, b, true);
      nursery.stock = 135;
      const c: Colony = {
        id,
        root: root.id,
        queen: {
          alive: true,
          node: nursery.id,
          target: -1,
          edge: -1,
          travel: 0,
          destination: -1,
          x: nursery.x,
          y: nursery.y - 7,
          angle: -0.3 + id * 0.5,
          exposure: 0,
          relocations: 0,
        },
        workers: [],
        brood: [],
        trail: new Float32Array(NX * NY),
        food: nursery.stock,
        births: 0,
        deaths: 0,
        conflictDeaths: 0,
        lostBrood: 0,
        collected: 0,
        eggs: 0,
        careByNode: new Float32Array(MAX_NODES),
        digging: 0,
        repairs: 0,
        nurses: 0,
        foragers: 0,
        defenders: 0,
        maintainers: 0,
        eggClock: 0,
        captures: 0,
        seizedFood: 0,
        reachable: new Uint8Array(MAX_NODES),
        entry: root.id,
        fronts: [],
        repairSites: [],
        stores: [nursery.id, left.id],
      };
      this.colonies.push(c);
      for (let i = 0; i < 130; i++) {
        const job: Job = i < 50 ? 'excavate' : i < 86 ? 'nurse' : 'forage';
        const start =
          job === 'forage' ? root : job === 'excavate' ? (i % 2 ? left : right) : nursery;
        const ant = this.newWorker(c, start, job, this.random.range(0, 65));
        if (job === 'forage' && i % 2 === 0) {
          ant.outside = true;
          ant.y = this.random.range(30, SURFACE - 12);
          ant.x = clamp(x + this.random.range(-145, 145), 8, WIDTH - 8);
        }
      }
      for (let i = 0; i < 27; i++) this.lay(c, this.random.range(0, 20));
    }
    this.refreshNetworks();
    this.record();
  }

  get population() {
    return this.colonies.reduce((n, c) => n + c.workers.length, 0);
  }
  get excavated() {
    return this.passages.filter((e) => e.progress >= 1).length;
  }
  get openGalleries() {
    return this.passages.filter(traversable).length;
  }
  get broodCount() {
    return this.colonies.reduce((n, c) => n + c.brood.length, 0);
  }
  get contested() {
    return [...this.nodes, ...this.passages].filter(
      (n) =>
        !n.blocked &&
        ((n.presence[0] > 0 && n.presence[1] > 0) ||
          (n.owner !== -1 && n.presence[1 - n.owner] > 0)),
    ).length;
  }
  get blockedCount() {
    return [...this.nodes, ...this.passages].filter((n) => n.blocked).length;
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
    const holdings = this.nodes.filter((n) => n.active && !n.blocked);
    const owned = (id: number) => holdings.filter((n) => n.owner === id).length;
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
        note: `${a.births + b.births} emerged · ${a.queen.alive ? 'A queen alive' : 'A queen lost'} · ${b.queen.alive ? 'B alive' : 'B lost'}`,
        tone: 'mint',
      },
      {
        label: 'GALLERIES',
        value: String(this.excavated),
        note: `${this.openGalleries} open · ${this.breaches} inter-nest links`,
        tone: 'coral',
      },
      {
        label: 'FOOD STORES',
        value: (a.food + b.food).toFixed(0),
        note: `Supplied: amber ${a.food.toFixed(0)} · obsidian ${b.food.toFixed(0)}`,
        tone: 'blue',
      },
      {
        label: 'TERRITORY',
        value: `${owned(0)} : ${owned(1)}`,
        note: `${this.contested} contested · ${a.captures + b.captures} takeovers · ${a.conflictDeaths + b.conflictDeaths} conflict losses`,
        tone: 'gold',
      },
      {
        label: 'STRUCTURE',
        value: String(this.blockedCount),
        note: `${this.collapses} blockages · ${this.reopened} reopened`,
        tone: 'coral',
      },
    ];
  }

  private territory(owner: Owner): Territory {
    return {
      owner,
      lastOwner: owner,
      control: owner === -1 ? 0 : owner === 0 ? -1 : 1,
      condition: 1,
      blocked: false,
      presence: [0, 0],
      guards: [0, 0],
      alarm: 0,
      idle: 0,
      repair: 0,
      traffic: 0,
      phase: this.random.range(0, 6.28),
    };
  }

  private makeNode(
    id: Owner,
    x: number,
    y: number,
    radius: number,
    heading: number,
    active: boolean,
    entrance = false,
  ): Chamber {
    const n: Chamber = {
      ...this.territory(id),
      id: this.nodes.length,
      links: [],
      x,
      y,
      radius: active ? radius : 1,
      targetRadius: radius,
      heading,
      active,
      entrance,
      chamber: radius >= 23,
      stock: 0,
      origin: id,
    };
    this.nodes.push(n);
    this.architectureRevision++;
    this.networkDirty = true;
    return n;
  }

  private makePassage(id: Owner, a: Chamber, b: Chamber, complete: boolean): Passage {
    const e: Passage = {
      ...this.territory(id),
      id: this.passages.length,
      a: a.id,
      b: b.id,
      bend: this.random.range(-8, 8),
      width: this.random.range(8, 11),
      progress: complete ? 1 : 0,
      work: 0,
      builder: id,
    };
    this.passages.push(e);
    a.links.push(e.id);
    b.links.push(e.id);
    this.architectureRevision++;
    this.networkDirty = true;
    return e;
  }

  private other(e: Passage, node: number) {
    return e.a === node ? e.b : e.a;
  }
  private friendly(place: Territory, c: Colony) {
    return place.owner === c.id || place.owner === -1;
  }

  private newWorker(c: Colony, node: Chamber, job: Job, age: number): Worker {
    const a: Worker = {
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
      edge: -1,
      travel: 0,
      wait: this.random.range(0.05, 0.5),
      carried: 0,
      soilLoad: false,
      outside: false,
      offset: this.random.range(-4.4, 4.4),
      workSite: -1,
      broodId: -1,
      nurseryTarget: -1,
      deliveryTarget: -1,
      reassign: this.random.range(1.5, 5),
      retreat: 0,
    };
    c.workers.push(a);
    return a;
  }

  private lay(c: Colony, age = 0) {
    const b: Brood = {
      id: ++this.nextId,
      node: c.queen.node,
      carriedBy: -1,
      age,
      care: age > 0 ? age * 0.65 : 0,
      exposure: 0,
      x: 0,
      y: 0,
    };
    this.placeBrood(b, this.nodes[c.queen.node]);
    c.brood.push(b);
    c.eggs++;
  }

  private placeBrood(b: Brood, n: Chamber) {
    b.node = n.id;
    b.carriedBy = -1;
    const theta = this.random.range(0, Math.PI * 2);
    const r = Math.sqrt(this.random.next()) * n.radius * 0.65;
    b.x = n.x + Math.cos(theta) * r;
    b.y = n.y + Math.sin(theta) * r * 0.65;
  }

  /** Paths are computed against topology/ownership, not the founder tree. */
  private pathMap(c: Colony, destination: number, aggressive = false): Int16Array {
    const key = `${c.id}:${destination}:${aggressive ? 1 : 0}`;
    const existing = this.routes.get(key);
    if (existing) return existing;
    const result = new Int16Array(MAX_NODES).fill(-1);
    const visited = new Uint8Array(MAX_NODES);
    const queue = [destination];
    if (destination < 0 || !this.nodes[destination]?.active) return result;
    visited[destination] = 1;
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i],
        n = this.nodes[id];
      if (n.blocked && id !== destination) continue;
      for (const ei of n.links) {
        const e = this.passages[ei],
          j = this.other(e, id),
          neighbor = this.nodes[j];
        if (!traversable(e) || visited[j] || !neighbor.active) continue;
        if (!aggressive && (!this.friendly(e, c) || !this.friendly(n, c))) continue;
        result[j] = ei;
        visited[j] = 1;
        if (!neighbor.blocked && (aggressive || this.friendly(neighbor, c))) queue.push(j);
      }
    }
    this.routes.set(key, result);
    return result;
  }

  private route(c: Colony, a: Worker, destination: number, aggressive = false) {
    if (a.node === destination || destination < 0) return false;
    const e = this.pathMap(c, destination, aggressive)[a.node];
    return e >= 0 && this.go(c, a, e, aggressive);
  }

  private go(c: Colony, a: Worker, edge: number, aggressive = false) {
    const e = this.passages[edge];
    if (!e || !traversable(e)) return false;
    const target = this.nodes[this.other(e, a.node)];
    if (
      !target.active ||
      target.blocked ||
      (!aggressive && (!this.friendly(e, c) || !this.friendly(target, c)))
    )
      return false;
    a.edge = edge;
    a.target = target.id;
    a.travel = 0;
    a.workSite = -1;
    return true;
  }

  private refreshNetworks() {
    this.routes.clear();
    this.networkDirty = false;
    for (const c of this.colonies) {
      c.reachable.fill(0);
      const center = this.nodes[c.queen.alive ? c.queen.node : c.root];
      const queue = [center.id];
      c.reachable[center.id] = 1;
      for (let i = 0; i < queue.length; i++) {
        const n = this.nodes[queue[i]];
        for (const ei of n.links) {
          const e = this.passages[ei],
            k = this.nodes[this.other(e, n.id)];
          if (
            !traversable(e) ||
            !k.active ||
            k.blocked ||
            c.reachable[k.id] ||
            !this.friendly(e, c) ||
            !this.friendly(k, c)
          )
            continue;
          c.reachable[k.id] = 1;
          queue.push(k.id);
        }
      }
      const entrances = this.nodes.filter(
        (n) => n.entrance && !n.blocked && c.reachable[n.id] && this.friendly(n, c),
      );
      c.entry =
        entrances.sort(
          (a, b) => distance(a.x, a.y, center.x, center.y) - distance(b.x, b.y, center.x, center.y),
        )[0]?.id ?? -1;
      c.stores = this.nodes
        .filter((n) => n.chamber && n.active && !n.blocked && c.reachable[n.id] && n.owner === c.id)
        .map((n) => n.id);
      c.fronts = [];
      c.repairSites = [];
      for (const n of this.nodes) {
        if (!n.active || !c.reachable[n.id] || !this.friendly(n, c)) continue;
        if (
          n.alarm > 0.17 ||
          n.links.some((ei) => {
            const e = this.passages[ei];
            const other = this.nodes[this.other(e, n.id)];
            return traversable(e) && (!this.friendly(other, c) || !this.friendly(e, c));
          })
        )
          c.fronts.push(n.id);
        if (n.condition < 0.72)
          c.repairSites.push({
            node: n.id,
            edge: -1,
            chamber: n.id,
            urgency: 1 - n.condition + (n.id === c.queen.node ? 0.5 : 0),
          });
        for (const ei of n.links) {
          const e = this.passages[ei],
            k = this.nodes[this.other(e, n.id)];
          if (e.progress < 1 || !this.friendly(e, c)) continue;
          if (e.condition < 0.72)
            c.repairSites.push({
              node: n.id,
              edge: ei,
              chamber: -1,
              urgency:
                1 - e.condition + (e.blocked ? 0.36 : 0) + (k.entrance || n.entrance ? 0.36 : 0),
            });
          if (k.blocked && this.friendly(k, c) && !e.blocked)
            c.repairSites.push({ node: n.id, edge: -1, chamber: k.id, urgency: 1.22 });
        }
      }
      // A threatened queen needs defenders even when her supply has already been cut.
      if (center.alarm > 0.15 && !c.fronts.includes(center.id)) c.fronts.push(center.id);
      this.updateFood(c);
    }
  }

  private updateFood(c: Colony) {
    c.food = c.stores.reduce((total, id) => {
      const n = this.nodes[id];
      return total + (n.owner === c.id && !n.blocked ? n.stock : 0);
    }, 0);
  }

  private consume(c: Colony, amount: number) {
    let remaining = Math.min(amount, c.food);
    for (const id of c.stores) {
      if (remaining <= 1e-9) break;
      const n = this.nodes[id];
      if (n.owner !== c.id || n.blocked) continue;
      const used = Math.min(n.stock, remaining);
      n.stock -= used;
      remaining -= used;
    }
    this.updateFood(c);
  }

  private advance() {
    this.tick++;
    this.elapsed += DT;
    for (const f of this.food) f.amount = Math.min(f.capacity, f.amount + DT * 0.92);
    for (const p of this.soil) p.strength = Math.max(0, p.strength - DT * 0.015);
    if (this.tick % 20 === 0)
      for (let i = this.soil.length - 1; i >= 0; i--)
        if (this.soil[i].strength <= 0) this.soil.splice(i, 1);
    if (this.networkDirty || this.tick % 5 === 1) this.refreshNetworks();
    for (const n of this.nodes) n.repair = 0;
    for (const e of this.passages) {
      e.work = 0;
      e.repair = 0;
    }
    for (const c of this.colonies) {
      c.careByNode.fill(0);
      c.digging = 0;
      c.repairs = 0;
      c.nurses = c.workers.filter((a) => a.job === 'nurse').length;
      c.foragers = c.workers.filter((a) => a.job === 'forage').length;
      c.defenders = c.workers.filter((a) => a.job === 'defend').length;
      c.maintainers = c.workers.filter((a) => a.job === 'repair').length;
      for (let i = 0; i < c.trail.length; i++) c.trail[i] *= 0.996;
      for (let i = c.workers.length - 1; i >= 0; i--) {
        const a = c.workers[i];
        a.age += DT * (c.food < 5 ? 1.5 : 1);
        a.reassign -= DT;
        a.retreat = Math.max(0, a.retreat - DT);
        const place = a.edge >= 0 ? this.passages[a.edge] : this.nodes[a.node];
        const enemy = a.outside ? 0 : place.presence[1 - c.id];
        const own = place.presence[c.id];
        const conflict =
          enemy > 0 &&
          this.random.next() < DT * (0.002 + (0.013 * enemy) / Math.max(1, own + enemy));
        if (conflict || a.age >= a.lifespan || (c.food < 0.5 && this.random.next() < DT * 0.018)) {
          if (a.broodId >= 0) {
            const b = c.brood.find((item) => item.id === a.broodId);
            if (b) this.placeBrood(b, this.nodes[a.node]);
          }
          c.workers.splice(i, 1);
          c.deaths++;
          if (conflict) c.conflictDeaths++;
          continue;
        }
        if (
          enemy > 0 &&
          enemy > own * 1.35 &&
          this.random.next() < DT * (a.job === 'defend' ? 0.09 : 0.35)
        )
          a.retreat = 3.2;
        if (a.outside) this.surfaceMove(c, a);
        else this.underground(c, a);
        if (a.broodId >= 0) {
          const b = c.brood.find((item) => item.id === a.broodId);
          if (b) {
            b.x = a.x + Math.cos(a.angle) * 6;
            b.y = a.y + Math.sin(a.angle) * 6;
          } else a.broodId = -1;
        }
      }
      this.consume(
        c,
        DT *
          ((c.queen.alive ? 0.06 : 0) +
            c.workers.length * 0.013 +
            c.brood.length * 0.025 +
            c.digging * 0.007 +
            c.repairs * 0.009),
      );
    }
    this.growPassages();
    this.measureOccupancy();
    this.updateTerritory();
    if (this.tick % 5 === 0) this.relayAlarm();
    this.updateStructure();
    // Structural and territorial events invalidate maps before queens and brood respond.
    if (this.networkDirty) this.refreshNetworks();
    for (const c of this.colonies) {
      this.moveQueen(c);
      this.reproduce(c);
    }
    this.activity = clamp(this.population / 520);
    this.detail = clamp(
      this.colonies.reduce((sum, c) => sum + c.digging + c.repairs + c.defenders * 0.45, 0) / 90,
    );
    this.pan = clamp(
      (this.colonies[1].workers.length - this.colonies[0].workers.length) /
        Math.max(1, this.population),
      -1,
      1,
    );
    if (this.tick % 20 === 0) this.record();
    this.revision++;
  }

  private chooseJob(c: Colony, a: Worker): Job {
    if (c.foragers < c.workers.length * 0.24 && c.entry >= 0) return 'forage';
    const threat = c.fronts.length > 0;
    if (threat && c.defenders < Math.max(12, c.workers.length * 0.24) && this.random.next() < 0.65)
      return 'defend';
    if (
      c.repairSites.length &&
      c.maintainers < Math.min(c.workers.length * 0.15, 4 + c.repairSites.length * 2) &&
      this.random.next() < 0.62
    )
      return 'repair';
    const forage = c.entry >= 0 ? clamp(0.31 + (100 - c.food) * 0.002, 0.22, 0.62) : 0;
    const nurse = clamp((c.brood.length / Math.max(1, c.workers.length)) * 0.65, 0.12, 0.36);
    const roll = this.random.next() * 0.8 + a.bias * 0.2;
    if (roll < forage) return 'forage';
    if (roll < forage + nurse && c.queen.alive) return 'nurse';
    if (threat && roll < forage + nurse + 0.16) return 'defend';
    if (c.repairSites.length && roll > 0.83) return 'repair';
    return 'excavate';
  }

  private moveAlong(
    a: {
      node: number;
      target: number;
      edge: number;
      travel: number;
      x: number;
      y: number;
      angle: number;
    },
    speed: number,
    offset = 0,
  ) {
    const e = this.passages[a.edge],
      start = this.nodes[a.node],
      end = this.nodes[a.target];
    const d = Math.max(1, distance(start.x, start.y, end.x, end.y));
    const backwards = e.b === start.id;
    a.travel = Math.min(1, a.travel + (DT * speed) / d);
    const t = backwards ? 1 - a.travel : a.travel;
    const p = tunnelPoint(this.nodes[e.a], this.nodes[e.b], e, t);
    const ahead = tunnelPoint(
      this.nodes[e.a],
      this.nodes[e.b],
      e,
      clamp(t + (backwards ? -0.018 : 0.018)),
    );
    if (a.travel < 1)
      a.angle += angleDiff(Math.atan2(ahead.y - p.y, ahead.x - p.x), a.angle) * 0.55;
    a.x = p.x - Math.sin(a.angle) * offset * Math.sin(Math.PI * a.travel);
    a.y = p.y + Math.cos(a.angle) * offset * Math.sin(Math.PI * a.travel);
    if (a.travel >= 1) {
      a.node = a.target;
      a.target = -1;
      a.edge = -1;
      return true;
    }
    return false;
  }

  private reverse(a: { node: number; target: number; travel: number }) {
    [a.node, a.target] = [a.target, a.node];
    a.travel = 1 - a.travel;
  }

  private underground(c: Colony, a: Worker) {
    if (a.workSite >= 0 && this.passages[a.workSite].progress >= 1) {
      const e = this.passages[a.workSite];
      a.node = this.other(e, a.node);
      a.workSite = -1;
      a.x = this.nodes[a.node].x;
      a.y = this.nodes[a.node].y;
      a.soilLoad = this.random.next() < 0.22;
      a.wait = 0.05;
    }
    if (a.edge >= 0) {
      const e = this.passages[a.edge],
        end = this.nodes[a.target];
      // Anyone caught in a failing passage leaves via the nearer usable endpoint.
      if (
        (e.blocked || end.blocked || a.retreat > 0) &&
        a.travel < 0.49 &&
        !this.nodes[a.node].blocked
      )
        this.reverse(a);
      else if (end.blocked && !this.nodes[a.node].blocked) this.reverse(a);
      if (this.moveAlong(a, a.speed * (e.blocked ? 0.6 : 0.65 + e.condition * 0.35), a.offset))
        a.wait = this.random.range(0.04, 0.22);
      return;
    }
    const n = this.nodes[a.node];
    if (n.blocked) {
      const escape = n.links.find(
        (id) =>
          traversable(this.passages[id]) &&
          !this.nodes[this.other(this.passages[id], n.id)].blocked,
      );
      if (escape !== undefined && this.go(c, a, escape, true)) return;
      n.repair++;
      c.repairs++;
      a.job = 'repair';
      return;
    }
    if (a.retreat > 0 || (!this.friendly(n, c) && a.job !== 'defend')) {
      a.workSite = -1;
      if (this.route(c, a, c.queen.node)) return;
      const safe = n.links.find(
        (id) =>
          traversable(this.passages[id]) &&
          this.friendly(this.nodes[this.other(this.passages[id], n.id)], c),
      );
      if (safe !== undefined && this.go(c, a, safe, true)) return;
      a.job = 'defend'; // Isolated survivors defend rather than teleport home.
    }
    if (a.wait > 0) {
      a.wait -= DT;
      if (a.job === 'nurse' && a.broodId < 0 && n.chamber && this.friendly(n, c)) {
        c.careByNode[n.id]++;
        a.angle += DT * 0.9;
        a.x = n.x + Math.cos(a.angle + a.bias * 19) * (4 + a.bias * n.radius * 0.6);
        a.y = n.y + Math.sin(a.angle + a.bias * 19) * (3 + a.bias * n.radius * 0.43);
      } else if (a.job === 'defend') {
        a.angle += DT * 1.6;
        a.x = n.x + Math.cos(a.angle + a.bias * 12) * n.radius * (0.3 + a.bias * 0.55);
        a.y = n.y + Math.sin(a.angle + a.bias * 12) * n.radius * 0.61;
      }
      return;
    }
    if (a.carried > 0) {
      this.deliver(c, a, n);
      return;
    }
    if (a.soilLoad) {
      if (n.entrance) {
        a.soilLoad = false;
        a.reassign = 0;
      } else if (this.route(c, a, c.entry)) return;
      else a.soilLoad = false; // Drop the spoil locally if the shaft is cut off.
    }
    if (a.reassign <= 0 && a.broodId < 0 && a.workSite < 0) {
      a.job = this.chooseJob(c, a);
      a.reassign = this.random.range(4.5, 9.5);
    }
    if (a.job === 'forage') {
      if (n.entrance && c.reachable[n.id] && this.friendly(n, c)) {
        a.outside = true;
        a.y = SURFACE - 4;
        a.angle = -Math.PI / 2 + this.random.range(-1.3, 1.3);
      } else if (!this.route(c, a, c.entry)) {
        a.job = 'repair';
        a.reassign = 2;
      }
    } else if (a.job === 'nurse') this.nurse(c, a, n);
    else if (a.job === 'defend') this.defend(c, a, n);
    else if (a.job === 'repair') this.maintain(c, a, n);
    else this.excavate(c, a, n);
  }

  private deliver(c: Colony, a: Worker, n: Chamber) {
    if (
      n.chamber &&
      n.owner === c.id &&
      n.stock < STORE_CAPACITY &&
      (a.deliveryTarget === n.id || !c.stores.includes(a.deliveryTarget))
    ) {
      const amount = Math.min(a.carried, STORE_CAPACITY - n.stock);
      n.stock += amount;
      a.carried -= amount;
      c.collected += amount;
      this.updateFood(c);
      if (this.random.next() < 0.05) this.cue('food-contact', a.x, 0.22);
      if (a.carried <= 1e-6) {
        a.carried = 0;
        a.deliveryTarget = -1;
        a.reassign = 0;
        return;
      }
    }
    let target = this.nodes[a.deliveryTarget];
    if (
      !target ||
      target.owner !== c.id ||
      !c.reachable[target.id] ||
      target.blocked ||
      target.stock >= STORE_CAPACITY - 0.1
    ) {
      const stores = c.stores.filter((id) => this.nodes[id].stock < STORE_CAPACITY - 0.1);
      target = this.nodes[stores[Math.floor(a.bias * stores.length)] ?? -1];
      a.deliveryTarget = target?.id ?? -1;
    }
    if (target && this.route(c, a, target.id)) return;
    if (n.chamber && n.owner === c.id && n.stock < STORE_CAPACITY) {
      a.deliveryTarget = n.id;
      return;
    }
    // A disconnected carrier keeps its load; it may join a repair effort until supply returns.
    this.maintain(c, a, n);
  }

  private nurse(c: Colony, a: Worker, n: Chamber) {
    if (a.broodId >= 0) {
      const b = c.brood.find((item) => item.id === a.broodId);
      if (!b) {
        a.broodId = -1;
        return;
      }
      const dest = this.nodes[a.nurseryTarget];
      if (!dest || dest.blocked || !this.friendly(dest, c) || !c.reachable[dest.id])
        a.nurseryTarget = c.queen.node;
      if (n.id === a.nurseryTarget || !this.route(c, a, a.nurseryTarget)) {
        this.placeBrood(b, n);
        a.broodId = -1;
        a.wait = 0.4;
      }
      return;
    }
    const occupancy = new Uint16Array(MAX_NODES);
    for (const b of c.brood) if (b.carriedBy < 0) occupancy[b.node]++;
    if (occupancy[n.id] > 20 || (occupancy[n.id] > 0 && n.alarm > 0.23)) {
      const dest = this.nodes.find(
        (v) =>
          v.id !== n.id &&
          v.chamber &&
          v.active &&
          !v.blocked &&
          c.reachable[v.id] &&
          v.owner === c.id &&
          v.alarm < 0.15 &&
          occupancy[v.id] < 15,
      );
      const b = c.brood.find(
        (item) => item.node === n.id && item.carriedBy < 0 && (item.age < 18 || n.alarm > 0.23),
      );
      if (dest && b && this.random.next() < 0.42) {
        b.carriedBy = a.id;
        a.broodId = b.id;
        a.nurseryTarget = dest.id;
        this.route(c, a, dest.id);
        return;
      }
    }
    if (n.chamber && occupancy[n.id] > 0 && this.friendly(n, c)) {
      a.wait = this.random.range(0.5, 1.4);
      return;
    }
    const targets = this.nodes.filter(
      (v) =>
        v.active && !v.blocked && c.reachable[v.id] && this.friendly(v, c) && occupancy[v.id] > 0,
    );
    const target = targets[Math.floor(a.bias * targets.length)]?.id ?? c.queen.node;
    if (!this.route(c, a, target)) {
      a.wait = 0.4;
      if (!c.queen.alive) a.reassign = 0;
    }
  }

  private defend(c: Colony, a: Worker, n: Chamber) {
    const rival = n.presence[1 - c.id],
      own = n.presence[c.id];
    if (rival > 0 || n.owner !== c.id) {
      if (own < 32 || rival > 0) {
        a.wait = this.random.range(0.65, 1.8);
        return;
      }
    }
    const invasion = n.links.filter((id) => {
      const e = this.passages[id],
        target = this.nodes[this.other(e, n.id)];
      return (
        traversable(e) &&
        !target.blocked &&
        (target.owner === 1 - c.id || e.owner === 1 - c.id || target.alarm > 0.23)
      );
    });
    if (invasion.length) {
      const e = invasion[Math.floor(a.bias * invasion.length)];
      if (this.go(c, a, e, true)) return;
    }
    const front = c.fronts[Math.floor(a.bias * c.fronts.length)];
    if (front !== undefined && this.route(c, a, front, true)) return;
    // Once a front has moved, patrol neighboring passages or return to other work.
    const options = n.links.filter(
      (id) =>
        traversable(this.passages[id]) && !this.nodes[this.other(this.passages[id], n.id)].blocked,
    );
    if (options.length && this.random.next() < 0.2)
      this.go(c, a, options[this.random.integer(0, options.length)], true);
    else {
      a.wait = 0.35;
      if (!c.fronts.length) a.reassign = 0;
    }
  }

  private maintain(c: Colony, a: Worker, n: Chamber) {
    const local = c.repairSites.filter(
      (s) =>
        s.node === n.id &&
        (s.edge >= 0 ? this.passages[s.edge].condition : this.nodes[s.chamber].condition) < 0.88,
    );
    if (n.condition < 0.75 && this.friendly(n, c)) {
      n.repair++;
      c.repairs++;
      return;
    }
    const site = local.sort((a, b) => b.urgency - a.urgency)[0];
    if (site) {
      const place = site.edge >= 0 ? this.passages[site.edge] : this.nodes[site.chamber];
      if (place.repair < 5) {
        place.repair++;
        c.repairs++;
        a.angle +=
          angleDiff(
            Math.atan2(
              this.nodes[
                site.chamber >= 0 ? site.chamber : this.other(this.passages[site.edge], n.id)
              ].y - n.y,
              this.nodes[
                site.chamber >= 0 ? site.chamber : this.other(this.passages[site.edge], n.id)
              ].x - n.x,
            ),
            a.angle,
          ) * 0.45;
        return;
      }
    }
    const candidates = c.repairSites.filter(
      (s) => s.node !== n.id && this.pathMap(c, s.node)[n.id] >= 0,
    );
    const target = candidates.sort(
      (a, b) =>
        b.urgency -
        distance(n.x, n.y, this.nodes[b.node].x, this.nodes[b.node].y) * 0.002 -
        (a.urgency - distance(n.x, n.y, this.nodes[a.node].x, this.nodes[a.node].y) * 0.002),
    )[Math.min(3, Math.floor(a.bias * candidates.length))];
    if (target && this.route(c, a, target.node)) return;
    // Work on an adjacent blocked gallery even if the current supply map is isolated.
    const blocked = n.links.find(
      (id) =>
        this.passages[id].progress >= 1 &&
        this.passages[id].blocked &&
        this.friendly(this.passages[id], c),
    );
    if (blocked !== undefined) {
      this.passages[blocked].repair++;
      c.repairs++;
      return;
    }
    a.workSite = -1;
    a.reassign = 0;
    a.wait = 0.3;
  }

  private excavate(c: Colony, a: Worker, n: Chamber) {
    if (n.alarm > 0.35 && n.presence[1 - c.id] > 0) {
      a.workSite = -1;
      a.job = 'defend';
      a.reassign = 6;
      return;
    }
    const pending = n.links
      .map((id) => this.passages[id])
      .filter((e) => e.progress < 1 && e.a === n.id && e.builder === c.id);
    if (pending.length && c.food > 1) {
      const e = pending[Math.floor(a.bias * pending.length)];
      if (e.work < 13) {
        a.workSite = e.id;
        e.work++;
        c.digging++;
        const point = tunnelPoint(n, this.nodes[e.b], e, e.progress * 0.94);
        a.angle = Math.atan2(this.nodes[e.b].y - n.y, this.nodes[e.b].x - n.x);
        a.x = point.x - Math.sin(a.angle) * a.offset - Math.cos(a.angle) * (a.bias * 9);
        a.y = point.y + Math.cos(a.angle) * a.offset - Math.sin(a.angle) * (a.bias * 9);
        return;
      }
    }
    a.workSite = -1;
    if (n.condition < 0.45 && this.friendly(n, c)) {
      a.job = 'repair';
      a.reassign = 3;
      return;
    }
    const owned = this.nodes.filter((v) => v.owner === c.id).length;
    const demand = c.workers.length + c.brood.length * 0.7;
    const desired = Math.min(MAX_NODES / 2, 8 + demand * 0.21 + this.elapsed * 0.07);
    const underConstruction = this.passages.filter(
      (e) => e.builder === c.id && e.progress < 1,
    ).length;
    if (
      c.food > 5 &&
      underConstruction < 5 &&
      n.links.length < 4 &&
      !n.entrance &&
      owned < desired &&
      this.random.next() < (n.links.length <= 1 ? 0.07 : 0.018)
    ) {
      if (this.foundFront(c, n)) return;
    }
    const options = n.links.filter((id) => {
      const e = this.passages[id],
        next = this.nodes[this.other(e, n.id)];
      return traversable(e) && !next.blocked && this.friendly(e, c) && this.friendly(next, c);
    });
    const scores = options.map((id) => {
      const e = this.passages[id],
        next = this.nodes[this.other(e, n.id)];
      return (
        this.random.next() * 2 +
        (next.links.length <= 1 ? 0.85 : 0) +
        (next.y > n.y ? 0.28 : 0) -
        next.traffic * 0.035
      );
    });
    if (options.length && this.go(c, a, options[scores.indexOf(Math.max(...scores))])) return;
    if (n.links.some((id) => this.passages[id].blocked)) a.job = 'repair';
    else a.wait = 0.2;
  }

  private foundFront(c: Colony, parent: Chamber) {
    if (this.passages.length >= MAX_PASSAGES) return false;
    // A worker can smell a nearby foreign or abandoned gallery through a thin wall.
    // The connecting tunnel still requires the same excavation work as any other edge.
    const options = this.nodes
      .filter(
        (n) =>
          n.active &&
          !n.entrance &&
          n.id !== parent.id &&
          distance(n.x, n.y, parent.x, parent.y) < 147 &&
          distance(n.x, n.y, parent.x, parent.y) > 40 &&
          !parent.links.some((id) => this.other(this.passages[id], parent.id) === n.id),
      )
      .sort(
        (a, b) => distance(a.x, a.y, parent.x, parent.y) - distance(b.x, b.y, parent.x, parent.y),
      );
    for (const n of options) {
      if (n.owner === c.id && this.random.next() > 0.13) continue;
      if (this.clearRoute(parent, n, n.targetRadius, n.id)) {
        this.makePassage(c.id as Owner, parent, n, false);
        return true;
      }
    }
    if (this.nodes.length >= MAX_NODES) return false;
    // A disconnected colony can dig a new shaft if workers reach shallow soil.
    if (c.entry < 0 && parent.y < SURFACE + 128 && parent.y > SURFACE + 35) {
      const x = clamp(parent.x + this.random.range(-35, 35), 30, WIDTH - 30);
      const y = SURFACE - 2;
      if (this.clearRoute(parent, { x, y }, 8, -1)) {
        const node = this.makeNode(c.id as Owner, x, y, 8, -Math.PI / 2, false, true);
        this.makePassage(c.id as Owner, parent, node, false);
        return true;
      }
    }
    const depth = (parent.y - SURFACE) / (HEIGHT - SURFACE);
    for (let attempt = 0; attempt < 14; attempt++) {
      const heading =
        parent.links.length <= 1
          ? parent.heading + this.random.range(-0.9, 0.9)
          : parent.heading + (this.random.next() < 0.5 ? -1 : 1) * this.random.range(0.7, 2.4);
      const direction = heading + angleDiff(Math.PI / 2, heading) * (depth < 0.24 ? 0.21 : 0.06);
      const length = this.random.range(52, 85),
        x = parent.x + Math.cos(direction) * length,
        y = parent.y + Math.sin(direction) * length;
      const radius =
        this.random.next() < 0.4 ? this.random.range(24, 38) : this.random.range(10, 15);
      if (
        x < 32 + radius ||
        x > WIDTH - 32 - radius ||
        y < SURFACE + 40 ||
        y > HEIGHT - radius - 18
      )
        continue;
      if (!this.clearRoute(parent, { x, y }, radius, -1)) continue;
      const node = this.makeNode(c.id as Owner, x, y, radius, direction, false);
      this.makePassage(c.id as Owner, parent, node, false);
      return true;
    }
    return false;
  }

  private clearRoute(
    parent: Chamber,
    target: { x: number; y: number },
    radius: number,
    targetId: number,
  ) {
    for (const n of this.nodes) {
      if (n.id === parent.id || n.id === targetId) continue;
      if (
        distance(n.x, n.y, target.x, target.y) < radius + n.targetRadius + 9 ||
        segmentDistance(n.x, n.y, parent.x, parent.y, target.x, target.y) < n.targetRadius + 9
      )
        return false;
    }
    for (const e of this.passages) {
      if ([e.a, e.b].includes(parent.id) || [e.a, e.b].includes(targetId)) continue;
      const a = this.nodes[e.a],
        b = this.nodes[e.b];
      if (
        crosses(parent, target, a, b) ||
        segmentDistance(target.x, target.y, a.x, a.y, b.x, b.y) < radius + 12
      )
        return false;
    }
    return true;
  }

  private soilAt(x: number, y: number) {
    let wet = 0,
      compact = 0;
    for (const p of this.soil) {
      const influence = Math.max(0, 1 - distance(x, y, p.x, p.y) / p.radius) * p.strength;
      if (p.type === 'moisture') wet += influence;
      else compact += influence;
    }
    return { wet: clamp(wet, 0, 1.8), compact: clamp(compact, 0, 1.8) };
  }

  private growPassages() {
    for (const e of this.passages) {
      if (e.progress >= 1 || e.work === 0) continue;
      const a = this.nodes[e.a],
        b = this.nodes[e.b],
        p = tunnelPoint(a, b, e, e.progress);
      const { wet, compact } = this.soilAt(p.x, p.y);
      const softness = clamp(
        0.88 + Math.sin(p.x * 0.023 + p.y * 0.021) * 0.15 + wet * 0.7 - compact * 0.6,
        0.18,
        1.55,
      );
      e.progress = Math.min(1, e.progress + DT * Math.min(e.work, 13) * softness * 0.037);
      if (!b.active) b.radius = 1 + (b.targetRadius - 1) * clamp((e.progress - 0.35) / 0.65);
      this.architectureRevision++;
      if (e.progress >= 1) {
        const foreign = b.active && b.origin !== a.origin;
        b.active = true;
        b.radius = b.targetRadius;
        this.networkDirty = true;
        if (foreign) {
          this.breaches++;
          this.cue('alarm', b.x, 0.48);
        } else this.cue('growth', b.x, 0.3);
      }
    }
  }

  private measureOccupancy() {
    for (const n of this.nodes) {
      n.presence = [0, 0];
      n.guards = [0, 0];
    }
    for (const e of this.passages) {
      e.presence = [0, 0];
      e.guards = [0, 0];
    }
    for (const c of this.colonies) {
      for (const a of c.workers) {
        if (a.outside) continue;
        const place =
          a.edge >= 0
            ? this.passages[a.edge]
            : a.workSite >= 0
              ? this.passages[a.workSite]
              : this.nodes[a.node];
        place.presence[c.id]++;
        if (a.job === 'defend' && a.retreat <= 0) place.guards[c.id]++;
      }
    }
    for (const p of [...this.nodes, ...this.passages])
      p.traffic = p.traffic * 0.96 + Math.min(40, p.presence[0] + p.presence[1]) * 0.04;
  }

  private supplied(c: Colony, n: Chamber) {
    if (c.reachable[n.id] && !n.blocked) return true;
    return n.links.some((id) => {
      const e = this.passages[id];
      return traversable(e) && c.reachable[this.other(e, n.id)] && this.friendly(e, c);
    });
  }

  private updateTerritory() {
    for (const n of this.nodes)
      if (n.active) {
        this.claim(n, n.x, [
          this.supplied(this.colonies[0], n),
          this.supplied(this.colonies[1], n),
        ]);
      }
    for (const e of this.passages)
      if (e.progress >= 1) {
        const a = this.nodes[e.a],
          b = this.nodes[e.b];
        // Endpoint occupiers also exert a smaller pressure at the entrance of the passage.
        const support: [boolean, boolean] = [
          this.supplied(this.colonies[0], a) || this.supplied(this.colonies[0], b),
          this.supplied(this.colonies[1], a) || this.supplied(this.colonies[1], b),
        ];
        this.claim(e, (a.x + b.x) * 0.5, support, [
          Math.min(7, (a.presence[0] + b.presence[0]) * 0.18),
          Math.min(7, (a.presence[1] + b.presence[1]) * 0.18),
        ]);
      }
  }

  private relayAlarm() {
    // Simultaneous one-hop diffusion; blocked galleries do not relay the signal.
    const nodeAlarm = this.nodes.map((n) => n.alarm);
    const edgeAlarm = this.passages.map((e) => e.alarm);
    for (const e of this.passages) {
      if (!traversable(e)) continue;
      const a = this.nodes[e.a],
        b = this.nodes[e.b];
      if (a.blocked || b.blocked) continue;
      a.alarm = Math.max(a.alarm, edgeAlarm[e.id] * 0.48, nodeAlarm[b.id] * 0.37);
      b.alarm = Math.max(b.alarm, edgeAlarm[e.id] * 0.48, nodeAlarm[a.id] * 0.37);
      e.alarm = Math.max(e.alarm, Math.max(nodeAlarm[a.id], nodeAlarm[b.id]) * 0.54);
    }
  }

  private claim(t: Territory, x: number, supply: [boolean, boolean], near: Pair = [0, 0]) {
    const power = (id: number) => {
      const c = this.colonies[id];
      const support = (supply[id] ? 1 : 0.62) * (0.55 + 0.45 * clamp(c.food / 40));
      const defenders = t.guards[id] * 0.85;
      const home = t.owner === id ? 1.18 : 1;
      return (t.presence[id] + defenders + near[id]) * support * home;
    };
    const a = power(0),
      b = power(1),
      total = a + b;
    const prior = t.owner;
    const opposing = (a > 0.3 && b > 0.3) || (prior === 0 && b > 0.5) || (prior === 1 && a > 0.5);
    t.alarm = clamp(t.alarm + (opposing ? DT * 1.65 : -DT * 0.27));
    if (t.blocked) {
      t.idle += DT;
      if (t.idle > 30 && t.presence[0] + t.presence[1] === 0 && t.owner !== -1) {
        t.owner = -1;
        t.control = 0;
        this.networkDirty = true;
        this.architectureRevision++;
      }
      return;
    }
    if (total > 0.6) {
      const target = clamp(((b - a) / total) * 1.38, -1, 1);
      t.control = clamp(t.control + (target - t.control) * DT * 0.55, -1, 1);
      t.idle = 0;
    } else {
      t.idle += DT;
      if (prior === -1 || !supply[prior] || t.idle > 24)
        t.control *= 1 - DT * (t.idle > 35 ? 0.065 : 0.018);
    }
    // A sustained local majority claims the structure. In the middle it remains
    // contested rather than teleporting stocks or changing geometry.
    let next = prior;
    if (t.control < -0.56 && a > 0.6) next = 0;
    else if (t.control > 0.56 && b > 0.6) next = 1;
    else if (Math.abs(t.control) < 0.17 && t.idle > 30) next = -1;
    if (next !== prior) {
      const previous = t.lastOwner;
      t.owner = next;
      if (next !== -1) {
        if (previous !== -1 && previous !== next) {
          this.colonies[next].captures++;
          if ('stock' in t) this.colonies[next].seizedFood += (t as Chamber).stock;
          this.cue('alarm', x, 0.42);
        }
        t.lastOwner = next;
      }
      this.architectureRevision++;
      this.networkDirty = true;
    }
    if (opposing && this.tick % 32 === 0 && this.random.next() < 0.08)
      this.cue('rustle', x, 0.22 + Math.min(0.17, total * 0.007));
  }

  private updateStructure() {
    for (const n of this.nodes)
      if (n.active) {
        this.wear(n, n.x, n.y, n.chamber ? 1.16 : n.entrance ? 0.83 : 0.9);
      }
    for (const e of this.passages)
      if (e.progress >= 1) {
        const p = tunnelPoint(this.nodes[e.a], this.nodes[e.b], e, 0.5);
        this.wear(e, p.x, p.y, 1);
      }
  }

  private wear(t: Territory, x: number, y: number, multiplier: number) {
    const { wet, compact } = this.soilAt(x, y);
    const old = t.condition;
    // Hard maintenance setting: an unattended gallery can block in roughly a
    // minute; very wet walls and heavy traffic accelerate it. Repair takes labor.
    const fragility = 0.021 + 0.007 * Math.sin(x * 0.019 + y * 0.013 + t.phase);
    const stress =
      (fragility * multiplier +
        Math.min(0.017, t.traffic * 0.00064) +
        Math.max(0, wet - 0.25) * 0.012) *
      (1 - 0.37 * clamp(compact));
    const repair = Math.min(5, t.repair) * 0.038;
    t.condition = clamp(old + DT * (repair - (t.blocked ? 0.18 : 1) * stress));
    if (!t.blocked && t.condition <= 0.055) {
      t.blocked = true;
      this.collapses++;
      this.networkDirty = true;
      this.cue('pebble-impact', x, 0.43);
      this.architectureRevision++;
    } else if (t.blocked && t.condition >= 0.39) {
      t.blocked = false;
      this.reopened++;
      this.networkDirty = true;
      this.cue('growth', x, 0.3);
      this.architectureRevision++;
    }
    if (Math.floor(old * 18) !== Math.floor(t.condition * 18)) this.architectureRevision++;
  }

  private moveQueen(c: Colony) {
    const q = c.queen;
    if (!q.alive) return;
    if (q.edge >= 0) {
      const e = this.passages[q.edge];
      if (
        (e.blocked || this.nodes[q.target].blocked) &&
        !this.nodes[q.node].blocked &&
        q.travel < 0.65
      )
        this.reverse(q);
      if (this.moveAlong(q, 24 * (e.blocked ? 0.48 : 1))) this.networkDirty = true;
      return;
    }
    const n = this.nodes[q.node];
    const rival = n.presence[1 - c.id],
      own = n.presence[c.id];
    const threatened = n.blocked || n.owner === 1 - c.id || (n.alarm > 0.54 && rival > own * 0.75);
    if (threatened && q.destination < 0) {
      const candidates = this.nodes.filter(
        (k) =>
          k.id !== n.id &&
          k.active &&
          k.chamber &&
          !k.blocked &&
          k.owner === c.id &&
          k.alarm < 0.22 &&
          k.condition > 0.35 &&
          this.pathMap(c, k.id)[n.id] >= 0,
      );
      const rivalQueen = this.colonies[1 - c.id].queen;
      const score = (k: Chamber) =>
        distance(k.x, k.y, rivalQueen.x, rivalQueen.y) * 0.28 -
        distance(k.x, k.y, n.x, n.y) * 0.1 +
        k.condition * 90 +
        k.stock * 0.25;
      candidates.sort((a, b) => score(b) - score(a));
      q.destination = candidates[0]?.id ?? -1;
    }
    if (q.destination >= 0) {
      const destination = this.nodes[q.destination];
      if (destination.blocked || destination.owner !== c.id || destination.alarm > 0.5)
        q.destination = -1;
      else if (q.node === q.destination) {
        q.destination = -1;
        q.relocations++;
        q.exposure = 0;
        this.networkDirty = true;
        this.cue('migration', q.x, 0.4);
      } else {
        const ei = this.pathMap(c, q.destination)[q.node],
          e = this.passages[ei];
        if (e && traversable(e) && !this.nodes[this.other(e, q.node)].blocked) {
          q.edge = e.id;
          q.target = this.other(e, q.node);
          q.travel = 0;
          return;
        }
        q.destination = -1;
      }
    }
    const danger = threatened
      ? n.blocked
        ? 0.7
        : Math.max(0.5, rival / Math.max(1, own + rival))
      : 0;
    const deprivation = (c.food < 0.45 ? 0.27 : 0) + (c.workers.length === 0 ? 0.32 : 0);
    q.exposure = Math.max(
      0,
      q.exposure + DT * (danger + deprivation > 0 ? danger + deprivation : -0.65),
    );
    if (q.exposure > 10) {
      q.alive = false;
      q.destination = -1;
      this.cue('hush', q.x, 0.42);
      this.networkDirty = true;
    }
  }

  private reproduce(c: Colony) {
    const q = c.queen;
    const support = clamp(c.food / 95);
    const safe =
      q.alive &&
      q.edge < 0 &&
      q.destination < 0 &&
      !this.nodes[q.node].blocked &&
      this.nodes[q.node].owner === c.id;
    c.eggClock +=
      DT * support * (safe && c.workers.length > 0 ? 1 : 0) * (1.7 + c.workers.length * 0.007);
    if (
      safe &&
      c.eggClock >= 1 &&
      c.brood.length < 96 &&
      c.food > 8 &&
      c.workers.length < MAX_WORKERS
    ) {
      c.eggClock -= 1;
      this.consume(c, 0.6);
      this.lay(c);
    } else c.eggClock = Math.min(c.eggClock, 1);
    const counts = new Uint16Array(MAX_NODES);
    for (const b of c.brood) if (b.carriedBy < 0) counts[b.node]++;
    for (let i = c.brood.length - 1; i >= 0; i--) {
      const b = c.brood[i],
        n = this.nodes[b.node];
      b.age += DT;
      if (b.carriedBy < 0) {
        const hostile = n.blocked || n.owner === 1 - c.id;
        b.exposure = hostile ? b.exposure + DT : Math.max(0, b.exposure - DT * 0.5);
        if (!hostile && c.reachable[b.node])
          b.care +=
            DT * clamp((c.careByNode[b.node] * 8) / Math.max(3, counts[b.node]), 0, 1.4) * support;
      }
      if (
        b.age >= 24 &&
        b.care >= 13 &&
        b.carriedBy < 0 &&
        c.workers.length < MAX_WORKERS &&
        !n.blocked &&
        n.owner === c.id &&
        c.reachable[b.node]
      ) {
        this.newWorker(c, n, 'nurse', 0);
        c.brood.splice(i, 1);
        c.births++;
        if (c.births % 5 === 1) this.cue('division', b.x, 0.28);
      } else if (b.age > 65 || b.exposure > 12) {
        c.brood.splice(i, 1);
        c.lostBrood++;
      }
    }
  }

  private trailIndex(x: number, y: number) {
    return (
      Math.floor(clamp((y / SURFACE) * NY, 0, NY - 1)) * NX +
      Math.floor(clamp((x / WIDTH) * NX, 0, NX - 1))
    );
  }

  private surfaceMove(c: Colony, a: Worker) {
    const root = this.nodes[c.entry >= 0 ? c.entry : c.root];
    let heading = a.angle + this.random.range(-0.35, 0.35);
    if (a.carried > 0) {
      heading = Math.atan2(root.y - a.y, root.x - a.x);
      const index = this.trailIndex(a.x, a.y);
      c.trail[index] = Math.min(5, c.trail[index] + 0.24);
      if (distance(a.x, a.y, root.x, root.y) < 12) {
        if (!root.blocked && this.friendly(root, c)) {
          a.outside = false;
          a.node = root.id;
          a.x = root.x;
          a.y = root.y;
          a.wait = 0;
          a.deliveryTarget = -1;
          return;
        }
        // An obstructed entrance cannot be used; workers remain on the surface.
        heading = a.angle + 0.7 + a.bias;
      }
    } else {
      let best: FoodPatch | undefined,
        bestScore = 0;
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
