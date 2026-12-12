import type { City, WeatherSnapshot } from '../types/domain';
import { db } from '../db/db';

// Open-Meteo: free, no API key, non-commercial use, CC BY 4.0 attribution
// ("Weather data by Open-Meteo.com" is shown under the forecast).
const API = 'https://api.open-meteo.com/v1/forecast';
export const CACHE_MS = 3 * 60 * 60 * 1000; // 3 hours

export function forecastUrl(lat: number, lon: number): string {
  const p = new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    hourly: 'apparent_temperature,precipitation_probability',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
    timezone: 'auto',
    forecast_days: '3',
  });
  return `${API}?${p}`;
}

interface OpenMeteoResponse {
  hourly?: { time: string[]; apparent_temperature: (number | null)[]; precipitation_probability: (number | null)[] };
  daily?: {
    time: string[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_probability_max: (number | null)[];
    weather_code: (number | null)[];
  };
}

/**
 * Turn the raw forecast into what the engine needs for one day: the mean
 * "feels like" temperature while you're out (9 am to 6 pm), the day's range,
 * and the highest chance of rain.
 */
export function summariseDay(json: unknown, date: string, fetchedAt = 0): WeatherSnapshot | null {
  const r = json as OpenMeteoResponse;
  if (!r?.hourly || !r?.daily) return null;
  const temps: number[] = [];
  let rain = 0;
  r.hourly.time.forEach((t, i) => {
    if (!t.startsWith(date)) return;
    const hour = Number(t.slice(11, 13));
    const pr = r.hourly!.precipitation_probability[i];
    if (pr != null) rain = Math.max(rain, pr);
    const at = r.hourly!.apparent_temperature[i];
    if (hour >= 9 && hour <= 18 && at != null) temps.push(at);
  });
  const d = r.daily.time.indexOf(date);
  if (d < 0 || temps.length === 0) return null;
  const dailyRain = r.daily.precipitation_probability_max[d];
  return {
    date,
    feelsLikeC: Math.round((temps.reduce((a, b) => a + b, 0) / temps.length) * 10) / 10,
    minC: Math.round(r.daily.temperature_2m_min[d] ?? temps[0]!),
    maxC: Math.round(r.daily.temperature_2m_max[d] ?? temps[0]!),
    rainProb: Math.max(rain, dailyRain ?? 0),
    weatherCode: r.daily.weather_code[d] ?? 0,
    fetchedAt,
  };
}

export interface WeatherResult {
  snapshot: WeatherSnapshot | null;
  /** True when offline and showing an older cached forecast. */
  stale: boolean;
}

/**
 * Forecast for `date`, served from the 3-hour cache when fresh. The only
 * network call the app makes, and it carries nothing but coordinates.
 */
export async function getWeather(city: City, date: string, fetchFn: typeof fetch = fetch, now = Date.now()): Promise<WeatherResult> {
  const key = `${city.lat.toFixed(2)},${city.lon.toFixed(2)}`;
  const cached = await db.weather.get(key);
  if (cached && now - cached.fetchedAt < CACHE_MS) {
    const snap = summariseDay(cached.data, date, cached.fetchedAt);
    if (snap) return { snapshot: snap, stale: false };
  }
  try {
    const res = await fetchFn(forecastUrl(city.lat, city.lon), { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    await db.weather.put({ key, fetchedAt: now, data });
    return { snapshot: summariseDay(data, date, now), stale: false };
  } catch {
    if (cached) return { snapshot: summariseDay(cached.data, date, cached.fetchedAt), stale: true };
    throw new Error('weather-unavailable');
  }
}

/** Weather code (WMO) to a simple icon name. */
export function weatherIcon(code: number): 'sun' | 'cloud' | 'rain' | 'storm' | 'fog' | 'snow' {
  if (code === 0 || code === 1) return 'sun';
  if (code === 2 || code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}
