import { SeededRandom } from '../simulation/seeded-random';
import { audioDesign, toolSound } from './world-audio-design';
import { DEFAULT_SOUND_LEVELS, normalizeSoundLevels, type SoundLevels } from './world-audio-volume';
import {
  createAudioSpace,
  createEvolvingTexture,
  mapCueSpatialPosition,
  normalizeCueDepth,
  normalizeCuePan,
  type AudioSpace,
} from './world-audio-space';
import {
  decodeFieldAsset,
  fieldAssets,
  fieldBeds,
  fieldCue,
  type FieldAsset,
} from './world-field-audio';
import {
  eventSounds,
  frequentCueVariants,
  foleyPriority,
  WorldFoleyQueue,
  type AudibleEvent,
  type CueKind,
} from './world-foley';
import type { WorldAudioScene, WorldSoundProfile } from './world-protocol';

export type SoundscapeProfile = WorldSoundProfile;

type Motion = 'breath' | 'tide' | 'flutter' | 'pulse' | 'swarm';

type Palette = readonly [
  root: number,
  grain: number,
  rate: number,
  width: number,
  motion: Motion,
  room: number,
];
const palettes: Record<SoundscapeProfile, Palette> = {
  forest: [75, 1450, 0.27, 0.65, 'flutter', 1.25],
  abyss: [49, 390, 0.14, 0.52, 'tide', 3.1],
  sky: [83, 1850, 0.38, 0.8, 'swarm', 1.05],
  meadow: [69, 470, 0.21, 0.48, 'pulse', 1.32],
  twilight: [57, 2000, 0.46, 0.65, 'flutter', 1.59],
  reef: [65, 830, 0.24, 0.55, 'tide', 2.55],
  microbial: [46, 590, 0.32, 0.35, 'swarm', 1.38],
  ecosystem: [55, 690, 0.19, 0.7, 'breath', 1.74],
  neural: [73, 2460, 0.86, 0.71, 'flutter', 1.16],
  tissue: [62, 530, 0.16, 0.4, 'breath', 2.44],
  chromatic: [82, 1090, 0.33, 0.73, 'swarm', 1.82],
  islands: [65, 1330, 0.115, 0.83, 'tide', 2.12],
  vascular: [49, 350, 0.18, 0.48, 'tide', 1.39],
  pollen: [87, 2360, 0.43, 0.81, 'swarm', 0.9],
  pond: [64, 930, 0.15, 0.68, 'breath', 1.87],
  estuary: [43, 620, 0.12, 0.83, 'tide', 3],
  membrane: [58, 715, 0.26, 0.62, 'breath', 2.16],
  osmotic: [61, 1220, 0.73, 0.9, 'flutter', 1.28],
  mitotic: [78, 520, 0.2, 0.38, 'pulse', 2.05],
  hyphal: [47, 441, 0.29, 0.76, 'tide', 2.66],
  termite: [52, 740, 0.38, 0.62, 'pulse', 1.2],
  crystalline: [92, 1750, 0.24, 0.8, 'breath', 0.75],
  diatom: [92, 1750, 0.24, 0.8, 'breath', 2.4],
  flagellar: [64, 1640, 0.61, 0.73, 'swarm', 1.44],
};

interface SpatialLayer {
  gain: GainNode;
  pan: StereoPannerNode;
  filter: BiquadFilterNode;
}

interface FlowVoice extends SpatialLayer {
  oscillator: OscillatorNode;
}

interface Voice {
  oscillator: OscillatorNode;
  gain: GainNode;
}

export const MAX_ACTIVE_AUDIO_VOICES = 16;
const AUDIO_VARIATION_SEED = 0xc1a761;

interface ActiveAudioVoice {
  readonly priority: number;
  readonly order: number;
  cancel: () => void;
}

export interface ManagedAudioVoice {
  readonly active: () => boolean;
  readonly ended: () => void;
}

/** Bounds transient sampled and procedural sources in one priority-aware pool. */
export class WorldVoicePool {
  private readonly active = new Set<ActiveAudioVoice>();
  private nextOrder = 0;

  constructor(private readonly limit = MAX_ACTIVE_AUDIO_VOICES) {}

  get size(): number {
    return this.active.size;
  }

  add(stop: () => void, cleanup: () => void, priority = 0): ManagedAudioVoice {
    let finished = false;
    const voice: ActiveAudioVoice = {
      priority,
      order: this.nextOrder++,
      cancel: () => {
        if (finished) return;
        try {
          stop();
        } catch {
          // A source can already be stopped by the audio engine.
        }
        voice.cancel = () => undefined;
        finished = true;
        this.active.delete(voice);
        cleanup();
      },
    };
    this.active.add(voice);
    if (this.active.size > this.limit) {
      let evicted: ActiveAudioVoice | undefined;
      for (const candidate of this.active) {
        if (
          !evicted ||
          candidate.priority < evicted.priority ||
          (candidate.priority === evicted.priority && candidate.order < evicted.order)
        ) {
          evicted = candidate;
        }
      }
      evicted?.cancel();
    }
    return {
      active: () => this.active.has(voice),
      ended: voice.cancel,
    };
  }

  clear(): void {
    for (const voice of [...this.active]) voice.cancel();
  }
}

export class AudioVariation {
  private random: SeededRandom;
  private readonly lastVariant = new Map<CueKind, CueKind>();

  constructor(private readonly seed = AUDIO_VARIATION_SEED) {
    this.random = new SeededRandom(seed);
  }

  reset(): void {
    this.random = new SeededRandom(this.seed);
    this.lastVariant.clear();
  }

  variant(kind: CueKind): CueKind {
    const variants = frequentCueVariants[kind];
    if (!variants?.length) return kind;
    const previous = this.lastVariant.get(kind);
    const available =
      variants.length > 1 && previous
        ? variants.filter((candidate) => candidate !== previous)
        : variants;
    const selected = available[this.random.integer(0, available.length)] ?? kind;
    this.lastVariant.set(kind, selected);
    return selected;
  }

  range(min: number, max: number): number {
    return this.random.range(min, max);
  }
}

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));
}

/** Smooth scene observations independently of the simulation and render frame rate. */
export class AdaptiveAudioScene {
  private activity = 0;
  private detail = 0;
  private busy = false;

  update(activity: number, detail: number, elapsed: number) {
    const dt = clamp(elapsed, 0, 1);
    const target = clamp(activity);
    const detailTarget = clamp(detail);
    this.activity += (target - this.activity) * (1 - Math.exp(-dt / 1.4));
    this.detail += (detailTarget - this.detail) * (1 - Math.exp(-dt / 2.2));
    if (this.activity >= 0.62) this.busy = true;
    else if (this.activity <= 0.38) this.busy = false;
    return { activity: this.activity, detail: this.detail, busy: this.busy };
  }

  reset(): void {
    this.activity = 0;
    this.detail = 0;
    this.busy = false;
  }
}

export function worldOutputGain(percent: number): number {
  return 1.2 * (clamp(percent, 0, 100) / 100) ** 2;
}

/** Procedural sound, driven by read-only scene observations. */
export class WorldSoundscape {
  private context?: AudioContext;
  private master?: GainNode;
  private ambienceVolume?: GainNode;
  private eventsVolume?: GainNode;
  private ambienceDuck?: GainNode;
  private textureBed?: GainNode;
  private textureSource?: AudioBufferSourceNode;
  private generatedBed?: GainNode;
  private recordedBed?: {
    source: AudioBufferSourceNode;
    gain: GainNode;
    filter: BiquadFilterNode;
    soften: BiquadFilterNode;
  };
  private assetLoad?: AbortController;
  private readonly recordings = new Map<FieldAsset, AudioBuffer>();
  private mellowWave?: PeriodicWave;
  private eventBus?: GainNode;
  private audioSpace?: AudioSpace;
  private scenePan = 0;
  private readonly foley = new WorldFoleyQueue();
  private readonly variation: AudioVariation;
  private readonly activeVoices = new WorldVoicePool();
  private lastGesture = -Infinity;
  private noise?: AudioBuffer;
  private readonly layers = new Map<number, SpatialLayer & { oscillator: OscillatorNode }>();
  private drag?: FlowVoice;
  private dampening?: { pan: number; until: number };
  private readonly voices: Voice[] = [];
  private profile: SoundscapeProfile = 'forest';
  private desiredActive = true;
  private mix: SoundLevels = DEFAULT_SOUND_LEVELS;
  private lastModulation = -Infinity;
  private phase = 0;
  private readonly adaptiveScene = new AdaptiveAudioScene();
  private lifecycle: Promise<void> = Promise.resolve();

  constructor(audioVariationSeed = AUDIO_VARIATION_SEED) {
    this.variation = new AudioVariation(audioVariationSeed);
  }

  get enabled(): boolean {
    return !!this.context;
  }

  setMix(levels: SoundLevels): void {
    this.mix = normalizeSoundLevels(levels);
    if (!this.mix.master || !this.mix.events) this.clearCues();
    this.applyMix();
  }

  private applyMix(): void {
    const now = this.context?.currentTime;
    if (now === undefined) return;
    this.master?.gain.setTargetAtTime(worldOutputGain(this.mix.master), now, 0.07);
    this.ambienceVolume?.gain.setTargetAtTime(clamp(this.mix.ambience / 100) ** 1.35, now, 0.09);
    this.eventsVolume?.gain.setTargetAtTime(clamp(this.mix.events / 100) * 1.1, now, 0.07);
  }

  async start(profile: SoundscapeProfile): Promise<boolean> {
    if (this.context) return true;
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return false;
    try {
      const context = new AudioContext();
      this.context = context;
      this.profile = profile;
      this.variation.reset();
      const [root, , , width, , room] = palettes[profile];
      const master = context.createGain();
      master.gain.value = 0;
      const peakGuard = context.createDynamicsCompressor();
      peakGuard.threshold.value = -13;
      peakGuard.knee.value = 5;
      peakGuard.ratio.value = 16;
      peakGuard.attack.value = 0.003;
      peakGuard.release.value = 0.28;
      master.connect(peakGuard).connect(context.destination);
      this.master = master;

      const ambienceVolume = context.createGain();
      ambienceVolume.gain.value = 0;
      const ambienceDuck = context.createGain();
      ambienceDuck.connect(ambienceVolume).connect(master);
      this.ambienceDuck = ambienceDuck;
      this.ambienceVolume = ambienceVolume;
      const generatedBed = context.createGain();
      generatedBed.gain.value = 0.55;
      generatedBed.connect(ambienceDuck);
      this.generatedBed = generatedBed;
      const eventsVolume = context.createGain();
      eventsVolume.gain.value = 0;
      eventsVolume.connect(master);
      this.eventsVolume = eventsVolume;

      const eventBus = context.createGain();
      eventBus.gain.value = 0.72;
      const soften = context.createBiquadFilter();
      soften.type = 'highshelf';
      soften.frequency.value = 1700;
      soften.gain.value = -8;
      eventBus.connect(soften).connect(eventsVolume);
      if (profile !== 'crystalline')
        this.audioSpace = createAudioSpace(context, soften, eventsVolume, room);
      this.eventBus = eventBus;
      if (profile !== 'crystalline') {
        this.mellowWave = context.createPeriodicWave(
          new Float32Array(5),
          new Float32Array([0, 1, 0.19, 0.11, 0.032]),
        );

        this.addVoice(context, generatedBed, root, 'sine', 0.032);
        this.addVoice(context, generatedBed, root * 1.503, 'sine', 0.013);
        this.addVoice(context, generatedBed, root * 3.01, 'sine', 0.007);
        const texture = context.createBufferSource();
        texture.buffer = createEvolvingTexture(context, root, width, profile);
        texture.loop = true;
        const textureBed = context.createGain();
        textureBed.gain.value = 0.42;
        texture.connect(textureBed).connect(generatedBed);
        texture.start();
        this.textureBed = textureBed;
        this.textureSource = texture;
        const noise = context.createBuffer(
          1,
          Math.round(context.sampleRate * 2),
          context.sampleRate,
        );
        const random = new SeededRandom(0x51ade3);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = random.next() * 2 - 1;
        this.noise = noise;
        const flow = context.createOscillator();
        flow.frequency.value = root * 2;
        this.drag = { ...this.spatialLayer(context, flow, eventsVolume, 0), oscillator: flow };
        flow.start();
        this.startLayers(context, generatedBed);
      }

      this.applyMix();
      await context.resume();
      if (this.context !== context) return false;
      if (!this.desiredActive) await context.suspend();
      if (this.context === context) void this.loadRecordings(context, ambienceDuck, profile);
      return true;
    } catch {
      await this.stop();
      return false;
    }
  }

  private async loadRecordings(
    context: AudioContext,
    destination: GainNode,
    profile: SoundscapeProfile,
  ): Promise<void> {
    const controller = new AbortController();
    this.assetLoad = controller;
    const [bed, rate, ceiling, level] = fieldBeds[profile];
    await Promise.all(
      fieldAssets(profile).map(async (asset) => {
        const buffer = await decodeFieldAsset(context, asset, controller.signal);
        if (!buffer || controller.signal.aborted || this.context !== context) return;
        this.recordings.set(asset, buffer);
        if (asset !== bed) return;

        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.playbackRate.value = rate;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = ceiling * 0.6;
        filter.Q.value = 0.3;
        const gain = context.createGain();
        gain.gain.value = 0;
        const soften = context.createBiquadFilter();
        soften.type = 'highshelf';
        soften.frequency.value = 420;
        soften.gain.value = -10;
        source.connect(filter).connect(soften).connect(gain).connect(destination);
        const now = context.currentTime;
        gain.gain.setTargetAtTime(level * 0.46, now, 1.4);
        this.generatedBed?.gain.setTargetAtTime(profile === 'abyss' ? 0.52 : 0.39, now, 1.4);
        this.stopRecordedBed();
        this.recordedBed = { source, gain, filter, soften };
        source.start(now);
      }),
    );
  }

  private startLayers(context: AudioContext, destination: GainNode): void {
    audioDesign[this.profile].layers.forEach(([material, frequency, pan], index) => {
      if (material !== 'tone') return;
      const resonance = context.createOscillator();
      resonance.frequency.value = frequency;
      this.layers.set(index, {
        ...this.spatialLayer(context, resonance, destination, pan),
        oscillator: resonance,
      });
      resonance.start();
    });
  }

  private spatialLayer(
    context: AudioContext,
    source: AudioNode,
    master: GainNode,
    position: number,
  ): SpatialLayer {
    const gain = context.createGain();
    gain.gain.value = 0;
    const pan = context.createStereoPanner();
    pan.pan.value = position;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 9200;
    filter.Q.value = 0.2;
    source.connect(gain).connect(filter).connect(pan).connect(master);
    return { gain, pan, filter };
  }

  private addVoice(
    context: AudioContext,
    destination: GainNode,
    frequency: number,
    type: OscillatorType,
    volume: number,
  ): void {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.value = volume;
    oscillator.connect(gain).connect(destination);
    oscillator.start();
    this.voices.push({ oscillator, gain });
  }

  async setActive(active: boolean): Promise<void> {
    this.desiredActive = active;
    if (!active) this.clearCues();
    const context = this.context;
    if (!context) return;
    // A rapid resume must follow an in-flight pause.
    this.lifecycle = this.lifecycle.then(async () => {
      if (this.context !== context) return;
      try {
        if (this.desiredActive && context.state !== 'running' && context.state !== 'closed')
          await context.resume();
        else if (!this.desiredActive && context.state === 'running') await context.suspend();
      } catch {
        // An audio device may disappear without affecting the world.
      }
    });
    await this.lifecycle;
  }

  cue(event: AudibleEvent): void {
    const now = this.playbackTime();
    if (now !== undefined && clamp(event.strength)) this.foley.add(event, now);
  }

  gesture(event: AudibleEvent, dragging: boolean, tool?: string, speed = 0): void {
    const now = this.playbackTime();
    if (now === undefined) return;
    const design = tool ? toolSound(this.profile, tool) : undefined;
    if (dragging && typeof design !== 'string' && design && this.drag) {
      const { gain, pan, filter, oscillator } = this.drag;
      const movement = clamp(speed);
      const level = gain.gain;
      this.hold(level, now);
      level.setTargetAtTime(0.004 + movement * 0.012, now, 0.13);
      level.setTargetAtTime(0, now + 0.18, 0.2);
      const mapping = mapCueSpatialPosition(event.pan, event.depth);
      pan.pan.setTargetAtTime(mapping.pan, now, 0.075);
      filter.frequency.setTargetAtTime(mapping.lowpass, now, 0.12);
      oscillator.frequency.setTargetAtTime(93 + design[1] * 0.095 + movement * 38, now, 0.18);
      return;
    }
    if (now - this.lastGesture < (dragging ? 1.05 : 0.17)) return;
    this.lastGesture = now;
    const kind = typeof design === 'string' ? design : (design?.[0] ?? event.kind);
    if (kind === 'soften') this.dampening = { pan: event.pan ?? 0, until: now + 2.8 };
    if (this.profile === 'crystalline') {
      this.playCrystalSample(
        { ...event, kind, strength: event.strength * (dragging ? 0.68 : 1) },
        now,
      );
    } else this.playGesture(kind, event, now, dragging ? 0.68 : 1);
  }

  private playGesture(kind: CueKind, event: AudibleEvent, now: number, level: number): void {
    const context = this.context!;
    const filterVariation = this.variation.range(0.94, 1.06);
    const spatial = context.createStereoPanner();
    const mapping = mapCueSpatialPosition(event.pan, event.depth);
    spatial.pan.value = mapping.pan;
    if (event.panTo !== undefined) {
      spatial.pan.setValueAtTime(mapping.pan, now);
      spatial.pan.linearRampToValueAtTime(normalizeCuePan(event.panTo), now + 0.28);
    }
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = clamp(mapping.lowpass * filterVariation, 200, 18000);
    filter.Q.value = 0.2;
    const depthGain = context.createGain();
    depthGain.gain.value = mapping.gain;
    if (event.depthTo !== undefined) {
      const destination = mapCueSpatialPosition(event.panTo, event.depthTo);
      filter.frequency.setValueAtTime(clamp(mapping.lowpass * filterVariation, 200, 18000), now);
      filter.frequency.linearRampToValueAtTime(
        clamp(destination.lowpass * filterVariation, 200, 18000),
        now + 0.28,
      );
      depthGain.gain.setValueAtTime(mapping.gain, now);
      depthGain.gain.linearRampToValueAtTime(destination.gain, now + 0.28);
    }
    spatial.connect(filter).connect(depthGain).connect(this.eventsVolume!);
    const reverbSend = context.createGain();
    reverbSend.gain.value = mapping.reverbSend;
    if (event.depthTo !== undefined) {
      const destination = mapCueSpatialPosition(event.panTo, event.depthTo);
      reverbSend.gain.setValueAtTime(mapping.reverbSend, now);
      reverbSend.gain.linearRampToValueAtTime(destination.reverbSend, now + 0.28);
    }
    spatial.connect(reverbSend).connect(this.audioSpace!.reverbInput);

    // Air, water, and settling gestures use slowly swelling sine voices.
    const settling = kind === 'soften' || kind === 'descend' || kind === 'passage-close';
    const water =
      kind === 'bubble' || kind === 'membrane-release' || kind === 'dose' || kind === 'fizz';
    const root = palettes[this.profile][0] * (water ? 2.5 : 3);
    const duration = (water ? 0.62 : 0.92) * this.variation.range(0.94, 1.06);
    const strength = Math.sqrt(clamp(event.strength)) * level;
    let remaining = 2;
    const complete = () => {
      if (--remaining === 0) {
        spatial.disconnect();
        filter.disconnect();
        depthGain.disconnect();
        reverbSend.disconnect();
      }
    };
    [1, settling ? 2 : 1.5].forEach((ratio, index) => {
      const voice = context.createOscillator();
      const at = now + index * 0.072;
      const pitch = root * ratio * this.variation.range(0.96, 1.04);
      voice.frequency.setValueAtTime(pitch, at);
      voice.frequency.exponentialRampToValueAtTime(
        pitch * (settling ? 0.85 : water ? 1.16 : 1.046),
        at + duration,
      );
      const gain = this.envelope(
        context,
        spatial,
        at,
        duration,
        strength * (index ? 0.009 : 0.026) * this.variation.range(0.95, 1.05),
        (index ? 0.19 : 0.115) * this.variation.range(0.9, 1.1),
      );
      voice.connect(gain);
      voice.start(at);
      const managed = this.activeVoices.add(
        () => voice.stop(),
        () => {
          voice.disconnect();
          gain.disconnect();
          complete();
        },
        3,
      );
      voice.onended = () => {
        voice.disconnect();
        managed.ended();
      };
      if (managed.active()) voice.stop(at + duration);
    });
  }

  endGesture(): void {
    const now = this.context?.currentTime;
    const gain = this.drag?.gain.gain;
    if (!gain || now === undefined) return;
    this.hold(gain, now);
    gain.setTargetAtTime(0, now, 0.19);
  }

  private hold(value: AudioParam, now: number): void {
    if (typeof value.cancelAndHoldAtTime === 'function') value.cancelAndHoldAtTime(now);
    else value.cancelScheduledValues(now);
  }

  flushCues(): void {
    const now = this.playbackTime();
    if (now === undefined) return;
    const event = this.foley.next(now);
    if (event) this.play(event, now);
  }

  clearCues(): void {
    this.foley.clear();
    this.activeVoices.clear();
    this.dampening = undefined;
    this.endGesture();
    this.lastGesture = -Infinity;
    const now = this.context?.currentTime;
    const duck = this.ambienceDuck?.gain;
    if (duck && now !== undefined) {
      this.hold(duck, now);
      duck.setTargetAtTime(1, now, 0.16);
    }
  }

  private playbackTime(): number | undefined {
    return this.desiredActive &&
      this.mix.master > 0 &&
      this.mix.events > 0 &&
      this.context?.state === 'running'
      ? this.context.currentTime
      : undefined;
  }

  private playCrystalSample(event: AudibleEvent, now: number): void {
    const context = this.context;
    const sample = fieldCue(event.kind);
    const recording = sample && this.recordings.get(sample[0]);
    if (!context || !sample || !recording || !this.eventBus) return;
    const source = context.createBufferSource();
    source.buffer = recording;
    source.playbackRate.value = sample[1] * this.variation.range(0.94, 1.06);
    const spatial = context.createStereoPanner();
    spatial.pan.value = normalizeCuePan(event.pan);
    const gain = context.createGain();
    gain.gain.value = sample[2] * clamp(event.strength);
    source.connect(spatial).connect(gain).connect(this.eventBus);
    source.start(now);
    const managed = this.activeVoices.add(
      () => source.stop(),
      () => {
        source.disconnect();
        spatial.disconnect();
        gain.disconnect();
      },
      foleyPriority(event.kind),
    );
    source.onended = () => managed.ended();
  }

  private play(event: AudibleEvent, now: number): void {
    if (this.profile === 'crystalline') {
      this.playCrystalSample(event, now);
      return;
    }
    if (event.kind === 'paired-call' && event.call) {
      this.play(
        { kind: event.call, strength: event.strength, pitch: event.pitch, pan: event.pan },
        now,
      );
      this.play(
        {
          kind: 'paired-call',
          strength: event.strength * 0.84,
          pitch: (event.pitch ?? 1) * 0.94,
          pan: event.panTo,
        },
        now + 0.29,
      );
      return;
    }
    const context = this.context!;
    const bus = this.eventBus!;
    const noise = this.noise!;
    const kind = this.variation.variant(event.kind);
    const [layers, root, stretch, level] = eventSounds[kind];
    const pitch =
      root *
      Math.sqrt(palettes[this.profile][0] / 70) *
      this.variation.range(0.95, 1.05) *
      clamp(event.pitch ?? 1, 0.55, 1.85);
    const duck = this.ambienceDuck?.gain;
    if (duck && now <= context.currentTime + 0.025) {
      this.hold(duck, now);
      duck.setTargetAtTime(1 - ((clamp(event.strength) * this.mix.events) / 100) * 0.5, now, 0.035);
      duck.setTargetAtTime(1, now + 0.22, 0.35);
    }
    const grain = Math.sqrt(palettes[this.profile][1] / 850) * 0.77;
    const gain = 0.061 * level * clamp(event.strength);
    const durationVariation = this.variation.range(0.94, 1.06);
    const attackVariation = this.variation.range(0.9, 1.1);
    const envelopeVariation = this.variation.range(0.95, 1.05);
    const filterVariation = this.variation.range(0.94, 1.06);
    const spatial = context.createStereoPanner();
    const mapping = mapCueSpatialPosition(
      event.pan ?? this.scenePan + this.variation.range(-0.22, 0.22),
      event.depth,
    );
    spatial.pan.value = mapping.pan;
    if (event.panTo !== undefined) {
      spatial.pan.setValueAtTime(spatial.pan.value, now);
      spatial.pan.linearRampToValueAtTime(normalizeCuePan(event.panTo), now + 0.28);
    }
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = clamp(mapping.lowpass * filterVariation, 200, 18000);
    filter.Q.value = 0.2;
    const depthGain = context.createGain();
    depthGain.gain.value = mapping.gain;
    if (event.depthTo !== undefined) {
      const destination = mapCueSpatialPosition(event.panTo, event.depthTo);
      filter.frequency.setValueAtTime(clamp(mapping.lowpass * filterVariation, 200, 18000), now);
      filter.frequency.linearRampToValueAtTime(
        clamp(destination.lowpass * filterVariation, 200, 18000),
        now + 0.28,
      );
      depthGain.gain.setValueAtTime(mapping.gain, now);
      depthGain.gain.linearRampToValueAtTime(destination.gain, now + 0.28);
    }
    spatial.connect(filter).connect(depthGain).connect(bus);
    const reverbSend = context.createGain();
    reverbSend.gain.value = mapping.reverbSend;
    if (event.depthTo !== undefined) {
      const destination = mapCueSpatialPosition(event.panTo, event.depthTo);
      reverbSend.gain.setValueAtTime(mapping.reverbSend, now);
      reverbSend.gain.linearRampToValueAtTime(destination.reverbSend, now + 0.28);
    }
    spatial.connect(reverbSend);
    reverbSend.connect(this.audioSpace?.reverbInput ?? bus);
    const sample = fieldCue(event.kind);
    const recording = sample && this.recordings.get(sample[0]);
    if (sample && recording) {
      const source = context.createBufferSource();
      source.buffer = recording;
      source.playbackRate.value = sample[1] * this.variation.range(0.92, 1.08);
      const envelope = context.createGain();
      envelope.gain.value = sample[2] * clamp(event.strength) * 0.72 * envelopeVariation;
      source.connect(envelope).connect(spatial);
      source.start(now);
      const managed = this.activeVoices.add(
        () => source.stop(),
        () => {
          source.disconnect();
          envelope.disconnect();
          spatial.disconnect();
          filter.disconnect();
          depthGain.disconnect();
          reverbSend.disconnect();
        },
        foleyPriority(event.kind),
      );
      source.onended = () => {
        managed.ended();
      };
      return;
    }
    let remaining = layers.length;

    for (const [type, offset, duration, attack, from, to, amplitude, crest] of layers) {
      const at = now + offset * stretch;
      const length = duration * stretch * 1.22 * durationVariation;
      const envelope = this.envelope(
        context,
        spatial,
        at,
        length,
        gain * amplitude * (type === 'noise' ? 0.75 : 1) * envelopeVariation,
        Math.min(length * 0.72, (attack * stretch + 0.012) * attackVariation),
      );
      const ended = (source: AudioScheduledSourceNode) => {
        source.disconnect();
        envelope.disconnect();
        if (--remaining === 0) {
          spatial.disconnect();
          filter.disconnect();
          depthGain.disconnect();
          reverbSend.disconnect();
        }
      };

      if (type === 'noise') {
        const burst = context.createBufferSource();
        burst.buffer = noise;
        burst.loop = true;
        const tint = context.createBiquadFilter();
        tint.type = 'bandpass';
        tint.Q.value = 0.85;
        this.sweep(tint.frequency, at, length, from, to, grain, crest);
        burst.connect(tint).connect(envelope);
        burst.start(at, this.variation.range(0, noise.duration));
        const managed = this.activeVoices.add(
          () => burst.stop(),
          () => {
            burst.disconnect();
            tint.disconnect();
            ended(burst);
          },
          foleyPriority(event.kind),
        );
        burst.onended = () => {
          managed.ended();
        };
        if (managed.active()) burst.stop(at + length);
      } else {
        const tone = context.createOscillator();
        if (type === 'triangle' && this.mellowWave) tone.setPeriodicWave(this.mellowWave);
        else tone.type = 'sine';
        this.sweep(tone.frequency, at, length, from, to, pitch, crest);
        tone.connect(envelope);
        tone.start(at);
        const managed = this.activeVoices.add(
          () => tone.stop(),
          () => ended(tone),
          foleyPriority(event.kind),
        );
        tone.onended = () => {
          managed.ended();
        };
        if (managed.active()) tone.stop(at + length);
      }
    }
  }

  private sweep(
    frequency: AudioParam,
    at: number,
    duration: number,
    from: number,
    to: number,
    scale: number,
    crest?: number,
  ): void {
    frequency.setValueAtTime(from * scale, at);
    if (crest) frequency.exponentialRampToValueAtTime(crest * scale, at + duration * 0.23);
    frequency.exponentialRampToValueAtTime(to * scale, at + duration * 0.88);
  }

  private envelope(
    context: AudioContext,
    destination: AudioNode,
    at: number,
    tail: number,
    gain: number,
    attack: number,
  ): GainNode {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.00001, at);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.00001, gain), at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.00001, at + tail);
    envelope.connect(destination);
    return envelope;
  }

  private stopRecordedBed(): void {
    const bed = this.recordedBed;
    this.recordedBed = undefined;
    if (!bed) return;
    try {
      bed.source.stop();
    } catch {
      // The recorded bed may already have ended with its context.
    }
    bed.source.disconnect();
    bed.filter.disconnect();
    bed.soften.disconnect();
    bed.gain.disconnect();
  }

  private stopPersistentSources(): void {
    const stop = (source: AudioScheduledSourceNode) => {
      try {
        source.stop();
      } catch {
        // Persistent sources are best-effort during teardown.
      }
      source.disconnect();
    };
    for (const voice of this.voices) {
      stop(voice.oscillator);
      voice.gain.disconnect();
    }
    this.voices.length = 0;
    if (this.textureSource) stop(this.textureSource);
    this.textureSource = undefined;
    this.textureBed?.disconnect();
    if (this.drag) {
      stop(this.drag.oscillator);
      this.drag.gain.disconnect();
      this.drag.pan.disconnect();
      this.drag.filter.disconnect();
    }
    this.drag = undefined;
    for (const layer of this.layers.values()) {
      stop(layer.oscillator);
      layer.gain.disconnect();
      layer.pan.disconnect();
      layer.filter.disconnect();
    }
    this.layers.clear();
    this.stopRecordedBed();
  }

  modulate(nowMs: number, scene: WorldAudioScene = { activity: 0, detail: 0 }): void {
    const context = this.context;
    if (!context || context.state !== 'running' || context.currentTime - this.lastModulation < 0.14)
      return;
    const now = context.currentTime;
    const elapsed = Math.min(1, now - this.lastModulation);
    if (this.lastModulation === -Infinity) this.phase = (nowMs * 0.00021) % (2 * Math.PI);
    this.lastModulation = now;
    const [root, , rate, , motion] = palettes[this.profile];
    const { activity, detail, busy } = this.adaptiveScene.update(
      scene.activity,
      scene.detail,
      elapsed,
    );
    const pan = clamp(scene.pan ?? 0, -1, 1);
    this.scenePan = pan * 0.58;
    const sceneDepth = normalizeCueDepth(scene.depth);
    if (this.recordedBed) {
      const [, , ceiling, level] = fieldBeds[this.profile];
      const breath = Math.sin(now * 0.19) * 0.09 + Math.sin(now * 0.057) * 0.11;
      this.recordedBed.gain.gain.setTargetAtTime(
        level * (0.39 + activity * 0.14 + breath * 0.42),
        now,
        2.4,
      );
      this.recordedBed.filter.frequency.setTargetAtTime(
        ceiling * (0.49 + detail * 0.16 + breath * 0.32),
        now,
        2.8,
      );
    }
    audioDesign[this.profile].layers.forEach(([, , position, level], index) => {
      const layer = this.layers.get(index);
      if (!layer) return;
      const input = scene.layers?.[index];
      const stereo = normalizeCuePan(input?.pan ?? position + pan * 0.38);
      const depth = normalizeCueDepth(input?.depth ?? sceneDepth);
      const depthGain = 0.72 + depth * 0.28;
      const lowpass = 2200 + depth * 7000;
      const damp = this.dampening;
      const reduction = damp
        ? clamp((damp.until - now) / 1.45) * clamp(1 - Math.abs(damp.pan - stereo)) * 0.64
        : 0;
      layer.gain.gain.setTargetAtTime(
        level *
          0.6 *
          depthGain *
          (1 - reduction) *
          clamp(input?.level ?? (index ? 0.12 + detail * 0.7 : 0.55 + activity * 0.4)),
        now,
        0.41,
      );
      layer.pan.pan.setTargetAtTime(stereo, now, 0.48);
      layer.filter.frequency.setTargetAtTime(lowpass, now, 0.48);
    });
    this.phase += elapsed * rate * (0.36 + activity * 0.36);
    const phase = this.phase;
    const pulse = Math.sin(phase);
    const shape = {
      breath: pulse,
      tide: 0.82 * pulse + 0.18 * Math.cos(phase * 0.48),
      flutter: 0.58 * pulse + 0.42 * Math.sin(phase * 3.2),
      pulse: 2 * Math.max(0, Math.sin(phase * 1.9)) ** 3 - 0.6,
      swarm: 0.64 * Math.sin(phase * 0.87) + 0.36 * Math.cos(phase * 2.2),
    }[motion];
    const swell = shape * (0.12 + activity * 0.08) + Math.sin(phase * 0.63 + 1.7) * 0.085;
    const brightness = Math.sin(phase * 0.86 + 0.7);
    this.textureBed?.gain.setTargetAtTime(0.34 + detail * 0.22 + swell * 0.65, now, 0.9);
    const [bed, harmonic, glint] = this.voices;
    bed?.gain.gain.setTargetAtTime(0.033 + swell * 0.026 + activity * 0.009, now, 0.62);
    harmonic?.gain.gain.setTargetAtTime(0.01 + detail * 0.018 + swell * 0.01, now, 0.6);
    glint?.gain.gain.setTargetAtTime(
      0.006 + activity * (0.008 + brightness * 0.004) + (busy ? 0.003 : 0),
      now,
      0.48,
    );
    glint?.oscillator.frequency.setTargetAtTime(
      root * 3.01 * (1 + 0.009 * brightness + detail * 0.018),
      now,
      0.51,
    );
  }

  async stop(): Promise<void> {
    const context = this.context;
    this.context = undefined;
    this.assetLoad?.abort();
    this.assetLoad = undefined;
    this.clearCues();
    this.stopPersistentSources();
    this.master = undefined;
    this.ambienceVolume = undefined;
    this.eventsVolume = undefined;
    this.ambienceDuck = undefined;
    this.textureBed = undefined;
    this.recordings.clear();
    this.generatedBed = undefined;
    this.mellowWave = undefined;
    this.eventBus = undefined;
    this.audioSpace?.dispose();
    this.audioSpace = undefined;
    this.scenePan = 0;
    this.noise = undefined;
    this.lastModulation = -Infinity;
    this.adaptiveScene.reset();
    if (!context) return;
    try {
      await context.close();
    } catch {
      // Closing is best-effort on an unavailable or already-closed device.
    }
  }
}
