import { createEvolvingTexture, worldTextures } from './world-audio-space';
import { fieldBeds } from './world-field-audio';
import { eventSounds, frequentCueVariants } from './world-foley';
import { audioDesign, audioIdentityMatrix } from './world-audio-design';
import type { WorldSoundProfile } from './world-protocol';

function profilesOf<T extends string>(record: Readonly<Record<T, unknown>>): readonly T[] {
  return Object.keys(record) as T[];
}

describe('World audio identity matrix', () => {
  it('covers all twenty-four sound profiles with documented palette details', () => {
    const designProfiles = profilesOf(audioDesign);
    const matrixProfiles = profilesOf(audioIdentityMatrix);
    const bedProfiles = profilesOf(fieldBeds);

    expect(new Set(designProfiles)).toEqual(new Set(matrixProfiles));
    expect(new Set(designProfiles)).toEqual(new Set(bedProfiles));
    expect(matrixProfiles).toHaveLength(24);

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

describe('Rendered world texture samples', () => {
  const context = {
    createBuffer: (_channels: number, length: number) => {
      const channels = [new Float32Array(length), new Float32Array(length)];
      return { length, getChannelData: (channel: number) => channels[channel] };
    },
  } as unknown as BaseAudioContext;

  it('renders distinct bounded, non-silent stereo textures for every profile', () => {
    const signatures = new Set<string>();
    expect(Object.keys(worldTextures)).toHaveLength(23);
    for (const profile of profilesOf(audioDesign)) {
      if (profile === 'crystalline') continue; // Recorded cues, no generated texture.
      // Hold pitch and width constant to test the material itself.
      const buffer = createEvolvingTexture(context, 70, 0.65, profile);
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);
      let energy = 0;
      let difference = 0;
      let movement = 0;
      let peak = 0;
      for (let i = 0; i < buffer.length; i++) {
        const mono = (left[i] + right[i]) / 2;
        energy += mono * mono;
        difference += Math.abs(left[i] - right[i]);
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
        if (i > 0) movement += Math.abs(left[i] - left[i - 1]);
      }
      expect(energy).toBeGreaterThan(0.001);
      expect(difference).toBeGreaterThan(0);
      expect(peak).toBeLessThanOrEqual(0.180001);
      signatures.add([energy, difference, movement].map((value) => value.toFixed(4)).join(':'));
    }
    expect(signatures.size).toBe(23);
  });

  it('reproduces the same texture without consuming simulation randomness', () => {
    const first = createEvolvingTexture(context, 70, 0.65, 'reef').getChannelData(0);
    const second = createEvolvingTexture(context, 70, 0.65, 'reef').getChannelData(0);
    expect(first.every((sample, index) => sample === second[index])).toBe(true);
  });
});
