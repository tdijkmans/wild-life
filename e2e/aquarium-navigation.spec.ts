import { expect, test } from '@playwright/test';

const menuName = 'Aquarium menu';

test('world switching keeps native Aquarium, catalogue order, sound consent and display settings', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/neuroplasticity');
  await page.getByLabel('Seed', { exact: true }).fill('48502');
  await page.getByRole('button', { name: 'Restart from seed' }).click();
  await page.getByRole('button', { name: 'Open fullscreen aquarium' }).click();
  const root = page.locator('app-aquarium-controls');
  const menu = root.getByRole('button', { name: menuName });
  await expect(root.locator('.aquarium-world-name')).toHaveText('Neuroplasticity');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  const native = await page.evaluate(() => document.fullscreenElement === document.documentElement);
  await page.evaluate(() => {
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) document.documentElement.dataset['aquariumExited'] = 'true';
    });
  });
  await menu.click();
  const world = root.getByLabel('WORLD', { exact: true });
  await expect(world).toHaveValue('/neuroplasticity');
  await expect(world.locator('option[value="/termite"]')).toHaveCount(0);
  await root.getByRole('button', { name: 'Display', exact: true }).click();
  await root.getByRole('button', { name: 'Glance' }).click();
  await root.getByRole('button', { name: 'Back to aquarium menu' }).click();
  await root.getByRole('button', { name: 'Toggle aquarium sound' }).click();
  await expect(root.getByRole('button', { name: 'Toggle aquarium sound' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await root.getByRole('button', { name: 'Sound settings' }).click();
  await root.getByRole('slider', { name: 'Ambience' }).press('End');
  await root.getByRole('button', { name: 'Back to aquarium menu' }).click();
  await root.getByRole('button', { name: 'Next world' }).click();
  await expect(page).toHaveURL(/\/pollen-paths$/);
  await expect(page.locator('.stage.aquarium')).toBeVisible();
  await expect(root.locator('.aquarium-world-name')).toHaveText('Pollen Paths');
  await expect(page.getByRole('region', { name: 'World controls' })).toHaveCount(0);
  await menu.click();
  await expect(root.getByRole('button', { name: 'Toggle aquarium sound' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await root.getByRole('button', { name: 'Display', exact: true }).click();
  await expect(root.getByRole('button', { name: 'Glance' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await root.getByRole('button', { name: 'Back to aquarium menu' }).click();
  await root.getByRole('button', { name: 'Sound settings' }).click();
  await expect(root.getByRole('slider', { name: 'Ambience' })).toHaveValue('100');
  await root.getByRole('button', { name: 'Back to aquarium menu' }).click();
  await root.getByRole('button', { name: 'Toggle aquarium sound' }).click();
  await root.getByRole('button', { name: 'Previous world' }).click();
  await expect(page).toHaveURL(/\/neuroplasticity$/);
  await expect(root.locator('.aquarium-world-name')).toHaveText('Neuroplasticity');
  await menu.click();
  await expect(root.getByRole('button', { name: 'Toggle aquarium sound' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await world.selectOption('/ecosystem');
  await expect(page).toHaveURL(/\/ecosystem$/);
  await expect(page.locator('.world-frame.aquarium-active')).toBeVisible();
  await expect(root.locator('.aquarium-world-name')).toHaveText('Predator–Prey Evolution');
  await menu.click();
  await root.getByRole('button', { name: 'Previous world' }).click();
  await expect(page).toHaveURL(/\/genesis$/);
  await expect(page.locator('.stage.aquarium')).toBeVisible();
  await menu.click();
  await world.selectOption('/neuroplasticity');
  await expect(page).toHaveURL(/\/neuroplasticity$/);
  if (native) {
    expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(
      true,
    );
    expect(
      await page.evaluate(() => document.documentElement.dataset['aquariumExited']),
    ).toBeUndefined();
  }
  await menu.click();
  await root.getByRole('button', { name: 'Exit aquarium' }).click();
  await expect(root).toHaveCount(0);
  await expect(page.getByLabel('Seed', { exact: true })).not.toHaveValue('48502');
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  expect(errors).toEqual([]);
});

test('compact mobile CSS Aquarium closes idle menus, preserves slider gestures and uses one panel', async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, 'requestFullscreen', {
      configurable: true,
      value: undefined,
    });
  });
  await page.goto('/neuroplasticity');
  await page.getByRole('button', { name: 'Open fullscreen aquarium' }).click();
  const root = page.locator('app-aquarium-controls');
  const menu = root.getByRole('button', { name: menuName });
  await expect(root.locator('.aquarium-world-name')).toBeVisible();
  await menu.click();
  const mix = root.getByRole('button', { name: 'Sound settings' });
  await expect(root.getByRole('button', { name: 'Toggle aquarium sound' })).toBeVisible();
  await expect(mix).toBeVisible();
  // Read both rectangles in one browser layout frame, even during the panel entrance animation.
  const [soundBox, mixBox] = await root.evaluate((el) => {
    const sound = el.querySelector('[aria-label="Toggle aquarium sound"]')!;
    const mix = el.querySelector('[aria-label="Sound settings"]')!;
    return [sound, mix].map((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return { x, y, width, height };
    });
  });
  expect(soundBox.x + soundBox.width).toBeLessThan(mixBox.x);
  expect(soundBox.y).toBe(mixBox.y);
  expect(soundBox.height).toBe(mixBox.height);
  await mix.click();
  const mixPanel = root.getByRole('region', { name: 'Aquarium sound mix' });
  const mixBounds = (await mixPanel.boundingBox())!;
  const slider = mixPanel.getByRole('slider', { name: 'Ambience' });
  const sliderBounds = (await slider.boundingBox())!;
  await page.mouse.move(sliderBounds.x + 5, sliderBounds.y + sliderBounds.height / 2);
  await page.mouse.down();
  await page.clock.install();
  await page.clock.fastForward(6000);
  await expect(mixPanel).toBeVisible();
  await page.mouse.up();
  await slider.press('Escape');
  await expect(root.getByRole('region', { name: 'Aquarium controls' })).toBeVisible();
  await root.getByRole('button', { name: 'Display', exact: true }).click();
  const display = root.getByRole('region', { name: 'Aquarium display settings' });
  const displayBounds = (await display.boundingBox())!;
  expect(displayBounds.x).toBeCloseTo(mixBounds.x, 0);
  expect(displayBounds.width).toBeCloseTo(mixBounds.width, 0);
  expect(displayBounds.x + displayBounds.width).toBeLessThanOrEqual(390);
  expect(displayBounds.y + displayBounds.height).toBeLessThanOrEqual(844);
  await page.mouse.move(20, 600);
  await page.clock.fastForward(6000);
  await expect(display).toHaveCount(0);
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(root.locator('.aquarium-hud')).toHaveClass(/aquarium-hud-idle/);
  await page.mouse.move(30, 610);
  await expect(root.locator('.aquarium-hud')).not.toHaveClass(/aquarium-hud-idle/);
  await menu.click();
  await root.getByRole('button', { name: 'Next world' }).click();
  await expect(page).toHaveURL(/\/pollen-paths$/);
  await expect(page.locator('.stage.aquarium')).toBeVisible();
  await menu.click();
  await root.getByRole('button', { name: 'Exit aquarium' }).click();
  await expect(root).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
});
