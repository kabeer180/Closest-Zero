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

/**
 * Landmarks of a made-up person standing square to the camera, in the 33-point
 * MediaPipe layout (0-1 of the photo), plus a plain grey figure drawn to match,
 * stored as a Me-Model straight into IndexedDB. Lets the preview be tested
 * without a camera or the pose model.
 */
export function fakePose(aspect = 600 / 900): { x: number; y: number; z: number; v: number }[] {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.1, z: 0, v: 1 }));
  const top = 0.06;
  const H = 0.88;
  const at = (i: number, half: number, y: number, side: 1 | -1) => (lm[i] = { x: 0.5 + (side * half * H) / aspect, y: top + y * H, z: 0, v: 1 });
  lm[0] = { x: 0.5, y: top + 0.09 * H, z: -0.2, v: 1 };
  const pairs: [number, number, number, number][] = [
    [11, 12, 0.115, 0.18],
    [13, 14, 0.17, 0.33],
    [15, 16, 0.19, 0.47],
    [23, 24, 0.08, 0.48],
    [25, 26, 0.065, 0.72],
    [27, 28, 0.06, 0.95],
    [29, 30, 0.06, 0.98],
    [31, 32, 0.08, 1.0],
  ];
  for (const [l, r, half, y] of pairs) {
    at(l, half, y, 1);
    at(r, half, y, -1);
  }
  return lm;
}

export async function seedMeModel(page: Page, views: ('front' | 'side')[] = ['front']): Promise<void> {
  const lm = fakePose();
  await page.evaluate(
    async ({ lm, views }) => {
      const c = document.createElement('canvas');
      c.width = 600;
      c.height = 900;
      const g = c.getContext('2d')!;
      g.fillStyle = '#e7e5e4';
      g.fillRect(0, 0, 600, 900);
      g.strokeStyle = '#a8a29e';
      g.lineCap = 'round';
      const P = (i: number) => [lm[i]!.x * 600, lm[i]!.y * 900] as const;
      const line = (a: number, b: number, w: number) => {
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(...P(a));
        g.lineTo(...P(b));
        g.stroke();
      };
      [[11, 12, 60], [11, 23, 60], [12, 24, 60], [23, 24, 60], [11, 13, 34], [13, 15, 28], [12, 14, 34], [14, 16, 28], [23, 25, 44], [25, 27, 36], [24, 26, 44], [26, 28, 36]].forEach(([a, b, w]) => line(a!, b!, w!));
      g.fillStyle = '#a8a29e';
      g.beginPath();
      g.arc(P(0)[0], P(0)[1] - 10, 42, 0, Math.PI * 2);
      g.fill();
      const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open('closet-zero');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      await new Promise<void>((res, rej) => {
        const tx = db.transaction('body', 'readwrite');
        for (const view of views) tx.objectStore('body').put({ view, photo: blob, width: 600, height: 900, landmarks: lm, takenAt: Date.now() });
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      db.close();
    },
    { lm, views },
  );
}
