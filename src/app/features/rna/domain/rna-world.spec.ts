import {
  BASES,
  complement,
  foldSequence,
  MAX_LENGTH,
  MIN_LENGTH,
  parseSequence,
  reverseComplement,
  sequenceName,
} from './rna-sequence';
import { MAX_NUCLEOTIDES, MAX_RNA, RnaWorld } from './rna-world';

const advance = (world: RnaWorld, seconds: number) => {
  for (let tick = 0; tick < seconds * 60; tick++) world.step(1 / 60);
};

describe('RNA sequence and secondary structure', () => {
  it('uses complementary bases and reconstructs the original sequence with two copying passes', () => {
    const sequence = parseSequence('AGUCCUAGCGAU');
    expect(sequenceName(reverseComplement(sequence))).toBe('AUCGCUAGGACU');
    expect(reverseComplement(reverseComplement(sequence))).toEqual(sequence);
    expect(BASES.map((_, i) => complement(i as 0 | 1 | 2 | 3))).toEqual([1, 0, 3, 2]);
  });

  it('produces valid non-crossing pairings', () => {
    const sequence = parseSequence('GCGCGCGCGCAGAGGAGCGCGCGCGC');
    const fold = foldSequence(sequence);
    expect(fold.pairedFraction).toBeGreaterThan(0.5);
    expect(fold.activity).toBeGreaterThan(0.4);
    for (let i = 0; i < sequence.length; i++) {
      const partner = fold.partners[i];
      if (partner < 0) continue;
      expect(fold.partners[partner]).toBe(i);
      expect(complement(sequence[i])).toBe(sequence[partner]);
      expect(Math.abs(partner - i)).toBeGreaterThanOrEqual(4);
      if (partner > i) {
        expect(fold.partners.slice(i + 1, partner).some((j) => j > partner)).toBe(false);
      }
    }
    expect(foldSequence(parseSequence('GGGGGGGGGGGG')).pairedFraction).toBe(0);
    expect(foldSequence(parseSequence('GGGGGGGGGGGG')).activity).toBe(0);
  });

  it('changes functional activity when exposed sequence motifs change', () => {
    const active = parseSequence('CCGAUCGAGAGAGGAACUCGAUCGG');
    const passive = parseSequence('CCGAUCGAGAAAAAAACUCGAUCGG');
    expect(foldSequence(active).activity).toBeGreaterThan(foldSequence(passive).activity);
  });
});

describe('RNA replica ecology', () => {
  it('waits for the required nucleotide, consuming exactly one matching base when available', () => {
    const world = new RnaWorld(827);
    const m = world.molecules[0];
    m.cooldown = 0;
    for (const other of world.molecules.slice(1)) other.cooldown = 10;
    world.nucleotides.length = 0;
    // Force a pending correct base with no local matching monomer.
    m.copy = {
      stage: 'complement',
      index: 0,
      complement: [],
      daughter: [],
      daughterPositions: [],
      credit: 1,
      startedAt: world.time,
      mutations: 0,
      pending: { base: 2, advance: 1, mutated: false },
    };
    world.nucleotides.push({ id: -1, base: 0, x: m.x, y: m.y, vx: 0, vy: 0 });
    world.step(1 / 60);
    expect(m.copy.complement).toEqual([]);
    expect(world.nucleotides.length).toBe(1);
    world.nucleotides.push({ id: -2, base: 2, x: m.x, y: m.y, vx: 0, vy: 0 });
    world.step(1 / 60);
    expect(m.copy.complement).toEqual([2]);
    expect(world.nucleotides.some((b) => b.id === -2)).toBe(false);
    expect(world.incorporations.at(-1)?.base).toBe(2);
  });

  it('preserves exact base and population accounting through extended generational turnover', () => {
    const world = new RnaWorld(827);
    advance(world, 210);
    expect(world.births).toBeGreaterThan(0);
    expect(world.deaths).toBeGreaterThan(0);
    expect(world.mutations).toBeGreaterThan(0);
    expect(world.molecules.some((m) => m.generation > 1)).toBe(true);
    expect(new Set(world.molecules.map((m) => sequenceName(m.sequence))).size).toBeGreaterThan(1);
    expect(world.molecules.length).toBeLessThanOrEqual(MAX_RNA);
    expect(world.nucleotides.length).toBeLessThanOrEqual(MAX_NUCLEOTIDES);
    expect(world.initialPopulation + world.births - world.deaths).toBe(world.molecules.length);
    expect(world.initialBases + world.supplied - world.lostBases).toBe(world.totalBases);
    expect(world.history.length).toBeLessThanOrEqual(160);
    for (const m of world.molecules) {
      expect(m.sequence.length).toBeGreaterThanOrEqual(MIN_LENGTH);
      expect(m.sequence.length).toBeLessThanOrEqual(MAX_LENGTH);
      expect(m.fold.partners).toHaveLength(m.sequence.length);
      expect(Number.isFinite(m.x + m.y + m.integrity)).toBe(true);
      expect(m.integrity).toBeGreaterThan(0);
      if (m.copy) expect(m.copy.daughterPositions).toHaveLength(m.copy.daughter.length);
    }
  }, 30000);

  it('uses local catalytic support and changes persistence with temperature', () => {
    const normal = new RnaWorld(827);
    const hot = new RnaWorld(827);
    const cold = new RnaWorld(827);
    const origin = normal.molecules[0];
    hot.influence('warm', origin.x, origin.y, 0, 0);
    cold.influence('cool', origin.x, origin.y, 0, 0);
    for (const world of [normal, hot, cold]) advance(world, 3);
    expect(hot.molecules[0].integrity).toBeLessThan(normal.molecules[0].integrity);
    expect(cold.molecules[0].integrity).toBeGreaterThan(normal.molecules[0].integrity);
    expect(hot.molecules[0].support).toBeLessThan(normal.molecules[0].support);
    expect(normal.molecules.some((m) => m.fold.activity === 0 && m.support > 0)).toBe(true);
  });

  it('replays identical schedules and produces immediate localized intervention cues', () => {
    const a = new RnaWorld(77);
    const b = new RnaWorld(77);
    for (const world of [a, b]) {
      advance(world, 4);
      const supplied = world.supplied;
      world.influence('feed', 300, 360, 0, 0);
      expect(world.supplied - supplied).toBe(12);
      expect(world.audioCues.at(-1)).toMatchObject({ kind: 'dose', pan: -0.5, depth: 0.5 });
      world.influence('flow', 420, 320, 25, -10);
      advance(world, 22);
    }
    expect(a.molecules).toEqual(b.molecules);
    expect(a.nucleotides).toEqual(b.nucleotides);
    expect(a.history).toEqual(b.history);
    expect(a.audioCues).toEqual(b.audioCues);
  }, 15000);

  it('permits extinction and rejects invalid influences and step sizes', () => {
    const world = new RnaWorld(5);
    for (const dt of [-1, 0, NaN, Infinity, 4]) world.step(dt);
    expect(world.time).toBe(0);
    world.influence('feed', NaN, 0, 0, 0);
    world.influence('warm', -1, 0, 0, 0);
    world.influence('unknown', 0, 0, 0, 0);
    expect(world.fields).toHaveLength(0);
    expect(world.audioCues).toHaveLength(0);
    for (const m of world.molecules) m.integrity = 0;
    advance(world, 2);
    expect(world.molecules).toHaveLength(0);
    expect(world.deaths).toBe(world.initialPopulation);
    expect(world.initialBases + world.supplied - world.lostBases).toBe(world.totalBases);
    for (let i = 0; i < 50; i++) world.influence('feed', 500, 300, 0, 0);
    expect(world.fields.length).toBeLessThanOrEqual(20);
    expect(world.nucleotides.length).toBeLessThanOrEqual(MAX_NUCLEOTIDES);
    advance(world, 5);
    expect(world.molecules).toHaveLength(0);
  });
});
