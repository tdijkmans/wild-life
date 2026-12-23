import { DiatomWorld } from './diatom-world';

describe('Diatom', () => {
  it('divides under favorable conditions and stays bounded', () => {
    const world = new DiatomWorld(38291);
    for (let i = 0; i < 7200; i++) world.step(1 / 60);
    expect(world.divisions).toBeGreaterThan(0);
    expect(world.cells.length).toBeLessThanOrEqual(180);
    expect(world.cells.every((cell) => Number.isFinite(cell.x) && cell.size > 0)).toBe(true);
  });

  it('replays seeded interventions deterministically', () => {
    const a = new DiatomWorld(42);
    const b = new DiatomWorld(42);
    for (const world of [a, b]) {
      world.influence('silica', 600, 360, 0, 0);
      for (let i = 0; i < 600; i++) world.step(1 / 60);
    }
    expect(a.cells).toEqual(b.cells);
    expect(a.history).toEqual(b.history);
  });
});
