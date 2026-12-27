import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { SilkWorld } from './domain/silk-world';
import { SilkRenderer } from './rendering/silk-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '026',
  name: 'Silk — The Architecture of Predation',
  tagline: 'Every thread is a decision.',
  description:
    'In a moonlit thicket, spiders invest in silk, catch passing insects and raise descendants. Watch the trade-offs between web span, capture mesh and reinforcement reshape each generation.',
  theme: 'forest',
  sceneKicker: 'EVOLUTIONARY ECOLOGY · ORB WEAVERS',
  soundProfile: 'silk',
  seed: 77,
  tools: [
    {
      id: 'blossom',
      title: 'Blossom',
      symbol: '✳',
      description:
        'Attract more insects to a temporary patch of nectar. Food availability may favor nearby web strategies.',
    },
    {
      id: 'dew',
      title: 'Dew',
      symbol: '◌',
      description:
        'Moisten the local silk. In this model, moisture slows wear and highlights the filaments.',
    },
    {
      id: 'breeze',
      title: 'Breeze',
      symbol: '≈',
      description:
        'Drag to redirect flying insects. Temporary wind increases strain on nearby webs.',
    },
  ],
  primaryHistoryLabel: 'Spiders',
  secondaryHistoryLabel: 'Insects',
  principles: [
    'Spiders lay structural anchor threads and radii, then an expanding sticky spiral. Wide webs intercept more flight paths; fine meshes offer more contact opportunities but need more silk.',
    'Only an actual laid, intact capture strand can hold a passing insect. The spider must reach its struggling prey in time. Impact and weather weaken individual threads; repair costs energy and time.',
    'Successful spiders invest surplus food in a brood. Dispersing offspring inherit mutated web span, mesh density and reinforcement. Available territories and local prey flux determine which descendants persist.',
    'Fragile empty webs gradually fade after their builder dies. Nothing guarantees survival: a lineage can disappear and an unoccupied site can later receive a new web.',
  ],
  scientificNote:
    'A stylized two-dimensional model inspired by orb-weaving spiders. Reproduction abstracts mating, habitat sites abstract physical supports, and time, inheritance, moisture and energy costs are dimensionless rather than calibrated to a species. The model supports deterministic seeded starts, not experiment export.',
  createWorld: (seed) => new SilkWorld(seed),
  createRenderer: (canvas, world) => new SilkRenderer(canvas, world as SilkWorld),
  soundScene: (scene) => {
    const world = scene as SilkWorld;
    const active = world.spiders.filter(
      (s) => s.action === 'weave' || s.action === 'repair' || s.action === 'hunt',
    );
    const trapped = world.insects.filter((i) => i.trapped);
    const pan = (entities: readonly { x: number }[]) =>
      entities.length
        ? (2 * entities.reduce((sum, p) => sum + p.x, 0)) / entities.length / world.width - 1
        : 0;
    return {
      activity: Math.min(1, active.length / 9),
      detail: Math.min(1, (trapped.length + world.insects.length * 0.13) / 8),
      pan: pan(active),
      depth: 0.8,
      layers: [
        { level: Math.min(0.65, world.insects.length / 75), pan: pan(world.insects), depth: 0.4 },
        { level: Math.min(0.8, active.length / 8), pan: pan(active), depth: 0.9 },
        { level: Math.min(0.55, trapped.length / 4), pan: pan(trapped), depth: 0.85 },
      ],
    };
  },
};

@Component({
  selector: 'app-silk',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class SilkComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
