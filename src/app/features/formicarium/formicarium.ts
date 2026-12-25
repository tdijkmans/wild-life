import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { FormicariumWorld } from './domain/formicarium-world';
import { FormicariumRenderer } from './rendering/formicarium-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '026',
  name: 'Formicarium — The Underground Society',
  tagline: 'An architecture made of life.',
  description:
    'Two ant colonies shape a living underground city. Their workers excavate, follow chemical trails, deliver food, relocate brood and raise new generations.',
  theme: 'forest',
  sceneKicker: 'SOCIAL INSECT ECOLOGY',
  soundProfile: 'formicarium',
  seed: 39117,
  tools: [
    {
      id: 'food',
      title: 'Food patch',
      symbol: '✳',
      gesture: 'press',
      description:
        'Add a small pile of food to the surface above the selected position. Both colonies can discover it.',
    },
    {
      id: 'moisture',
      title: 'Moisten soil',
      symbol: '◉',
      gesture: 'press',
      description:
        'Temporarily soften a local patch of soil, making excavation easier for visiting workers.',
    },
    {
      id: 'compact',
      title: 'Compact soil',
      symbol: '◈',
      gesture: 'press',
      description:
        'Increase local resistance to digging. Existing galleries and workers are left intact.',
    },
  ],
  primaryHistoryLabel: 'Amber workers',
  secondaryHistoryLabel: 'Obsidian workers',
  principles: [
    'Workers choose and switch tasks according to local traffic, brood demand, individual thresholds and colony food levels.',
    'Returning food carriers deposit a colony-specific surface scent. Both colonies discover and deplete the same renewable food patches.',
    'Excavators extend a connected gallery only through repeated labor at its advancing front. Nearby soil resistance and existing tunnels constrain growth.',
    'Nurses move eggs and larvae to available chambers. Time and care are required for new workers to emerge; aging and starvation remove workers.',
    'Amber and obsidian cuticles distinguish the colonies. Cream-colored brood, pale green food loads and active excavation grains reveal their internal activity.',
  ],
  scientificNote:
    'A stylized two-colony demographic and excavation model with compressed time, local graph growth, renewable surface food and abstract queens. Competition is for food and space, not combat. It is not a calibrated ant species or a genetic evolution model.',
  createWorld: (seed) => new FormicariumWorld(seed),
  createRenderer: (canvas, world) => new FormicariumRenderer(canvas, world as FormicariumWorld),
  soundScene: (scene) => {
    const w = scene as FormicariumWorld;
    return {
      activity: w.activity * 0.76,
      detail: w.detail,
      pan: w.pan,
      depth: 0.83,
      layers: [
        { level: w.activity * 0.55, pan: w.pan * 0.35, depth: 0.85 },
        { level: Math.min(1, w.colonies[0].digging / 35) * 0.68, pan: -0.48, depth: 0.92 },
        { level: Math.min(1, w.colonies[1].digging / 35) * 0.68, pan: 0.48, depth: 0.92 },
      ],
    };
  },
};

@Component({
  selector: 'app-formicarium',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class FormicariumComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
