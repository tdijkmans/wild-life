import { describe, expect, it } from 'vitest';
import { PhysarumWorld } from './physarum-world';

describe('PhysarumWorld', () => {
  it('grows deterministically with bounded transport connections', () => {
    const a = new PhysarumWorld(42);
    const b = new PhysarumWorld(42);
    for (let i = 0; i < 1800; i++) {
      a.step(1 / 60);
      b.step(1 / 60);
    }
    expect(a.nodes).toEqual(b.nodes);
    expect(a.veins).toEqual(b.veins);
    expect(a.nodes.length).toBeGreaterThan(1);
    expect(a.nodes.length).toBeLessThanOrEqual(600);
    expect(a.veins.length).toBeLessThanOrEqual(1800);
    expect(a.veins.every((v) => Number.isFinite(v.flow))).toBe(true);
  });

  it('accepts food interventions and rejects invalid coordinates', () => {
    const world = new PhysarumWorld(42);
    world.influence('nutrient', 600, 360, 0, 0);
    expect(world.food.length).toBe(13);
    world.influence('nutrient', NaN, 360, 0, 0);
    expect(world.food.length).toBe(13);
  });
});
