import { test, expect } from '@playwright/test';
import { makeShirtPhoto, mockWeather, onboard } from './helpers';

// Service workers would hide requests from page.route, so they are blocked
// here; the offline test below turns them back on.
test.use({ serviceWorkers: 'block' });

test('onboarding → sample closet → 3 explained outfits → lock one in', async ({ page }) => {
  const calls = await mockWeather(page, 24, 10);
  await onboard(page, 'sample');

  await expect(page.getByTestId('weather')).toContainText('Feels like 24°C');
  await expect(page.getByText('Weather data by Open-Meteo.com')).toBeVisible();
  const outfits = page.getByTestId('outfit');
  await expect(outfits).toHaveCount(3);

  // C5: every outfit shows 2-3 short reasons.
  for (let i = 0; i < 3; i++) {
    const reasons = outfits.nth(i).getByRole('list', { name: 'Why this works' }).getByRole('listitem');
    const n = await reasons.count();
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(3);
  }
  await expect(page.getByText(/combinations in \d+ ms, on your phone/)).toBeVisible();

  // Only coordinates go to Open-Meteo.
  expect(calls.length).toBeGreaterThan(0);
  const url = new URL(calls[0]!);
  expect([...url.searchParams.keys()].sort()).toEqual(['daily', 'forecast_days', 'hourly', 'latitude', 'longitude', 'timezone']);

  await page.getByRole('button', { name: 'Show 2 more' }).click();
  await expect(outfits).toHaveCount(5);

  await outfits.first().getByRole('button', { name: 'Like' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'see more like this' })).toBeVisible();

  await outfits.first().getByRole('button', { name: 'Lock it' }).click();
  await expect(page.getByTestId('locked')).toContainText('Locked for');

  await page.reload();
  await expect(page.getByTestId('locked')).toContainText('Locked for');
});

test('add an item from a photo → it appears in the closet', async ({ page }) => {
  await mockWeather(page);
  await onboard(page, 'add');
  await expect(page).toHaveURL(/#\/add$/);

  const photo = await makeShirtPhoto(page);
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shirt.jpg', mimeType: 'image/jpeg', buffer: photo });

  await expect(page.getByRole('heading', { name: 'New item 1 of 1' })).toBeVisible();
  await expect(page.getByText(/Background removed \(\d+% sure\)/)).toBeVisible({ timeout: 15_000 });
  // Colour read from the photo, on the phone.
  await expect(page.getByRole('button', { name: /navy/i }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Added 1 items to your closet')).toBeVisible();
  await page.getByRole('link', { name: 'Go to closet' }).click();
  await expect(page.getByTestId('closet-grid').getByRole('listitem')).toHaveCount(1);
  await expect(page.getByTestId('closet-grid')).toContainText('navy t-shirt');
});

test('swap one item keeps the rest of the outfit', async ({ page }) => {
  await mockWeather(page, 30, 0);
  await onboard(page, 'sample');
  const first = page.getByTestId('outfit').first();
  await expect(first).toBeVisible();
  await first.getByRole('button', { name: 'Swap one item' }).click();
  const dialog = page.getByRole('dialog', { name: 'Swap one item' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /^Use this/ }).first().click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('outfit')).toHaveCount(3);
});

test('Hindi everywhere after one tap', async ({ page }) => {
  await mockWeather(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'हिन्दी' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.getByRole('button', { name: 'शुरू करें' })).toBeVisible();
});

test('the security policy blocks every host except Open-Meteo and the model download (C2)', async ({ page }) => {
  // Both hosts answer, so a "blocked" result can only come from the policy.
  for (const host of ['https://example.com/**', 'https://huggingface.co/**'])
    await page.route(host, (r) => r.fulfill({ body: 'ok', headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('./');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("connect-src 'self' https://api.open-meteo.com https://huggingface.co https://*.hf.co");
  const attempt = (url: string, init?: RequestInit) =>
    page.evaluate(([u, i]) => fetch(u as string, i as RequestInit).then(() => 'sent', () => 'blocked'), [url, init] as const);
  expect(await attempt('https://example.com/collect', { method: 'POST', body: 'x' })).toBe('blocked');
  expect(await attempt('https://huggingface.co/model.onnx')).toBe('sent');
});

test('export a backup, delete everything, restore it (DPDP)', async ({ page }) => {
  await mockWeather(page);
  await onboard(page, 'sample');
  await expect(page.getByTestId('outfit').first()).toBeVisible();
  page.on('dialog', (d) => d.accept());

  await page.getByRole('link', { name: 'Me', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup (.zip)' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^closet-zero-backup-\d{4}-\d{2}-\d{2}\.zip$/);
  const zipPath = await download.path();

  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('closet-zero-settings'))).toBeNull();

  await onboard(page, 'add');
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.locator('input[type=file][accept*="zip"]').setInputFiles(zipPath);
  await expect(page.getByText('Backup restored: 40 items')).toBeVisible();
  await page.getByRole('link', { name: 'Closet', exact: true }).click();
  await expect(page.getByTestId('closet-grid').getByRole('listitem')).toHaveCount(40);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('works offline after the first load (C4)', async ({ page, context }) => {
    // Fake forecast for the first load, so the test never waits on the real network.
    await mockWeather(page);
    await onboard(page, 'sample');
    await expect(page.getByTestId('outfit').first()).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    });

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText("You're offline. Everything except weather still works.")).toBeVisible();
    await expect(page.getByTestId('outfit')).toHaveCount(3);
    await page.getByRole('link', { name: 'Closet' }).click();
    await expect(page.getByTestId('closet-grid').getByRole('listitem')).toHaveCount(40);
  });
});
