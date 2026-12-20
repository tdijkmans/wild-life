import { WorldSoundscape, worldOutputGain } from './world-soundscape';
import {
  createAudioSpace,
  mapCueSpatialPosition,
  normalizeCueDepth,
  normalizeCuePan,
} from './world-audio-space';

describe('User-controlled procedural soundscape', () => {
  it('has a quiet end, an audible default and a bounded maximum', () => {
    expect(worldOutputGain(0)).toBe(0);
    expect(worldOutputGain(100)).toBe(1.2);
    expect(worldOutputGain(300)).toBe(1.2);
    expect(worldOutputGain(75)).toBeGreaterThan(worldOutputGain(50));
    expect(worldOutputGain(75) * 0.034).toBeGreaterThan(4 * 0.26 * 0.021);
  });

  it('does not initialize or play sound merely because a world is created', async () => {
    const sound = new WorldSoundscape();
    expect(sound.enabled).toBe(false);
    sound.cue({ kind: 'bloom', strength: 1 });
    sound.modulate(1200);
    await sound.setActive(false);
    expect(sound.enabled).toBe(false);
    await sound.stop();
    expect(sound.enabled).toBe(false);
  });

  it('handles audio unavailable in a non-browser unit environment', async () => {
    const sound = new WorldSoundscape();
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') {
      expect(await sound.start('forest')).toBe(false);
    }
    await sound.stop();
  });

  it('maps left, right and distant cues to bounded spatial parameters', () => {
    expect(normalizeCuePan(-3)).toBe(-1);
    expect(normalizeCuePan(3)).toBe(1);
    expect(normalizeCuePan(Number.NaN)).toBe(0);

    const left = mapCueSpatialPosition(-1, 0);
    const right = mapCueSpatialPosition(1, 1);
    const neutral = mapCueSpatialPosition(undefined, undefined);

    expect(left.pan).toBe(-1);
    expect(right.pan).toBe(1);
    expect(neutral.pan).toBe(0);
    expect(left.depth).toBe(0);
    expect(right.depth).toBe(1);
    expect(left.gain).toBeLessThan(right.gain);
    expect(left.lowpass).toBeLessThan(right.lowpass);
    expect(left.reverbSend).toBeGreaterThan(right.reverbSend);
  });

  it('uses a neutral depth fallback and keeps mono folding meaningful', () => {
    const neutral = mapCueSpatialPosition(0, undefined);
    expect(normalizeCueDepth(undefined)).toBe(0.5);
    expect(neutral.depth).toBe(0.5);
    expect(neutral.gain).toBeGreaterThan(0);
    expect(neutral.lowpass).toBeGreaterThan(2000);
  });

  it('creates bounded reverb and disposes its reflection graph', () => {
    let disconnected = 0;
    let stopped = 0;
    const node = () =>
      ({
        gain: { value: 0 },
        frequency: { value: 0 },
        Q: { value: 0 },
        pan: { value: 0 },
        delayTime: { value: 0 },
        buffer: undefined,
        connect: () => node(),
        disconnect: () => {
          disconnected++;
        },
        start: () => undefined,
        stop: () => {
          stopped++;
        },
      }) as unknown as AudioNode;
    const context = {
      sampleRate: 48000,
      createConvolver: () => node(),
      createGain: () => node(),
      createDelay: () => node(),
      createOscillator: () => node(),
      createBiquadFilter: () => node(),
      createStereoPanner: () => node(),
      createBuffer: (_channels: number, length: number) =>
        ({
          numberOfChannels: 2,
          getChannelData: () => new Float32Array(length),
        }) as unknown as AudioBuffer,
    } as unknown as BaseAudioContext;

    const space = createAudioSpace(context, node(), node(), 300);
    expect(space.reverbInput).toBeDefined();
    space.dispose();
    expect(stopped).toBe(2);
    expect(disconnected).toBeGreaterThan(0);
  });
});
