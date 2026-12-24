/** Read-only observations of individual flashing organisms. */
export interface FlashEmitter {
  readonly id: number;
  readonly phase: number;
  readonly pan: number;
  readonly depth: number;
}

export class FlashOnsets {
  private previous = new Map<number, number>();

  observe(emitters: readonly FlashEmitter[]): FlashEmitter[] {
    const next = new Map<number, number>();
    const onsets: FlashEmitter[] = [];
    for (const emitter of emitters.slice(0, 720)) {
      const previous = this.previous.get(emitter.id);
      if (previous !== undefined && previous > emitter.phase && emitter.phase < 0.64) {
        onsets.push(emitter);
      }
      next.set(emitter.id, emitter.phase);
    }
    this.previous = next;
    return onsets;
  }

  reset(): void {
    this.previous.clear();
  }
}

/** Short paired chirps, without a persistent oscillator or recorded bed. */
export class InsectChorus {
  private readonly onsets = new FlashOnsets();
  private readonly voices = new Set<() => void>();

  update(context: AudioContext, output: AudioNode, emitters: readonly FlashEmitter[]): void {
    const flashes = this.onsets.observe(emitters);
    const available = Math.min(12 - this.voices.size, flashes.length);
    for (let i = 0; i < available; i++) {
      const fly = flashes[Math.floor((i * flashes.length) / available)];
      const identity = ((Math.imul(fly.id, 2654435761) >>> 0) % 1000) / 1000;
      const frequency = 1750 + identity * 900;
      const at = context.currentTime + 0.005;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      const filter = context.createBiquadFilter();
      pan.pan.value = Math.max(-0.85, Math.min(0.85, fly.pan));
      filter.type = 'lowpass';
      filter.frequency.value = 2400 + fly.depth * 3500;
      const amplitude = (0.014 + fly.depth * 0.018) / Math.sqrt(Math.max(1, available / 3));
      oscillator.frequency.setValueAtTime(frequency, at);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.36, at + 0.09);
      oscillator.frequency.setValueAtTime(frequency * 1.12, at + 0.14);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.82, at + 0.23);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(amplitude, at + 0.018);
      gain.gain.linearRampToValueAtTime(0, at + 0.11);
      gain.gain.linearRampToValueAtTime(amplitude * 0.62, at + 0.16);
      gain.gain.linearRampToValueAtTime(0, at + 0.24);
      oscillator.connect(gain).connect(filter).connect(pan).connect(output);
      const cleanup = () => {
        oscillator.disconnect();
        gain.disconnect();
        filter.disconnect();
        pan.disconnect();
        this.voices.delete(stop);
      };
      const stop = () => {
        oscillator.stop();
        cleanup();
      };
      this.voices.add(stop);
      oscillator.onended = cleanup;
      oscillator.start(at);
      oscillator.stop(at + 0.25);
    }
  }

  reset(): void {
    this.onsets.reset();
    for (const stop of this.voices) stop();
  }
}
