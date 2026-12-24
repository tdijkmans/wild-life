import { SeededRandom } from '../../../shared/simulation/seeded-random';
import type {
  InteractiveWorld,
  WorldAudioCue,
  WorldHistoryPoint,
  WorldMetric,
} from '../../../shared/world-experience/world-protocol';

export const CRYSTAL_COLUMNS = 288;
export const CRYSTAL_ROWS = 174;
const SIZE = CRYSTAL_COLUMNS * CRYSTAL_ROWS;
const CELL_SCALE = 192 / CRYSTAL_COLUMNS;
const MAX_GRAINS = 32;
const SOLID_MASS = 0.68;
const MAX_SOLUTE = 2.4;
const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

export type CrystalHabit = 'faceted' | 'hopper' | 'dendritic';

export interface CrystalGrain {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly habit: CrystalHabit;
  readonly symmetry: 4 | 6;
  readonly hue: number;
}

const clamp = (n: number, min = 0, max = 1): number => Math.max(min, Math.min(max, n));

/** A dimensionless, anisotropic lattice-growth model, not a mineral-specific phase solver. */
export class CrystallineWorld implements InteractiveWorld {
  readonly width = 1200;
  readonly height = 720;
  readonly grains: CrystalGrain[] = [];
  readonly history: WorldHistoryPoint[] = [];
  readonly audioCues: WorldAudioCue[] = [];
  readonly owner = new Uint8Array(SIZE);
  readonly relief = new Float32Array(SIZE);
  readonly depositedAt = new Uint32Array(SIZE);
  readonly solute = new Float32Array(SIZE);
  readonly temperature = new Float32Array(SIZE);
  readonly impurities = new Float32Array(SIZE);
  readonly flowX = new Float32Array(SIZE);
  readonly flowY = new Float32Array(SIZE);
  private readonly nextSolute = new Float32Array(SIZE);
  private readonly nextTemperature = new Float32Array(SIZE);
  private readonly nextOwner = new Uint8Array(SIZE);
  private readonly random: SeededRandom;
  private readonly fronts = new Float32Array(MAX_GRAINS + 1);
  private readonly directionScores: number[][] = [[]];
  private readonly geometryOwner = new Uint8Array(SIZE);
  private readonly geometryDistance = new Float32Array(SIZE);
  private readonly geometryCross = new Float32Array(SIZE);
  private tick = 0;
  private accumulated = 0;
  private cueId = 0;
  private solid = 0;
  private dissolved = 0;
  private growth = 0;
  private meanSolute = 0;
  private activeGrains = 0;
  activity = 0;
  detail = 0;
  pan = 0;
  revision = 0;

  constructor(readonly seed: number) {
    this.random = new SeededRandom(seed);
    for (let y = 0; y < CRYSTAL_ROWS; y++) {
      for (let x = 0; x < CRYSTAL_COLUMNS; x++) {
        const i = y * CRYSTAL_COLUMNS + x;
        const u = x / CRYSTAL_COLUMNS;
        const v = y / CRYSTAL_ROWS;
        this.solute[i] =
          1.18 + 0.28 * u + 0.17 * Math.sin(v * 7 + u * 4) + this.random.next() * 0.035;
        this.temperature[i] = 0.39 - u * 0.32 + 0.09 * Math.cos(v * 5);
      }
    }
    // Widely separated nucleation sites start in three distinct chemical regimes.
    this.nucleate(0.2 * CRYSTAL_COLUMNS, 0.36 * CRYSTAL_ROWS, 'faceted');
    this.nucleate(0.49 * CRYSTAL_COLUMNS, 0.66 * CRYSTAL_ROWS, 'hopper');
    this.nucleate(0.75 * CRYSTAL_COLUMNS, 0.34 * CRYSTAL_ROWS, 'dendritic');
    this.nucleate(0.19 * CRYSTAL_COLUMNS, 0.77 * CRYSTAL_ROWS, 'faceted');
    // Pre-equilibrate the seed so the Aquarium opens on recognizable young crystals.
    for (let i = 0; i < 88; i++) this.evolve();
    this.audioCues.length = 0;
    this.sample();
  }

  get time(): number {
    return this.tick / 12;
  }

  private equilibrium(i: number): number {
    return 0.48 + 0.72 * this.temperature[i];
  }

  private nucleate(x: number, y: number, habit?: CrystalHabit): boolean {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || ix >= CRYSTAL_COLUMNS - 1 || iy < 1 || iy >= CRYSTAL_ROWS - 1) return false;
    const i = iy * CRYSTAL_COLUMNS + ix;
    if (this.owner[i] || this.grains.length >= MAX_GRAINS || this.solute[i] < SOLID_MASS)
      return false;
    const excess = this.solute[i] - this.equilibrium(i);
    const selected = habit ?? (excess > 0.68 ? 'dendritic' : excess > 0.33 ? 'hopper' : 'faceted');
    if (!habit && excess < 0.12) return false;
    const id = this.grains.length + 1;
    this.grains.push({
      id,
      x: ix,
      y: iy,
      habit: selected,
      angle: this.random.range(0, Math.PI * 2),
      symmetry: selected === 'hopper' ? 4 : 6,
      hue: this.random.range(0, 1),
    });
    const grain = this.grains[id - 1];
    this.directionScores[id] = DIRECTIONS.map(([dx, dy]) => {
      const orientation = Math.atan2(-dy, -dx) - grain.angle;
      return (1 + Math.cos(orientation * grain.symmetry)) / 2 + (dx === 0 || dy === 0 ? 0.25 : 0);
    });
    this.fronts[id] = 1.1;
    this.owner[i] = id;
    this.solid++;
    this.activeGrains++;
    this.solute[i] -= SOLID_MASS;
    this.relief[i] = 0.25;
    this.depositedAt[i] = this.tick;
    this.revision++;
    this.cue('crystal-nucleation', ix, 0.75);
    return true;
  }

  step(dtSeconds: number): void {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0 || dtSeconds > 0.25) return;
    this.accumulated += dtSeconds;
    // 12 bounded chemistry updates per second, independent of display frequency.
    while (this.accumulated + 1e-9 >= 1 / 12) {
      this.accumulated -= 1 / 12;
      this.evolve();
      if (this.tick % 12 === 0) this.sample();
    }
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (
      ![x, y, dx, dy].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      x > this.width ||
      y > this.height
    )
      return;
    const cx = (x / this.width) * CRYSTAL_COLUMNS;
    const cy = (y / this.height) * CRYSTAL_ROWS;
    if (kind === 'nucleate') {
      this.nucleate(cx, cy);
      return;
    }
    if (!['minerals', 'cool', 'heat', 'current', 'impurities'].includes(kind)) return;
    const radius = (kind === 'current' ? 18 : 13) / CELL_SCALE;
    for (
      let j = Math.max(0, Math.floor(cy - radius));
      j <= Math.min(CRYSTAL_ROWS - 1, cy + radius);
      j++
    ) {
      for (
        let k = Math.max(0, Math.floor(cx - radius));
        k <= Math.min(CRYSTAL_COLUMNS - 1, cx + radius);
        k++
      ) {
        const weight = Math.max(0, 1 - Math.hypot(k - cx, j - cy) / radius) ** 2;
        if (!weight) continue;
        const i = j * CRYSTAL_COLUMNS + k;
        if (kind === 'minerals')
          this.solute[i] = clamp(this.solute[i] + weight * 0.85, 0, MAX_SOLUTE);
        if (kind === 'heat')
          this.temperature[i] = clamp(this.temperature[i] + weight * 0.85, -0.2, 2.8);
        if (kind === 'cool')
          this.temperature[i] = clamp(this.temperature[i] - weight * 0.55, -0.2, 2.8);
        if (kind === 'impurities') this.impurities[i] = clamp(this.impurities[i] + weight * 0.65);
        if (kind === 'current') {
          this.flowX[i] = clamp(this.flowX[i] + weight * clamp(dx / 14, -1, 1), -1, 1);
          this.flowY[i] = clamp(this.flowY[i] + weight * clamp(dy / 14, -1, 1), -1, 1);
        }
      }
    }
    this.cue(
      kind === 'heat' || kind === 'impurities' ? 'crystal-dissolve' : 'crystal-growth',
      cx,
      0.45,
    );
    this.revision++;
  }

  private cacheCoordinates(grain: CrystalGrain, i: number, x: number, y: number): void {
    if (this.geometryOwner[i] === grain.id) return;
    const dx = x - grain.x;
    const dy = y - grain.y;
    const angle = Math.atan2(dy, dx) - grain.angle;
    const span = (2 * Math.PI) / grain.symmetry;
    const offset = angle - Math.round(angle / span) * span;
    const radius = Math.hypot(dx, dy) * CELL_SCALE;
    this.geometryOwner[i] = grain.id;
    this.geometryDistance[i] = radius * Math.cos(offset);
    this.geometryCross[i] = radius * Math.abs(Math.sin(offset));
  }

  private evolve(): void {
    this.tick++;
    let total = 0;
    // Pairwise fluxes, no flow across the dish wall. Advection moves dissolved mineral only.
    this.nextSolute.set(this.solute);
    this.nextTemperature.set(this.temperature);
    for (let y = 0; y < CRYSTAL_ROWS; y++) {
      for (let x = 0; x < CRYSTAL_COLUMNS; x++) {
        const i = y * CRYSTAL_COLUMNS + x;
        if (x + 1 < CRYSTAL_COLUMNS) this.exchange(i, i + 1, this.flowX[i]);
        if (y + 1 < CRYSTAL_ROWS) this.exchange(i, i + CRYSTAL_COLUMNS, this.flowY[i]);
        this.flowX[i] *= 0.976;
        this.flowY[i] *= 0.976;
        this.impurities[i] *= 0.9995;
      }
    }
    this.solute.set(this.nextSolute);
    this.temperature.set(this.nextTemperature);
    this.nextOwner.set(this.owner);
    let grown = 0;
    let lost = 0;
    let growX = 0;
    const live = new Set<number>();
    const supply = new Float32Array(MAX_GRAINS + 1);
    const surface = new Uint16Array(MAX_GRAINS + 1);
    let lostX = 0;
    for (let y = 0; y < CRYSTAL_ROWS; y++) {
      for (let x = 0; x < CRYSTAL_COLUMNS; x++) {
        const i = y * CRYSTAL_COLUMNS + x;
        const id = this.owner[i];
        // Gentle replenishment from the mineral bath; hot / cold patches dissipate.
        this.solute[i] = clamp(this.solute[i] + (1.13 - this.solute[i]) * 0.0018, 0, MAX_SOLUTE);
        this.temperature[i] += (0.32 - this.temperature[i]) * 0.0012;
        const excess = this.solute[i] - this.equilibrium(i);
        if (
          !id &&
          x > 0 &&
          x < CRYSTAL_COLUMNS - 1 &&
          y > 0 &&
          y < CRYSTAL_ROWS - 1 &&
          !(
            this.owner[i - 1] |
            this.owner[i + 1] |
            this.owner[i - CRYSTAL_COLUMNS] |
            this.owner[i + CRYSTAL_COLUMNS] |
            this.owner[i - CRYSTAL_COLUMNS - 1] |
            this.owner[i - CRYSTAL_COLUMNS + 1] |
            this.owner[i + CRYSTAL_COLUMNS - 1] |
            this.owner[i + CRYSTAL_COLUMNS + 1]
          )
        ) {
          total += this.solute[i];
          continue;
        }
        let contacts = 0;
        let liquidExcess = 0;
        let liquidContacts = 0;
        let candidate = 0;
        let best = -1;
        for (let direction = 0; direction < DIRECTIONS.length; direction++) {
          const [dx, dy] = DIRECTIONS[direction];
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= CRYSTAL_COLUMNS || ny < 0 || ny >= CRYSTAL_ROWS) continue;
          const neighbor = this.owner[ny * CRYSTAL_COLUMNS + nx];
          if (id && neighbor === id) contacts++;
          if (id && !neighbor) {
            liquidContacts++;
            const j = ny * CRYSTAL_COLUMNS + nx;
            liquidExcess += this.solute[j] - this.equilibrium(j);
          }
          if (id || !neighbor) continue;
          const score = this.directionScores[neighbor][direction];
          if (score > best) {
            candidate = neighbor;
            best = score;
          }
        }
        if (id) {
          if (
            liquidContacts >= 3 &&
            liquidExcess / liquidContacts < -0.12 &&
            this.random.next() < Math.min(0.65, (-liquidExcess / liquidContacts) * 0.48)
          ) {
            this.nextOwner[i] = 0;
            this.solute[i] = clamp(this.solute[i] + SOLID_MASS, 0, MAX_SOLUTE);
            this.relief[i] = 0;
            lost++;
            lostX += x;
          } else {
            live.add(id);
            const grain = this.grains[id - 1];
            // Relative distance to the locally advancing front determines facet relief.
            this.cacheCoordinates(grain, i, x, y);
            const distance = this.geometryDistance[i];
            const front = Math.max(2, this.fronts[id]);
            const relative = clamp(distance / front);
            const terrace = Math.floor(relative * 5) / 5;
            const target =
              grain.habit === 'hopper'
                ? 0.12 + terrace * 0.62 + (1 - contacts / 8) * 0.15
                : grain.habit === 'dendritic'
                  ? 0.28 + (contacts / 8) * 0.25
                  : 0.22 + (1 - relative) * 0.64;
            this.relief[i] += (target - this.relief[i]) * 0.065;
          }
        } else if (candidate) {
          const grain = this.grains[candidate - 1];
          for (const [dx, dy] of DIRECTIONS) {
            const nx = x + dx;
            const ny = y + dy;
            if (
              nx >= 0 &&
              nx < CRYSTAL_COLUMNS &&
              ny >= 0 &&
              ny < CRYSTAL_ROWS &&
              this.owner[ny * CRYSTAL_COLUMNS + nx] === candidate
            )
              contacts++;
          }
          this.cacheCoordinates(grain, i, x, y);
          const distance = this.geometryDistance[i];
          const along = distance;
          const cross = this.geometryCross[i];
          const front = this.fronts[candidate];
          if (distance > front - 2 && distance < front + 4) {
            supply[candidate] += Math.max(0, excess) * (1 - this.impurities[i]);
            surface[candidate]++;
          }
          // Four or six equivalent crystallographic directions have the same kinetic
          // reach. Existing grains still block deposition and local solute gates each site.
          let kinetic = 0.3 + Math.min(contacts, 4) * 0.2;
          if (grain.habit === 'dendritic') {
            // Three orders of crystallographic attachment: trunks, inclined
            // side branches and short, forward-pointing frost-like branchlets.
            // All still require contact, local supersaturation and unclaimed sites.
            const branchOrigin = along - cross * 0.58;
            const spacing = 4.7 + grain.hue * 1.8;
            const branchIndex = Math.round(branchOrigin / spacing);
            const branchOffset = branchOrigin - branchIndex * spacing;
            const sideLimit = Math.min(
              10.4 + 3.1 * Math.sin(branchIndex * 1.73 + grain.hue * 7),
              1 + along * 0.44,
            );
            const branchWidth = 0.98 - 0.36 * clamp(cross / sideLimit);
            const trunk = cross < 1.55 - 0.42 * clamp(along / Math.max(2, front)) ? 0.95 : 0;
            const branch = Math.abs(branchOffset) < branchWidth && cross < sideLimit ? 0.86 : 0;
            const tertiarySpacing = 2.7 + grain.hue * 0.4;
            const tertiaryBand =
              Math.abs(cross / tertiarySpacing - Math.round(cross / tertiarySpacing)) *
              tertiarySpacing;
            const twig =
              cross > 2.1 &&
              cross < sideLimit - 0.65 &&
              branchOffset > 0 &&
              branchOffset < 2.15 &&
              tertiaryBand < 0.52
                ? 0.65
                : 0;
            kinetic = Math.max(trunk, branch * 0.9, twig) * (contacts <= 4 ? 1 : 0.65);
          } else if (grain.habit === 'hopper') {
            kinetic *= 0.75 + 0.25 * clamp(cross / 3);
          }
          const attachment =
            distance <= front && this.solute[i] >= SOLID_MASS
              ? clamp(
                  Math.max(0, excess) *
                    (contacts >= 5 ? 3.2 : 1.9) *
                    kinetic *
                    (1 - this.impurities[i] * 0.92),
                )
              : 0;
          if (this.random.next() < attachment) {
            this.nextOwner[i] = candidate;
            this.solute[i] -= SOLID_MASS;
            this.relief[i] = 0.18;
            this.depositedAt[i] = this.tick;
            live.add(candidate);
            grown++;
            growX += x;
          }
        }
        total += this.solute[i];
      }
    }
    for (const grain of this.grains) {
      if (surface[grain.id]) {
        const supersaturation = supply[grain.id] / surface[grain.id];
        const speed = grain.habit === 'dendritic' ? 0.55 : grain.habit === 'hopper' ? 0.37 : 0.51;
        this.fronts[grain.id] = Math.min(
          220,
          this.fronts[grain.id] + Math.min(0.9, supersaturation) * speed,
        );
      }
    }
    this.owner.set(this.nextOwner);
    // The initial and hand-added nuclei are included by reading the current occupancy.
    this.solid = this.owner.reduce((count, id) => count + Number(id !== 0), 0);
    this.activeGrains = live.size;
    this.growth += grown;
    this.dissolved += lost;
    this.meanSolute = total / SIZE;
    this.activity = this.activity * 0.85 + Math.min(1, (grown + lost) / 80) * 0.15;
    this.detail = this.detail * 0.85 + Math.min(1, lost / 22) * 0.15;
    if (grown) this.pan = this.pan * 0.8 + ((2 * growX) / grown / CRYSTAL_COLUMNS - 1) * 0.2;
    if (this.tick % 8 === 0 && grown > 1)
      this.cue('crystal-growth', growX / grown, Math.min(0.85, grown / 38 + 0.15));
    if (this.tick % 8 === 0 && lost > 1)
      this.cue('crystal-dissolve', lostX / lost, Math.min(0.9, lost / 16 + 0.2));
    // Rare spontaneous nucleation is gated by strong local supersaturation.
    if (this.tick % 18 === 0 && this.grains.length < 14) {
      const i = this.random.integer(0, SIZE);
      if (this.solute[i] - this.equilibrium(i) > 0.83 && this.random.next() < 0.18) {
        this.nucleate(i % CRYSTAL_COLUMNS, Math.floor(i / CRYSTAL_COLUMNS));
      }
    }
    this.revision++;
  }

  private exchange(a: number, b: number, flow: number): void {
    const diffusion = (this.solute[b] - this.solute[a]) * 0.115;
    const drift = flow * 0.032 * (flow > 0 ? this.solute[a] : this.solute[b]);
    const flux = diffusion - drift;
    this.nextSolute[a] += flux;
    this.nextSolute[b] -= flux;
    const heat = (this.temperature[b] - this.temperature[a]) * 0.115;
    this.nextTemperature[a] += heat;
    this.nextTemperature[b] -= heat;
  }

  private cue(kind: WorldAudioCue['kind'], x: number, strength: number): void {
    this.audioCues.push({
      id: ++this.cueId,
      kind,
      strength,
      pan: clamp((2 * x) / CRYSTAL_COLUMNS - 1, -1, 1),
    });
    if (this.audioCues.length > 32) this.audioCues.shift();
  }

  private sample(): void {
    this.history.push({
      time: this.time,
      primary: (this.solid / SIZE) * 100,
      secondary: (this.meanSolute / MAX_SOLUTE) * 100,
    });
    if (this.history.length > 180) this.history.shift();
  }

  metrics(): readonly WorldMetric[] {
    return [
      {
        label: 'CRYSTAL COVERAGE',
        value: ((this.solid / SIZE) * 100).toFixed(1) + '%',
        note: 'Solid fraction of the dish',
        tone: 'blue',
      },
      {
        label: 'CRYSTAL GRAINS',
        value: String(this.activeGrains),
        note: 'Distinct orientations',
        tone: 'mint',
      },
      {
        label: 'DISSOLVED MINERAL',
        value: this.meanSolute.toFixed(2),
        note: 'Mean concentration (model units)',
        tone: 'gold',
      },
      {
        label: 'DEPOSITED / DISSOLVED',
        value: this.growth + ' / ' + this.dissolved,
        note: 'Cumulative lattice sites',
        tone: 'coral',
      },
    ];
  }
}
