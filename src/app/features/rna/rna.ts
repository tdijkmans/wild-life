import { Component } from '@angular/core';
import { WorldExperienceComponent } from '../../shared/world-experience/world-experience';
import type { WorldExperienceDefinition } from '../../shared/world-experience/world-protocol';
import { RnaWorld } from './domain/rna-world';
import { RnaRenderer } from './rendering/rna-renderer';

const DEFINITION: WorldExperienceDefinition = {
  number: '027',
  name: 'RNA — The First Replicators',
  tagline: 'Before cells, a sequence could become a lineage.',
  description:
    'Four molecular letters form folded RNA strands. Local catalysis, finite nucleotide supply, and copying errors reshape competing lineages in an evolving prebiotic pool.',
  theme: 'abyss',
  sceneKicker: 'MOLECULAR EVOLUTION · RNA WORLD',
  soundProfile: 'rna',
  seed: 827,
  tools: [
    {
      id: 'feed',
      title: 'Nucleotides',
      symbol: '✳',
      description:
        'Release a small balanced supply of A, U, G and C building blocks into the local pool.',
    },
    {
      id: 'warm',
      title: 'Warmth',
      symbol: '☼',
      description:
        'Temporarily destabilize local folds, reduce catalytic support and increase copying errors and degradation.',
    },
    {
      id: 'cool',
      title: 'Cooling',
      symbol: '◌',
      description: 'Slow local copying and degradation, allowing folded strands to persist longer.',
    },
    {
      id: 'flow',
      title: 'Current',
      symbol: '≈',
      description: 'Drag to gently move molecules and free nucleotides together.',
    },
  ],
  primaryHistoryLabel: 'RNA molecules',
  secondaryHistoryLabel: 'Catalytic RNA',
  principles: [
    'Each strand contains an actual A, U, G and C sequence. Complementary non-crossing base pairs form stems and hairpin loops. Amber denotes A, turquoise U, coral G and periwinkle C.',
    'A strand must find specific free nucleotides to copy its sequence in two complementary passes. The growing rails expose incorporation progress. Substitution, insertion and deletion can alter the inherited sequence.',
    'An abstract exposed loop motif creates catalytic activity. Catalytic strands assist nearby copying; short dependent strands can reproduce with fewer monomers. There is no prescribed winning sequence.',
    'Copying consumes the finite local pool. Folded strands resist degradation in the model; some nucleotides return to the environment when a strand breaks down. No new RNA is inserted after extinction.',
  ],
  scientificNote:
    'A stylized hypothesis-inspired model of prebiotic RNA evolution, not a reconstruction of actual origin-of-life chemistry. Secondary structures use a simple maximum-pairing rule, the functional motif is synthetic, and activated nucleotide chemistry and a full molecular energy model are abstracted. Seeded starts are deterministic; experiment export is not implemented.',
  createWorld: (seed) => new RnaWorld(seed),
  createRenderer: (canvas, world) => new RnaRenderer(canvas, world as RnaWorld),
  soundScene: (scene) => {
    const world = scene as RnaWorld;
    const copying = world.molecules.filter((m) => m.copy);
    const catalysts = world.molecules.filter((m) => m.fold.activity > 0.4);
    const pan = (entities: readonly { x: number }[]) =>
      entities.length
        ? (2 * entities.reduce((sum, p) => sum + p.x, 0)) / entities.length / world.width - 1
        : 0;
    return {
      activity: Math.min(1, copying.length / 30),
      detail: Math.min(1, world.incorporations.length / 12),
      pan: pan(copying),
      depth: 0.7,
      layers: [
        {
          level: Math.min(0.65, world.nucleotides.length / 1100),
          pan: pan(world.nucleotides),
          depth: 0.35,
        },
        { level: Math.min(0.8, catalysts.length / 15), pan: pan(catalysts), depth: 0.7 },
        { level: Math.min(0.75, world.incorporations.length / 12), pan: pan(copying), depth: 0.9 },
      ],
    };
  },
};

@Component({
  selector: 'app-rna',
  standalone: true,
  imports: [WorldExperienceComponent],
  template: '<app-world-experience [definition]="definition" />',
})
export class RnaComponent {
  static readonly previewDefinition = DEFINITION;
  readonly definition = DEFINITION;
}
