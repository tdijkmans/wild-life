import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { PhysarumWorld } from './domain/physarum-world';
import { PhysarumRenderer } from './rendering/physarum-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '024',
  name: 'Physarum',
  tagline: 'A living network finds its way.',
  description: 'Golden tissue explores, connects food and remodels its transport network.',
  theme: 'forest',
  sceneKicker: 'THE LIVING NETWORK',
  soundProfile: 'hyphal',
  seed: 38291,
  tools: [
    { id: 'nutrient', title: 'Nutrients', symbol: '✶', description: 'Add an oat food source.' },
    { id: 'light', title: 'Light', symbol: '☼', description: 'Repel growing tissue.' },
    { id: 'barrier', title: 'Barrier', symbol: '▥', description: 'Temporarily obstruct growth.' },
    { id: 'sever', title: 'Sever', symbol: '✂', description: 'Interrupt nearby veins.' },
    { id: 'remove', title: 'Remove', symbol: '−', description: 'Remove nearby food.' },
  ],
  primaryHistoryLabel: 'Growth sites',
  secondaryHistoryLabel: 'Transport connections',
  principles: [
    'Growing tissue explores toward food and avoids light.',
    'Pressure differences drive transport through veins.',
    'Flow reinforces connections while unused veins weaken.',
  ],
  scientificNote: 'A simplified network model inspired by slime mould, not a calibrated physiological simulation.',
  createWorld: (seed) => new PhysarumWorld(seed),
  createRenderer: (canvas, world) => new PhysarumRenderer(canvas, world as PhysarumWorld),
  soundScene: (scene) => {
    const world = scene as PhysarumWorld;
    const activity = Math.min(1, world.veins.reduce((sum, v) => sum + Math.abs(v.flow), 0) * 10);
    return {
      activity,
      detail: activity,
      layers: [{ level: activity }, { level: activity * 0.6 }, { level: activity * 0.4 }],
    };
  },
};

@Component({
  selector: 'app-physarum',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class PhysarumComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
