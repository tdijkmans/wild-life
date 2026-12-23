import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { TermiteWorld } from './domain/termite-world';
import { TermiteRenderer } from './rendering/termite-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '022',
  name: 'Termite',
  tagline: 'Architecture without an architect.',
  description:
    'Watch workers excavate soil and carry pellets into a growing mound. Local trails, moisture and ventilation shape their environment.',
  theme: 'forest',
  sceneKicker: 'LIVING ARCHITECTURE',
  soundProfile: 'termite',
  seed: 72931,
  tools: [
    {
      id: 'mist',
      title: 'Mist',
      symbol: '≋',
      description: 'Moisten soil and soften exposed pellets.',
    },
    { id: 'warmth', title: 'Warmth', symbol: '☼', description: 'Dry the substrate locally.' },
    {
      id: 'material',
      title: 'Build incentive',
      symbol: '✶',
      description: 'Encourage workers to deposit carried pellets nearby.',
    },
    {
      id: 'breeze',
      title: 'Breeze',
      symbol: '≈',
      description: 'Increase local air exchange through open tunnels.',
    },
  ],
  primaryHistoryLabel: 'Excavations',
  secondaryHistoryLabel: 'Deposits',
  principles: [
    'Workers choose nearby cells using local trails, moisture and their carried load.',
    'Every excavated pellet is carried or deposited. No central blueprint directs the colony.',
    'Air diffuses through open cells; saturated unsupported pellets may slump.',
  ],
  scientificNote:
    'A stylized two-dimensional stigmergy model, not a validated termite species or computational fluid dynamics model.',
  createWorld: (seed) => new TermiteWorld(seed),
  createRenderer: (canvas, world) => new TermiteRenderer(canvas, world as TermiteWorld),
  soundScene: (scene) => {
    const world = scene as TermiteWorld;
    const carrying =
      world.workers.filter((worker) => worker.carrying).length / world.workers.length;
    return {
      activity: Math.min(1, world.activity / 4),
      detail: carrying,
      layers: [{ level: 0.55 }, { level: Math.min(1, world.activity / 4) }, { level: carrying }],
    };
  },
};

@Component({
  selector: 'app-termite',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class TermiteComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
