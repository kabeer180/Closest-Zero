// Renders public/icons/icon.svg to the PNG sizes the web app manifest needs,
// using the Chromium that Playwright already has. Run: npm run icons
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const dataUrl = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`;

// Maskable icons need a full-bleed background with the drawing inside the
// central 80% "safe zone", because Android crops them to a circle or squircle.
const maskable = svg
  .replace('rx="112"', 'rx="0"')
  .replace('transform="translate(0 22)"', 'transform="translate(51.2 68.8) scale(0.8)"');

const targets = [
  { file: 'icon-192.png', size: 192, src: svg },
  { file: 'icon-512.png', size: 512, src: svg },
  { file: 'maskable-512.png', size: 512, src: maskable },
  { file: 'apple-touch-icon.png', size: 180, src: maskable },
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(`<html><body style="margin:0;background:transparent"><img src="${dataUrl(t.src)}" width="${t.size}" height="${t.size}"></body></html>`);
  await page.waitForLoadState('load');
  const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: t.size, height: t.size } });
  writeFileSync(new URL(`../public/icons/${t.file}`, import.meta.url), png);
  console.log('wrote', t.file);
}
await browser.close();
