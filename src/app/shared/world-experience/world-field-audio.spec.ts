import { decodeFieldAsset, fieldAssets, fieldBeds } from './world-field-audio';

describe('World field audio assets', () => {
  it('keeps per-profile asset lists complete for all twenty-three worlds', () => {
    const profiles = Object.keys(fieldBeds);
    expect(profiles).toHaveLength(23);
    for (const profile of profiles) {
      const assets = fieldAssets(profile as keyof typeof fieldBeds);
      expect(assets.length).toBeGreaterThan(1);
    }
  });

  it('falls back cleanly when a local recording request fails', async () => {
    const fetchSpy = vi.fn(async () => {
      throw new Error('offline');
    });
    vi.stubGlobal('fetch', fetchSpy);
    const decodeSpy = vi.fn();
    const context = { decodeAudioData: decodeSpy } as unknown as AudioContext;
    const signal = new AbortController().signal;

    try {
      await expect(decodeFieldAsset(context, 'abyss', signal)).resolves.toBeUndefined();
      expect(fetchSpy).toHaveBeenCalled();
      expect(decodeSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
