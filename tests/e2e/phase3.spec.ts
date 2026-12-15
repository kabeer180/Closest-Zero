import { test, expect } from '@playwright/test';
import { mockWeather, onboard } from './helpers';

test.use({ serviceWorkers: 'block' });

test('closet gaps: the one basic that adds the most outfits, with an example and no shop links', async ({ page }) => {
  await mockWeather(page);
  await onboard(page, 'sample');
  await page.getByRole('link', { name: 'Build' }).click();
  await page.getByRole('link', { name: /Closet gaps/ }).click();
  await expect(page.getByRole('heading', { name: 'Closet gaps', level: 1 })).toBeVisible();

  const best = page.getByTestId('gap-best');
  await expect(best).toContainText('Biggest gap');
  await expect(best).toContainText(/\+\d+ new outfits? that scores? 70\+ for College/);
  // The example outfit includes the suggested piece, drawn like the sample closet.
  const name = (await best.locator('p.text-lg').textContent())!.trim().toLowerCase();
  await expect(page.getByTestId('gap-outfit').getByRole('img', { name })).toBeVisible();
  // It explains itself (C5), and layers are counted on their own.
  expect(await page.getByTestId('gap-outfit').getByRole('list', { name: 'Why this works' }).getByRole('listitem').count()).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole('heading', { name: 'For cooler days' })).toBeVisible();

  // Picking another row shows that one instead.
  const rows = page.getByTestId('gap-row');
  await rows.nth(1).click();
  await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(best).toContainText('Also worth it');

  // Another occasion, another answer; nothing links to a shop (C3).
  await page.getByRole('button', { name: /Office/ }).click();
  await expect(best).toContainText('for Office');
  const external = await page.locator('main a[href^="http"]').count();
  expect(external).toBe(0);
});

test('friend poll: two looks as one A-or-B picture, shared from the phone, the result teaches suggestions', async ({ page }) => {
  // Headless Chromium has no share sheet: stand in for it and keep what would be shared.
  await page.addInitScript(() => {
    const w = window as unknown as { shared: { name: string; type: string; size: number; text?: string }[] };
    w.shared = [];
    Object.defineProperty(navigator, 'canShare', { value: (d: ShareData) => !!d.files?.length });
    Object.defineProperty(navigator, 'share', {
      value: async (d: ShareData) => void w.shared.push(...(d.files ?? []).map((f) => ({ name: f.name, type: f.type, size: f.size, text: d.text }))),
    });
  });
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).hostname));
  await mockWeather(page);
  await onboard(page, 'sample');
  await expect(page.getByText('Feels like 24°C')).toBeVisible();

  await page.getByRole('button', { name: 'Ask friends: A or B?' }).click();
  const options = page.getByTestId('poll-option');
  expect(await options.count()).toBeGreaterThanOrEqual(3);
  await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(options.nth(1)).toHaveAttribute('aria-pressed', 'true');
  // A third look replaces the older pick.
  await options.nth(2).click();
  await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(options.nth(2)).toHaveAttribute('aria-pressed', 'true');

  const img = page.getByTestId('poll-image');
  await expect(img).toBeVisible();
  expect(await img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1080, 700]);
  await expect(page.getByText(/Only this picture of your clothes is shared/)).toBeVisible();

  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const shared = await page.evaluate(() => (window as unknown as { shared: { name: string; type: string; size: number; text?: string }[] }).shared);
  expect(shared).toHaveLength(1);
  expect(shared[0]).toMatchObject({ name: 'closet-zero-a-or-b.png', type: 'image/png', text: 'Which one for College? Reply A or B' });
  expect(shared[0]!.size).toBeGreaterThan(20_000);

  await page.getByRole('button', { name: 'B won' }).click();
  await expect(page.getByRole('status').filter({ hasText: "friends' pick" })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // No server involved: the only host besides this app is the weather.
  expect([...hosts].filter((h) => h !== 'localhost')).toEqual(['api.open-meteo.com']);
});

test('friend poll without a share sheet: "Save image" downloads the picture', async ({ page }) => {
  await mockWeather(page);
  await onboard(page, 'sample');
  await page.getByRole('button', { name: 'Ask friends: A or B?' }).click();
  await expect(page.getByTestId('poll-image')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save image' }).click();
  expect((await download).suggestedFilename()).toBe('closet-zero-a-or-b.png');
  await expect(page.getByTestId('poll-result')).toBeVisible();
});
