import { Injectable, signal } from '@angular/core';

export const DEFAULT_SOUND_LEVELS = { master: 75, ambience: 38, events: 82 } as const;
export type SoundChannel = keyof typeof DEFAULT_SOUND_LEVELS;
export type SoundLevels = Readonly<Record<SoundChannel, number>>;

@Injectable({ providedIn: 'root' })
export class WorldAudioVolume {
  private readonly current = signal<SoundLevels>({ ...DEFAULT_SOUND_LEVELS });
  readonly levels = this.current.asReadonly();

  set(channel: SoundChannel, level: number): void {
    if (!Number.isFinite(level)) return;
    const bounded = Math.max(0, Math.min(100, Math.round(level)));
    this.current.update((levels) => ({ ...levels, [channel]: bounded }));
  }
}
