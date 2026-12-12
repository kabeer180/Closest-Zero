import { describe, expect, it } from 'vitest';
import { summariseDay, forecastUrl, weatherIcon } from './weather';
import { packBackup, unpackBackup } from './backup';
import { buildIcs, googleCalendarUrl } from './reminder';
import { buildCloset40 } from '../data/closet40';
import { searchCities, nearestCity, CITIES } from '../data/cities';

function forecast(date: string, temps: (h: number) => number, rain: (h: number) => number) {
  const time: string[] = [];
  const at: number[] = [];
  const pr: number[] = [];
  for (const d of ['2026-12-12', date]) {
    for (let h = 0; h < 24; h++) {
      time.push(`${d}T${String(h).padStart(2, '0')}:00`);
      at.push(d === date ? temps(h) : 0);
      pr.push(d === date ? rain(h) : 0);
    }
  }
  return {
    hourly: { time, apparent_temperature: at, precipitation_probability: pr },
    daily: {
      time: ['2026-12-12', date],
      temperature_2m_max: [20, 24],
      temperature_2m_min: [8, 9],
      precipitation_probability_max: [0, 35],
      weather_code: [0, 61],
    },
  };
}

describe('weather', () => {
  it('averages feels-like between 9 am and 6 pm and takes the peak rain chance', () => {
    const json = forecast('2026-12-13', (h) => (h >= 9 && h <= 18 ? 20 : 5), (h) => (h === 15 ? 70 : 10));
    const s = summariseDay(json, '2026-12-13', 123)!;
    expect(s.feelsLikeC).toBe(20);
    expect(s.rainProb).toBe(70);
    expect(s.minC).toBe(9);
    expect(s.maxC).toBe(24);
    expect(s.weatherCode).toBe(61);
    expect(s.fetchedAt).toBe(123);
  });

  it('returns null for a day not in the forecast or a broken response', () => {
    expect(summariseDay(forecast('2026-12-13', () => 20, () => 0), '2026-12-20')).toBeNull();
    expect(summariseDay({ error: true }, '2026-12-13')).toBeNull();
  });

  it('sends only rounded coordinates, no key or personal data', () => {
    const url = new URL(forecastUrl(28.6139, 77.209));
    expect(url.host).toBe('api.open-meteo.com');
    expect(url.searchParams.get('latitude')).toBe('28.61');
    expect(url.searchParams.get('longitude')).toBe('77.21');
    expect([...url.searchParams.keys()].sort()).toEqual(['daily', 'forecast_days', 'hourly', 'latitude', 'longitude', 'timezone']);
  });

  it('maps weather codes to icons', () => {
    expect(weatherIcon(0)).toBe('sun');
    expect(weatherIcon(3)).toBe('cloud');
    expect(weatherIcon(63)).toBe('rain');
    expect(weatherIcon(95)).toBe('storm');
  });
});

describe('backup zip', () => {
  it('round-trips data and images', () => {
    const items = buildCloset40('2026-12-12');
    const bytes = new Uint8Array([1, 2, 3, 250]);
    const zip = packBackup(
      { exportedAt: 'x', items, outfits: [], dayPlans: [], feedback: [], kv: [{ key: 'prefs', value: { city: null } }] },
      [{ id: 'top-white-tee:thumb', type: 'image/webp', bytes }],
    );
    const { data, images } = unpackBackup(zip);
    expect(data.items).toEqual(items);
    expect(data.kv[0]!.key).toBe('prefs');
    expect(images).toHaveLength(1);
    expect(images[0]!.id).toBe('top-white-tee:thumb');
    expect([...images[0]!.bytes]).toEqual([1, 2, 3, 250]);
  });

  it('rejects files that are not Closet Zero backups', () => {
    expect(() => unpackBackup(new Uint8Array([1, 2, 3]))).toThrow('not-a-backup');
  });
});

describe('calendar reminder', () => {
  const now = new Date(2026, 11, 12, 10, 0);

  it('builds a daily .ics event at the chosen local time', () => {
    const ics = buildIcs('21:00', 'https://closet-zero.pages.dev/', "Pick tomorrow's outfit", now);
    expect(ics).toContain('DTSTART:20261212T210000');
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });

  it('builds a Google Calendar link with a daily repeat', () => {
    const url = new URL(googleCalendarUrl('21:30', 'https://x.dev/', 'Pick', now));
    expect(url.searchParams.get('dates')).toBe('20261212T213000/20261212T213500');
    expect(url.searchParams.get('recur')).toBe('RRULE:FREQ=DAILY');
  });
});

describe('cities', () => {
  it('finds cities by prefix and state, and the nearest one to a GPS point', () => {
    expect(searchCities('del')[0]!.name).toBe('Delhi');
    expect(searchCities('kerala').length).toBeGreaterThan(3);
    expect(nearestCity(28.57, 77.32).name).toBe('Noida');
    expect(CITIES.length).toBeGreaterThan(100);
  });
});
