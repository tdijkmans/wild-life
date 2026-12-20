import { WorldFoleyQueue } from './world-foley';

describe(WorldFoleyQueue.name, () => {
  it('plays nearby impacts promptly and groups repeats at the strongest position', () => {
    const queue = new WorldFoleyQueue();
    queue.add({ kind: 'pebble-impact', strength: 0.8, pan: -0.5 }, 0);
    queue.add({ kind: 'membrane-rupture', strength: 0.3, pan: 0.5 }, 0);
    queue.add({ kind: 'membrane-rupture', strength: 0.6, pan: 0.25 }, 0);
    expect(queue.next(0)).toEqual({ kind: 'pebble-impact', strength: 0.8, pan: -0.5 });
    expect(queue.next(0.04)).toBeUndefined();
    expect(queue.next(0.06)).toEqual({ kind: 'membrane-rupture', strength: 0.636, pan: 0.25 });
    expect(queue.next(0.4)).toBeUndefined();
  });

  it('drops cooling-down repeats rather than playing them after the visible event', () => {
    const queue = new WorldFoleyQueue();
    queue.add({ kind: 'pulse', strength: 0.4 }, 0);
    expect(queue.next(0)?.kind).toBe('pulse');
    queue.add({ kind: 'pulse', strength: 0.4 }, 2);
    queue.add({ kind: 'division', strength: 0.7 }, 2);
    expect(queue.next(2)?.kind).toBe('division');
    expect(queue.next(2.2)).toBeUndefined();
    expect(queue.next(4)).toBeUndefined();
    queue.add({ kind: 'pulse', strength: 0.4 }, 4);
    expect(queue.next(4)?.kind).toBe('pulse');
  });

  it('prioritizes structural changes without retaining a stale background backlog', () => {
    const queue = new WorldFoleyQueue();
    queue.add({ kind: 'graze', strength: 0.3 }, 0);
    expect(queue.next(0)?.kind).toBe('graze');
    queue.add({ kind: 'food-contact', strength: 0.3 }, 0.1);
    queue.add({ kind: 'prey-catch', strength: 0.7, pan: -0.5 }, 0.2);
    queue.add({ kind: 'hyphal-branch', strength: 0.59, pan: 0.5 }, 0.3);
    expect(queue.next(0.31)?.kind).toBe('prey-catch');
    expect(queue.next(0.4)?.kind).toBe('hyphal-branch');
    expect(queue.next(0.71)).toBeUndefined();
  });

  it('does not refresh old cue timestamps when fast simulation steps merge repeats', () => {
    const queue = new WorldFoleyQueue();
    queue.add({ kind: 'pebble-impact', strength: 0.4 }, 0);
    queue.add({ kind: 'pebble-impact', strength: 0.8 }, 0.1);
    expect(queue.next(0.13)).toBeUndefined();
    queue.add({ kind: 'pebble-impact', strength: 0.5 }, 0.14);
    expect(queue.next(0.14)?.strength).toBe(0.5);
  });

  it('discards stale events and clears cooldowns on pause or restart', () => {
    const queue = new WorldFoleyQueue();
    queue.add({ kind: 'rain', strength: 0.5 }, 0);
    expect(queue.next(0.41)).toBeUndefined();
    queue.add({ kind: 'division', strength: 0.5 }, 2);
    expect(queue.next(2)?.kind).toBe('division');
    queue.add({ kind: 'rain', strength: 0.5 }, 2);
    queue.clear();
    expect(queue.next(2)).toBeUndefined();
    queue.add({ kind: 'division', strength: 0.5 }, 2.01);
    expect(queue.next(2.01)?.kind).toBe('division');
  });
});
