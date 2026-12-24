import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { CrystallineWorld } from './domain/crystalline-world';
import { CrystallineRenderer } from './rendering/crystalline-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '024',
  name: 'Crystalline — The Geometry of Growth',
  tagline: 'An invisible order becomes visible.',
  description:
    'A dark mineral bath crystallizes into iridescent facets, hollow terraces and branching dendrites. Shape the conditions and discover what grows.',
  theme: 'abyss',
  sceneKicker: 'THE MINERAL GARDEN',
  observationLabel: 'LIVE MINERAL DYNAMICS',
  interventionNote:
    'Change the solution, not the shape. Crystal fronts respond to the local conditions.',
  soundProfile: 'crystalline',
  seed: 78213,
  tools: [
    {
      id: 'nucleate',
      title: 'Nucleate',
      symbol: '◇',
      gesture: 'press',
      description: 'Introduce a seed where the solution is sufficiently saturated.',
    },
    {
      id: 'minerals',
      title: 'Minerals',
      symbol: '✦',
      description: 'Enrich the bath with dissolved mineral.',
    },
    {
      id: 'cool',
      title: 'Cool',
      symbol: '❄',
      description: 'Lower local solubility and encourage deposition.',
    },
    {
      id: 'heat',
      title: 'Heat',
      symbol: '☼',
      description: 'Raise solubility; exposed crystal surfaces can dissolve.',
    },
    {
      id: 'current',
      title: 'Current',
      symbol: '≈',
      description: 'Drag to transport dissolved mineral with a local current.',
    },
    {
      id: 'impurities',
      title: 'Impurities',
      symbol: '⁙',
      description: 'Scatter inhibitors that slow attachment at nearby faces.',
    },
  ],
  primaryHistoryLabel: 'Crystal coverage (%)',
  secondaryHistoryLabel: 'Dissolved mineral (%)',
  principles: [
    'Mineral diffuses through the bath. A supersaturated region can attach material to a crystal; growing grains compete for the same dissolved supply.',
    'Anisotropy favors certain directions of attachment. Compact facets, recessed hopper interiors and branching dendrites develop through different local kinetics.',
    'Cooling increases supersaturation; heating can dissolve exposed solid and return mineral to the solution. Currents transport solute and impurities inhibit attachment.',
    'Iridescence and delicate mineral sounds are artistic representations of the evolving material, not measured optical or acoustic properties.',
  ],
  scientificNote:
    'An abiotic, dimensionless lattice-growth experiment. Crystal habits and dissolution are coarse-grained analogues, not a validated phase-field or mineral-specific model.',
  createWorld: (seed) => new CrystallineWorld(seed),
  createRenderer: (canvas, world) => new CrystallineRenderer(canvas, world as CrystallineWorld),
  soundScene: (scene) => {
    const world = scene as CrystallineWorld;
    return { activity: world.activity, detail: world.detail, pan: world.pan, layers: [] };
  },
};

@Component({
  selector: 'app-crystalline',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class CrystallineComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
