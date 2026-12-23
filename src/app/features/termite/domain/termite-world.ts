import { clamp, LivingWorld } from '../../../shared/simulation/living-world';
import type { WorldMetric } from '../../../shared/world-experience/world-protocol';

export const COLS = 60;
export const ROWS = 36;
export const CELL = 20;
const SURFACE = 8;
const SIZE = COLS * ROWS;

interface Worker {
  cell: number;
  previous: number;
  carrying: boolean;
  ready: number;
}

/** Local excavation and pellet deposition; all material is accounted for. */
export class TermiteWorld extends LivingWorld {
  readonly soil = new Uint8Array(SIZE);
  readonly trail = new Float32Array(SIZE);
  readonly moisture = new Float32Array(SIZE);
  readonly air = new Float32Array(SIZE);
  readonly workers: Worker[] = [];
  excavations = 0;
  deposits = 0;
  erosion = 0;
  activity = 0;
  private nextUpdate = 0;
  private readonly nextAir = new Float32Array(SIZE);

  constructor(seed: number) {
    super(seed);
    for (let i = 0; i < SIZE; i++) {
      const row = Math.floor(i / COLS);
      this.soil[i] = row >= SURFACE ? 1 : 0;
      this.moisture[i] = 0.35;
      this.air[i] = row < SURFACE ? 1 : 0;
    }
    const nest = SURFACE * COLS + 30;
    for (let i = 0; i < 36; i++) {
      this.workers.push({ cell: nest - COLS, previous: -1, carrying: false, ready: i * 0.025 });
    }
  }

  neighbors(cell: number): number[] {
    const x = cell % COLS;
    const y = Math.floor(cell / COLS);
    const result: number[] = [];
    if (x > 1) result.push(cell - 1);
    if (x < COLS - 2) result.push(cell + 1);
    if (y > 2) result.push(cell - COLS);
    if (y < ROWS - 2) result.push(cell + COLS);
    return result;
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (!this.field(kind, x, y, ['mist', 'warmth', 'material', 'breeze'], dx, dy)) return;
    this.cue(kind === 'mist' ? 'rain' : kind === 'material' ? 'scatter' : 'flow', 0.4, x);
  }

  step(dt: number): void {
    if (!this.advance(dt)) return;
    if (this.time < this.nextUpdate) return;
    this.nextUpdate = this.time + 0.12;
    this.updateEnvironment();
    let actions = 0;
    for (const worker of this.workers) {
      if (worker.ready > this.time) continue;
      worker.ready = this.time + this.random.range(0.18, 0.42);
      const options = this.neighbors(worker.cell);
      const row = Math.floor(worker.cell / COLS);
      let best = -Infinity;
      let target = worker.cell;
      for (const cell of options) {
        const solid = this.soil[cell] === 1;
        const y = Math.floor(cell / COLS);
        if (worker.carrying && solid) continue;
        const supportedDeposit =
          worker.carrying &&
          !solid &&
          y < SURFACE &&
          this.soil[cell + COLS] === 1 &&
          !this.workers.some((other) => other !== worker && other.cell === cell);
        const score =
          this.random.next() * 1.4 +
          (cell === worker.previous ? -0.75 : 0) +
          this.trail[cell] * 0.4 +
          (worker.carrying ? (row - y) * 0.7 : (y - row) * 0.23) +
          (supportedDeposit ? 4 : 0) +
          (!worker.carrying && solid ? 0.2 + this.moisture[cell] * 0.4 : 0);
        if (score > best) {
          best = score;
          target = cell;
        }
      }
      if (target === worker.cell) continue;
      const x = ((target % COLS) + 0.5) * CELL;
      const y = (Math.floor(target / COLS) + 0.5) * CELL;
      if (this.soil[target]) {
        this.soil[target] = 0;
        worker.carrying = true;
        this.excavations++;
        actions++;
        this.cue('rustle', 0.24, x, { depth: 1 - y / this.height });
      } else if (worker.carrying && Math.floor(target / COLS) < SURFACE) {
        const supported = this.soil[target + COLS] === 1;
        const occupied = this.workers.some((other) => other.cell === target);
        const supply = this.fieldAt('material', x, y);
        if (supported && !occupied && this.random.next() < 0.28 + clamp(supply) * 0.5) {
          this.soil[target] = 1;
          worker.carrying = false;
          this.deposits++;
          actions++;
          this.cue('tack', 0.3, x);
          continue;
        }
      }
      worker.previous = worker.cell;
      worker.cell = target;
      this.trail[target] = clamp(this.trail[target] + 0.16);
    }
    this.activity = this.activity * 0.85 + actions * 0.15;
    this.sample(this.excavations, this.deposits);
  }

  private updateEnvironment(): void {
    for (let i = 0; i < SIZE; i++) {
      const row = Math.floor(i / COLS);
      const x = ((i % COLS) + 0.5) * CELL;
      const y = (row + 0.5) * CELL;
      this.trail[i] *= 0.985;
      const wet = clamp(this.fieldAt('mist', x, y));
      const heat = clamp(this.fieldAt('warmth', x, y));
      this.moisture[i] += (clamp(0.35 + wet * 0.6 - heat * 0.3) - this.moisture[i]) * 0.04;
      if (this.soil[i]) {
        this.nextAir[i] = 0;
      } else if (row < SURFACE) {
        this.nextAir[i] = 1;
      } else {
        const adjacent = this.neighbors(i).filter((cell) => !this.soil[cell]);
        const average =
          adjacent.reduce((sum, cell) => sum + this.air[cell], 0) / Math.max(1, adjacent.length);
        const breeze = clamp(this.fieldAt('breeze', x, y));
        this.nextAir[i] = clamp(
          this.air[i] + (average - this.air[i]) * (0.18 + breeze * 0.2) - 0.002,
        );
      }
    }
    this.air.set(this.nextAir);
    // Saturated exposed pellets can slump into a vacant cell below.
    for (let i = 0; i < SURFACE * COLS; i++) {
      if (!this.soil[i] || this.moisture[i] < 0.72 || this.soil[i + COLS]) continue;
      if (this.workers.some((worker) => worker.cell === i + COLS)) continue;
      if (this.random.next() < 0.015) {
        this.soil[i] = 0;
        this.soil[i + COLS] = 1;
        this.erosion++;
      }
    }
  }

  metrics(): readonly WorldMetric[] {
    return [
      {
        label: 'EXCAVATED CELLS',
        value: String(this.excavations),
        note: 'Soil removed by workers',
        tone: 'gold',
      },
      {
        label: 'DEPOSITED PELLETS',
        value: String(this.deposits),
        note: 'Material placed above ground',
        tone: 'mint',
      },
      {
        label: 'WORKERS',
        value: String(this.workers.length),
        note: 'Autonomous local decisions',
        tone: 'blue',
      },
      {
        label: 'EROSION',
        value: String(this.erosion),
        note: 'Saturated pellets that slumped',
        tone: 'coral',
      },
    ];
  }
}
