import { audioDesign, toolSound } from '../shared/world-experience/world-audio-design';
import {
  ARCHIVED_SIMULATIONS,
  featuredSimulation,
  simulationRoutes,
  SIMULATIONS,
  type SimulationDefinition,
} from './simulation-catalog';

const loader: SimulationDefinition['loadComponent'] = async () => class ExampleComponent {};

function example(id: string, path: `/${string}`): SimulationDefinition {
  return {
    id,
    number: '002',
    name: 'Example simulation',
    description: 'Test world',
    path,
    tags: [],
    loadComponent: loader,
  };
}

describe('Simulation catalog registration', () => {
  it('derives new lazy-loaded routes without editing the Angular router', () => {
    const definitions = [example('a', '/first'), example('b', '/second')];
    expect(simulationRoutes(definitions).map((route) => route.path)).toEqual(['first', 'second']);
    expect(simulationRoutes(definitions)[0].loadComponent).toBe(loader);
  });

  it('rejects duplicate IDs and paths before Angular sees conflicting routes', () => {
    const duplicateId = [example('same', '/a'), example('same', '/b')];
    const duplicatePath = [example('a', '/same'), example('b', '/same')];
    expect(() => simulationRoutes(duplicateId)).toThrow('Duplicate simulation registration');
    expect(() => simulationRoutes(duplicatePath)).toThrow('Duplicate simulation registration');
  });

  it('rejects paths that could conflict with root and wildcard routing', () => {
    const invalidPaths = ['/', '/**', '/MixedCase'] as const;
    for (const path of invalidPaths) {
      expect(() => simulationRoutes([example('invalid', path)])).toThrow('Invalid simulation path');
    }
  });

  it('randomly selects throughout the catalogue and excludes the previous world', () => {
    const definitions = [
      example('first', '/first'),
      example('middle', '/middle'),
      example('last', '/last'),
    ];
    expect(featuredSimulation(definitions, 0).id).toBe('first');
    expect(featuredSimulation(definitions, 0.55).id).toBe('middle');
    expect(featuredSimulation(definitions, 0.99).id).toBe('last');
    expect(featuredSimulation(definitions, 0.55, 'middle').id).toBe('last');
    expect(featuredSimulation(definitions.slice(0, 1), 0.55, 'first').id).toBe('first');
  });

  it('registers fifteen distinct living worlds with independent lazy routes', () => {
    const registered = SIMULATIONS.map((world) => ({ id: world.id, path: world.path }));
    expect(registered).toEqual([
      { id: 'ecosystem', path: '/ecosystem' },
      { id: 'murmuration', path: '/murmuration' },
      { id: 'defensive-herd', path: '/defensive-herd' },
      { id: 'canopy', path: '/canopy' },
      { id: 'abyssal-bloom', path: '/abyssal-bloom' },
      { id: 'synchrony', path: '/synchrony' },
      { id: 'reef', path: '/reef' },
      { id: 'microbial-commons', path: '/microbial-commons' },
      { id: 'neuroplasticity', path: '/neuroplasticity' },
      { id: 'pollen-paths', path: '/pollen-paths' },
      { id: 'osmotic-glass', path: '/osmotic-glass' },
      { id: 'mitotic-bloom', path: '/mitotic-bloom' },
      { id: 'hyphal-network', path: '/hyphal-network' },
      { id: 'genesis', path: '/genesis' },
      { id: 'formicarium', path: '/formicarium' },
    ]);
    expect(simulationRoutes(SIMULATIONS)).toHaveLength(15);
  });

  it('keeps ten archived worlds out of active routes', () => {
    expect(ARCHIVED_SIMULATIONS.map((world) => world.id)).toEqual([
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
    const activePaths = new Set(simulationRoutes(SIMULATIONS).map((route) => route.path));
    for (const world of ARCHIVED_SIMULATIONS) {
      expect(activePaths.has(world.path.slice(1))).toBe(false);
    }
  });

  it('defines a dedicated mix and sound for every shared world tool', async () => {
    const profiles = new Set<string>(['ecosystem']);
    for (const registration of SIMULATIONS) {
      if (registration.id === 'ecosystem') continue;
      const { previewDefinition: definition } = await registration.loadComponent();
      const profile = definition?.soundProfile;
      expect(profile).toBeDefined();
      if (!definition || !profile) throw new Error(registration.id + ' has no sound profile');
      profiles.add(profile);
      for (const tool of definition.tools) expect(toolSound(profile, tool.id)).toBeDefined();
      const scene = definition.soundScene?.(definition.createWorld(definition.seed));
      expect(scene?.layers).toHaveLength(audioDesign[profile].layers.length);
      expect(scene?.layers?.every((layer) => Number.isFinite(layer.level))).toBe(true);
    }
    expect(profiles.size).toBe(SIMULATIONS.length);
  });

  it('requires a world to choose a featured simulation', () => {
    expect(() => featuredSimulation([], 0)).toThrow('must not be empty');
  });
});
