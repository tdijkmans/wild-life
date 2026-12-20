import { SeededRandom } from '../simulation/seeded-random';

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

/** A seamless loop of overlapping, windowed resonances. Profile parameters tune its color. */
export function createEvolvingTexture(
  context: BaseAudioContext,
  root: number,
  width: number,
): AudioBuffer {
  const seconds = 12;
  const sampleRate = 12_000;
  const buffer = context.createBuffer(2, seconds * sampleRate, sampleRate);
  const random = new SeededRandom(0x490dd5);
  const partials = [2, 2.99, 4.02, 5.97, 8.01];
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  for (let grain = 0; grain < 32; grain++) {
    const start = Math.floor(random.range(0, buffer.length));
    const length = Math.round(random.range(0.65, 2.6) * sampleRate);
    const frequency = root * partials[grain % partials.length] * random.range(0.98, 1.02);
    const phase = random.range(0, Math.PI * 2);
    const drift = random.range(-0.09, 0.09);
    const level = random.range(0.042, 0.1);
    const pan = random.range(-width, width);
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      const shape = Math.sin(Math.PI * progress) ** 2;
      const angle =
        phase + Math.PI * 2 * frequency * (i / sampleRate) * (1 + drift * progress * progress);
      const sample = shape * level * (Math.sin(angle) + 0.21 * Math.sin(angle * 1.997));
      const index = (start + i) % buffer.length;
      left[index] += sample * Math.sqrt((1 - pan) / 2);
      right[index] += sample * Math.sqrt((1 + pan) / 2);
    }
  }
  return buffer;
}
