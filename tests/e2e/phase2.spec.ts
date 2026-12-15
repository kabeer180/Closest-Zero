import { test, expect } from '@playwright/test';
import { makeShirtPhoto, mockWeather, onboard } from './helpers';

test.use({ serviceWorkers: 'block' });

test('anchor remix: one item, five looks, each explained or honestly ruled out', async ({ page }) => {
  await mockWeather(page);
  await onboard(page, 'sample');
  await page.getByRole('link', { name: 'Closet' }).click();
  await page.getByTestId('closet-grid').getByRole('button', { name: /white t-shirt/ }).first().click();
  await page.getByRole('button', { name: 'Looks around this item' }).click();

  await expect(page.getByRole('heading', { name: 'Looks around this', level: 1 })).toBeVisible();
  const looks = page.getByTestId('remix-look');
  await expect(looks).toHaveCount(5);
  // A T-shirt is no interview outfit: the app says so instead of forcing one.
  await expect(looks.filter({ hasText: 'Interview' })).toContainText('Too casual for Interview.');
  // College gets a real look, with the T-shirt in it and 2-3 reasons (C5).
  const college = looks.filter({ hasText: 'College' });
  const reasons = college.getByRole('list', { name: 'Why this works' }).getByRole('listitem');
  expect(await reasons.count()).toBeGreaterThanOrEqual(2);
  await expect(college.getByRole('img', { name: 'white t-shirt' })).toBeVisible();

  await college.getByRole('button', { name: 'Save look' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Look saved' })).toBeVisible();
});

test('will it go?: check a shop photo, nothing is saved until "I bought it"', async ({ page }) => {
  await mockWeather(page);
  await onboard(page, 'sample');
  await page.getByRole('link', { name: 'Build' }).click();
  await page.getByRole('link', { name: /Will it go\?/ }).click();
  await expect(page.getByText("isn't saved unless you add the item")).toBeVisible();

  const photo = await makeShirtPhoto(page);
  await page.locator('input[type=file]').last().setInputFiles({ name: 'shop.jpg', mimeType: 'image/jpeg', buffer: photo });
  // No AI download here, so it asks what the piece is first.
  await expect(page.getByText('What is it? Check the type and colour first.')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'See what it goes with' }).click();

  const summary = page.getByTestId('check-summary');
  await expect(summary).toContainText(/Makes a good outfit with \d+ of your 40 items/);
  await expect(summary).toContainText(/Unlocks \d+ new outfits? that scores? 70\+ for College/);
  await expect(page.getByTestId('check-outfit').first()).toBeVisible();
  await expect(page.getByTestId('check-outfit').first().getByRole('img', { name: 'navy t-shirt' })).toBeVisible();

  await page.getByRole('group', { name: 'Occasion' }).getByRole('button', { name: /Interview/ }).click();
  await expect(summary).toContainText('Too casual for Interview.');

  await page.getByRole('button', { name: 'I bought it: add to closet' }).click();
  await expect(page).toHaveURL(/#\/closet$/);
  await expect(page.getByText('41 items')).toBeVisible();
});
