import type { Type } from '@angular/core';
import type { Routes } from '@angular/router';
import type { WorldExperienceDefinition } from '../shared/world-experience/world-protocol';

/**
 * Single source of truth for WILD LIFE worlds: cards, navigation, route loaders,
 * featured selection and optional lightweight preview loaders.
 */
export interface SimulationDefinition {
  readonly id: string;
  readonly number: string;
  readonly name: string;
  readonly description: string;
  readonly path: `/${string}`;
  readonly tags: readonly string[];
  readonly loadComponent: () => Promise<
    Type<unknown> & { readonly previewDefinition?: WorldExperienceDefinition }
  >;
  readonly preview?: {
    readonly title: string;
    readonly loadComponent: () => Promise<Type<unknown>>;
  };
}

const ALL_SIMULATIONS: readonly SimulationDefinition[] = [
  {
    id: 'ecosystem',
    number: '001',
    name: 'Predator–Prey Evolution',
    description:
      'A living ecosystem that feeds, hunts, reproduces and evolves. Alter its environment and watch what emerges.',
    path: '/ecosystem',
    tags: ['Evolution', 'Natural selection', 'Interactive'],
    loadComponent: () =>
      import('../features/ecosystem/ecosystem').then((m) => m.EcosystemComponent),
    preview: {
      title: 'A living balance.',
      loadComponent: () =>
        import('../features/ecosystem/preview/ecosystem-preview').then(
          (m) => m.EcosystemPreviewComponent,
        ),
    },
  },
  {
    id: 'murmuration',
    number: '002',
    name: 'Murmuration',
    description:
      'Hundreds of autonomous starlings create flowing formations in a living sky. Influence them with breeze, thermals and stillness.',
    path: '/murmuration',
    tags: ['Flocking', 'Collective behavior', 'Air currents'],
    loadComponent: () =>
      import('../features/murmuration/murmuration').then((m) => m.MurmurationComponent),
  },
  {
    id: 'defensive-herd',
    number: '003',
    name: 'Defensive Herd',
    description:
      'Witness a herd gather around its young as predators approach. Encourage protection with pasture, scent and soft wind.',
    path: '/defensive-herd',
    tags: ['Emergence', 'Group defense', 'Ecology'],
    loadComponent: () =>
      import('../features/defensive-herd/defensive-herd').then((m) => m.DefensiveHerdComponent),
  },
  {
    id: 'canopy',
    number: '004',
    name: 'Canopy',
    description:
      'Watch trees branch, leaves unfold and insects consume the growing canopy. Alter rain, light and insect habitat.',
    path: '/canopy',
    tags: ['Forest growth', 'Herbivory', 'Ecology'],
    loadComponent: () => import('../features/canopy/canopy').then((m) => m.CanopyComponent),
  },
  {
    id: 'abyssal-bloom',
    number: '005',
    name: 'Abyssal Bloom',
    description:
      'Dive into a luminous plankton ecosystem shaped by nutrient cycles, grazing and ocean currents.',
    path: '/abyssal-bloom',
    tags: ['Ocean ecology', 'Plankton blooms', 'Nutrient cycles'],
    loadComponent: () =>
      import('../features/abyssal-bloom/abyssal-bloom').then((m) => m.AbyssalBloomComponent),
  },
  {
    id: 'synchrony',
    number: '006',
    name: 'Synchrony',
    description:
      'Hundreds of fireflies gradually synchronize their flashes through local signaling. Shape their rhythms with warmth, breeze and shade.',
    path: '/synchrony',
    tags: ['Synchrony', 'Collective rhythms', 'Emergence'],
    loadComponent: () =>
      import('../features/synchrony/synchrony').then((m) => m.SynchronyComponent),
  },
  {
    id: 'reef',
    number: '007',
    name: 'Reef',
    description:
      'A living coral garden grows, bleaches, recovers and competes with algae while fish graze. Influence the water gently.',
    path: '/reef',
    tags: ['Symbiosis', 'Coral growth', 'Marine ecology'],
    loadComponent: () => import('../features/reef/reef').then((m) => m.ReefComponent),
  },
  {
    id: 'microbial-commons',
    number: '008',
    name: 'Microbial Commons',
    description:
      'Microscopic communities grow, exchange metabolites and compete across an evolving chemical landscape.',
    path: '/microbial-commons',
    tags: ['Cross-feeding', 'Colony growth', 'Microbial ecology'],
    loadComponent: () =>
      import('../features/microbial-commons/microbial-commons').then(
        (m) => m.MicrobialCommonsComponent,
      ),
  },
  {
    id: 'neuroplasticity',
    number: '009',
    name: 'Neuroplasticity',
    description:
      'A luminous neural garden learns through activity, strengthens coactive connections and lets unused pathways fade.',
    path: '/neuroplasticity',
    tags: ['Emergence', 'Interactive', 'Living systems'],
    loadComponent: () =>
      import('../features/neuroplasticity/neuroplasticity').then((m) => m.NeuroplasticityComponent),
  },
  {
    id: 'morphogenesis',
    number: '010',
    name: 'Morphogenesis',
    description:
      'Watch a living sheet of cells grow and differentiate as competing growth factors diffuse through the tissue.',
    path: '/morphogenesis',
    tags: ['Emergence', 'Interactive', 'Living systems'],
    loadComponent: () =>
      import('../features/morphogenesis/morphogenesis').then((m) => m.MorphogenesisComponent),
  },
  {
    id: 'chromatic-commons',
    number: '011',
    name: 'Chromatic Commons',
    description:
      'Four luminous cell populations reproduce, sort through affinity and exchange energy across their shifting boundaries.',
    path: '/chromatic-commons',
    tags: ['Emergence', 'Interactive', 'Living systems'],
    loadComponent: () =>
      import('../features/chromatic-commons/chromatic-commons').then(
        (m) => m.ChromaticCommonsComponent,
      ),
  },
  {
    id: 'island-evolution',
    number: '012',
    name: 'Island Evolution',
    description:
      'Separated island populations inherit and mutate adaptive traits. Local conditions select different descendants; temporary passages restore gene flow.',
    path: '/island-evolution',
    tags: ['Emergence', 'Interactive', 'Living systems'],
    loadComponent: () =>
      import('../features/island-evolution/island-evolution').then(
        (m) => m.IslandEvolutionComponent,
      ),
  },
  {
    id: 'vascular-garden',
    number: '013',
    name: 'Vascular Garden',
    description:
      'A luminous vascular network sprouts toward unmet tissue demand, connects into loops and remodels around flowing blood.',
    path: '/vascular-garden',
    tags: ['Emergence', 'Interactive', 'Living systems'],
    loadComponent: () =>
      import('../features/vascular-garden/vascular-garden').then((m) => m.VascularGardenComponent),
  },
  {
    id: 'pollen-paths',
    number: '014',
    name: 'Pollen Paths',
    description:
      'Small differences in floral geometry change where visitors carry pollen. Watch those contacts reshape the meadow over generations.',
    path: '/pollen-paths',
    tags: ['Reproductive isolation', 'Pollination', 'Evolution'],
    loadComponent: () =>
      import('../features/pollen-paths/pollen-paths').then((m) => m.PollenPathsComponent),
  },
  {
    id: 'night-chorus',
    number: '015',
    name: 'Night Chorus',
    description:
      'Two overlapping distributions of call rhythms and listening preferences share a pond. The water carries the evidence of every call.',
    path: '/night-chorus',
    tags: ['Reproductive isolation', 'Mate preference', 'Evolution'],
    loadComponent: () =>
      import('../features/night-chorus/night-chorus').then((m) => m.NightChorusComponent),
  },
  {
    id: 'silver-shoals',
    number: '016',
    name: 'Silver Shoals',
    description:
      'Two parent forms gather in tributaries and meet as the tide shifts. Their silver offspring live alongside them and have no descendants.',
    path: '/silver-shoals',
    tags: ['Reproductive isolation', 'Hybrid sterility', 'Evolution'],
    loadComponent: () =>
      import('../features/silver-shoals/silver-shoals').then((m) => m.SilverShoalsComponent),
  },
  {
    id: 'membrane-tide',
    number: '017',
    name: 'Membrane Tide',
    description:
      'Drifting lipid bilayers curve and seal into vesicles. Swirl the fluid or drop a pebble to watch membranes stretch and open.',
    path: '/membrane-tide',
    tags: ['Self-assembly', 'Lipid bilayers', 'Vesicles'],
    loadComponent: () =>
      import('../features/membrane-tide/membrane-tide').then((m) => m.MembraneTideComponent),
  },
  {
    id: 'osmotic-glass',
    number: '018',
    name: 'Osmotic Glass',
    description:
      'Blue water, gold tracer, and violet solute drift through a two-chamber glass cell. Each molecule follows its own permeability rule.',
    path: '/osmotic-glass',
    tags: ['Osmosis', 'Diffusion', 'Selective membranes'],
    loadComponent: () =>
      import('../features/osmotic-glass/osmotic-glass').then((m) => m.OsmoticGlassComponent),
  },
  {
    id: 'mitotic-bloom',
    number: '019',
    name: 'Mitotic Bloom',
    description: 'Watch chromosomes condense, line up, and separate as a growing culture divides.',
    path: '/mitotic-bloom',
    tags: ['Cell cycle', 'Chromosomes', 'Cytokinesis'],
    loadComponent: () =>
      import('../features/mitotic-bloom/mitotic-bloom').then((m) => m.MitoticBloomComponent),
  },
  {
    id: 'hyphal-network',
    number: '020',
    name: 'Hyphal Network',
    description:
      'Hyphal tips extend into the substrate, branch, and sometimes fuse. Watch cytoplasm flow from food-rich regions through connected compartments.',
    path: '/hyphal-network',
    tags: ['Mycelium', 'Cytoplasmic flow', 'Network growth'],
    loadComponent: () =>
      import('../features/hyphal-network/hyphal-network').then((m) => m.HyphalNetworkComponent),
  },
  {
    id: 'flagellar-drift',
    number: '021',
    name: 'Flagellar Drift',
    description:
      'Whip-tailed, twin-tailed, and helical flagellates compete for food, mate, and pass on distinctive propulsion traits.',
    path: '/flagellar-drift',
    tags: ['Evolution', 'Flagella', 'Sexual inheritance'],
    loadComponent: () =>
      import('../features/flagellar-drift/flagellar-drift').then((m) => m.FlagellarDriftComponent),
  },
  {
    id: 'termite',
    number: '022',
    name: 'Termite',
    description:
      'Autonomous workers excavate tunnels and build a mound through local interactions.',
    path: '/termite',
    tags: ['Stigmergy', 'Architecture', 'Collective behavior'],
    loadComponent: () => import('../features/termite/termite').then((m) => m.TermiteComponent),
  },
  {
    id: 'genesis',
    number: '025',
    name: 'Genesis',
    description:
      'Thousands of migrating cells communicate through traveling chemical waves and spontaneously organize into temporary living collectives.',
    path: '/genesis',
    tags: ['Self-organization', 'Chemotaxis', 'Multicellularity'],
    loadComponent: () => import('../features/genesis/genesis').then((m) => m.GenesisComponent),
  },
  {
    id: 'formicarium',
    number: '026',
    name: 'Formicarium',
    description:
      'Two ant colonies excavate living architecture, follow chemical trails, compete for food and raise new generations in growing underground nurseries.',
    path: '/formicarium',
    tags: ['Population dynamics', 'Stigmergy', 'Collective architecture'],
    loadComponent: () =>
      import('../features/formicarium/formicarium').then((m) => m.FormicariumComponent),
  },
  {
    id: 'diatom',
    number: '023',
    name: 'Diatom',
    description: 'Silica-shelled algae harvest light and divide in a microscopic garden.',
    path: '/diatom',
    tags: ['Diatoms', 'Silica', 'Photosynthesis'],
    loadComponent: () => import('../features/diatom/diatom').then((m) => m.DiatomComponent),
  },
];

// Archived worlds retain their original IDs, numbers and implementation for future restoration.
const ARCHIVED_IDS = new Set([
  'morphogenesis',
  'chromatic-commons',
  'island-evolution',
  'vascular-garden',
  'night-chorus',
  'silver-shoals',
  'membrane-tide',
  'flagellar-drift',
  'termite',
  'diatom',
]);

export const SIMULATIONS = ALL_SIMULATIONS.filter((world) => !ARCHIVED_IDS.has(world.id));
export const ARCHIVED_SIMULATIONS = ALL_SIMULATIONS.filter((world) => ARCHIVED_IDS.has(world.id));

/** New worlds automatically get lazy-loaded routes from their catalog registration. */
export function simulationRoutes(definitions: readonly SimulationDefinition[]): Routes {
  const paths = new Set<string>();
  const ids = new Set<string>();
  return definitions.map((simulation) => {
    const routePath = simulation.path.slice(1);
    if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(routePath)) {
      throw new Error(`Invalid simulation path: ${simulation.path}`);
    }
    if (paths.has(routePath) || ids.has(simulation.id)) {
      throw new Error(`Duplicate simulation registration: ${simulation.id}`);
    }
    paths.add(routePath);
    ids.add(simulation.id);
    return { path: routePath, loadComponent: simulation.loadComponent };
  });
}

export function featuredSimulation(
  definitions: readonly SimulationDefinition[],
  random: number,
  previousId: string | null = null,
): SimulationDefinition {
  if (!definitions.length) throw new Error('The WILD LIFE simulation catalog must not be empty');
  const candidates =
    definitions.length > 1 ? definitions.filter((world) => world.id !== previousId) : definitions;
  return candidates[Math.min(candidates.length - 1, Math.floor(random * candidates.length))];
}
