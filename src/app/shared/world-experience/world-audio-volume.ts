import { Injectable, signal, effect, runInInjectionContext, Injector, inject } from '@angular/core';

export const DEFAULT_SOUND_LEVELS = { master: 75, ambience: 38, events: 82 } as const;
export type SoundChannel = keyof typeof DEFAULT_SOUND_LEVELS;
export type SoundLevels = Readonly<Record<SoundChannel, number>>;

export function normalizeSoundLevels(value: unknown): SoundLevels {
  const stored =
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Partial<Record<SoundChannel, unknown>>)
      : {};
  const channel = (name: SoundChannel): number => {
    const level = stored[name];
    if (!Number.isFinite(level)) return DEFAULT_SOUND_LEVELS[name];
    return Math.max(0, Math.min(100, Math.round(level as number)));
  };
  return {
    master: channel('master'),
    ambience: channel('ambience'),
    events: channel('events'),
  };
}

@Injectable({ providedIn: 'root' })
export class WorldAudioVolume {
  private readonly current = signal<SoundLevels>(this.loadLevels());
  readonly levels = this.current.asReadonly();
  private injector: Injector | null = null;
  private effectSetup = false;

  constructor() {
    try {
      this.injector = inject(Injector, { optional: true });
    } catch {
      this.injector = null;
    }
    this.setupEffect();
  }

  private setupEffect(): void {
    if (this.effectSetup || !this.injector) return;
    this.effectSetup = true;
    runInInjectionContext(this.injector, () => {
      effect(() => this.saveLevels(this.current()));
    });
  }

  set(channel: SoundChannel, level: number): void {
    if (!Number.isFinite(level)) return;
    const bounded = Math.max(0, Math.min(100, Math.round(level)));
    this.current.update((levels) => ({ ...levels, [channel]: bounded }));
  }

  private loadLevels(): SoundLevels {
    try {
      const saved = localStorage.getItem('wild-life-sound-levels');
      if (saved) {
        return normalizeSoundLevels(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load sound levels from localStorage', e);
    }
    return { ...DEFAULT_SOUND_LEVELS };
  }

  private saveLevels(levels: SoundLevels): void {
    try {
      localStorage.setItem('wild-life-sound-levels', JSON.stringify(levels));
    } catch (e) {
      console.error('Failed to save sound levels to localStorage', e);
    }
  }
}
