import { CRYSTAL_COLUMNS, CRYSTAL_ROWS, CrystallineWorld } from './crystalline-world';

const SEED = 78213;
const advance = (world: CrystallineWorld, ticks: number): void => {
  for (let i = 0; i < ticks; i++) world.step(1 / 60);
};
const occupied = (world: CrystallineWorld): number =>
  world.owner.reduce((sum, id) => sum + Number(id > 0), 0);
const center = (world: CrystallineWorld, x: number, y: number): number =>
  Math.round((y / world.height) * CRYSTAL_ROWS) * CRYSTAL_COLUMNS +
  Math.round((x / world.width) * CRYSTAL_COLUMNS);
const grainArea = (world: CrystallineWorld, id: number): number =>
  world.owner.reduce((sum, value) => sum + Number(value === id), 0);

describe('Crystalline model', () => {
  it('starts with open mineral solution and three distinct crystal habits', () => {
    const world = new CrystallineWorld(SEED);
    expect(new Set(world.grains.map((grain) => grain.habit))).toEqual(
      new Set(['faceted', 'hopper', 'dendritic']),
    );
    expect(occupied(world)).toBeGreaterThan(500);
    expect(occupied(world)).toBeLessThan(world.owner.length * 0.4);
    for (const grain of world.grains) expect(grainArea(world, grain.id)).toBeGreaterThan(10);
    const before = occupied(world);
    advance(world, 300);
    expect(occupied(world)).toBeGreaterThan(before);
    expect(world.history.length).toBeGreaterThan(1);
  });

  it('reproduces growth and interventions for the same seed and tick schedule', () => {
    const a = new CrystallineWorld(SEED);
    const b = new CrystallineWorld(SEED);
    for (const world of [a, b]) {
      advance(world, 90);
      world.influence('minerals', 600, 150, 0, 0);
      world.influence('cool', 600, 150, 0, 0);
      world.influence('nucleate', 600, 150, 0, 0);
      world.influence('current', 600, 150, 15, -12);
      advance(world, 120);
    }
    expect(a.owner).toEqual(b.owner);
    expect(a.solute).toEqual(b.solute);
    expect(a.relief).toEqual(b.relief);
    expect(a.audioCues).toEqual(b.audioCues);
    expect(a.history).toEqual(b.history);
  });

  it('heating dissolves exposed crystal rather than merely changing its color', () => {
    const heated = new CrystallineWorld(SEED);
    const control = new CrystallineWorld(SEED);
    const first = heated.grains[0];
    const x = (first.x / CRYSTAL_COLUMNS) * heated.width;
    const y = (first.y / CRYSTAL_ROWS) * heated.height;
    const before = grainArea(heated, first.id);
    // Heat the entire young grain using overlapping brushes.
    for (let j = -2; j <= 2; j++)
      for (let k = -2; k <= 2; k++) {
        heated.influence('heat', x + j * 36, y + k * 36, 0, 0);
      }
    advance(heated, 150);
    advance(control, 150);
    expect(grainArea(heated, first.id)).toBeLessThan(before);
    expect(grainArea(heated, first.id)).toBeLessThan(grainArea(control, first.id));
    expect(heated.audioCues.some((cue) => cue.kind === 'crystal-dissolve')).toBe(true);
  });

  it('uses mineral, cooling, flow and impurity interventions to modify local fields', () => {
    const world = new CrystallineWorld(SEED);
    const i = center(world, 600, 110);
    const concentration = world.solute[i];
    const temperature = world.temperature[i];
    world.influence('minerals', 600, 110, 0, 0);
    world.influence('cool', 600, 110, 0, 0);
    expect(world.solute[i]).toBeGreaterThan(concentration);
    expect(world.temperature[i]).toBeLessThan(temperature);
    const count = world.grains.length;
    world.influence('nucleate', 600, 110, 0, 0);
    expect(world.grains.length).toBe(count + 1);
    world.influence('nucleate', 600, 110, 0, 0);
    expect(world.grains.length).toBe(count + 1);
    world.influence('impurities', 600, 110, 0, 0);
    world.influence('current', 600, 110, 30, -30);
    expect(world.impurities[i]).toBeGreaterThan(0);
    expect(world.flowX[i]).toBeGreaterThan(0);
    expect(world.flowY[i]).toBeLessThan(0);
    advance(world, 120);
    expect(world.flowX[i]).toBeLessThan(0.9);
  });

  it('rejects invalid input and bounds fields, occupancy, histories and cue queues', () => {
    const world = new CrystallineWorld(SEED);
    const baseline = world.revision;
    world.step(NaN);
    world.step(-1);
    world.influence('heat', Infinity, 10, 0, 0);
    world.influence('minerals', -5, 10, 0, 0);
    world.influence('unknown', 500, 300, 0, 0);
    expect(world.revision).toBe(baseline);
    for (let n = 0; n < 20; n++) {
      world.influence('minerals', 620, 320, 0, 0);
      world.influence('heat', 620, 320, 0, 0);
      world.influence('current', 620, 320, 1e100, -1e100);
      advance(world, 15);
    }
    expect(
      world.solute.every((value) => Number.isFinite(value) && value >= 0 && value <= 2.400001),
    ).toBe(true);
    expect(world.temperature.every(Number.isFinite)).toBe(true);
    expect(world.relief.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(
      true,
    );
    expect(world.owner.every((id) => id <= world.grains.length)).toBe(true);
    expect(world.grains.length).toBeLessThanOrEqual(32);
    expect(world.history.length).toBeLessThanOrEqual(180);
    expect(world.audioCues.length).toBeLessThanOrEqual(32);
    expect(world.audioCues.every((cue) => Math.abs(cue.pan ?? 0) <= 1)).toBe(true);
  });
});
