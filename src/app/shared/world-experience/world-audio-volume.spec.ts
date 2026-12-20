import { WorldAudioVolume } from './world-audio-volume';

describe('Independent sound preferences', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('preserves existing event preferences and defaults the new interaction channel', () => {
    localStorage.setItem('wild-life:events-volume', '0');
    const audio = new WorldAudioVolume();
    expect(audio.levels().events).toBe(0);
    expect(audio.levels().interactions).toBe(82);
    audio.set('interactions', 26);
    expect(audio.levels().events).toBe(0);
    expect(new WorldAudioVolume().levels().interactions).toBe(26);
  });

  it('ignores non-finite updates and bounds stored levels', () => {
    localStorage.setItem('wild-life:interactions-volume', 'Infinity');
    const audio = new WorldAudioVolume();
    audio.set('interactions', NaN);
    expect(audio.levels().interactions).toBe(82);
    audio.set('interactions', 120);
    expect(audio.levels().interactions).toBe(100);
    audio.set('interactions', -10);
    expect(audio.levels().interactions).toBe(0);
  });
});
