import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { getPrefs } from '../db/repo';
import { getWeather } from '../services/weather';
import type { City, Item, Preferences, WeatherSnapshot } from '../types/domain';
import { addDays, todayISO } from '../lib/dates';

// Live views of IndexedDB: screens re-render when the data changes, whichever
// screen changed it.

export function useItems(): Item[] | undefined {
  return useLiveQuery(() => db.items.orderBy('addedAt').reverse().toArray(), []);
}

export function useItemMap(items: Item[] | undefined): Map<string, Item> {
  return useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
}

export function usePrefs(): Preferences | undefined {
  return useLiveQuery(() => getPrefs(), []);
}

export type WeatherState =
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ok'; snapshot: WeatherSnapshot; stale: boolean };

/** Tomorrow's forecast for the user's city (3-hour cache, works offline when cached). */
export function useTomorrowWeather(city: City | null | undefined, date = addDays(todayISO(), 1)): WeatherState {
  const [state, setState] = useState<WeatherState>({ status: city ? 'loading' : 'none' });
  const key = city ? `${city.lat},${city.lon},${date}` : '';
  useEffect(() => {
    if (!city) {
      setState({ status: 'none' });
      return;
    }
    let alive = true;
    setState({ status: 'loading' });
    getWeather(city, date)
      .then((r) => alive && setState(r.snapshot ? { status: 'ok', snapshot: r.snapshot, stale: r.stale } : { status: 'error' }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', off);
    };
  }, []);
  return online;
}
