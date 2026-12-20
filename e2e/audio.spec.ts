import { expect, test } from '@playwright/test';

for (const route of ['/murmuration', '/night-chorus']) {
  test(`${route}: scene textures play without recordings and audio follows the page lifecycle`, async ({
    page,
  }) => {
    await page.route('**/audio/field/*.mp3', (route) => route.abort());
    await page.addInitScript(() => {
      const contexts: AudioContext[] = [];
      const NativeContext = window.AudioContext;
      let textures = 0;
      let peak = 0;
      window.AudioContext = class extends NativeContext {
        constructor() {
          super();
          contexts.push(this);
        }
        override createBufferSource() {
          const source = super.createBufferSource();
          const start = source.start.bind(source);
          source.start = (...args) => {
            if (source.loop && source.buffer?.duration === 2) textures++;
            return start(...args);
          };
          return source;
        }
        override createDynamicsCompressor() {
          const compressor = super.createDynamicsCompressor();
          const analyser = super.createAnalyser();
          compressor.connect(analyser);
          const samples = new Float32Array(analyser.fftSize);
          Object.assign(window, {
            readAudio: () => {
              analyser.getFloatTimeDomainData(samples);
              let energy = 0;
              for (const sample of samples) {
                energy += sample * sample;
                peak = Math.max(peak, Math.abs(sample));
              }
              return { rms: Math.sqrt(energy / samples.length), peak };
            },
          });
          return compressor;
        }
      };
      Object.assign(window, {
        audioState: () => ({ textures, states: contexts.map((context) => context.state) }),
      });
    });
    const state = () =>
      page.evaluate(() =>
        (
          window as Window & { audioState: () => { textures: number; states: string[] } }
        ).audioState(),
      );
    const audio = () =>
      page.evaluate(() =>
        (window as Window & { readAudio: () => { rms: number; peak: number } }).readAudio(),
      );
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(route);
    expect((await state()).states).toEqual([]);
    const sound = page.getByRole('button', { name: 'Toggle sound', exact: true });
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    // Both air/grain scene layers must run, in addition to the continuous drag texture.
    expect((await state()).textures).toBeGreaterThanOrEqual(3);
    await expect.poll(async () => (await audio()).rms).toBeGreaterThan(0.0005);
    const pause = page.getByRole('button', { name: 'Pause or resume simulation' });
    await pause.click();
    await expect.poll(async () => (await state()).states).toEqual(['suspended']);
    await pause.click();
    await expect.poll(async () => (await state()).states).toEqual(['running']);
    await expect.poll(async () => (await audio()).rms).toBeGreaterThan(0.0005);
    expect((await audio()).peak).toBeLessThan(0.95);
    await sound.click();
    await expect.poll(async () => (await state()).states).toEqual(['closed']);
    await sound.click();
    await expect.poll(async () => (await state()).states).toEqual(['closed', 'running']);
    // Angular navigation must also release the context.
    await page.getByRole('link', { name: 'WILD LIFE home', exact: true }).click();
    await expect.poll(async () => (await state()).states).toEqual(['closed', 'closed']);
    expect(errors).toEqual([]);
  });
}
