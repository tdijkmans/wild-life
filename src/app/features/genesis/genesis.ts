import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { GenesisWorld } from './domain/genesis-world';
import { GenesisRenderer } from './rendering/genesis-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '025',
  name: 'Genesis — The Emergent Organism',
  tagline: 'From individuals to collective life.',
  description:
    'Thousands of hungry cells communicate through traveling chemical waves. Follow the living streams as temporary collectives form, merge and disperse.',
  theme: 'abyss',
  sceneKicker: 'AGGREGATIVE MULTICELLULARITY',
  soundProfile: 'genesis',
  seed: 22117,
  tools: [
    {
      id: 'nutrients',
      title: 'Nutrients',
      symbol: '✳',
      description: 'Enrich the bath. Satiated cells relay less signal and loosen their adhesion.',
    },
    {
      id: 'signal',
      title: 'Chemical pulse',
      symbol: '◎',
      gesture: 'press',
      description:
        'Release a local attractant pulse into the chemical field. Responsive cells can relay it.',
    },
    {
      id: 'inhibit',
      title: 'Inhibitor',
      symbol: '◌',
      description: 'Temporarily lower signaling and raise local recovery, interrupting a wave.',
    },
    {
      id: 'current',
      title: 'Current',
      symbol: '≈',
      description: 'Drag to gently move nearby cells through the substrate.',
    },
  ],
  primaryHistoryLabel: 'Adhesion (%)',
  secondaryHistoryLabel: 'Signaling (%)',
  principles: [
    'Each cell senses only local chemical concentration, food and neighbor density. Hungry cells amplify propagating signals and migrate toward their rising front.',
    'Chemical recovery follows excitation with a delay. When fronts meet or break, local interactions change the next wave.',
    'Hungry cells leave a diffusing attractant trail, reinforcing shared migration routes. Contact adhesion and crowding create moving dense patches; no group has a leader or target.',
    'Cyan membranes show resting cells and warm gold marks excitation. The luminous field reveals the evolving chemical wave and local density.',
  ],
  scientificNote:
    'Inspired by aggregative cellular slime molds. A dimensionless agent and excitable-field model with a fixed cell population; not a calibrated species model or a full developmental life cycle. Group sizes are estimates from connected dense patches.',
  createWorld: (seed) => new GenesisWorld(seed),
  createRenderer: (canvas, world) => new GenesisRenderer(canvas, world as GenesisWorld),
  soundScene: (scene) => {
    const world = scene as GenesisWorld;
    return {
      activity: world.activity * 0.7,
      detail: world.detail,
      pan: world.pan,
      depth: 0.65,
      layers: [
        { level: world.detail * 0.65, pan: world.pan * 0.4, depth: 0.7 },
        { level: world.activity * 0.65, pan: world.pan, depth: 0.85 },
        { level: world.detail * 0.48 + world.activity * 0.12, pan: -world.pan * 0.35 },
      ],
    };
  },
};

@Component({
  selector: 'app-genesis',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class GenesisComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
