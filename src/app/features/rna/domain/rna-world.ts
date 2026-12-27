import { clamp, LivingWorld } from '../../../shared/simulation/living-world';
import type { WorldMetric } from '../../../shared/world-experience/world-protocol';
import {
  complement,
  foldSequence,
  MAX_LENGTH,
  MIN_LENGTH,
  parseSequence,
  reverseComplement,
  sequenceName,
  type Base,
  type RnaFold,
} from './rna-sequence';

export const MAX_RNA = 48;
export const MAX_NUCLEOTIDES = 720;
const TOOLS = ['feed', 'warm', 'cool', 'flow'] as const;
const TAU = Math.PI * 2;

export interface Point {
  x: number;
  y: number;
}
export interface Nucleotide extends Point {
  readonly id: number;
  readonly base: Base;
  vx: number;
  vy: number;
}
interface PendingBase {
  readonly base: Base | null;
  readonly advance: number;
  readonly mutated: boolean;
}
export interface Replication {
  stage: 'complement' | 'daughter';
  index: number;
  complement: Base[];
  daughter: Base[];
  /** Template alignment for daughter monomers; fractional indices are insertions. */
  daughterPositions: number[];
  credit: number;
  startedAt: number;
  mutations: number;
  pending?: PendingBase;
}
export interface Molecule extends Point {
  readonly id: number;
  readonly sequence: readonly Base[];
  readonly fold: RnaFold;
  readonly generation: number;
  readonly lineage: number;
  vx: number;
  vy: number;
  angle: number;
  integrity: number;
  cooldown: number;
  copy?: Replication;
  /** Read-only presentation/observation of local catalytic support. */
  support: number;
  heat: number;
  cold: number;
}
export interface Incorporation extends Point {
  readonly time: number;
  readonly base: Base;
  readonly targetId: number;
  readonly targetIndex: number;
  readonly stage: Replication['stage'];
  readonly mutated: boolean;
}
export interface RnaEvent extends Point {
  readonly time: number;
  readonly kind: 'birth' | 'loss' | 'mutation';
}

export class RnaWorld extends LivingWorld {
  readonly molecules: Molecule[] = [];
  readonly nucleotides: Nucleotide[] = [];
  readonly incorporations: Incorporation[] = [];
  readonly events: RnaEvent[] = [];
  readonly sources: Point[] = [];
  readonly initialPopulation: number;
  readonly initialBases: number;
  births = 0;
  deaths = 0;
  mutations = 0;
  incorporationsTotal = 0;
  supplied = 0;
  lostBases = 0;
  private nextId = 0;
  private supplyCredit = 0;

  constructor(seed: number) {
    super(seed);
    // Spatially distributed chemical reservoirs and an initially mixed pool.
    for (let i = 0; i < 6; i++) {
      this.sources.push({
        x: 175 + (i % 3) * 425 + this.random.range(-65, 65),
        y: 180 + Math.floor(i / 3) * 350 + this.random.range(-55, 55),
      });
    }
    const stem = (left: string, loop: string) => {
      const flank = parseSequence(left);
      return [...flank, ...parseSequence(loop), ...reverseComplement(flank)];
    };
    const founders = [
      stem('AUAUAUGC', 'AGAGGA'),
      stem('CCGAUCGAG', 'AGAGGAA'),
      stem('GCGCGCGCGC', 'AGAGGA'),
      parseSequence('GCUAGCAAAAGGGUGCUAGCAU'),
      stem('CGUACG', 'AAAA'),
      stem('GGACCU', 'UUUU'),
      stem('ACGUG', 'AGGA'),
      stem('UGCGCUA', 'UUAUA'),
    ];
    // Both catalytic and dependent sequence families share the same finite environment.
    for (let i = 0; i < 18; i++) {
      const source = this.sources[i % this.sources.length];
      const sequence = founders[i % founders.length].slice();
      this.molecules.push(
        this.makeMolecule(
          sequence,
          1,
          i % founders.length,
          {
            x: clamp(source.x + this.random.range(-110, 110), 60, this.width - 60),
            y: clamp(source.y + this.random.range(-106, 106), 55, this.height - 55),
          },
          this.random.range(0.7, 1),
        ),
      );
    }
    for (let i = 0; i < 520; i++) {
      const source = this.sources[i % this.sources.length];
      this.addBase((i % 4) as Base, source, 170, false);
    }
    this.initialPopulation = this.molecules.length;
    this.initialBases = this.totalBases;
    this.sample(this.molecules.length, this.catalysts);
  }

  get catalysts(): number {
    return this.molecules.filter((m) => m.fold.activity >= 0.4).length;
  }
  get totalBases(): number {
    return (
      this.nucleotides.length +
      this.molecules.reduce(
        (sum, m) =>
          sum +
          m.sequence.length +
          (m.copy?.complement.length ?? 0) +
          (m.copy?.daughter.length ?? 0),
        0,
      )
    );
  }

  private makeMolecule(
    sequence: Base[],
    generation: number,
    lineage: number,
    point: Point,
    integrity = 1,
  ): Molecule {
    return {
      ...point,
      id: ++this.nextId,
      sequence,
      fold: foldSequence(sequence),
      generation,
      lineage,
      vx: this.random.range(-12, 12),
      vy: this.random.range(-12, 12),
      angle: this.random.range(0, TAU),
      integrity,
      cooldown: this.random.range(0.7, 5.2),
      support: 0,
      heat: 0,
      cold: 0,
    };
  }

  private addBase(base: Base, near: Point, spread: number, external: boolean): boolean {
    if (this.nucleotides.length >= MAX_NUCLEOTIDES) return false;
    this.nucleotides.push({
      id: ++this.nextId,
      base,
      x: clamp(near.x + this.random.range(-spread, spread), 3, this.width - 3),
      y: clamp(near.y + this.random.range(-spread, spread), 3, this.height - 3),
      vx: this.random.range(-19, 19),
      vy: this.random.range(-19, 19),
    });
    if (external) this.supplied++;
    return true;
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (!this.field(kind, x, y, TOOLS, dx, dy)) return;
    this.cue(
      kind === 'feed' ? 'dose' : kind === 'warm' ? 'airy' : kind === 'cool' ? 'soften' : 'flow',
      0.42,
      x,
      { depth: y / this.height },
    );
    if (kind === 'feed') {
      for (let i = 0; i < 12; i++) this.addBase((i % 4) as Base, { x, y }, 58, true);
    } else if (kind === 'flow') {
      for (const p of [...this.molecules, ...this.nucleotides]) {
        const weight = Math.max(0, 1 - Math.hypot(p.x - x, p.y - y) / 170);
        p.vx = clamp(p.vx + clamp(dx, -65, 65) * weight * 1.2, -95, 95);
        p.vy = clamp(p.vy + clamp(dy, -65, 65) * weight * 1.2, -95, 95);
      }
    }
  }

  step(dt: number): void {
    if (!this.advance(dt)) return;
    // Continuous local influx and partial recycling are the only sources of free bases.
    this.supplyCredit += dt * 12;
    while (this.supplyCredit >= 1) {
      this.supplyCredit--;
      const source = this.sources[this.random.integer(0, this.sources.length)];
      this.addBase(this.random.integer(0, 4) as Base, source, 125, true);
    }
    for (const p of this.nucleotides) {
      p.vx += dt * Math.sin(this.time * 0.91 + p.id * 1.618) * 12;
      p.vy += dt * Math.cos(this.time * 0.77 + p.id * 2.343) * 12;
      const drag = Math.exp(-dt * 0.3);
      p.vx *= drag;
      p.vy *= drag;
      this.move(p, dt, 3);
    }
    const previous = [...this.molecules];
    for (const m of previous) {
      // Local spatial catalysis and steric repulsion, without a population-wide fitness target.
      let local = m.fold.activity * 0.62;
      let ax = Math.sin(m.id * 2.7 + this.time * 0.47) * 9;
      let ay = Math.cos(m.id * 1.9 + this.time * 0.61) * 8;
      for (const other of previous) {
        if (other === m) continue;
        const dx = m.x - other.x;
        const dy = m.y - other.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        if (distance < 175) {
          local +=
            other.fold.activity *
            (1 - distance / 175) *
            (other.copy?.stage === 'complement' ? 0.24 : 0.82) *
            (1 - 0.65 * other.heat);
        }
        if (distance < 83) {
          const force = (83 - distance) * 0.75;
          ax += (dx / distance) * force;
          ay += (dy / distance) * force;
        }
      }
      m.heat = clamp(this.fieldAt('warm', m.x, m.y));
      m.cold = clamp(this.fieldAt('cool', m.x, m.y));
      m.support = clamp(local * (1 - m.heat * 0.68), 0, 1.6);
      m.vx = (m.vx + ax * dt) * Math.exp(-dt * 0.52);
      m.vy = (m.vy + ay * dt) * Math.exp(-dt * 0.52);
      this.move(m, dt, 44);
      m.angle += Math.sin(m.id + this.time * 0.4) * dt * 0.095;
      // Folded base pairs protect the strand in this abstraction; copying and heat expose it.
      const protection =
        m.fold.pairedFraction * (m.copy?.stage === 'complement' ? 0.18 : 1) * (1 - m.heat * 0.83);
      m.integrity -= dt * (0.0105 - 0.006 * protection + m.heat * 0.016 - m.cold * 0.003);
      m.cooldown -= dt;
      if (m.integrity <= 0) {
        this.degrade(m);
        continue;
      }
      if (
        !m.copy &&
        m.cooldown <= 0 &&
        this.molecules.length < MAX_RNA &&
        this.nucleotides.some((b) => Math.hypot(b.x - m.x, b.y - m.y) < 125)
      ) {
        m.copy = {
          stage: 'complement',
          index: 0,
          complement: [],
          daughter: [],
          daughterPositions: [],
          credit: 0,
          startedAt: this.time,
          mutations: 0,
        };
      }
      if (m.copy) this.replicate(m, dt);
    }
    while (this.incorporations.length && this.incorporations[0].time < this.time - 0.42)
      this.incorporations.shift();
    while (this.events.length && this.events[0].time < this.time - 2) this.events.shift();
    this.sample(this.molecules.length, this.catalysts);
  }

  private move(p: Point & { vx: number; vy: number }, dt: number, margin: number): void {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < margin || p.x > this.width - margin) {
      p.x = clamp(p.x, margin, this.width - margin);
      p.vx *= -0.75;
    }
    if (p.y < margin || p.y > this.height - margin) {
      p.y = clamp(p.y, margin, this.height - margin);
      p.vy *= -0.75;
    }
  }

  private replicate(m: Molecule, dt: number): void {
    const r = m.copy!;
    // Two actual complementary copying passes. A pending monomer cannot be
    // incorporated until that precise nucleotide is available locally.
    const source = r.stage === 'complement' ? m.sequence : r.complement;
    const product = r.stage === 'complement' ? r.complement : r.daughter;
    if (r.index >= source.length) {
      if (r.stage === 'complement') {
        r.stage = 'daughter';
        r.index = 0;
        r.credit = 0;
      } else if (this.molecules.length < MAX_RNA) {
        this.complete(m, r);
      }
      return;
    }
    r.credit = Math.min(
      1,
      r.credit + dt * (0.68 + 5.85 * m.support + m.heat * 0.22) * (1 - 0.42 * m.cold),
    );
    if (r.credit < 1) return;
    if (!r.pending) {
      const expected = complement(source[source.length - 1 - r.index]);
      const error = 0.012 + m.heat * 0.07;
      let base: Base | null = expected;
      let advance = 1;
      let mutated = false;
      if (
        r.stage === 'daughter' &&
        this.random.next() < error * 0.42 &&
        product.length + source.length - r.index > MIN_LENGTH
      ) {
        base = null;
        mutated = true; // deletion
      } else if (
        r.stage === 'daughter' &&
        this.random.next() < error * 0.48 &&
        product.length + source.length - r.index < MAX_LENGTH
      ) {
        base = this.random.integer(0, 4) as Base;
        advance = 0;
        mutated = true; // insertion
      } else if (this.random.next() < error) {
        base = ((expected + this.random.integer(1, 4)) % 4) as Base;
        mutated = true;
      }
      r.pending = { base, advance, mutated };
    }
    const pending = r.pending;
    if (pending.base !== null) {
      let best = -1;
      let distance = 122 ** 2;
      for (let i = 0; i < this.nucleotides.length; i++) {
        const p = this.nucleotides[i];
        if (p.base !== pending.base) continue;
        const square = (p.x - m.x) ** 2 + (p.y - m.y) ** 2;
        if (square < distance) {
          best = i;
          distance = square;
        }
      }
      if (best < 0) return;
      const [base] = this.nucleotides.splice(best, 1);
      product.push(base.base);
      if (r.stage === 'daughter')
        r.daughterPositions.push(r.index - (pending.advance === 0 ? 0.45 : 0));
      this.incorporationsTotal++;
      this.incorporations.push({
        x: base.x,
        y: base.y,
        base: base.base,
        time: this.time,
        targetId: m.id,
        targetIndex: product.length - 1,
        stage: r.stage,
        mutated: pending.mutated,
      });
      if (this.incorporations.length > 100) this.incorporations.shift();
      if (product.length % 6 === 0 || pending.mutated)
        this.cue(pending.mutated ? 'tack' : 'pore-crossing', 0.25, m.x, {
          pitch: 0.88 + base.base * 0.11,
          depth: m.y / this.height,
        });
    }
    if (pending.mutated) r.mutations++;
    r.index += pending.advance;
    r.credit = 0;
    r.pending = undefined;
  }

  private complete(m: Molecule, r: Replication): void {
    const theta = this.random.range(0, TAU);
    const child = this.makeMolecule(r.daughter, m.generation + 1, m.lineage, {
      x: clamp(m.x + Math.cos(theta) * 57, 44, this.width - 44),
      y: clamp(m.y + Math.sin(theta) * 57, 44, this.height - 44),
    });
    child.vx += Math.cos(theta) * 22;
    child.vy += Math.sin(theta) * 22;
    this.molecules.push(child);
    this.births++;
    this.mutations += r.mutations;
    this.recycle(r.complement, m, 0.83);
    m.copy = undefined;
    m.cooldown = this.random.range(2, 6);
    this.record(r.mutations ? 'mutation' : 'birth', child);
    this.cue(r.mutations ? 'shimmer' : 'division', 0.5, m.x, {
      toX: child.x,
      depth: child.y / this.height,
    });
  }

  private recycle(bases: readonly Base[], at: Point, chance: number): void {
    for (const base of bases) {
      if (this.random.next() >= chance || !this.addBase(base, at, 48, false)) this.lostBases++;
    }
  }
  private degrade(m: Molecule): void {
    this.molecules.splice(this.molecules.indexOf(m), 1);
    this.deaths++;
    this.recycle(m.sequence, m, 0.77);
    if (m.copy) {
      this.recycle(m.copy.complement, m, 0.77);
      this.recycle(m.copy.daughter, m, 0.77);
    }
    this.record('loss', m);
    this.cue('hush', 0.28, m.x);
  }
  private record(kind: RnaEvent['kind'], at: Point): void {
    this.events.push({ x: at.x, y: at.y, kind, time: this.time });
    if (this.events.length > 48) this.events.shift();
  }

  metrics(): readonly WorldMetric[] {
    const count = this.molecules.length;
    const diversity = new Set(this.molecules.map((m) => sequenceName(m.sequence))).size;
    const generation = this.molecules.reduce((max, m) => Math.max(max, m.generation), 0);
    const meanLength =
      this.molecules.reduce((sum, m) => sum + m.sequence.length, 0) / Math.max(1, count);
    return [
      {
        label: 'RNA MOLECULES',
        value: String(count),
        note: `${this.births} copies · ${this.deaths} degraded`,
        tone: 'mint',
      },
      {
        label: 'CATALYTIC RNA',
        value: String(this.catalysts),
        note: `${this.nucleotides.length} free nucleotides`,
        tone: 'gold',
      },
      {
        label: 'SEQUENCE DIVERSITY',
        value: String(diversity),
        note: `Mean length ${meanLength.toFixed(1)} bases`,
        tone: 'blue',
      },
      {
        label: 'GENERATION',
        value: String(generation),
        note: `${this.mutations} errors in completed copies`,
        tone: 'coral',
      },
    ];
  }
}
