import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SIMULATIONS } from '../../simulations/simulation-catalog';
import type { AquariumController } from './aquarium.controller';

export function adjacentWorld(path: string, direction: -1 | 1): string | undefined {
  const index = SIMULATIONS.findIndex((world) => world.path === path);
  if (index < 0 || SIMULATIONS.length < 2) return undefined;
  return SIMULATIONS[(index + direction + SIMULATIONS.length) % SIMULATIONS.length].path;
}

/** One-shot, in-memory transfer between Aquarium routes. No world or audio context is cached. */
@Injectable({ providedIn: 'root' })
export class AquariumNavigation {
  private readonly router = inject(Router);
  private pending?: { target: string; source: AquariumController; sound: boolean };
  readonly busy = signal(false);
  readonly failed = signal(false);
  private claimTimer?: ReturnType<typeof setTimeout>;

  async go(target: string, source: AquariumController, sound: boolean): Promise<void> {
    if (
      this.busy() ||
      target === this.router.url.split(/[?#]/)[0] ||
      !SIMULATIONS.some((world) => world.path === target) ||
      !source.prepareHandoff()
    )
      return;
    const transfer = { target, source, sound };
    this.pending = transfer;
    this.busy.set(true);
    this.failed.set(false);
    try {
      const navigated = await this.router.navigateByUrl(target);
      if (navigated && this.router.url === target && this.pending === transfer) {
        // Router activation can resolve just before the destination view initializes.
        this.claimTimer = setTimeout(() => this.release(transfer), 5000);
      } else if (this.pending === transfer) {
        this.release(transfer);
      }
    } catch {
      this.release(transfer);
    }
  }

  private release(transfer: NonNullable<typeof this.pending>): void {
    if (this.pending !== transfer) return;
    clearTimeout(this.claimTimer);
    this.pending = undefined;
    transfer.source.cancelHandoff();
    this.busy.set(false);
    this.failed.set(true);
  }

  /** Called after the destination canvas is attached, before the next browser paint. */
  resume(target: string, controller: AquariumController): boolean {
    const transfer = this.pending;
    if (!transfer || transfer.target !== target) return false;
    const handoff = transfer.source.takeHandoff();
    this.pending = undefined;
    clearTimeout(this.claimTimer);
    this.busy.set(false);
    if (!handoff) return false;
    return controller.resume(handoff) && transfer.sound;
  }
}
