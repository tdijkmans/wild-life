import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  input,
  output,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { SIMULATIONS } from '../../simulations/simulation-catalog';
import { adjacentWorld, AquariumNavigation } from './aquarium-navigation';
import { WorldSoundMixComponent } from './world-sound-mix';
import type { AquariumController, AquariumPanel, DisplayPreset } from './aquarium.controller';

export interface AquariumTool {
  readonly id: string;
  readonly title: string;
  readonly symbol: string;
  readonly description: string;
}

@Component({
  selector: 'app-aquarium-controls',
  imports: [WorldSoundMixComponent],
  templateUrl: './aquarium-controls.html',
  styleUrl: './aquarium-controls.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerup)': 'releasePointer()',
    '(document:pointercancel)': 'releasePointer()',
  },
})
export class AquariumControlsComponent implements OnDestroy {
  readonly controller = input.required<AquariumController>();
  readonly tools = input.required<readonly AquariumTool[]>();
  readonly tool = input.required<string>();
  readonly soundAvailable = input(true);
  readonly soundEnabled = input.required<boolean>();
  readonly soundBusy = input.required<boolean>();
  readonly soundToggle = output();
  readonly toolSelect = output<string>();

  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly navigation = inject(AquariumNavigation);
  protected readonly worlds = SIMULATIONS;
  protected readonly path = `/${this.route.snapshot.routeConfig?.path ?? ''}`;
  protected readonly worldName = this.worlds.find((world) => world.path === this.path)?.name ?? '';
  protected readonly previous = adjacentWorld(this.path, -1);
  protected readonly next = adjacentWorld(this.path, 1);
  private focusFrame = 0;
  private pointerHeld = false;
  private keyboardMode = false;

  protected readonly presets: readonly { id: DisplayPreset; title: string; symbol: string }[] = [
    { id: 'zen', title: 'Zen', symbol: '◌' },
    { id: 'glance', title: 'Glance', symbol: '◐' },
    { id: 'discover', title: 'Discover', symbol: '✦' },
  ];

  protected show(panel: AquariumPanel, focusSelector?: string): void {
    this.controller().setPanel(panel);
    if (panel === 'closed') this.controller().hold('keyboard', false);
    if (!focusSelector) return;
    cancelAnimationFrame(this.focusFrame);
    this.focusFrame = requestAnimationFrame(() => {
      if (this.controller().panel() === panel) {
        this.host.nativeElement.querySelector<HTMLElement>(focusSelector)?.focus();
      }
    });
  }

  protected toggleMenu(): void {
    this.show(this.controller().settingsOpen() ? 'closed' : 'menu');
  }

  protected back(): void {
    const from = this.controller().panel();
    if (from === 'menu') this.show('closed', '.aquarium-menu-button');
    else this.show('menu', from === 'mix' ? '.aquarium-mix-button' : '.aquarium-display-button');
  }

  protected escape(event: Event): void {
    if (!this.controller().settingsOpen()) return;
    // The browser may handle Escape itself while a native select is open.
    if ((event.target as HTMLElement).tagName === 'SELECT') return;
    event.preventDefault();
    event.stopPropagation();
    this.back();
  }

  protected pointerDown(): void {
    this.pointerHeld = true;
    this.keyboardMode = false;
    this.controller().hold('keyboard', false);
    this.controller().hold('pointer', true);
  }

  releasePointer(): void {
    if (!this.pointerHeld) return;
    this.pointerHeld = false;
    this.controller().hold('pointer', false);
  }

  protected keyActivity(event: KeyboardEvent): void {
    if (event.key === 'Escape') return;
    this.keyboardMode = true;
    this.controller().wake();
    this.controller().hold('keyboard', this.controller().settingsOpen());
  }

  protected focusIn(event: FocusEvent): void {
    const target = event.target as HTMLElement;
    this.controller().wake();
    this.controller().hold(
      'keyboard',
      this.controller().settingsOpen() &&
        (this.keyboardMode ||
          (!this.pointerHeld && target.tagName === 'BUTTON' && target.matches(':focus-visible'))),
    );
    if (target.tagName === 'SELECT') this.controller().hold('select', true);
  }

  protected focusOut(event: FocusEvent): void {
    if ((event.target as HTMLElement).tagName === 'SELECT') {
      this.controller().hold('select', false);
      this.releasePointer();
    }
    if (!this.host.nativeElement.contains(event.relatedTarget as Node | null)) {
      this.controller().hold('keyboard', false);
    }
  }

  protected selectWorld(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const target = select.value;
    select.value = this.path;
    select.blur();
    this.go(target);
  }

  protected go(path?: string): void {
    if (!path || this.soundBusy()) return;
    void this.navigation.go(path, this.controller(), this.soundEnabled());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.focusFrame);
    this.releasePointer();
  }
}
