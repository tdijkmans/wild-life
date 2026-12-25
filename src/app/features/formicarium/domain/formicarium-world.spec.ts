import {
  FormicariumWorld,
  HEIGHT,
  MAX_NODES,
  MAX_WORKERS,
  SURFACE,
  WIDTH,
  tunnelPoint,
} from './formicarium-world';

function run(world: FormicariumWorld, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) world.step(1 / 60);
}

describe('Formicarium', () => {
  it('creates a reproducible population, traffic, food and excavation from seed and interventions', () => {
    const a = new FormicariumWorld(9125);
    const b = new FormicariumWorld(9125);
    for (const w of [a, b]) {
      run(w, 6);
      w.influence('food', 610, 80, 0, 0);
      w.influence('moisture', 400, 390, 0, 0);
      run(w, 8);
    }
    expect(a.colonies).toEqual(b.colonies);
    expect(a.food).toEqual(b.food);
    expect(a.history).toEqual(b.history);
    expect(a.audioCues).toEqual(b.audioCues);
    expect(a.colonies).not.toEqual(new FormicariumWorld(9126).colonies);
    expect(a.excavated).toBeGreaterThan(6);
    expect(a.colonies.some((c) => c.collected > 0)).toBe(true);
    expect(a.colonies.some((c) => c.trail.some((v) => v > 0))).toBe(true);
  });

  it('grows underground architecture, relocates brood and raises and loses workers without a scripted lifecycle', () => {
    const w = new FormicariumWorld(39117);
    const initial = w.excavated;
    run(w, 60);
    expect(w.excavated).toBeGreaterThan(initial + 25);
    expect(w.population).toBeGreaterThan(w.initialWorkers);
    expect(w.colonies.every((c) => c.births > 30 && c.deaths > 0)).toBe(true);
    expect(w.colonies.some((c) => new Set(c.brood.map((b) => b.node)).size > 1)).toBe(true);
    expect(w.colonies.some((c) => c.nodes.some((n) => n.y > SURFACE + 300))).toBe(true);
    for (const c of w.colonies) {
      expect(c.workers.length).toBe(130 + c.births - c.deaths);
      expect(c.brood.length + c.births + c.lostBrood).toBe(c.eggs);
      expect(c.food).toBeGreaterThanOrEqual(0);
      expect(c.food).toBeLessThanOrEqual(320);
      expect(c.nodes.length).toBeLessThanOrEqual(MAX_NODES);
      expect(c.workers.length).toBeLessThanOrEqual(MAX_WORKERS);
      for (const n of c.nodes) {
        expect(n.x).toBeGreaterThanOrEqual(0);
        expect(n.x).toBeLessThanOrEqual(WIDTH);
        expect(n.y).toBeLessThanOrEqual(HEIGHT);
        expect(n.progress).toBeGreaterThanOrEqual(0);
        expect(n.progress).toBeLessThanOrEqual(1);
        if (n.parent >= 0) {
          expect(n.parent).toBeLessThan(n.id);
          expect(c.nodes[n.parent].children).toContain(n.id);
          const midpoint = tunnelPoint(c.nodes[n.parent], n, 0.5);
          expect(Number.isFinite(midpoint.x + midpoint.y)).toBe(true);
        }
      }
      for (const ant of c.workers) {
        expect(Number.isFinite(ant.x + ant.y + ant.angle)).toBe(true);
        expect(ant.node).toBeGreaterThanOrEqual(0);
        expect(ant.node).toBeLessThan(c.nodes.length);
        if (ant.target >= 0) expect(c.nodes[ant.target].progress).toBe(1);
      }
    }
  });

  it('bounds resources and environments and emits immediate position-linked tool cues', () => {
    const w = new FormicariumWorld(8);
    w.influence('food', 600, 500, 0, 0);
    const food = w.food.find((f) => Math.abs(f.x - 600) < 36 && f.y < SURFACE);
    expect(food).toBeDefined();
    for (let i = 0; i < 70; i++) {
      w.influence('food', i * 19, 40, 0, 0);
      w.influence('moisture', 100, i * 10, 0, 0);
      w.influence('compact', 1100, i * 10, 0, 0);
    }
    expect(w.food.length).toBeLessThanOrEqual(36);
    expect(w.soil.length).toBeLessThanOrEqual(24);
    expect(w.audioCues.length).toBeLessThanOrEqual(24);
    expect(w.audioCues.at(-1)?.kind).toBe('tack');
    expect(w.audioCues.at(-1)?.pan).toBeGreaterThan(0.7);
    expect(w.food.every((f) => f.amount >= 0 && f.amount <= f.capacity)).toBe(true);
    const revision = w.revision;
    w.influence('food', NaN, 5, 0, 0);
    w.influence('unknown', 10, 10, 0, 0);
    w.step(-1);
    w.step(Infinity);
    expect(w.revision).toBe(revision);
  });
});
