import { test, expect } from '@playwright/test';
import { mockWeather, onboard, seedMeModel } from './helpers';

// The camera is Chromium's fake one. Set POSE_VIDEO to a Y4M made with
// scripts/make-fake-camera.py to stand a real person in front of it; without
// it the fake camera shows a test pattern (nobody in view).
const video = process.env.POSE_VIDEO;

test.use({
  serviceWorkers: 'block',
  permissions: ['camera'],
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...(video ? [`--use-file-for-fake-video-capture=${video}`] : [])],
  },
});

test('Me-Model: consent first, pose checker from this app only, live camera checks', async ({ page }) => {
  test.setTimeout(120_000);
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).hostname));
  const csp: string[] = [];
  page.on('console', (m) => m.text().includes('Content Security Policy') && csp.push(m.text()));
  await mockWeather(page);
  await onboard(page, 'sample');
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.getByRole('link', { name: /Me-Model/ }).click();
  await expect(page.getByText('never uploaded or put in backups')).toBeVisible();

  const go = page.getByRole('button', { name: /Download the pose checker \(16\.5 MB\)/ });
  await expect(go).toBeDisabled();
  await page.getByRole('checkbox', { name: 'These will be photos of me.' }).check();
  await page.getByRole('checkbox', { name: /I agree to keep them/ }).check();
  await go.click();

  await expect(page.getByTestId('body-step')).toHaveText('Photo 1 of 2: face the camera', { timeout: 60_000 });
  const hint = page.getByTestId('body-hint');
  await expect(hint).toHaveAttribute('data-status', 'live', { timeout: 30_000 });

  if (!video) {
    // A test pattern, not a person: the checker says so instead of taking a photo.
    await expect(hint).not.toHaveAttribute('data-hint', 'ok');
  } else {
    await expect(page.getByTestId('body-step')).toHaveText('Photo 2 of 2: turn a little to your left', { timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Check your photos' })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Save my Me-Model' }).click();
    await expect(page.getByTestId('body-photos').getByRole('img')).toHaveCount(2);
    await page.getByRole('link', { name: 'Tomorrow' }).click();
    await page.getByRole('button', { name: 'On me' }).first().click();
    await expect(page.getByTestId('preview-canvas')).toHaveAttribute('data-state', 'ready');
  }

  expect(csp).toEqual([]);
  expect([...hosts].filter((h) => h !== 'localhost')).toEqual(['api.open-meteo.com']);
});

test('preview on me: an outfit drawn over the Me-Model, labelled as a preview', async ({ page }) => {
  await mockWeather(page);
  await onboard(page, 'sample');
  await expect(page.getByRole('button', { name: 'On me' })).toHaveCount(0);
  await seedMeModel(page, ['front', 'side']);
  await page.reload();
  // Let the forecast arrive first: new weather can re-rank the cards.
  await expect(page.getByText(/Feels like 24°C/)).toBeVisible();

  await page.getByRole('button', { name: 'On me' }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Preview on me' });
  const canvas = sheet.getByTestId('preview-canvas');
  await expect(canvas).toHaveAttribute('data-state', 'ready');
  await expect(sheet.getByText('Size, drape and fit will differ.')).toBeVisible();

  // Clothes really are drawn on the body: the chest is no longer the grey figure.
  const chest = await canvas.evaluate((c: HTMLCanvasElement) => [...c.getContext('2d')!.getImageData(300, 260, 1, 1).data].slice(0, 3));
  expect(chest).not.toEqual([168, 162, 158]);
  expect(Math.abs(chest[0]! - 168) + Math.abs(chest[1]! - 162) + Math.abs(chest[2]! - 158)).toBeGreaterThan(30);

  await sheet.getByRole('button', { name: 'Turned' }).click();
  await expect(canvas).toHaveAttribute('data-state', 'ready');
  const download = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Save image' }).click();
  expect((await download).suggestedFilename()).toBe('closet-zero-preview.jpg');
});
