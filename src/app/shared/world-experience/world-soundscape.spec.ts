import {
  AdaptiveAudioScene,
  AudioVariation,
  WorldSoundscape,
  WorldVoicePool,
  worldOutputGain,
} from './world-soundscape';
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

  it('reproduces an audio seed without immediately repeating variants', () => {
    const first = new AudioVariation(4242);
    const replay = new AudioVariation(4242);
    const values = Array.from({ length: 40 }, () => first.variant('bubble'));
    const replayed = Array.from({ length: 40 }, () => replay.variant('bubble'));

    expect(replayed).toEqual(values);
    for (let index = 1; index < values.length; index++) {
      expect(values[index]).not.toBe(values[index - 1]);
    }

    first.reset();
    expect(Array.from({ length: 40 }, () => first.variant('bubble'))).toEqual(values);
  });

  it('caps active voices, evicts routine voices, and cleans them on stop', () => {
    const pool = new WorldVoicePool(2);
    const stops: string[] = [];
    const cleanups: string[] = [];
    const landmark = pool.add(
      () => stops.push('landmark'),
      () => cleanups.push('landmark'),
      2,
    );
    pool.add(
      () => stops.push('routine'),
      () => cleanups.push('routine'),
      0,
    );
    pool.add(
      () => stops.push('close'),
      () => cleanups.push('close'),
      1,
    );

    expect(pool.size).toBe(2);
    expect(stops).toEqual(['routine']);
    expect(cleanups).toEqual(['routine']);
    expect(landmark.active()).toBe(true);

    pool.clear();
    expect(pool.size).toBe(0);
    expect(stops).toEqual(['routine', 'landmark', 'close']);
    expect(cleanups).toEqual(['routine', 'landmark', 'close']);
  });

  it('releases an ended voice immediately', () => {
    const pool = new WorldVoicePool(2);
    let cleaned = 0;
    const voice = pool.add(
      () => undefined,
      () => {
        cleaned++;
      },
    );

    voice.ended();
    voice.ended();
    expect(pool.size).toBe(0);
    expect(cleaned).toBe(1);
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

describe('AdaptiveAudioScene', () => {
  it('smooths abrupt changes and keeps observations bounded', () => {
    const scene = new AdaptiveAudioScene();
    const first = scene.update(1, 1, 0.14);
    expect(first.activity).toBeGreaterThan(0);
    expect(first.activity).toBeLessThan(0.2);
    expect(first.detail).toBeLessThan(first.activity);
    for (let i = 0; i < 30; i++) scene.update(2, 2, 0.2);
    const settled = scene.update(1, 1, 0.2);
    expect(settled.activity).toBeGreaterThan(0.9);
    expect(settled.activity).toBeLessThanOrEqual(1);
    expect(settled.busy).toBe(true);
  });

  it('retains the activity state within the hysteresis band and resets cleanly', () => {
    const scene = new AdaptiveAudioScene();
    for (let i = 0; i < 20; i++) scene.update(1, 1, 0.5);
    for (let i = 0; i < 20; i++) scene.update(0.5, 0.5, 0.5);
    expect(scene.update(0.5, 0.5, 0.5).busy).toBe(true);
    for (let i = 0; i < 20; i++) scene.update(0, 0, 0.5);
    expect(scene.update(0, 0, 0.5).busy).toBe(false);
    scene.reset();
    expect(scene.update(Number.NaN, Infinity, 0)).toEqual({
      activity: 0,
      detail: 0,
      busy: false,
    });
  });
});
