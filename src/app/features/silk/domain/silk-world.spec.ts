import { SeededRandom } from '../../../shared/simulation/seeded-random';
import { createWeb, firstContact, inheritGenes, interpolate, webIntegrity } from './silk-web';
import { MAX_PREY, MAX_SPIDERS, SilkWorld } from './silk-world';

const genes = { span: 0.65, mesh: 0.45, strength: 0.68 };
const hub = { x: 600, y: 350 };
const advance = (world: SilkWorld, seconds: number) => {
  for (let n = 0; n < seconds * 60; n++) world.step(1 / 60);
};

describe('Silk physical capture geometry', () => {
  it('only intersects the intact laid portion of a sticky strand', () => {
    const web = createWeb(hub, genes, new SeededRandom(17));
    const s = web.strands.find((strand) => strand.kind === 'spiral')!;
    const sweep = (u: number) => {
      const p = interpolate(s.a, s.b, u);
      const dx = (s.b.y - s.a.y) / s.length;
      const dy = (s.a.x - s.b.x) / s.length;
      return firstContact(web, { x: p.x - dx, y: p.y - dy }, { x: p.x + dx, y: p.y + dy });
    };
    expect(sweep(0.3)).toBeUndefined();
    s.built = 0.5;
    expect(sweep(0.3)?.strand).toBe(s);
    expect(sweep(0.85)).toBeUndefined();
    s.built = 1;
    expect(sweep(0.85)?.strand).toBe(s);
    s.integrity = 0.12;
    expect(sweep(0.85)).toBeUndefined();
    for (const strand of web.strands) if (strand.kind !== 'spiral') strand.built = 1;
    expect(sweep(0.85)).toBeUndefined();
  });

  it('larger and denser inherited forms consume more actual strand length', () => {
    const make = (span: number, mesh: number) =>
      createWeb(hub, { ...genes, span, mesh }, new SeededRandom(1));
    expect(make(1, 0.5).totalLength).toBeGreaterThan(make(0, 0.5).totalLength);
    expect(make(0.5, 1).totalLength).toBeGreaterThan(make(0.5, 0).totalLength);
    expect(make(0.5, 1).strands.length).toBeGreaterThan(make(0.5, 0).strands.length);
    const rand = new SeededRandom(2);
    for (let i = 0; i < 100; i++) {
      const child = inheritGenes(genes, rand);
      for (const key of ['span', 'mesh', 'strength'] as const) {
        expect(child[key]).toBeGreaterThanOrEqual(0);
        expect(child[key]).toBeLessThanOrEqual(1);
        expect(Math.abs(child[key] - genes[key])).toBeLessThanOrEqual(0.1500001);
      }
    }
  });
});

describe('Silk ecology', () => {
  it('grows and repairs real silk, and consumes prey only after reaching a trapped insect', () => {
    const world = new SilkWorld(77);
    const spider = world.spiders[0];
    const strand = spider.web.strands.find((s) => s.kind === 'spiral' && s.built === 1)!;
    const insect = world.insects[0];
    const p = interpolate(strand.a, strand.b, 0.5);
    Object.assign(insect, p);
    insect.trapped = { spiderId: spider.id, strand, until: world.time + 10 };
    strand.integrity = 1;
    spider.x = p.x;
    spider.y = p.y;
    const initial = spider.energy;
    world.step(1 / 60);
    expect(world.insects.includes(insect)).toBe(false);
    expect(world.catches).toBe(1);
    expect(spider.energy).toBeGreaterThan(initial);
    const damaged = spider.web.strands.find((s) => s.built === 1 && s.kind === 'spiral')!;
    damaged.integrity = 0;
    advance(world, 30);
    expect(world.repairs).toBeGreaterThan(0);
    expect(world.laid).toBeGreaterThan(0);
    expect(world.catches).toBeGreaterThan(1);
  }, 15000);

  it('changes resource supply and thread wear through accepted local interventions', () => {
    const dry = new SilkWorld(12);
    const damp = new SilkWorld(12);
    const windy = new SilkWorld(12);
    const hub = dry.spiders[0].web.hub;
    for (const w of [dry, damp, windy]) {
      // Isolate weather wear from predation and construction.
      for (const s of w.spiders) {
        for (const thread of s.web.strands) {
          thread.built = 1;
          thread.integrity = 1;
        }
        s.target = undefined;
      }
    }
    damp.influence('dew', hub.x, hub.y, 0, 0);
    windy.influence('breeze', hub.x, hub.y, 0, 0);
    advance(dry, 1);
    advance(damp, 1);
    advance(windy, 1);
    expect(webIntegrity(damp.spiders[0].web)).toBeGreaterThan(webIntegrity(dry.spiders[0].web));
    expect(webIntegrity(windy.spiders[0].web)).toBeLessThan(webIntegrity(dry.spiders[0].web));

    const bloom = new SilkWorld(55);
    const control = new SilkWorld(55);
    bloom.influence('blossom', 600, 360, 0, 0);
    advance(bloom, 10);
    advance(control, 10);
    expect(bloom.preyArrivals).toBeGreaterThan(control.preyArrivals);
  });

  it('replays a fixed seed and intervention schedule independently of presentation', () => {
    const a = new SilkWorld(77);
    const b = new SilkWorld(77);
    for (const w of [a, b]) {
      advance(w, 6);
      w.influence('blossom', 500, 300, 0, 0);
      w.influence('breeze', 800, 450, 15, -12);
      advance(w, 22);
    }
    expect(a.spiders).toEqual(b.spiders);
    expect(a.insects).toEqual(b.insects);
    expect(a.history).toEqual(b.history);
    expect(a.audioCues).toEqual(b.audioCues);
  }, 15000);

  it('supports generational turnover with bounded populations and exact accounting', () => {
    const world = new SilkWorld(77);
    advance(world, 210);
    expect(world.births).toBeGreaterThan(0);
    expect(world.deaths).toBeGreaterThan(0);
    expect(world.spiders.some((s) => s.generation > 1)).toBe(true);
    expect(world.spiders.length).toBeLessThanOrEqual(MAX_SPIDERS);
    expect(world.insects.length).toBeLessThanOrEqual(MAX_PREY);
    expect(world.initialSpiders + world.births - world.deaths).toBe(world.spiders.length);
    expect(world.preyArrivals - world.preyDepartures - world.catches).toBe(world.insects.length);
    expect(world.relics.length).toBeLessThanOrEqual(MAX_SPIDERS);
    expect(world.events.length).toBeLessThanOrEqual(64);
    expect(world.history.length).toBeLessThanOrEqual(160);
    for (const s of world.spiders) {
      expect(Number.isFinite(s.energy)).toBe(true);
      expect(s.energy).toBeGreaterThan(0);
      expect(webIntegrity(s.web)).toBeGreaterThanOrEqual(0);
      expect(webIntegrity(s.web)).toBeLessThanOrEqual(1.0000001);
      for (const strand of s.web.strands) {
        expect(strand.built).toBeGreaterThanOrEqual(0);
        expect(strand.built).toBeLessThanOrEqual(1);
        expect(strand.integrity).toBeGreaterThanOrEqual(0);
        expect(strand.integrity).toBeLessThanOrEqual(1);
      }
    }
  }, 30000);

  it('allows true extinction without silently replenishing the spider population', () => {
    const world = new SilkWorld(77);
    for (const s of world.spiders) s.age = s.lifespan;
    advance(world, 1);
    expect(world.spiders.length).toBe(0);
    expect(world.relics.length).toBe(world.initialSpiders);
    advance(world, 17);
    expect(world.relics.length).toBe(0);
    expect(world.spiders.length).toBe(0);
    expect(world.insects.length).toBeGreaterThan(0);
  });

  it('ignores invalid steps and tools and caps temporary influences', () => {
    const world = new SilkWorld(14);
    for (const dt of [-1, 0, Infinity, NaN, 1]) world.step(dt);
    expect(world.time).toBe(0);
    world.influence('unknown', 0, 0, 0, 0);
    world.influence('dew', NaN, 0, 0, 0);
    world.influence('breeze', -1, 0, 0, 0);
    expect(world.fields).toHaveLength(0);
    expect(world.audioCues).toHaveLength(0);
    world.influence('blossom', 300, 360, 0, 0);
    expect(world.audioCues.at(-1)).toMatchObject({ kind: 'scatter', pan: -0.5, depth: 0.5 });
    for (let i = 0; i < 40; i++) world.influence('dew', 300, 300, 0, 0);
    expect(world.fields).toHaveLength(20);
  });
});
