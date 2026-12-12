import type { Page } from '@playwright/test';

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** A fake Open-Meteo forecast: 3 days, flat temperature and rain chance. */
export function fakeForecast(feelsLike: number, rain: number, code = 1) {
  const days = [0, 1, 2].map((n) => iso(new Date(Date.now() + n * 86_400_000)));
  const time: string[] = [];
  for (const d of days) for (let h = 0; h < 24; h++) time.push(`${d}T${String(h).padStart(2, '0')}:00`);
  return {
    hourly: { time, apparent_temperature: time.map(() => feelsLike), precipitation_probability: time.map(() => rain) },
    daily: {
      time: days,
      temperature_2m_max: days.map(() => feelsLike + 4),
      temperature_2m_min: days.map(() => feelsLike - 5),
      precipitation_probability_max: days.map(() => rain),
      weather_code: days.map(() => code),
    },
  };
}

/** Intercept the only network call the app makes. Returns the list of URLs requested. */
export async function mockWeather(page: Page, feelsLike = 24, rain = 10): Promise<string[]> {
  const calls: string[] = [];
  await page.route('https://api.open-meteo.com/**', async (route) => {
    calls.push(route.request().url());
    await route.fulfill({ json: fakeForecast(feelsLike, rain), headers: { 'access-control-allow-origin': '*' } });
  });
  return calls;
}

/** Walk through onboarding: pick a style, Delhi, defaults for the rest. */
export async function onboard(page: Page, finish: 'sample' | 'add', city = 'Delhi') {
  await page.goto('./');
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByRole('button', { name: 'Minimal' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByPlaceholder('Search for your city').fill(city);
  await page.getByRole('button', { name: new RegExp(`^${city}`) }).first().click();
  await page.getByRole('button', { name: 'Next' }).click(); // occasions
  await page.getByRole('button', { name: 'Next' }).click(); // colours
  await page.getByRole('button', { name: 'Next' }).click(); // finish
  await page.getByRole('button', { name: finish === 'sample' ? 'Try a sample closet' : 'Add my clothes' }).click();
}

/** A phone-style photo of one navy T-shirt on a plain light background. */
export async function makeShirtPhoto(page: Page): Promise<Buffer> {
  const bytes = await page.evaluate(async () => {
    const c = new OffscreenCanvas(800, 1000);
    const g = c.getContext('2d')!;
    g.fillStyle = '#EDEAE4';
    g.fillRect(0, 0, 800, 1000);
    g.fillStyle = '#1B2A5C';
    g.beginPath();
    g.moveTo(250, 200);
    g.lineTo(550, 200);
    g.lineTo(700, 330);
    g.lineTo(620, 420);
    g.lineTo(560, 370);
    g.lineTo(560, 800);
    g.lineTo(240, 800);
    g.lineTo(240, 370);
    g.lineTo(180, 420);
    g.lineTo(100, 330);
    g.closePath();
    g.fill();
    const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  return Buffer.from(bytes);
}

/** The same navy T-shirt on a busy printed bedsheet, where the no-download cut-out gives up. */
export async function makeBusyShirtPhoto(page: Page): Promise<Buffer> {
  const bytes = await page.evaluate(async () => {
    const c = new OffscreenCanvas(800, 1000);
    const g = c.getContext('2d')!;
    g.fillStyle = '#E9D8B4';
    g.fillRect(0, 0, 800, 1000);
    // A small floral print: a fixed pseudo-random pattern, so the test is repeatable.
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const inks = ['#C0392B', '#E67E22', '#27AE60', '#8E44AD', '#F1C40F'];
    for (let i = 0; i < 900; i++) {
      g.fillStyle = inks[i % inks.length]!;
      g.beginPath();
      g.arc(rnd() * 800, rnd() * 1000, 6 + rnd() * 14, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#1B2A5C';
    g.beginPath();
    g.moveTo(250, 200);
    g.lineTo(550, 200);
    g.lineTo(700, 330);
    g.lineTo(620, 420);
    g.lineTo(560, 370);
    g.lineTo(560, 800);
    g.lineTo(240, 800);
    g.lineTo(240, 370);
    g.lineTo(180, 420);
    g.lineTo(100, 330);
    g.closePath();
    g.fill();
    const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  return Buffer.from(bytes);
}
