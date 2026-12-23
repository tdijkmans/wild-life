import { TermiteWorld } from './termite-world';

describe('Termite', () => {
  it('excavates and conserves material while workers remain in open cells', () => {
    const world = new TermiteWorld(72931);
    const initial = world.soil.reduce((sum, cell) => sum + cell, 0);
    for (let i = 0; i < 3600; i++) world.step(1 / 60);
    expect(world.excavations).toBeGreaterThan(0);
    expect(world.deposits).toBeGreaterThan(0);
    expect(
      world.soil.reduce((sum, cell) => sum + cell, 0) +
        world.workers.filter((worker) => worker.carrying).length,
    ).toBe(initial);
    expect(world.workers.every((worker) => world.soil[worker.cell] === 0)).toBe(true);
  });

  it('replays the same seeded interventions', () => {
    const a = new TermiteWorld(42);
    const b = new TermiteWorld(42);
    for (const world of [a, b]) {
      world.influence('mist', 600, 160, 0, 0);
      for (let i = 0; i < 600; i++) world.step(1 / 60);
    }
    expect(a.soil).toEqual(b.soil);
    expect(a.workers).toEqual(b.workers);
    expect(a.air).toEqual(b.air);
  });
});
