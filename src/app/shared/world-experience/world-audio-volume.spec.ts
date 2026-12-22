import { DEFAULT_SOUND_LEVELS, WorldAudioVolume } from './world-audio-volume';

describe(WorldAudioVolume.name, () => {
  beforeEach(() => localStorage.clear());

  it('starts from defaults for every new instance', () => {
    const first = new WorldAudioVolume();
    first.set('master', 5);

    const second = new WorldAudioVolume();
    expect(second.levels()).toEqual(DEFAULT_SOUND_LEVELS);
  });

  it('keeps bounded mix levels in memory for the active session', () => {
    const volume = new WorldAudioVolume();

    volume.set('master', 200);
    volume.set('ambience', -20);
    volume.set('events', 63.6);

    expect(volume.levels()).toEqual({ master: 100, ambience: 0, events: 64 });
  });

  it('uses defaults for malformed stored JSON and invalid shapes', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const saved of ['{', 'null', '[]', '"75"']) {
      localStorage.setItem('wild-life-sound-levels', saved);
      expect(new WorldAudioVolume().levels()).toEqual(DEFAULT_SOUND_LEVELS);
    }
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('validates missing, nonfinite and out-of-range stored channels', () => {
    localStorage.setItem(
      'wild-life-sound-levels',
      JSON.stringify({ master: -8, ambience: 'quiet', events: 140 }),
    );
    expect(new WorldAudioVolume().levels()).toEqual({
      master: 0,
      ambience: DEFAULT_SOUND_LEVELS.ambience,
      events: 100,
    });

    localStorage.setItem(
      'wild-life-sound-levels',
      '{"master":1e400,"ambience":12.6,"events":null}',
    );
    expect(new WorldAudioVolume().levels()).toEqual({
      master: DEFAULT_SOUND_LEVELS.master,
      ambience: 13,
      events: DEFAULT_SOUND_LEVELS.events,
    });

    localStorage.setItem('wild-life-sound-levels', '{}');
    expect(new WorldAudioVolume().levels()).toEqual(DEFAULT_SOUND_LEVELS);
  });
});
