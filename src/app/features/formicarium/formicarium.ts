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
    'Two ant colonies expand into a shared underground city. Workers excavate, defend, maintain galleries and relocate brood as resources, territory and structural stability change.',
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
        'Soften local soil to accelerate excavation. Excess moisture also weakens the surrounding walls.',
    },
    {
      id: 'compact',
      title: 'Compact soil',
      symbol: '◈',
      gesture: 'press',
      description:
        'Compact soil to slow excavation and reinforce surrounding galleries against collapse.',
    },
  ],
  primaryHistoryLabel: 'Amber workers',
  secondaryHistoryLabel: 'Obsidian workers',
  principles: [
    'Two colonies excavate one physical network. When advancing fronts meet, the resulting connection can be contested, captured and reclaimed.',
    'Workers respond to local alarm signals and unequal pressure; confrontations cause displacement and limited mortality. Supply routes and nearby food affect occupation strength.',
    'Chambers store real food. Capturing a stocked chamber transfers access to its resources. Blocked or hostile passages interrupt logistics.',
    'Maintenance competes with nursing, foraging, defense and new excavation. Heavy traffic and weak soil erode galleries; blocked routes can be reopened through labor.',
    'Nurses move brood through safe passages. Threatened queens flee along open routes to safer chambers, and a colony can lose its reproductive future.',
    'Amber and obsidian identify actual territorial control. Warm alarm signals illuminate the front; dark sediment reveals abandoned and collapsed galleries.',
  ],
  scientificNote:
    'A dimensionless, seeded social-insect population model with compressed time, local occupation, abstract conflict, mutable food supply and structural condition. It is not a calibrated model of granular mechanics, ant species, or genetic evolution.',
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
        {
          level:
            Math.min(
              1,
              (w.colonies[0].digging + w.colonies[0].repairs + w.colonies[0].defenders * 0.3) / 45,
            ) * 0.68,
          pan: -0.48,
          depth: 0.92,
        },
        {
          level:
            Math.min(
              1,
              (w.colonies[1].digging + w.colonies[1].repairs + w.colonies[1].defenders * 0.3) / 45,
            ) * 0.68,
          pan: 0.48,
          depth: 0.92,
        },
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
