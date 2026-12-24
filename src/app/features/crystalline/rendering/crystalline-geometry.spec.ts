import { CRYSTAL_COLUMNS, CRYSTAL_ROWS, CrystallineWorld } from '../domain/crystalline-world';
import { crystalProfiles } from './crystalline-geometry';

describe('Crystalline optical geometry', () => {
  it('deterministically reconstructs each grown grain without changing the model', () => {
    const world = new CrystallineWorld(78213);
    const owner = world.owner.slice();
    const relief = world.relief.slice();
    const revision = world.revision;
    const profiles = crystalProfiles(world);
    expect(profiles).toEqual(crystalProfiles(world));
    expect(profiles.length).toBe(new Set(owner).size - 1);
    for (const profile of profiles) {
      expect(profile.outlines.length).toBeGreaterThan(0);
      expect(profile.facets.length).toBe(profile.grain.symmetry);
      expect(
        profile.outlines.flat().every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
      ).toBe(true);
      expect(profile.radius).toBeGreaterThan(0);
      if (profile.grain.habit === 'dendritic') {
        expect(profile.ribs.some((rib) => rib.primary)).toBe(true);
      }
    }
    expect(profiles.some((profile) => profile.ribs.some((rib) => rib.tier === 2))).toBe(true);
    expect(world.owner).toEqual(owner);
    expect(world.relief).toEqual(relief);
    expect(world.revision).toBe(revision);
  });

  it('preserves a hollow interior and excludes entirely dissolved grains', () => {
    const world = new CrystallineWorld(12);
    world.owner.fill(0);
    const grain = world.grains[0];
    for (let y = -12; y <= 12; y++) {
      for (let x = -12; x <= 12; x++) {
        if (Math.max(Math.abs(x), Math.abs(y)) > 6) {
          world.owner[(grain.y + y) * CRYSTAL_COLUMNS + grain.x + x] = grain.id;
        }
      }
    }
    const profiles = crystalProfiles(world);
    expect(profiles.length).toBe(1);
    expect(profiles[0].outlines.length).toBe(2);
    expect(profiles[0].outlines.flat().every((p) => p.x >= 0 && p.y >= 0)).toBe(true);
    world.owner.fill(0);
    expect(crystalProfiles(world)).toEqual([]);
  });

  it('handles a single occupied cell and a grain contacting the canvas boundary', () => {
    const world = new CrystallineWorld(42);
    world.owner.fill(0);
    world.owner[0] = 1;
    const one = crystalProfiles(world);
    expect(one.length).toBe(1);
    expect(one[0].outlines[0].length).toBeGreaterThanOrEqual(3);
    world.owner[(CRYSTAL_ROWS - 1) * CRYSTAL_COLUMNS + CRYSTAL_COLUMNS - 1] = 2;
    expect(crystalProfiles(world).length).toBe(2);
  });
});
