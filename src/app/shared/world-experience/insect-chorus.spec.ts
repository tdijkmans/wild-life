import { describe, expect, it } from 'vitest';
import { FlashOnsets } from './insect-chorus';

describe('FlashOnsets', () => {
  const emitter = { id: 1, phase: 6, pan: 0.4, depth: 0.5 };

  it('detects a phase wrap exactly once', () => {
    const detector = new FlashOnsets();
    expect(detector.observe([emitter])).toEqual([]);
    const flash = { ...emitter, phase: 0.1 };
    expect(detector.observe([flash])).toEqual([flash]);
    expect(detector.observe([flash])).toEqual([]);
  });

  it('does not replay flashes after reset or removal', () => {
    const detector = new FlashOnsets();
    detector.observe([emitter]);
    detector.reset();
    expect(detector.observe([{ ...emitter, phase: 0.1 }])).toEqual([]);
    detector.observe([]);
    expect(detector.observe([emitter])).toEqual([]);
  });
});
