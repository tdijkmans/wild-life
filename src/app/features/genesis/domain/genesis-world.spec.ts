import { GENESIS_CELLS, GENESIS_COLUMNS, GENESIS_ROWS, GenesisWorld } from './genesis-world';

const SEED = 22117;
const run = (w: GenesisWorld, ticks: number): void => {
  for (let i = 0; i < ticks; i++) w.step(1 / 20);
};
const metric = (w: GenesisWorld, label: string): number =>
  parseFloat(w.metrics().find((m) => m.label === label)!.value);
const at = (w: GenesisWorld, x: number, y: number): number =>
  Math.floor((y / w.height) * GENESIS_ROWS) * GENESIS_COLUMNS +
  Math.floor((x / w.width) * GENESIS_COLUMNS);

describe('Genesis aggregative behavior', () => {
  it('starts with an excitable field and autonomous cells, then forms larger dense groups', () => {
    const w = new GenesisWorld(SEED);
    expect(w.x.length).toBe(GENESIS_CELLS);
    expect(w.y.length).toBe(GENESIS_CELLS);
    expect(metric(w, 'SIGNALING')).toBeGreaterThan(5);
    expect(Math.max(...w.signal)).toBeGreaterThan(0.7);
    expect(Math.min(...w.signal)).toBeLessThan(0.1);
    const start = w.x.slice();
    const initial = metric(w, 'LARGEST GROUP');
    const adhesion = metric(w, 'ADHESION');
    let largest = initial;
    for (let i = 0; i < 12; i++) {
      run(w, 20);
      largest = Math.max(largest, metric(w, 'LARGEST GROUP'));
    }
    expect(largest).toBeGreaterThan(initial * 1.4);
    expect(Math.abs(metric(w, 'ADHESION') - adhesion)).toBeGreaterThan(0.5);
    expect(w.x.some((x, i) => Math.abs(x - start[i]) > 25)).toBe(true);
    expect(w.history.length).toBeGreaterThan(10);
    expect(w.audioCues.length).toBeGreaterThan(0);
  });

  it('reproduces equal seeded schedules independent of runner subdivision', () => {
    const a = new GenesisWorld(149);
    const b = new GenesisWorld(149);
    for (let i = 0; i < 120; i++) {
      if (i === 30) {
        for (const w of [a, b]) w.influence('signal', 500, 300, 0, 0);
      }
      a.step(1 / 20);
      for (let j = 0; j < 3; j++) b.step(1 / 60);
    }
    expect(a.x).toEqual(b.x);
    expect(a.y).toEqual(b.y);
    expect(a.signal).toEqual(b.signal);
    expect(a.food).toEqual(b.food);
    expect(a.trail).toEqual(b.trail);
    expect(a.history).toEqual(b.history);
    expect(a.audioCues).toEqual(b.audioCues);
  });

  it('changes local chemistry and motion rather than assigning a cell to a group', () => {
    const w = new GenesisWorld(SEED);
    const i = at(w, 500, 320);
    const far = at(w, 1030, 660);
    const food = w.food[i];
    const distant = w.food[far];
    w.influence('nutrients', 500, 320, 0, 0);
    expect(w.food[i]).toBeGreaterThan(food);
    expect(w.food[far]).toBe(distant);
    expect(w.audioCues.at(-1)?.kind).toBe('dose');
    w.signal[i] = 0;
    w.influence('signal', 500, 320, 0, 0);
    expect(w.signal[i]).toBeGreaterThan(0.75);
    expect(w.audioCues.at(-1)?.kind).toBe('pulse');
    w.influence('inhibit', 500, 320, 0, 0);
    expect(w.inhibitor[i]).toBeGreaterThan(0.6);
    expect(w.signal[i]).toBeLessThan(0.4);
    expect(w.audioCues.at(-1)?.kind).toBe('hush');
    w.influence('current', 500, 320, 100, -100);
    expect(w.currentX[i]).toBeGreaterThan(0);
    expect(w.currentY[i]).toBeLessThan(0);
    expect(w.audioCues.at(-1)?.kind).toBe('flow');
    expect(w.audioCues.at(-1)?.pan).toBeCloseTo((500 / w.width) * 2 - 1);
    run(w, 20);
    expect(w.currentX[i]).toBeLessThan(40);
    expect(w.x.length).toBe(GENESIS_CELLS);
  });

  it('bounds fields, motion, audio, history and invalid inputs', () => {
    const w = new GenesisWorld(901);
    const revision = w.revision;
    w.step(NaN);
    w.step(-0.2);
    w.step(Infinity);
    w.influence('current', 300, 320, NaN, 0);
    w.influence('signal', -1, 200, 0, 0);
    w.influence('unknown', 500, 320, 0, 0);
    expect(w.revision).toBe(revision);
    for (let i = 0; i < 15; i++) {
      w.influence('current', 500, 320, 10_000, -10_000);
      w.influence('nutrients', 500, 320, 0, 0);
      w.influence('signal', 500, 320, 0, 0);
      run(w, 8);
    }
    for (const field of [
      w.signal,
      w.recovery,
      w.food,
      w.inhibitor,
      w.hunger,
      w.adhesion,
      w.trail,
    ]) {
      expect(field.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true);
    }
    expect(w.x.every((x) => Number.isFinite(x) && x >= 0 && x <= w.width)).toBe(true);
    expect(w.y.every((y) => Number.isFinite(y) && y >= 0 && y <= w.height)).toBe(true);
    expect(w.currentX.every((x) => Number.isFinite(x) && Math.abs(x) <= 75)).toBe(true);
    expect(w.audioCues.length).toBeLessThanOrEqual(24);
    expect(w.history.length).toBeLessThanOrEqual(180);
  });
});
