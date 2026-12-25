import { SeededRandom } from '../simulation/seeded-random';
import type { WorldSoundProfile } from './world-protocol';

export interface AudioSpatialMapping {
  readonly pan: number;
  readonly depth: number;
  readonly gain: number;
  readonly lowpass: number;
  readonly reverbSend: number;
}

export function normalizeCuePan(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
}

export function normalizeCueDepth(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : 0.5;
}

export function mapCueSpatialPosition(
  pan: number | undefined,
  depth: number | undefined,
): AudioSpatialMapping {
  const normalizedDepth = normalizeCueDepth(depth);
  return {
    pan: normalizeCuePan(pan),
    depth: normalizedDepth,
    gain: 0.72 + normalizedDepth * 0.28,
    lowpass: 2200 + normalizedDepth * 7000,
    reverbSend: 0.02 + (1 - normalizedDepth) * 0.09,
  };
}

export interface AudioSpace {
  readonly reverbInput: GainNode;
  readonly dispose: () => void;
}

export function createAudioSpace(
  context: BaseAudioContext,
  input: AudioNode,
  output: AudioNode,
  room: number,
): AudioSpace {
  const boundedRoom = Math.max(0.5, Math.min(3.5, Number.isFinite(room) ? room : 1));
  const reverb = context.createConvolver();
  const duration = 1.1 + boundedRoom * 1.15;
  const impulse = context.createBuffer(
    2,
    Math.ceil(context.sampleRate * duration),
    context.sampleRate,
  );
  const random = new SeededRandom(0x7ab19);
  for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
    const samples = impulse.getChannelData(channel);
    let softened = 0;
    for (let i = 0; i < samples.length; i++) {
      softened += (random.next() * 2 - 1 - softened) * 0.19;
      const seconds = i / context.sampleRate;
      const diffusion = Math.min(1, seconds / 0.035);
      samples[i] = softened * diffusion * (1 - seconds / duration) ** 2.8;
    }
  }
  reverb.buffer = impulse;
  const wet = context.createGain();
  wet.gain.value = 0.06 + (boundedRoom / 3.5) * 0.12;
  input.connect(reverb).connect(wet).connect(output);
  const reverbInput = context.createGain();
  reverbInput.gain.value = 0.06;
  reverbInput.connect(reverb);
  const reflections: Array<
    OscillatorNode | DelayNode | BiquadFilterNode | StereoPannerNode | GainNode
  > = [];
  const reflectionOscillators: OscillatorNode[] = [];

  // Two slowly moving, filtered reflections create width and pitch drift.
  for (const [seconds, position, rate] of [
    [0.124, -0.75, 0.096],
    [0.213, 0.75, 0.071],
  ]) {
    const delay = context.createDelay(0.4);
    delay.delayTime.value = seconds;
    const drift = context.createOscillator();
    drift.frequency.value = rate;
    reflectionOscillators.push(drift);
    const depth = context.createGain();
    depth.gain.value = 0.006;
    drift.connect(depth).connect(delay.delayTime);
    drift.start();
    const color = context.createBiquadFilter();
    color.type = 'lowpass';
    color.frequency.value = 1650;
    color.Q.value = 0.2;
    const pan = context.createStereoPanner();
    pan.pan.value = position;
    const level = context.createGain();
    level.gain.value = 0.08;
    input.connect(delay).connect(color).connect(pan).connect(level).connect(output);
    reflections.push(delay, depth, drift, color, pan, level);
  }
  return {
    reverbInput,
    dispose: () => {
      for (const oscillator of reflectionOscillators) {
        try {
          oscillator.stop();
        } catch {
          // It may already have stopped.
        }
      }
      for (const node of [reverb, wet, reverbInput, ...reflections]) {
        try {
          node.disconnect();
        } catch {
          // A closed audio context may have already disconnected its graph.
        }
      }
    },
  };
}

type TextureMaterial = 'air' | 'water' | 'fiber' | 'electric' | 'elastic' | 'pulse' | 'rotor';
type TextureRecipe = readonly [
  material: TextureMaterial,
  density: number,
  minSeconds: number,
  maxSeconds: number,
  color: number,
  roughness: number,
  seed: number,
];

/** Actual synthesis parameters, not descriptive identity metadata. */
export const worldTextures: Readonly<Record<WorldSoundProfile, TextureRecipe>> = {
  ecosystem: ['fiber', 36, 0.3, 1.6, 0.13, 0.38, 101],
  sky: ['air', 42, 0.5, 2.4, 0.24, 0.26, 102],
  meadow: ['fiber', 48, 0.16, 0.8, 0.19, 0.62, 103],
  forest: ['fiber', 26, 0.5, 2.2, 0.09, 0.44, 104],
  abyss: ['water', 18, 1.4, 3.8, 0.035, 0.12, 105],
  twilight: ['electric', 28, 0.12, 0.65, 0.22, 0.18, 106],
  reef: ['water', 48, 0.18, 1.1, 0.18, 0.48, 107],
  microbial: ['electric', 56, 0.09, 0.45, 0.16, 0.65, 108],
  neural: ['electric', 38, 0.06, 0.28, 0.42, 0.82, 109],
  tissue: ['elastic', 20, 1.2, 3.2, 0.05, 0.1, 110],
  chromatic: ['elastic', 40, 0.45, 1.7, 0.17, 0.32, 111],
  islands: ['air', 24, 1.0, 3.0, 0.12, 0.16, 112],
  vascular: ['pulse', 24, 0.45, 1.4, 0.045, 0.22, 113],
  pollen: ['air', 52, 0.12, 0.75, 0.36, 0.38, 114],
  pond: ['water', 22, 0.65, 2.4, 0.09, 0.18, 115],
  estuary: ['water', 32, 0.9, 3.1, 0.065, 0.35, 116],
  membrane: ['elastic', 26, 0.4, 1.8, 0.08, 0.26, 117],
  osmotic: ['pulse', 46, 0.12, 0.55, 0.25, 0.48, 118],
  mitotic: ['pulse', 20, 0.3, 1.2, 0.11, 0.3, 119],
  hyphal: ['fiber', 30, 0.7, 2.8, 0.055, 0.28, 120],
  termite: ['fiber', 45, 0.12, 0.7, 0.11, 0.78, 122],
  diatom: ['elastic', 34, 0.3, 1.8, 0.32, 0.12, 123],
  formicarium: ['fiber', 42, 0.23, 1.05, 0.095, 0.64, 125],
  genesis: ['pulse', 31, 0.6, 2.5, 0.08, 0.27, 124],
  flagellar: ['rotor', 44, 0.25, 1.3, 0.2, 0.54, 121],
};

const materialPartials: Record<TextureMaterial, readonly number[]> = {
  air: [2.1, 4.7, 8.3],
  water: [1.1, 2.7, 4.4],
  fiber: [2.3, 5.2, 7.1],
  electric: [3.7, 7.9, 11.3],
  elastic: [1.3, 2.1, 3.6],
  pulse: [1.0, 2.8, 4.9],
  rotor: [2.2, 3.9, 6.7],
};

/** Deterministic, circular overlap-add synthesis with material-specific excitation. */
export function createEvolvingTexture(
  context: BaseAudioContext,
  root: number,
  width: number,
  profile: WorldSoundProfile = 'forest',
): AudioBuffer {
  const sampleRate = 12_000;
  const buffer = context.createBuffer(2, 12 * sampleRate, sampleRate);
  const [material, density, minSeconds, maxSeconds, color, roughness, seed] =
    worldTextures[profile];
  const random = new SeededRandom(seed);
  const partials = materialPartials[material];
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  for (let grain = 0; grain < density; grain++) {
    const start = Math.floor(random.range(0, buffer.length));
    const length = Math.round(random.range(minSeconds, maxSeconds) * sampleRate);
    const frequency = root * partials[grain % partials.length] * random.range(0.94, 1.06);
    const phase = random.range(0, Math.PI * 2);
    const drift = random.range(-0.16, 0.16);
    const level = random.range(0.025, 0.065);
    const pan = random.range(-width, width);
    const leftGain = Math.sqrt((1 - pan) / 2);
    const rightGain = Math.sqrt((1 + pan) / 2);
    let noise = 0;
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      const shape = Math.sin(Math.PI * progress) ** 2;
      const angle =
        phase + Math.PI * 2 * frequency * (i / sampleRate) * (1 + drift * progress * progress);
      noise += (random.next() * 2 - 1 - noise) * color;
      const tone = Math.sin(angle);
      const texture = {
        air: noise * 1.8 + tone * 0.12,
        water: tone * 0.55 + Math.sin(angle * 1.41) * 0.25 + noise * 0.4,
        fiber: noise * (1 + roughness * Math.sin(angle * 0.17)) + tone * 0.2,
        electric: tone * (0.5 + 0.5 * Math.sin(angle * 0.23)) + noise * roughness,
        elastic: tone * 0.7 + Math.sin(angle * 1.013) * 0.3 + noise * 0.15,
        pulse: tone * (0.3 + 0.7 * Math.sin(Math.PI * progress) ** 4) + noise * 0.3,
        rotor: tone * (0.6 + 0.4 * Math.sin(angle * 0.08)) + noise * roughness,
      }[material];
      const sample = shape * level * texture;
      const index = (start + i) % buffer.length;
      left[index] += sample * leftGain;
      right[index] += sample * rightGain;
    }
  }

  // Attenuate only: retain quiet textures and bound dense overlap peaks.
  let peak = 0;
  for (let i = 0; i < buffer.length; i++) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  if (peak > 0.18) {
    const scale = 0.18 / peak;
    for (let i = 0; i < buffer.length; i++) {
      left[i] *= scale;
      right[i] *= scale;
    }
  }
  return buffer;
}
