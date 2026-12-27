import { computed, signal } from '@angular/core';

export type DisplayPreset = 'zen' | 'glance' | 'discover';
export type AquariumPreset = DisplayPreset | 'custom';
export type AquariumPanel = 'closed' | 'menu' | 'mix' | 'display';
export const AQUARIUM_IDLE_MS = 5000;

export interface AquariumCardOption {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly glance?: boolean;
}

interface AquariumCallbacks {
  onEnter(): void;
  onExit(): void;
  onInteractionDisabled(): void;
  onResize(): void;
  onDisplayChanged(): void;
}

export interface AquariumHandoff {
  readonly fullscreenTarget: HTMLElement;
  readonly native: boolean;
  readonly priorOverflow: string;
  readonly preset: AquariumPreset;
  readonly cards: Readonly<Record<string, boolean>>;
  readonly basePreset: DisplayPreset;
}

/** Owns per-world display state, fullscreen lifecycle and auto-hidden controls. */
export class AquariumController {
  readonly active = signal(false);
  readonly panel = signal<AquariumPanel>('closed');
  readonly settingsOpen = computed(() => this.panel() !== 'closed');
  readonly idle = signal(false);
  readonly interactionEnabled = signal(false);
  readonly preset = signal<AquariumPreset>('zen');
  readonly cards = signal<Readonly<Record<string, boolean>>>({});

  private fullscreenTarget?: HTMLElement;
  private fullscreenIsNative = false;
  private priorBodyOverflow: string | null = null;
  private chromeTimer?: ReturnType<typeof setTimeout>;
  private readonly holds = new Set<string>();
  private basePreset: DisplayPreset = 'zen';
  private handoff?: AquariumHandoff;
  private disposed = false;

  constructor(
    private readonly callbacks: AquariumCallbacks,
    readonly cardOptions: readonly AquariumCardOption[],
  ) {
    this.cards.set(this.cardsFor('zen'));
  }

  private cardsFor(preset: DisplayPreset): Record<string, boolean> {
    return Object.fromEntries(
      this.cardOptions.map((card) => [
        card.id,
        preset === 'discover' || (preset === 'glance' && !!card.glance),
      ]),
    );
  }

  get usingNativeFullscreen(): boolean {
    return this.fullscreenIsNative;
  }

  /** Use a stable fullscreen target in the SPA so a routed world can be replaced. */
  attach(frame: HTMLElement, fullscreenTarget = frame): void {
    this.fullscreenTarget = fullscreenTarget;
    document.addEventListener('fullscreenchange', this.fullscreenHandler);
  }

  private readonly fullscreenHandler = (): void => {
    if (this.fullscreenIsNative && document.fullscreenElement !== this.fullscreenTarget) {
      this.finishExit();
    }
    this.requestResize();
  };

  private requestResize(): void {
    requestAnimationFrame(() => {
      if (!this.disposed) this.callbacks.onResize();
    });
  }

  private enter(): void {
    this.callbacks.onEnter();
    this.interactionEnabled.set(false);
    this.panel.set('closed');
    this.holds.clear();
    this.active.set(true);
    this.wake();
  }

  async toggle(): Promise<void> {
    if (this.active()) {
      this.exit();
      return;
    }
    if (this.disposed || !this.fullscreenTarget) return;

    this.priorBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    this.enter();

    if (this.fullscreenTarget.requestFullscreen) {
      try {
        await this.fullscreenTarget.requestFullscreen();
        this.fullscreenIsNative =
          this.active() && document.fullscreenElement === this.fullscreenTarget;
        if (!this.active() && document.fullscreenElement === this.fullscreenTarget) {
          void document.exitFullscreen?.().catch(() => {});
        }
      } catch {
        // Native fullscreen can be denied (notably on iOS); CSS remains immersive.
        this.fullscreenIsNative = false;
      }
    }
    this.requestResize();
  }

  exit(): void {
    if (!this.active()) return;
    this.handoff = undefined;
    if (document.fullscreenElement === this.fullscreenTarget && document.exitFullscreen) {
      void document.exitFullscreen().then(
        () => this.finishExit(),
        () => this.finishExit(),
      );
    } else {
      this.finishExit();
    }
  }

  private restoreOverflow(): void {
    if (this.priorBodyOverflow !== null) {
      document.body.style.overflow = this.priorBodyOverflow;
      this.priorBodyOverflow = null;
    }
  }

  private resetChrome(): void {
    this.active.set(false);
    this.panel.set('closed');
    this.idle.set(false);
    this.interactionEnabled.set(false);
    this.fullscreenIsNative = false;
    this.holds.clear();
    clearTimeout(this.chromeTimer);
  }

  private finishExit(): void {
    if (!this.active()) return;
    this.handoff = undefined;
    this.restoreOverflow();
    this.resetChrome();
    this.callbacks.onExit();
    this.requestResize();
  }

  wake(): void {
    if (!this.active()) return;
    this.idle.set(false);
    clearTimeout(this.chromeTimer);
    if (!this.holds.size) {
      this.chromeTimer = setTimeout(() => {
        this.panel.set('closed');
        this.idle.set(true);
      }, AQUARIUM_IDLE_MS);
    }
  }

  hold(reason: string, held: boolean): void {
    // Focusout may fire when an idle panel is removed. Releasing a hold that was
    // never active must not wake the just-hidden interface.
    if (held === this.holds.has(reason)) return;
    if (held) this.holds.add(reason);
    else this.holds.delete(reason);
    this.wake();
  }

  setPanel(panel: AquariumPanel): void {
    this.panel.set(panel);
    this.wake();
  }

  toggleSettings(): void {
    this.setPanel(this.settingsOpen() ? 'closed' : 'menu');
  }

  setPreset(value: DisplayPreset): void {
    this.basePreset = value;
    this.preset.set(value);
    this.cards.set(this.cardsFor(value));
    this.callbacks.onDisplayChanged();
  }

  toggleCard(card: string): void {
    if (!this.cardOptions.some((option) => option.id === card)) return;
    this.preset.set('custom');
    this.cards.update((previous) => ({ ...previous, [card]: !previous[card] }));
    this.callbacks.onDisplayChanged();
  }

  toggleInteraction(): void {
    this.interactionEnabled.update((value) => !value);
    if (!this.interactionEnabled()) this.callbacks.onInteractionDisabled();
    this.wake();
  }

  /** Reserve a single handoff; only successful Aquarium navigation may consume it. */
  prepareHandoff(): boolean {
    if (!this.active() || !this.fullscreenTarget || this.priorBodyOverflow === null) return false;
    this.handoff = {
      fullscreenTarget: this.fullscreenTarget,
      native: this.fullscreenIsNative,
      priorOverflow: this.priorBodyOverflow,
      preset: this.preset(),
      cards: this.cards(),
      basePreset: this.basePreset,
    };
    return true;
  }

  takeHandoff(): AquariumHandoff | undefined {
    if (!this.disposed) return undefined;
    const handoff = this.handoff;
    this.handoff = undefined;
    return handoff;
  }

  cancelHandoff(): void {
    const abandoned = this.takeHandoff();
    this.handoff = undefined;
    if (!abandoned) return;
    document.body.style.overflow = abandoned.priorOverflow;
    if (document.fullscreenElement === abandoned.fullscreenTarget) {
      void document.exitFullscreen?.().catch(() => {});
    }
  }

  resume(handoff: AquariumHandoff): boolean {
    if (handoff.native && document.fullscreenElement !== handoff.fullscreenTarget) {
      // The visitor or browser exited native fullscreen while the route was being loaded.
      document.body.style.overflow = handoff.priorOverflow;
      return false;
    }
    this.priorBodyOverflow = handoff.priorOverflow;
    document.body.style.overflow = 'hidden';
    this.fullscreenIsNative = document.fullscreenElement === this.fullscreenTarget;
    this.basePreset = handoff.basePreset;
    this.preset.set(handoff.preset);
    const defaults = this.cardsFor(handoff.basePreset);
    // Translate custom selections only for cards shared by both worlds.
    this.cards.set(
      handoff.preset === 'custom'
        ? Object.fromEntries(
            this.cardOptions.map((card) => [card.id, handoff.cards[card.id] ?? defaults[card.id]]),
          )
        : this.cardsFor(handoff.preset),
    );
    this.enter();
    this.callbacks.onDisplayChanged();
    this.requestResize();
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    document.removeEventListener('fullscreenchange', this.fullscreenHandler);
    if (!this.handoff) {
      if (document.fullscreenElement === this.fullscreenTarget && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
      this.restoreOverflow();
    } else {
      // The next controller takes responsibility for the original scroll lock and native target.
      this.priorBodyOverflow = null;
    }
    this.resetChrome();
  }
}
