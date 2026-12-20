import { DEFAULT_SOUND_LEVELS, WorldAudioVolume } from './world-audio-volume';

describe(WorldAudioVolume.name, () => {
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
});
