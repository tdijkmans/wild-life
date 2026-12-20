import { fieldBeds } from './world-field-audio';
import { eventSounds, frequentCueVariants } from './world-foley';
import { audioDesign, audioIdentityMatrix } from './world-audio-design';
import type { WorldSoundProfile } from './world-protocol';

function profilesOf<T extends string>(record: Readonly<Record<T, unknown>>): readonly T[] {
  return Object.keys(record) as T[];
}

describe('World audio identity matrix', () => {
  it('covers all twenty-one sound profiles with documented palette details', () => {
    const designProfiles = profilesOf(audioDesign);
    const matrixProfiles = profilesOf(audioIdentityMatrix);
    const bedProfiles = profilesOf(fieldBeds);

    expect(new Set(designProfiles)).toEqual(new Set(matrixProfiles));
    expect(new Set(designProfiles)).toEqual(new Set(bedProfiles));
    expect(matrixProfiles).toHaveLength(21);

    for (const profile of matrixProfiles) {
      const identity = audioIdentityMatrix[profile];
      expect(identity.texture.length).toBeGreaterThan(10);
      expect(identity.spectrum.length).toBeGreaterThan(10);
      expect(identity.rhythm.length).toBeGreaterThan(10);
      expect(identity.semantic.length).toBeGreaterThan(10);
      expect(identity.recording.length).toBeGreaterThan(10);
      expect(identity.procedural.length).toBeGreaterThan(10);
    }
  });

  it('keeps representative offline profile signatures distinct across worlds', () => {
    const signatures = new Map<WorldSoundProfile, string>();
    for (const profile of profilesOf(audioDesign)) {
      const layerSignature = audioDesign[profile].layers
        .map(([material, frequency, pan, level, modulationHz]) =>
          [
            material,
            Math.round(frequency),
            pan.toFixed(2),
            level.toFixed(3),
            modulationHz ?? 0,
          ].join(':'),
        )
        .join('|');
      const toolSignature = Object.entries(audioDesign[profile].tools)
        .map(([tool, cue]) => `${tool}:${Array.isArray(cue) ? cue.join('@') : cue}`)
        .sort()
        .join('|');
      const [bed, rate, ceiling, gain] = fieldBeds[profile];
      const matrix = audioIdentityMatrix[profile];
      signatures.set(
        profile,
        [
          bed,
          rate.toFixed(2),
          ceiling,
          gain.toFixed(2),
          layerSignature,
          toolSignature,
          matrix.texture,
          matrix.spectrum,
          matrix.rhythm,
          matrix.semantic,
        ].join('||'),
      );
    }
    expect(new Set(signatures.values()).size).toBe(signatures.size);
  });
});

describe('Frequent cue variants', () => {
  it('defines semantic variants for common cues and keeps each variant playable', () => {
    for (const [kind, variants] of Object.entries(frequentCueVariants)) {
      expect(variants?.length).toBeGreaterThan(1);
      for (const variant of variants ?? []) expect(eventSounds[variant]).toBeDefined();
      expect(variants).toContain(kind);
    }
  });
});
