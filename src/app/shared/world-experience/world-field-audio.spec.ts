import { fieldRecordingTrim } from './world-field-audio';

function recording(...channels: number[][]): AudioBuffer {
  const data = channels.map((channel) => new Float32Array(channel));
  return {
    numberOfChannels: data.length,
    length: data[0].length,
    getChannelData: (channel: number) => data[channel],
  } as AudioBuffer;
}

describe('Field recording levels', () => {
  it('matches different recording levels to the same quiet RMS', () => {
    const quiet = fieldRecordingTrim(recording([0.04, -0.04]));
    const loud = fieldRecordingTrim(recording([0.4, -0.4]));
    expect(quiet * 0.04).toBeCloseTo(0.08);
    expect(loud * 0.4).toBeCloseTo(0.08);
  });

  it('protects transient peaks and considers both stereo channels', () => {
    const transient = Array<number>(1000).fill(0);
    transient[0] = 1;
    const trim = fieldRecordingTrim(recording(Array<number>(1000).fill(0), transient));
    expect(trim).toBeLessThanOrEqual(0.6);
  });

  it('does not amplify silence or boost a faint recording without a bound', () => {
    expect(fieldRecordingTrim(recording([0, 0]))).toBe(0);
    expect(fieldRecordingTrim(recording([0.00001, -0.00001]))).toBe(4);
  });
});
