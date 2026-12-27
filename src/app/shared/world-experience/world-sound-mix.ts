import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { WorldAudioVolume, type SoundChannel } from './world-audio-volume';

/** The same signal-backed sliders serve the laboratory popover and Aquarium panel. */
@Component({
  selector: 'app-world-sound-mix',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (channel of channels; track channel.id) {
      <label>
        <span>{{ channel.label }}</span>
        <output aria-hidden="true">{{ audio.levels()[channel.id] }}%</output>
        <input
          type="range"
          min="0"
          max="100"
          [value]="audio.levels()[channel.id]"
          [attr.aria-label]="channel.label"
          [attr.aria-valuetext]="audio.levels()[channel.id] + '%'"
          (input)="set(channel.id, $event)"
          (change)="set(channel.id, $event)"
        />
      </label>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--mix-gap, 14px);
      color: #e0f4eb;
      font: 600 13px var(--wl-font-display, sans-serif);
    }
    label {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 7px 10px;
      align-items: center;
    }
    output {
      color: #b9f4d9;
      font-variant-numeric: tabular-nums;
    }
    input {
      grid-column: 1 / -1;
      width: 100%;
      min-height: 24px;
      margin: 0;
      accent-color: #b9f4d9;
      cursor: pointer;
    }
    input:focus-visible {
      outline: 2px solid #b9f4d9;
      outline-offset: 3px;
    }
  `,
})
export class WorldSoundMixComponent {
  protected readonly audio = inject(WorldAudioVolume);
  protected readonly channels: readonly { id: SoundChannel; label: string }[] = [
    { id: 'master', label: 'Sound volume' },
    { id: 'ambience', label: 'Ambience' },
    { id: 'events', label: 'Events and interactions' },
  ];

  protected set(channel: SoundChannel, event: Event): void {
    this.audio.set(channel, (event.target as HTMLInputElement).valueAsNumber);
  }
}
