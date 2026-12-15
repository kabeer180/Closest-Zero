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
