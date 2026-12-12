import { test, expect } from '@playwright/test';
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { makeBusyShirtPhoto, mockWeather, onboard } from './helpers';

const HF_URL =
  'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/6b7c523703ae26e39be4b03774966f8571c7f523/onnx/vision_model_quantized.onnx';

// Optional on-device AI. The cut-out model ships with the app, so this runs
// everywhere. The 85 MB recognition model is only tested when a local copy
// is given in CLIP_MODEL (it is served in place of huggingface.co, so CI never
// downloads it and the app's security policy is still exercised).

test.use({ serviceWorkers: 'block' });

test('better cut-outs: download once, then a busy background is removed on the phone', async ({ page }) => {
  test.setTimeout(90_000);
  await mockWeather(page);
  const external: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.hostname !== 'localhost' && u.hostname !== 'api.open-meteo.com') external.push(r.url());
  });
  await onboard(page, 'add');

  // Without the model, the maths cut-out gives up on a printed bedsheet.
  const photo = await makeBusyShirtPhoto(page);
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'busy.jpg', mimeType: 'image/jpeg', buffer: photo });
  await expect(page.getByText("Couldn't separate the background")).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Skip' }).click();

  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.getByRole('button', { name: 'Download and turn on (18.5 MB)' }).click();
  await expect(page.getByText('On', { exact: true }).first()).toBeVisible({ timeout: 60_000 });

  await page.goto('./#/add');
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'busy.jpg', mimeType: 'image/jpeg', buffer: photo });
  await expect(page.getByText(/Background removed by on-device AI \(\d+% sure\)/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /navy/i }).first()).toBeVisible();
  expect(external).toEqual([]); // the photo went nowhere; the model came from this app

  // Remove frees the space and turns the feature off.
  await page.goto('./#/me');
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Download and turn on (18.5 MB)' })).toBeVisible();
});

const clip = process.env.CLIP_MODEL;
test('recognise item type: with the model on the phone, a photo gets type suggestions', async ({ page }) => {
  test.skip(!clip || !existsSync(clip), 'set CLIP_MODEL to a local vision_model_quantized.onnx');
  test.setTimeout(180_000);
  await mockWeather(page);
  // Put the model straight into the app's model cache, as a finished download
  // would. (The download itself, with its checksum, is covered by unit tests;
  // 85 MB is too big to pass through Playwright's request interception.)
  const dir = join('dist', '__e2e__');
  mkdirSync(dir, { recursive: true });
  copyFileSync(clip!, join(dir, 'clip.onnx'));
  try {
    await onboard(page, 'add');
    await page.evaluate(async (hfUrl) => {
      const res = await fetch('__e2e__/clip.onnx');
      await (await caches.open('closet-zero-models')).put(hfUrl, res);
    }, HF_URL);
    await page.getByRole('link', { name: 'Me', exact: true }).click();
    // Recognition needs the runtime too: the remaining download comes from this app only.
    await page.getByRole('button', { name: 'Download and turn on (14.2 MB)' }).click();
    await expect(page.getByText(/^On\. Uses 99\.1 MB/)).toBeVisible({ timeout: 60_000 });

    await page.goto('./#/add');
    const photo = await makeBusyShirtPhoto(page);
    await page.locator('input[type=file][multiple]').setInputFiles({ name: 'busy.jpg', mimeType: 'image/jpeg', buffer: photo });
    await expect(page.getByText('Looks like')).toBeVisible({ timeout: 60_000 });
    const chips = page.getByText('Looks like').locator('..').getByRole('button');
    expect(await chips.count()).toBeGreaterThanOrEqual(1);
    // A drawn T-shirt should be recognised as some kind of top.
    await expect(chips.first()).toHaveText(/t-shirt|polo|tee|top|shirt|sweatshirt/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
