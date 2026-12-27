import { expect, test } from '@playwright/test';

const newWorlds = [
  { title: 'RNA', path: '/rna', tool: 'Nucleotides', metric: 'RNA MOLECULES' },
  { title: 'Genesis', path: '/genesis', tool: 'Chemical pulse', metric: 'LIVING CELLS' },
  { title: 'Osmotic Glass', path: '/osmotic-glass', tool: 'Stir', metric: 'TRACER CROSSINGS' },
  { title: 'Mitotic Bloom', path: '/mitotic-bloom', tool: 'Focus cell', metric: 'FOCUSED PHASE' },
  {
    title: 'Hyphal Network',
    path: '/hyphal-network',
    tool: 'Food patch',
    metric: 'CYTOPLASMIC FLOW',
  },
  { title: 'Pollen Paths', path: '/pollen-paths', tool: 'Sunlight', metric: 'POLLEN DELIVERIES' },
  { title: 'Neuroplasticity', path: '/neuroplasticity', tool: 'Stimulus', metric: 'SYNAPSES' },
  { title: 'Murmuration', path: '/murmuration', tool: 'Thermal', metric: 'STARLINGS' },
  { title: 'Defensive Herd', path: '/defensive-herd', tool: 'Scent', metric: 'GUARDIANS' },
  { title: 'Canopy', path: '/canopy', tool: 'Rain', metric: 'FOLIAGE' },
  { title: 'Abyssal Bloom', path: '/abyssal-bloom', tool: 'Upwelling', metric: 'PHYTOPLANKTON' },
  { title: 'Synchrony', path: '/synchrony', tool: 'Warmth', metric: 'FIREFLIES' },
  { title: 'Reef', path: '/reef', tool: 'Cool water', metric: 'CORAL BRANCHES' },
  { title: 'Microbial Commons', path: '/microbial-commons', tool: 'Oxygen', metric: 'PRODUCERS' },
] as const;

for (const world of newWorlds) {
  test(`${world.title}: catalogue navigation and active Canvas world`, async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (error) => runtimeErrors.push(error.message));
    await page.goto('/');
    await page.locator('.wl-world-card').filter({ hasText: world.title }).click();
    await expect(page).toHaveURL(new RegExp(`${world.path}$`));
    await expect(page.getByRole('heading', { name: new RegExp(world.title) })).toBeVisible();
    await expect(page.locator('canvas.world-canvas')).toBeInViewport({ ratio: 0.45 });
    await expect(page.getByRole('region', { name: 'World controls' })).toBeVisible();
    await expect(page.getByText(world.metric, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: world.tool, exact: true }).click();
    await page.locator('canvas.world-canvas').click({ position: { x: 230, y: 170 } });
    await expect(page.getByRole('button', { name: world.tool })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(runtimeErrors).toEqual([]);
  });

  test(`${world.title}: pause, speed, seeded restart and immersive Aquarium`, async ({ page }) => {
    await page.goto(world.path);
    await page.getByRole('button', { name: 'Pause or resume simulation' }).click();
    await expect(page.getByRole('button', { name: 'Pause or resume simulation' })).toContainText(
      'Resume',
    );
    await page.getByRole('button', { name: 'Pause or resume simulation' }).click();
    await page.getByRole('button', { name: 'Change simulation speed' }).click();
    await expect(page.getByRole('button', { name: 'Change simulation speed' })).toContainText('2×');
    await page.getByLabel('Seed', { exact: true }).fill('48502');
    await page.getByRole('button', { name: 'Restart from seed' }).click();
    await expect(page.getByRole('status')).toContainText('seed 48502');

    await page.getByRole('button', { name: 'Open fullscreen aquarium' }).click();
    await page.getByRole('button', { name: 'Aquarium menu' }).click();
    await expect(page.locator('.stage.aquarium')).toBeVisible();
    await page.getByRole('button', { name: 'Display', exact: true }).click();
    await page.getByRole('button', { name: 'Toggle aquarium interaction' }).click();
    await expect(page.getByRole('group', { name: 'Interaction tool' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle aquarium interaction' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Back to aquarium menu' }).click();
    await page.getByRole('button', { name: 'Exit aquarium' }).click();
    await expect(page.locator('.stage.aquarium')).toHaveCount(0);
  });
}

test('Aquarium Display presets, graph, and custom cards work in the shared worlds', async ({
  page,
}) => {
  await page.goto('/osmotic-glass');
  const opening = page.getByRole('button', { name: 'Open fullscreen aquarium' });
  await expect(opening).toBeInViewport();
  await opening.click();
  await page.getByRole('button', { name: 'Aquarium menu' }).click();
  const cards = page.locator('dl[aria-label="Aquarium live statistics"] dt');
  const display = page.getByRole('button', { name: 'Display', exact: true });
  const panel = page.getByRole('region', { name: 'Aquarium display settings' });
  const graph = page.getByRole('region', { name: 'Aquarium live graph' });
  await display.press('Space');
  await expect(panel.getByRole('button', { name: 'Zen' })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(0);
  await panel.getByRole('button', { name: 'Glance' }).click();
  await expect(cards).toHaveCount(2);
  await expect(graph).toHaveCount(0);
  await panel.getByRole('button', { name: 'Discover' }).click();
  await expect(cards).toHaveCount(4);
  await expect(graph).toBeVisible();
  await panel.getByRole('button', { name: /Live graph/ }).click();
  await expect(graph).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Discover' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.getByRole('button', { name: 'Back to aquarium menu' }).click();
  await page.getByRole('button', { name: 'Exit aquarium' }).click();
  await opening.click();
  await page.getByRole('button', { name: 'Aquarium menu' }).click();
  await expect(cards).toHaveCount(4);
  await display.click();
  await panel.getByRole('button', { name: 'Zen' }).click();
  await expect(cards).toHaveCount(0);
});

test('a hard reload picks a different featured world with a live preview', async ({ page }) => {
  await page.goto('/');
  const launch = page.getByRole('link', { name: /^Launch / });
  await expect(launch.locator('canvas')).toBeVisible();
  const first = await launch.getAttribute('href');
  await page.reload();
  await expect(launch.locator('canvas')).toBeVisible();
  await expect(launch).not.toHaveAttribute('href', first ?? '');
  const next = await launch.getAttribute('href');
  await launch.click();
  await expect(page).toHaveURL((url) => url.pathname === next);
  await expect(page.locator('canvas.world-canvas')).toBeInViewport({ ratio: 0.45 });
  await page.goBack();
  await expect(launch).toHaveAttribute('href', next ?? '');
});

test('world footers link directly between both simulation layouts', async ({ page }) => {
  await page.goto('/ecosystem');
  const catalogue = page.getByRole('navigation', { name: 'World catalogue' });
  await expect(catalogue.getByRole('listitem')).toHaveCount(15);
  await expect(catalogue.getByRole('link', { name: 'Predator–Prey Evolution' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await catalogue.getByRole('link', { name: 'Mitotic Bloom' }).click();
  await expect(page).toHaveURL(/\/mitotic-bloom$/);
  await expect(page.locator('canvas.world-canvas')).toBeInViewport({ ratio: 0.45 });
  await expect(catalogue.getByRole('listitem')).toHaveCount(15);
  await expect(catalogue.getByRole('link', { name: 'Mitotic Bloom' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await catalogue.getByRole('link', { name: 'Hyphal Network' }).click();
  await expect(page).toHaveURL(/\/hyphal-network$/);
  await expect(page.locator('canvas.world-canvas')).toBeInViewport({ ratio: 0.45 });
});

test('Osmotic Glass adds retained solute only to the chamber that was tapped', async ({ page }) => {
  await page.goto('/osmotic-glass');
  await expect(page.getByText('14 / 72', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add solute', exact: true }).click();
  const canvas = page.locator('canvas.world-canvas');
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('Expected to find the glass chamber');
  await canvas.click({ position: { x: bounds.width * 0.32, y: bounds.height * 0.52 } });
  await expect(page.getByText('32 / 72', { exact: true })).toBeVisible();
});

test('mobile viewport keeps every shared world and environmental controls usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    '/neuroplasticity',
    '/pollen-paths',
    '/osmotic-glass',
    '/mitotic-bloom',
    '/hyphal-network',
    '/genesis',
    '/rna',
    '/murmuration',
    '/defensive-herd',
    '/canopy',
    '/abyssal-bloom',
    '/synchrony',
    '/reef',
    '/microbial-commons',
  ]) {
    await page.goto(route);
    await expect(page.locator('canvas.world-canvas')).toBeVisible();
    await expect(page.getByRole('region', { name: 'World controls' })).toBeVisible();
    await page.getByRole('button', { name: 'Open fullscreen aquarium' }).click();
    await page.getByRole('button', { name: 'Aquarium menu' }).click();
    await expect(page.locator('.stage.aquarium')).toBeVisible();
    await page.getByRole('button', { name: 'Exit aquarium' }).click();
    await expect(page.locator('.stage.aquarium')).toHaveCount(0);
  }
});

for (const route of [
  '/murmuration',
  '/defensive-herd',
  '/neuroplasticity',
  '/pollen-paths',
  '/osmotic-glass',
  '/mitotic-bloom',
  '/hyphal-network',
  '/genesis',
  '/rna',
  '/canopy',
  '/abyssal-bloom',
  '/synchrony',
  '/reef',
  '/microbial-commons',
]) {
  test(`${route}: sound is opt-in, user-mutable and available inside Aquarium`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(route);
    const toggle = page.getByRole('button', { name: 'Toggle sound' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Open fullscreen aquarium' }).click();
    await page.getByRole('button', { name: 'Aquarium menu' }).click();
    const aquariumToggle = page.getByRole('button', { name: 'Toggle aquarium sound' });
    await expect(aquariumToggle).toHaveAttribute('aria-pressed', 'true');
    await aquariumToggle.click();
    await expect(aquariumToggle).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Exit aquarium' }).click();
    expect(errors).toEqual([]);
  });
}

test('global sound settings persist and independently control the real audio mix', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeAudioContext = window.AudioContext;
    window.AudioContext = class extends NativeAudioContext {
      override createDynamicsCompressor() {
        const compressor = super.createDynamicsCompressor();
        const analyser = super.createAnalyser();
        compressor.connect(analyser);
        Object.assign(window, {
          readUpperBandShare: () => {
            const bins = new Float32Array(analyser.frequencyBinCount);
            analyser.getFloatFrequencyData(bins);
            let total = 0;
            let upper = 0;
            bins.forEach((decibels, index) => {
              const power = 10 ** (decibels / 10);
              total += power;
              if ((index * analyser.context.sampleRate) / analyser.fftSize >= 1000) upper += power;
            });
            return total ? upper / total : 1;
          },
          readMixRms: () => {
            const samples = new Float32Array(analyser.fftSize);
            analyser.getFloatTimeDomainData(samples);
            return Math.sqrt(
              samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length,
            );
          },
        });
        return compressor;
      }
    };
  });
  const rms = () =>
    page.evaluate(() => (window as Window & { readMixRms?: () => number }).readMixRms?.() ?? -1);
  const header = page.getByRole('banner');
  const settings = header.getByLabel('Sound settings');
  const master = header.getByRole('slider', { name: 'Sound volume' });
  const ambience = header.getByRole('slider', { name: 'Ambience' });
  const events = header.getByRole('slider', { name: 'Events and interactions' });

  await page.goto('/');
  await settings.click();
  await expect(master).toHaveValue('75');
  await expect(ambience).toHaveValue('38');
  await expect(events).toHaveValue('82');
  await master.press('End');
  await ambience.press('Home');
  await events.press('Home');
  expect(await rms()).toBe(-1);

  await page.goto('/osmotic-glass');
  await settings.click();
  await expect(master).toHaveValue('100');
  await expect(ambience).toHaveValue('0');
  await expect(events).toHaveValue('0');
  const sound = page.getByRole('button', { name: 'Toggle sound', exact: true });
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(rms).toBeGreaterThanOrEqual(0);
  await expect.poll(rms).toBeLessThan(0.0003);

  await events.press('End');
  await page.getByRole('button', { name: 'Stir', exact: true }).click();
  await page.locator('canvas.world-canvas').click();
  await expect.poll(rms, { intervals: [25, 35, 50] }).toBeGreaterThan(0.002);

  await events.press('Home');
  await expect.poll(rms).toBeLessThan(0.0003);
  await ambience.press('End');
  await expect.poll(rms).toBeGreaterThan(0.012);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as Window & { readUpperBandShare?: () => number }).readUpperBandShare?.() ?? 1,
      ),
    )
    .toBeLessThan(0.025);
  await master.press('Home');
  await expect.poll(rms).toBeLessThan(0.0003);
  await master.press('End');

  await page.getByRole('button', { name: 'Open fullscreen aquarium' }).click();
  await page.getByRole('button', { name: 'Aquarium menu' }).click();
  const aquarium = page.locator('app-aquarium-controls');
  await aquarium.getByLabel('Sound settings').click();
  const aquariumAmbience = aquarium.getByRole('slider', { name: 'Ambience' });
  await expect(aquariumAmbience).toHaveValue('100');
  await aquariumAmbience.press('ArrowLeft');
  await aquarium.getByRole('button', { name: 'Back to aquarium menu' }).click();
  await expect(aquariumAmbience).toBeHidden();
  await aquarium.getByRole('button', { name: 'Exit aquarium' }).click();
  await expect(aquarium).toHaveCount(0);
  await expect(ambience).toHaveValue('99');

  await page.goto('/hyphal-network');
  await settings.click();
  await expect(ambience).toHaveValue('99');
  await expect(events).toHaveValue('0');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});

for (const world of [...newWorlds, { title: 'Predator–Prey Evolution', path: '/ecosystem' }]) {
  test(`${world.title}: accepted tools produce immediate stereo audio after opt-in`, async ({
    page,
  }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (error) => runtimeErrors.push(error.message));
    await page.addInitScript(() => {
      let gestureStarts = 0;
      let inCanvasPress = false;
      window.addEventListener(
        'pointerdown',
        (event) => {
          inCanvasPress = event.target instanceof HTMLCanvasElement;
        },
        { capture: true },
      );
      window.addEventListener('pointerdown', () => {
        inCanvasPress = false;
      });
      const NativeAudioContext = window.AudioContext;
      window.AudioContext = class extends NativeAudioContext {
        override createOscillator() {
          const oscillator = super.createOscillator();
          const start = oscillator.start.bind(oscillator);
          oscillator.start = (...args) => {
            if (inCanvasPress) {
              const data = document.documentElement.dataset;
              data['gestureVoices'] = (data['gestureVoices'] ?? '') + oscillator.type + ' ';
            }
            return start(...args);
          };
          return oscillator;
        }
        override createStereoPanner() {
          if (inCanvasPress) {
            gestureStarts++;
            document.documentElement.dataset['gestureStarts'] = String(gestureStarts);
          }
          return super.createStereoPanner();
        }
      };
    });
    await page.goto(world.path);
    if ('tool' in world) {
      const tool = world.path === '/mitotic-bloom' ? 'Nutrients' : world.tool;
      await page.getByRole('button', { name: tool, exact: true }).click();
    }
    const canvas = page.locator('canvas.world-canvas');
    const count = page.locator('html');
    await canvas.click();
    await expect(count).not.toHaveAttribute('data-gesture-starts', /.+/);
    const sound = page.getByRole('button', { name: 'Toggle sound' });
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await canvas.click();
    await expect(count).toHaveAttribute('data-gesture-starts', '1');
    await expect(count).toHaveAttribute('data-gesture-voices', 'sine sine ');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await canvas.click();
    await expect(count).toHaveAttribute('data-gesture-starts', '1');
    expect(runtimeErrors).toEqual([]);
  });
}

for (const [route, bed] of [
  ['/abyssal-bloom', 'abyss'],
  ['/murmuration', 'open-air'],
] as const) {
  test(`${route}: starts its recorded loop after sound opt-in`, async ({ page }) => {
    await page.addInitScript(() => {
      const NativeContext = window.AudioContext;
      const recordings: number[] = [];
      Object.assign(window, { recordedLoops: recordings });
      window.AudioContext = class extends NativeContext {
        override createBufferSource() {
          const source = super.createBufferSource();
          const start = source.start.bind(source);
          source.start = (...args: Parameters<AudioBufferSourceNode['start']>) => {
            if (source.loop && source.buffer && source.buffer.duration > 30)
              recordings.push(source.buffer.duration);
            return start(...args);
          };
          return source;
        }
      };
    });
    const requested: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/audio/field/')) requested.push(request.url());
    });
    await page.goto(route);
    expect(requested).toEqual([]);
    const asset = page.waitForResponse((response) => response.url().endsWith('/' + bed + '.mp3'));
    await page.getByRole('button', { name: 'Toggle sound', exact: true }).click();
    expect((await asset).ok()).toBe(true);
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as Window & { recordedLoops?: number[] }).recordedLoops?.length,
        ),
      )
      .toBe(1);
  });
}

test('dense audio mix keeps finite peaks, stereo spread and mute/pause silence', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeContext = window.AudioContext;
    const contexts: AudioContext[] = [];
    Object.assign(window, { testAudioContexts: contexts });
    window.AudioContext = class extends NativeContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        contexts.push(this);
      }
      override createDynamicsCompressor() {
        const compressor = super.createDynamicsCompressor();
        const splitter = super.createChannelSplitter(2);
        const left = super.createAnalyser();
        const right = super.createAnalyser();
        left.fftSize = 512;
        right.fftSize = 512;
        compressor.connect(splitter);
        splitter.connect(left, 0);
        splitter.connect(right, 1);
        Object.assign(window, {
          readMixStats: () => {
            const l = new Float32Array(left.fftSize);
            const r = new Float32Array(right.fftSize);
            left.getFloatTimeDomainData(l);
            right.getFloatTimeDomainData(r);
            let peak = 0;
            let mono = 0;
            let stereoDelta = 0;
            for (let i = 0; i < l.length; i++) {
              const absL = Math.abs(l[i]);
              const absR = Math.abs(r[i]);
              peak = Math.max(peak, absL, absR);
              const folded = (l[i] + r[i]) * 0.5;
              mono += folded * folded;
              const spread = l[i] - r[i];
              stereoDelta += spread * spread;
            }
            return {
              peak,
              monoRms: Math.sqrt(mono / l.length),
              stereoDelta: Math.sqrt(stereoDelta / l.length),
            };
          },
        });
        return compressor;
      }
    };
  });
  const stats = () =>
    page.evaluate(
      () =>
        (
          window as Window & {
            readMixStats?: () => { peak: number; monoRms: number; stereoDelta: number };
          }
        ).readMixStats?.() ?? { peak: -1, monoRms: -1, stereoDelta: -1 },
    );
  const states = () =>
    page.evaluate(() =>
      (window as Window & { testAudioContexts?: AudioContext[] }).testAudioContexts?.map(
        (context) => context.state,
      ),
    );

  await page.goto('/murmuration');
  await page.getByLabel('Sound settings').click();
  await page.getByRole('slider', { name: 'Sound volume' }).press('End');
  await page.getByRole('slider', { name: 'Ambience' }).press('End');
  await page.getByRole('slider', { name: 'Events and interactions' }).press('End');
  await page.getByRole('button', { name: 'Thermal', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle sound', exact: true }).click();
  const canvas = page.locator('canvas.world-canvas');
  for (let i = 0; i < 10; i++) {
    await canvas.click({ position: { x: 120 + i * 18, y: 120 + (i % 3) * 32 } });
  }

  await expect.poll(() => stats().then((sample) => sample.peak)).toBeGreaterThan(0.004);
  await expect.poll(() => stats().then((sample) => sample.peak)).toBeLessThan(0.95);
  await expect.poll(() => stats().then((sample) => sample.monoRms)).toBeGreaterThan(0.0015);
  await expect.poll(() => stats().then((sample) => sample.stereoDelta)).toBeGreaterThan(0.0004);

  await page.getByRole('slider', { name: 'Sound volume' }).press('Home');
  await expect.poll(() => stats().then((sample) => sample.peak)).toBeLessThan(0.0003);
  await page.getByRole('slider', { name: 'Sound volume' }).press('End');
  await page.getByRole('button', { name: 'Pause or resume simulation' }).click();
  await expect.poll(states).toEqual(['suspended']);
});

test('failed field-asset fetch keeps procedural fallback and no runtime errors', async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await page.route('**/audio/field/*.mp3', (route) =>
    route.fulfill({ status: 503, body: 'temporarily unavailable' }),
  );
  await page.addInitScript(() => {
    const NativeContext = window.AudioContext;
    window.AudioContext = class extends NativeContext {
      override createDynamicsCompressor() {
        const compressor = super.createDynamicsCompressor();
        const analyser = super.createAnalyser();
        analyser.fftSize = 512;
        compressor.connect(analyser);
        Object.assign(window, {
          readFallbackRms: () => {
            const samples = new Float32Array(analyser.fftSize);
            analyser.getFloatTimeDomainData(samples);
            return Math.sqrt(
              samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length,
            );
          },
        });
        return compressor;
      }
    };
  });

  await page.goto('/abyssal-bloom');
  await page.getByRole('button', { name: 'Toggle sound', exact: true }).click();
  await page.getByRole('button', { name: 'Upwelling', exact: true }).click();
  await page.locator('canvas.world-canvas').click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as Window & { readFallbackRms?: () => number }).readFallbackRms?.(),
      ),
    )
    .toBeGreaterThan(0.001);
  expect(runtimeErrors).toEqual([]);
});

test('seeded world metrics stay stable while paused as sound toggles in and out', async ({
  page,
}) => {
  const metricValues = () => page.locator('.metric-grid .metric strong').allTextContents();
  const structuralCounts = async () => {
    const values = await metricValues();
    return [values[0], values[2], values[3]];
  };
  await page.goto('/hyphal-network');
  await page.getByLabel('Seed', { exact: true }).fill('314159');
  await page.getByRole('button', { name: 'Restart from seed' }).click();
  await page.getByRole('button', { name: 'Pause or resume simulation' }).click();
  const baseline = await structuralCounts();
  await page.getByRole('button', { name: 'Toggle sound', exact: true }).click();
  await expect.poll(structuralCounts).toEqual(baseline);
  await page.getByRole('button', { name: 'Open fullscreen aquarium' }).click();
  await page.getByRole('button', { name: 'Aquarium menu' }).click();
  await page.getByRole('button', { name: 'Toggle aquarium sound' }).click();
  await expect.poll(structuralCounts).toEqual(baseline);
});

test('Genesis: real cellular activity evolves, paused canvas survives resize', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/genesis');
  const canvas = page.locator('canvas.world-canvas');
  await expect(canvas).toBeVisible();
  await expect(page.getByText('6,400', { exact: true })).toBeVisible();
  const adhesion = page
    .locator('.metric-grid .metric')
    .filter({ hasText: 'ADHESION' })
    .locator('strong');
  const first = await adhesion.innerText();
  await expect(adhesion).not.toHaveText(first);
  await page.getByRole('button', { name: 'Pause or resume simulation' }).click();
  const opticalStats = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
      let visible = 0;
      let warm = 0;
      const palette = new Set<number>();
      for (let i = 0; i < data.length; i += 4 * 13) {
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        if (Math.max(r, g, b) > 80) {
          visible++;
          palette.add((r >> 4) * 256 + (g >> 4) * 16 + (b >> 4));
        }
        if (r > 60 && r > b * 1.4) warm++;
      }
      return { width: el.width, visible, warm, colors: palette.size };
    });
  await expect.poll(async () => (await opticalStats()).colors).toBeGreaterThan(20);
  const desktop = await opticalStats();
  expect(desktop.visible).toBeGreaterThan(100);
  expect(desktop.warm).toBeGreaterThan(10);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await opticalStats()).width).toBeLessThan(desktop.width);
  await expect.poll(async () => (await opticalStats()).visible).toBeGreaterThan(25);
  expect(errors).toEqual([]);
});

test('Genesis: Canvas fallback is live when WebGL2 is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args: unknown[]) {
      if (args[0] === 'webgl2') return null;
      return Reflect.apply(original, this, args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/genesis');
  const canvas = page.locator('canvas.world-canvas');
  await expect(canvas).toBeVisible();
  const lit = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
      let count = 0;
      for (let i = 0; i < data.length; i += 4 * 19) if (data[i + 1] > 65) count++;
      return count;
    });
  await expect.poll(lit).toBeGreaterThan(150);
  const activity = page
    .locator('.metric-grid .metric')
    .filter({ hasText: 'ADHESION' })
    .locator('strong');
  const first = await activity.innerText();
  await expect(activity).not.toHaveText(first);
  expect(errors).toEqual([]);
});

test('RNA: molecules incorporate nucleotide supply and retain colorful folded strands after pause and resize', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/rna');
  const canvas = page.locator('canvas.world-canvas');
  await expect(canvas).toBeVisible();
  const free = page
    .locator('.metric-grid .metric')
    .filter({ hasText: 'CATALYTIC RNA' })
    .locator('small');
  const before = await free.innerText();
  await page.getByRole('button', { name: 'Nucleotides', exact: true }).click();
  await canvas.click({ position: { x: 240, y: 150 } });
  await expect(free).not.toHaveText(before);
  await page.getByRole('button', { name: 'Pause or resume simulation' }).click();
  const colors = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
      let amber = 0,
        cyan = 0,
        coral = 0;
      for (let i = 0; i < data.length; i += 4 * 13) {
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        if (r > 120 && r > b * 1.3 && g > 65) amber++;
        if (g > 100 && g > r * 1.25 && b > 90) cyan++;
        if (r > 100 && r > g * 1.3 && b > 85) coral++;
      }
      return { amber, cyan, coral };
    });
  await expect.poll(async () => (await colors()).amber).toBeGreaterThan(20);
  expect((await colors()).cyan).toBeGreaterThan(20);
  expect((await colors()).coral).toBeGreaterThan(15);
  const metrics = await page.locator('.metric-grid .metric strong').allTextContents();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await colors()).amber).toBeGreaterThan(3);
  expect(await page.locator('.metric-grid .metric strong').allTextContents()).toEqual(metrics);
  expect(errors).toEqual([]);
});
