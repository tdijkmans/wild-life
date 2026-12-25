import {
  FormicariumWorld,
  HEIGHT,
  MAX_NODES,
  MAX_PASSAGES,
  MAX_WORKERS,
  STORE_CAPACITY,
  SURFACE,
  WIDTH,
  traversable,
  tunnelPoint,
  type Colony,
  type Chamber,
  type Job,
} from './formicarium-world';

function run(world: FormicariumWorld, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) world.step(1 / 60);
}

/** Set up an already occupied scenario with real workers. No model hooks or forced capture. */
function station(c: Colony, node: Chamber, job: Job, wait = 100) {
  for (const a of c.workers) {
    a.node = node.id;
    a.x = node.x;
    a.y = node.y;
    a.target = -1;
    a.edge = -1;
    a.travel = 0;
    a.job = job;
    a.outside = false;
    a.workSite = -1;
    a.carried = 0;
    a.soilLoad = false;
    a.broodId = -1;
    a.wait = wait;
    a.reassign = 100;
    a.retreat = 0;
  }
}

describe('Formicarium shared nest', () => {
  it('creates reproducible biological, territorial, and structural state from seeds and tools', () => {
    const a = new FormicariumWorld(9125),
      b = new FormicariumWorld(9125);
    for (const w of [a, b]) {
      run(w, 6);
      w.influence('food', 610, 80, 0, 0);
      w.influence('moisture', 400, 390, 0, 0);
      run(w, 8);
    }
    expect(a.colonies).toEqual(b.colonies);
    expect(a.nodes).toEqual(b.nodes);
    expect(a.passages).toEqual(b.passages);
    expect(a.food).toEqual(b.food);
    expect(a.history).toEqual(b.history);
    expect(a.audioCues).toEqual(b.audioCues);
    expect(a.nodes).not.toEqual(new FormicariumWorld(9126).nodes);
    expect(a.excavated).toBeGreaterThan(6);
    expect(a.colonies.some((c) => c.collected > 0)).toBe(true);
    expect(a.colonies.some((c) => c.trail.some((v) => v > 0))).toBe(true);
  });

  it('autonomously extends the physical nest, meets rivals, raises brood and preserves population and graph invariants', () => {
    const w = new FormicariumWorld(39117);
    const initial = w.excavated;
    run(w, 90);
    expect(w.excavated).toBeGreaterThan(initial + 25);
    expect(w.population).toBeGreaterThan(w.initialWorkers);
    expect(w.colonies.every((c) => c.births > 30 && c.deaths > 0)).toBe(true);
    expect(w.colonies.some((c) => new Set(c.brood.map((b) => b.node)).size > 1)).toBe(true);
    expect(w.nodes.some((n) => n.y > SURFACE + 300)).toBe(true);
    expect(w.breaches).toBeGreaterThan(0);
    expect(
      w.passages.some((e) => e.progress === 1 && w.nodes[e.a].origin !== w.nodes[e.b].origin),
    ).toBe(true);
    expect(w.colonies.reduce((s, c) => s + c.captures, 0)).toBeGreaterThan(0);
    expect(w.colonies.reduce((s, c) => s + c.conflictDeaths, 0)).toBeGreaterThan(0);
    expect(w.collapses).toBeGreaterThan(0);
    expect(w.reopened).toBeGreaterThan(0);
    expect(w.nodes.length).toBeLessThanOrEqual(MAX_NODES);
    expect(w.passages.length).toBeLessThanOrEqual(MAX_PASSAGES);
    for (const n of w.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThanOrEqual(WIDTH);
      expect(n.y).toBeLessThanOrEqual(HEIGHT);
      expect(n.stock).toBeGreaterThanOrEqual(0);
      expect(n.stock).toBeLessThanOrEqual(STORE_CAPACITY);
      expect(n.condition).toBeGreaterThanOrEqual(0);
      expect(n.condition).toBeLessThanOrEqual(1);
      expect([-1, 0, 1]).toContain(n.owner);
      for (const id of n.links) expect([w.passages[id].a, w.passages[id].b]).toContain(n.id);
    }
    for (const e of w.passages) {
      expect(e.a).not.toBe(e.b);
      expect(w.nodes[e.a].links).toContain(e.id);
      expect(w.nodes[e.b].links).toContain(e.id);
      expect(e.progress).toBeGreaterThanOrEqual(0);
      expect(e.progress).toBeLessThanOrEqual(1);
      expect(e.condition).toBeGreaterThanOrEqual(0);
      expect(e.condition).toBeLessThanOrEqual(1);
      const p = tunnelPoint(w.nodes[e.a], w.nodes[e.b], e, 0.5);
      expect(Number.isFinite(p.x + p.y)).toBe(true);
      if (e.blocked) expect(traversable(e)).toBe(false);
    }
    for (const c of w.colonies) {
      expect(c.workers.length).toBe(130 + c.births - c.deaths);
      expect(c.brood.length + c.births + c.lostBrood).toBe(c.eggs);
      expect(c.conflictDeaths).toBeLessThanOrEqual(c.deaths);
      expect(c.food).toBeGreaterThanOrEqual(0);
      expect(c.food).toBeLessThanOrEqual(MAX_NODES * STORE_CAPACITY);
      expect(c.workers.length).toBeLessThanOrEqual(MAX_WORKERS);
      for (const a of c.workers) {
        expect(Number.isFinite(a.x + a.y + a.angle)).toBe(true);
        expect(a.node).toBeGreaterThanOrEqual(0);
        expect(a.node).toBeLessThan(w.nodes.length);
        if (a.edge >= 0) {
          expect(w.passages[a.edge].progress).toBe(1);
          expect([w.passages[a.edge].a, w.passages[a.edge].b].sort()).toEqual(
            [a.node, a.target].sort(),
          );
        }
      }
    }
  });

  it('sustained occupation transfers one real chamber and its stock, not a copied nest', () => {
    const w = new FormicariumWorld(71),
      [a, b] = w.colonies;
    const target = w.nodes[2],
      from = w.nodes[b.queen.node];
    target.stock = 48;
    station(a, w.nodes[a.queen.node], 'nurse');
    station(b, target, 'defend');
    // A completed inter-nest passage is the starting condition of this focused experiment.
    const edge = {
      ...w.passages[0],
      id: w.passages.length,
      a: from.id,
      b: target.id,
      owner: 1 as const,
      lastOwner: 1 as const,
      control: 1,
      builder: 1,
      presence: [0, 0] as [number, number],
      guards: [0, 0] as [number, number],
    };
    w.passages.push(edge);
    from.links.push(edge.id);
    target.links.push(edge.id);
    const nodeCount = w.nodes.length;
    run(w, 0.5);
    expect(target.owner).toBe(0);
    expect(target.alarm).toBeGreaterThan(0);
    run(w, 7);
    expect(target.owner).toBe(1);
    expect(b.captures).toBeGreaterThan(0);
    expect(b.seizedFood).toBeGreaterThan(0);
    expect(b.stores).toContain(target.id);
    expect(a.stores).not.toContain(target.id);
    expect(w.nodes.length).toBe(nodeCount);
    expect(w.nodes[target.id]).toBe(target);
  });

  it('blocks supply through a collapsing physical passage and allows real local repair to reopen it', () => {
    const w = new FormicariumWorld(211),
      c = w.colonies[0];
    const edge = w.passages[1],
      far = w.nodes[edge.b],
      near = w.nodes[edge.a];
    far.stock = 50;
    station(c, near, 'nurse');
    station(w.colonies[1], w.nodes[w.colonies[1].queen.node], 'nurse');
    edge.condition = 0.058;
    run(w, 1);
    expect(edge.blocked).toBe(true);
    expect(traversable(edge)).toBe(false);
    expect(c.reachable[far.id]).toBe(0);
    expect(c.stores).not.toContain(far.id);
    expect(w.collapses).toBeGreaterThan(0);
    station(c, near, 'repair', 0);
    run(w, 12);
    expect(edge.blocked).toBe(false);
    expect(traversable(edge)).toBe(true);
    expect(c.reachable[far.id]).toBe(1);
    expect(w.reopened).toBeGreaterThan(0);
    expect(c.stores).toContain(far.id);
  });

  it('moves a threatened queen along a real passage; without an escape she can die permanently', () => {
    const w = new FormicariumWorld(121),
      c = w.colonies[0],
      q = c.queen;
    const old = q.node,
      home = w.nodes[old],
      pos = { x: q.x, y: q.y };
    station(c, w.nodes[2], 'nurse');
    home.owner = 1;
    home.lastOwner = 1;
    home.control = 1;
    home.alarm = 1;
    run(w, 0.25);
    expect(q.node).toBe(old);
    expect(q.edge).toBeGreaterThanOrEqual(0);
    run(w, 8);
    expect(q.alive).toBe(true);
    expect(q.node).not.toBe(old);
    expect(q.relocations).toBeGreaterThan(0);
    expect(Math.hypot(q.x - pos.x, q.y - pos.y)).toBeGreaterThan(20);
    const trap = w.nodes[q.node];
    trap.owner = 1;
    trap.lastOwner = 1;
    trap.control = 1;
    trap.alarm = 1;
    trap.stock = 0;
    for (const id of trap.links) {
      w.passages[id].condition = 0;
      w.passages[id].blocked = true;
    }
    station(c, w.nodes[old], 'defend');
    const before = c.eggs;
    run(w, 25);
    expect(q.alive).toBe(false);
    expect(c.eggs).toBe(before);
    run(w, 5);
    expect(q.alive).toBe(false);
    expect(c.eggs).toBe(before);
  });

  it('bounds resources and environments and emits immediate position-linked tool cues', () => {
    const w = new FormicariumWorld(8);
    w.influence('food', 600, 500, 0, 0);
    expect(w.food.find((f) => Math.abs(f.x - 600) < 36 && f.y < SURFACE)).toBeDefined();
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
    const rev = w.revision;
    w.influence('food', NaN, 5, 0, 0);
    w.influence('unknown', 10, 10, 0, 0);
    w.step(-1);
    w.step(Infinity);
    expect(w.revision).toBe(rev);
  });
});
