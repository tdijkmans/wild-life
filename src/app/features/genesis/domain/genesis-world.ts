import { SeededRandom } from '../../../shared/simulation/seeded-random';
import type {
  InteractiveWorld,
  WorldAudioCue,
  WorldHistoryPoint,
  WorldMetric,
} from '../../../shared/world-experience/world-protocol';

export const GENESIS_WIDTH = 1200;
export const GENESIS_HEIGHT = 720;
export const GENESIS_COLUMNS = 192;
export const GENESIS_ROWS = 116;
export const GENESIS_CELLS = 6400;
const SIZE = GENESIS_COLUMNS * GENESIS_ROWS;
const DT = 1 / 20;
const SX = GENESIS_COLUMNS / GENESIS_WIDTH;
const SY = GENESIS_ROWS / GENESIS_HEIGHT;
const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));

/** Bilinear, wall-clamped field sampling. Chemical transport and motion share these coordinates. */
function sample(field: Float32Array, x: number, y: number): number {
  const gx = clamp(x * SX - 0.5, 0, GENESIS_COLUMNS - 1.001);
  const gy = clamp(y * SY - 0.5, 0, GENESIS_ROWS - 1.001);
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const k = iy * GENESIS_COLUMNS + ix;
  const u = gx - ix;
  const v = gy - iy;
  return interpolate(field, k, u, v);
}

function interpolate(field: Float32Array, k: number, u: number, v: number): number {
  return (
    (field[k] * (1 - u) + field[k + 1] * u) * (1 - v) +
    (field[k + GENESIS_COLUMNS] * (1 - u) + field[k + GENESIS_COLUMNS + 1] * u) * v
  );
}

/**
 * An agent/field abstraction of aggregative multicellularity. Hungry cells
 * relay an excitable chemical signal, move up its gradient, and weakly adhere
 * to nearby cells; crowding pushes them apart. No target positions or group
 * membership are prescribed. This is not a calibrated Dictyostelium solver.
 */
export class GenesisWorld implements InteractiveWorld {
  readonly width = GENESIS_WIDTH;
  readonly height = GENESIS_HEIGHT;
  readonly x = new Float32Array(GENESIS_CELLS);
  readonly y = new Float32Array(GENESIS_CELLS);
  readonly vx = new Float32Array(GENESIS_CELLS);
  readonly vy = new Float32Array(GENESIS_CELLS);
  readonly hunger = new Float32Array(GENESIS_CELLS);
  readonly activation = new Float32Array(GENESIS_CELLS);
  readonly adhesion = new Float32Array(GENESIS_CELLS);
  readonly signal = new Float32Array(SIZE);
  readonly recovery = new Float32Array(SIZE);
  readonly density = new Float32Array(SIZE);
  readonly trail = new Float32Array(SIZE);
  readonly food = new Float32Array(SIZE);
  readonly inhibitor = new Float32Array(SIZE);
  readonly currentX = new Float32Array(SIZE);
  readonly currentY = new Float32Array(SIZE);
  readonly history: WorldHistoryPoint[] = [];
  readonly audioCues: WorldAudioCue[] = [];
  private readonly random: SeededRandom;
  private readonly rawDensity = new Float32Array(SIZE);
  private readonly relay = new Float32Array(SIZE);
  private readonly velocityX = new Float32Array(SIZE);
  private readonly velocityY = new Float32Array(SIZE);
  private readonly nextSignal = new Float32Array(SIZE);
  private readonly nextRecovery = new Float32Array(SIZE);
  private readonly nextFood = new Float32Array(SIZE);
  private readonly nextTrail = new Float32Array(SIZE);
  private readonly foodSupply = new Float32Array(SIZE);
  private readonly pacemakers: number[] = [];
  private readonly clock = new Float32Array(GENESIS_CELLS);
  private readonly visited = new Uint8Array(SIZE);
  private readonly stack = new Int32Array(SIZE);
  private accumulated = 0;
  private tick = 0;
  private cueId = 0;
  private attached = 0;
  private collectives = 0;
  private largest = 0;
  private active = 0;
  private motion = 0;
  activity = 0;
  detail = 0;
  pan = 0;
  revision = 0;

  constructor(readonly seed: number) {
    this.random = new SeededRandom(seed);
    // Seeded patchiness gives cells different local metabolic conditions, not
    // destinations or prescribed future aggregates.
    const patches = Array.from({ length: 10 }, () => ({
      x: this.random.range(0, GENESIS_COLUMNS),
      y: this.random.range(0, GENESIS_ROWS),
      r: this.random.range(9, 27),
      strength: this.random.range(0.16, 0.7),
    }));
    for (let j = 0; j < GENESIS_ROWS; j++) {
      for (let i = 0; i < GENESIS_COLUMNS; i++) {
        const k = j * GENESIS_COLUMNS + i;
        let food = 0.06;
        for (const p of patches) {
          food += p.strength * Math.exp(-((i - p.x) ** 2 + (j - p.y) ** 2) / (p.r * p.r));
        }
        this.food[k] = clamp(food, 0.04, 0.9);
        this.foodSupply[k] = this.food[k] * 0.55 + 0.04;
        this.recovery[k] = 0.025 + 0.08 * this.food[k];
      }
    }
    const colonies = Array.from({ length: 10 }, () => ({
      x: this.random.range(90, this.width - 90),
      y: this.random.range(70, this.height - 70),
      radius: this.random.range(70, 125),
    }));
    for (let i = 0; i < GENESIS_CELLS; i++) {
      // A patchy initial culture still consists of independent agents. Its
      // migration and aggregate shapes are entirely determined by local rules.
      if (i % 5 === 0) {
        const p = colonies[this.random.integer(0, colonies.length)];
        const radius = Math.sqrt(this.random.next()) * p.radius;
        const angle = this.random.range(0, Math.PI * 2);
        this.x[i] = clamp(p.x + Math.cos(angle) * radius, 6, this.width - 6);
        this.y[i] = clamp(p.y + Math.sin(angle) * radius, 6, this.height - 6);
      } else {
        this.x[i] = this.random.range(6, this.width - 6);
        this.y[i] = this.random.range(6, this.height - 6);
      }
      this.vx[i] = this.random.range(-12, 12);
      this.vy[i] = this.random.range(-12, 12);
      this.hunger[i] = this.random.range(0.45, 0.94);
      this.clock[i] = this.random.range(0, 4);
      // A rare, randomly sampled subset has a lower spontaneous firing
      // threshold. The cells move and can become satiated like all others.
      if (i % 353 === 0) this.pacemakers.push(i);
    }
    this.deposit();
    for (const id of this.pacemakers) {
      this.addSignal(this.x[id], this.y[id], 27, 0.98);
    }
    // A short, fixed warm-up exposes an already evolving field on opening.
    // These are normal local updates, not a pre-drawn starting image.
    for (let i = 0; i < 80; i++) this.evolve();
    this.audioCues.length = 0;
    this.sampleGroups();
  }

  get time(): number {
    return this.tick * DT;
  }

  step(dtSeconds: number): void {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0 || dtSeconds > 0.25) return;
    this.accumulated += dtSeconds;
    while (this.accumulated + 1e-9 >= DT) {
      this.accumulated -= DT;
      this.evolve();
      if (this.tick % 20 === 0) this.sampleGroups();
    }
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (
      ![x, y, dx, dy].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      x > this.width ||
      y > this.height ||
      !['nutrients', 'signal', 'inhibit', 'current'].includes(kind)
    )
      return;
    if (kind === 'signal') {
      this.addSignal(x, y, 42, 0.95);
    } else {
      this.brush(x, y, kind === 'current' ? 85 : 72, (k, weight) => {
        if (kind === 'nutrients') {
          this.food[k] = clamp(this.food[k] + 0.38 * weight);
          this.foodSupply[k] = clamp(this.foodSupply[k] + 0.07 * weight);
        } else if (kind === 'inhibit') {
          this.inhibitor[k] = clamp(this.inhibitor[k] + 0.75 * weight);
          this.signal[k] *= 1 - 0.7 * weight;
          this.recovery[k] = Math.max(this.recovery[k], weight * 0.8);
        } else {
          this.currentX[k] = clamp(this.currentX[k] + weight * clamp(dx * 2.8, -65, 65), -75, 75);
          this.currentY[k] = clamp(this.currentY[k] + weight * clamp(dy * 2.8, -65, 65), -75, 75);
        }
      });
    }
    const cue: WorldAudioCue['kind'] =
      kind === 'signal'
        ? 'pulse'
        : kind === 'nutrients'
          ? 'dose'
          : kind === 'inhibit'
            ? 'hush'
            : 'flow';
    this.emitCue(cue, 0.42, (x / this.width) * 2 - 1);
    this.revision++;
  }

  private emitCue(kind: WorldAudioCue['kind'], strength: number, pan: number): void {
    this.audioCues.push({
      id: ++this.cueId,
      kind,
      strength: clamp(strength),
      pan: clamp(pan, -1, 1),
    });
    if (this.audioCues.length > 24) this.audioCues.shift();
  }

  private brush(
    x: number,
    y: number,
    radius: number,
    fn: (index: number, weight: number) => void,
  ): void {
    for (
      let j = Math.max(0, Math.floor((y - radius) * SY));
      j <= Math.min(GENESIS_ROWS - 1, Math.ceil((y + radius) * SY));
      j++
    ) {
      for (
        let i = Math.max(0, Math.floor((x - radius) * SX));
        i <= Math.min(GENESIS_COLUMNS - 1, Math.ceil((x + radius) * SX));
        i++
      ) {
        const dist = Math.hypot((i + 0.5) / SX - x, (j + 0.5) / SY - y) / radius;
        if (dist < 1) fn(j * GENESIS_COLUMNS + i, (1 - dist * dist) ** 2);
      }
    }
  }

  private addSignal(x: number, y: number, radius: number, strength: number): void {
    this.brush(x, y, radius, (k, weight) => {
      this.signal[k] = Math.max(this.signal[k], strength * weight * (1 - this.inhibitor[k]));
    });
  }

  private deposit(): void {
    this.rawDensity.fill(0);
    this.relay.fill(0);
    this.velocityX.fill(0);
    this.velocityY.fill(0);
    // Cloud-in-cell splat: smooth pressures avoid grid-aligned forces.
    for (let i = 0; i < GENESIS_CELLS; i++) {
      const gx = clamp(this.x[i] * SX - 0.5, 0, GENESIS_COLUMNS - 1.001);
      const gy = clamp(this.y[i] * SY - 0.5, 0, GENESIS_ROWS - 1.001);
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const k = iy * GENESIS_COLUMNS + ix;
      const a = gx - ix;
      const b = gy - iy;
      this.splat(k, (1 - a) * (1 - b), i);
      this.splat(k + 1, a * (1 - b), i);
      this.splat(k + GENESIS_COLUMNS, (1 - a) * b, i);
      this.splat(k + GENESIS_COLUMNS + 1, a * b, i);
    }
    for (let j = 0; j < GENESIS_ROWS; j++) {
      for (let i = 0; i < GENESIS_COLUMNS; i++) {
        const k = j * GENESIS_COLUMNS + i;
        const l = i ? k - 1 : k;
        const r = i < GENESIS_COLUMNS - 1 ? k + 1 : k;
        const t = j ? k - GENESIS_COLUMNS : k;
        const b = j < GENESIS_ROWS - 1 ? k + GENESIS_COLUMNS : k;
        this.density[k] =
          this.rawDensity[k] * 0.4 +
          (this.rawDensity[l] + this.rawDensity[r] + this.rawDensity[t] + this.rawDensity[b]) *
            0.15;
      }
    }
  }

  private splat(k: number, weight: number, cell: number): void {
    this.rawDensity[k] += weight;
    this.relay[k] += weight * this.hunger[cell];
    this.velocityX[k] += weight * this.vx[cell];
    this.velocityY[k] += weight * this.vy[cell];
  }

  private evolve(): void {
    this.tick++;
    for (const id of this.pacemakers) {
      this.clock[id] -= DT;
      if (this.clock[id] > 0) continue;
      this.clock[id] = this.random.range(2.5, 5.2);
      const u = sample(this.signal, this.x[id], this.y[id]);
      const v = sample(this.recovery, this.x[id], this.y[id]);
      if (this.hunger[id] > 0.56 && u < 0.16 && v < 0.25)
        this.addSignal(this.x[id], this.y[id], 25, 0.96);
    }

    // Bounded activator/recovery reaction-diffusion, modulated by local
    // starvation and inhibition. Delayed recovery prevents immediate re-firing
    // and makes collisions and broken wavefronts interact naturally.
    let excited = 0;
    let weightedX = 0;
    let waveMass = 0;
    for (let j = 0; j < GENESIS_ROWS; j++) {
      for (let i = 0; i < GENESIS_COLUMNS; i++) {
        const k = j * GENESIS_COLUMNS + i;
        const l = i ? k - 1 : k;
        const r = i < GENESIS_COLUMNS - 1 ? k + 1 : k;
        const t = j ? k - GENESIS_COLUMNS : k;
        const b = j < GENESIS_ROWS - 1 ? k + GENESIS_COLUMNS : k;
        const a = this.signal[k];
        const v = this.recovery[k];
        const food = this.food[k];
        const relay = clamp(
          (this.relay[k] * 0.4 +
            (this.relay[l] + this.relay[r] + this.relay[t] + this.relay[b]) * 0.15) *
            4.2,
          0.04,
          1,
        );
        const threshold = (v + 0.065 + 0.09 * food + 0.52 * this.inhibitor[k]) / 0.86;
        const lap = this.signal[l] + this.signal[r] + this.signal[t] + this.signal[b] - 4 * a;
        const react = a * (1 - a) * (a - threshold) * (0.32 + relay * 1.15);
        const next = clamp(a + 0.19 * lap + react - a * (0.004 + this.inhibitor[k] * 0.17));
        this.nextSignal[k] = next;
        this.nextRecovery[k] = clamp(v + 0.025 * (a - v));
        const lapFood = this.food[l] + this.food[r] + this.food[t] + this.food[b] - 4 * food;
        this.nextFood[k] = clamp(
          food +
            0.035 * lapFood +
            0.0025 * (this.foodSupply[k] - food) -
            0.0028 * this.rawDensity[k] * food,
        );
        // Longer-lived attractant accumulates where hungry cells migrate.
        // Diffusion and decay prevent any permanent route or global target.
        const trail = this.trail[k];
        const lapTrail = this.trail[l] + this.trail[r] + this.trail[t] + this.trail[b] - 4 * trail;
        this.nextTrail[k] = clamp(
          trail + 0.057 * lapTrail + 0.035 * (clamp(this.relay[k] * 0.87) - trail) - 0.003 * trail,
        );
        this.inhibitor[k] *= 0.992;
        this.currentX[k] *= 0.966;
        this.currentY[k] *= 0.966;
        if (next > 0.35 && a <= 0.35) {
          excited++;
          const energy = next - a;
          weightedX += i * energy;
          waveMass += energy;
        }
      }
    }
    this.signal.set(this.nextSignal);
    this.recovery.set(this.nextRecovery);
    this.food.set(this.nextFood);
    this.trail.set(this.nextTrail);

    let attached = 0;
    let movement = 0;
    let active = 0;
    const hx = 1 / SX;
    const hy = 1 / SY;
    for (let i = 0; i < GENESIS_CELLS; i++) {
      const x = this.x[i],
        y = this.y[i];
      // All fields share one bilinear stencil. For interior cells the
      // centered gradients reuse its fractions at adjacent grid sites.
      const gx = clamp(x * SX - 0.5, 0, GENESIS_COLUMNS - 1.001);
      const gy = clamp(y * SY - 0.5, 0, GENESIS_ROWS - 1.001);
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const base = iy * GENESIS_COLUMNS + ix;
      const a = gx - ix;
      const b = gy - iy;
      const u = interpolate(this.signal, base, a, b);
      const v = interpolate(this.recovery, base, a, b);
      const food = interpolate(this.food, base, a, b);
      const dense = interpolate(this.density, base, a, b);
      this.hunger[i] = clamp(this.hunger[i] + DT * (0.053 * (1 - food) - 0.31 * food));
      const hungry = clamp((this.hunger[i] - 0.34) * 1.8);
      // Cells respond principally to rising fronts; refractory cells do not
      // get dragged backwards by the receding wave.
      const sensitivity = hungry * clamp((0.58 - v) * 2.1);
      const innerX = ix > 0 && ix < GENESIS_COLUMNS - 2;
      const innerY = iy > 0 && iy < GENESIS_ROWS - 2;
      const sx = innerX
        ? interpolate(this.signal, base + 1, a, b) - interpolate(this.signal, base - 1, a, b)
        : sample(this.signal, x + hx, y) - sample(this.signal, x - hx, y);
      const sy = innerY
        ? interpolate(this.signal, base + GENESIS_COLUMNS, a, b) -
          interpolate(this.signal, base - GENESIS_COLUMNS, a, b)
        : sample(this.signal, x, y + hy) - sample(this.signal, x, y - hy);
      const fx = innerX
        ? interpolate(this.food, base + 1, a, b) - interpolate(this.food, base - 1, a, b)
        : sample(this.food, x + hx, y) - sample(this.food, x - hx, y);
      const fy = innerY
        ? interpolate(this.food, base + GENESIS_COLUMNS, a, b) -
          interpolate(this.food, base - GENESIS_COLUMNS, a, b)
        : sample(this.food, x, y + hy) - sample(this.food, x, y - hy);
      const dx = innerX
        ? interpolate(this.density, base + 1, a, b) - interpolate(this.density, base - 1, a, b)
        : sample(this.density, x + hx, y) - sample(this.density, x - hx, y);
      const dy = innerY
        ? interpolate(this.density, base + GENESIS_COLUMNS, a, b) -
          interpolate(this.density, base - GENESIS_COLUMNS, a, b)
        : sample(this.density, x, y + hy) - sample(this.density, x, y - hy);
      const tx = innerX
        ? interpolate(this.trail, base + 1, a, b) - interpolate(this.trail, base - 1, a, b)
        : sample(this.trail, x + hx, y) - sample(this.trail, x - hx, y);
      const ty = innerY
        ? interpolate(this.trail, base + GENESIS_COLUMNS, a, b) -
          interpolate(this.trail, base - GENESIS_COLUMNS, a, b)
        : sample(this.trail, x, y + hy) - sample(this.trail, x, y - hy);
      const contact = hungry * clamp((dense - 0.3) * 1.4);
      this.adhesion[i] += (contact - this.adhesion[i]) * 0.12;
      this.activation[i] += (u - this.activation[i]) * 0.3;
      // Weak density attraction becomes pressure in a crowded aggregate.
      const cohesion = 31 * hungry * (1.12 - dense) - 9 * (1 - hungry) * dense;
      const k =
        Math.min(GENESIS_ROWS - 1, Math.floor(y * SY)) * GENESIS_COLUMNS +
        Math.min(GENESIS_COLUMNS - 1, Math.floor(x * SX));
      const localMass = Math.max(0.15, this.rawDensity[k]);
      const alignment = this.adhesion[i] * 0.22;
      const flowX = this.currentX[k];
      const flowY = this.currentY[k];
      const agitation = 10 * (1 - this.adhesion[i] * 0.74);
      let vx =
        this.vx[i] * (0.87 - alignment) +
        (alignment * this.velocityX[k]) / localMass +
        sx * sensitivity * 15 +
        tx * hungry * 34 * (1 - this.adhesion[i] * 0.65) +
        fx * (1 - hungry) * 14 +
        dx * cohesion * 0.28 +
        this.random.range(-agitation, agitation) +
        flowX * 0.09;
      let vy =
        this.vy[i] * (0.87 - alignment) +
        (alignment * this.velocityY[k]) / localMass +
        sy * sensitivity * 15 +
        ty * hungry * 34 * (1 - this.adhesion[i] * 0.65) +
        fy * (1 - hungry) * 14 +
        dy * cohesion * 0.28 +
        this.random.range(-agitation, agitation) +
        flowY * 0.09;
      const speed = Math.hypot(vx, vy);
      if (speed > 52) {
        vx *= 52 / speed;
        vy *= 52 / speed;
      }
      const nx = x + vx * DT;
      const ny = y + vy * DT;
      this.x[i] = clamp(nx, 2, this.width - 2);
      this.y[i] = clamp(ny, 2, this.height - 2);
      this.vx[i] = nx !== this.x[i] && (nx < 2 || nx > this.width - 2) ? -vx * 0.55 : vx;
      this.vy[i] = ny !== this.y[i] && (ny < 2 || ny > this.height - 2) ? -vy * 0.55 : vy;
      if (this.adhesion[i] > 0.38) attached++;
      if (u > 0.35) active++;
      movement += Math.min(speed, 52);
    }
    this.attached = attached;
    this.active = active;
    this.motion = movement / GENESIS_CELLS / 52;
    this.activity += (clamp(excited / (SIZE * 0.025)) - this.activity) * 0.12;
    this.detail += (this.motion - this.detail) * 0.085;
    if (waveMass > 0) {
      this.pan += ((weightedX / waveMass / GENESIS_COLUMNS) * 2 - 1 - this.pan) * 0.11;
    }
    if (this.tick % 18 === 0 && excited > 80) {
      this.emitCue('pulse', this.activity * 0.65 + 0.16, this.pan);
    }
    this.deposit();
    this.revision++;
  }

  /** Connected dense patches are observations only; never movement targets. */
  private sampleGroups(): void {
    this.visited.fill(0);
    let groups = 0;
    let biggest = 0;
    for (let start = 0; start < SIZE; start++) {
      if (this.visited[start] || this.density[start] < 0.72) continue;
      this.visited[start] = 1;
      this.stack[0] = start;
      let tail = 1;
      let mass = 0;
      for (let p = 0; p < tail; p++) {
        const k = this.stack[p];
        mass += this.rawDensity[k];
        const x = k % GENESIS_COLUMNS;
        const y = Math.floor(k / GENESIS_COLUMNS);
        if (x > 0) tail = this.visit(k - 1, tail);
        if (x < GENESIS_COLUMNS - 1) tail = this.visit(k + 1, tail);
        if (y > 0) tail = this.visit(k - GENESIS_COLUMNS, tail);
        if (y < GENESIS_ROWS - 1) tail = this.visit(k + GENESIS_COLUMNS, tail);
      }
      if (mass >= 12) {
        groups++;
        biggest = Math.max(biggest, mass);
      }
    }
    this.collectives = groups;
    this.largest = Math.round(biggest);
    this.history.push({
      time: this.time,
      primary: (this.attached / GENESIS_CELLS) * 100,
      secondary: (this.active / GENESIS_CELLS) * 100,
    });
    if (this.history.length > 180) this.history.shift();
  }

  private visit(k: number, tail: number): number {
    if (this.visited[k] || this.density[k] < 0.72) return tail;
    this.visited[k] = 1;
    this.stack[tail] = k;
    return tail + 1;
  }

  metrics(): readonly WorldMetric[] {
    return [
      {
        label: 'LIVING CELLS',
        value: GENESIS_CELLS.toLocaleString('en-US'),
        note: 'Independent migrating agents',
        tone: 'mint',
      },
      {
        label: 'ADHESION',
        value: ((this.attached * 100) / GENESIS_CELLS).toFixed(1) + '%',
        note: 'Cells with strong local cohesion',
        tone: 'gold',
      },
      {
        label: 'COLLECTIVES',
        value: String(this.collectives),
        note: 'Connected dense patches',
        tone: 'blue',
      },
      {
        label: 'LARGEST GROUP',
        value: String(this.largest),
        note: 'Estimated cells in a dense patch',
        tone: 'mint',
      },
      {
        label: 'SIGNALING',
        value: ((this.active * 100) / GENESIS_CELLS).toFixed(1) + '%',
        note: 'Cells at an excited chemical front',
        tone: 'coral',
      },
    ];
  }
}
