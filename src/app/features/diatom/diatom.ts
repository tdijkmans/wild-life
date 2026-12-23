import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { DiatomWorld } from './domain/diatom-world';
import { DiatomRenderer } from './rendering/diatom-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '023',
  name: 'Diatom',
  tagline: 'Life inside a shell of glass.',
  description: 'Silica-shelled algae harvest light, divide and drift through a microscopic garden.',
  theme: 'reef',
  sceneKicker: 'THE GLASS GARDEN',
  soundProfile: 'diatom',
  seed: 38291,
  tools: [
    {
      id: 'light',
      title: 'Light',
      symbol: '☼',
      description: 'Increase local photosynthetic energy.',
    },
    {
      id: 'silica',
      title: 'Silica',
      symbol: '◇',
      description: 'Supply material for new frustules.',
    },
    {
      id: 'nutrient',
      title: 'Nutrients',
      symbol: '✶',
      description: 'Enrich the surrounding water.',
    },
    { id: 'current', title: 'Current', symbol: '≈', description: 'Increase local drift.' },
  ],
  primaryHistoryLabel: 'Living diatoms',
  secondaryHistoryLabel: 'Divisions',
  principles: [
    'Light and nutrients supply energy for division.',
    'Daughter cells require silica and one inherits a smaller shell.',
    'Different shell geometries represent centric and pennate forms.',
  ],
  scientificNote:
    'A stylized model of diatom growth and size diminution, not a validated species model.',
  createWorld: (seed) => new DiatomWorld(seed),
  createRenderer: (canvas, world) => new DiatomRenderer(canvas, world as DiatomWorld),
  soundScene: (scene) => {
    const world = scene as DiatomWorld;
    const activity = world.cells.length / 180;
    return {
      activity,
      detail: activity,
      layers: [{ level: 0.55 }, { level: activity }, { level: activity * 0.6 }],
    };
  },
};

@Component({
  selector: 'app-diatom',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class DiatomComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
