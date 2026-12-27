import { SIMULATIONS, ARCHIVED_SIMULATIONS } from '../../simulations/simulation-catalog';
import { adjacentWorld } from './aquarium-navigation';

describe('Aquarium navigation', () => {
  it('follows the active catalogue in both directions and wraps at its boundaries', () => {
    const first = SIMULATIONS[0].path;
    const last = SIMULATIONS.at(-1)!.path;
    expect(adjacentWorld(first, -1)).toBe(last);
    expect(adjacentWorld(last, 1)).toBe(first);
    for (const [index, world] of SIMULATIONS.entries()) {
      expect(adjacentWorld(world.path, 1)).toBe(SIMULATIONS[(index + 1) % SIMULATIONS.length].path);
      expect(adjacentWorld(world.path, -1)).toBe(
        SIMULATIONS[(index + SIMULATIONS.length - 1) % SIMULATIONS.length].path,
      );
    }
    for (const world of ARCHIVED_SIMULATIONS) expect(adjacentWorld(world.path, 1)).toBeUndefined();
    expect(adjacentWorld('/unknown', -1)).toBeUndefined();
  });
});
