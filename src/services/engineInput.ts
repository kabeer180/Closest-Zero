import { db } from '../db/db';
import { getPrefs, getTaste, wornHistory } from '../db/repo';
import { STARTER_TRENDS } from '../data/trends';
import type { EngineInput } from '../engine/types';
import type { OccasionId, WeatherSnapshot } from '../types/domain';

/** Gather everything the engine needs from IndexedDB. Photos are not included. */
export async function buildEngineInput(occasion: OccasionId, date: string, weather: WeatherSnapshot | null): Promise<EngineInput> {
  const [items, prefs, taste, history] = await Promise.all([db.items.toArray(), getPrefs(), getTaste(), wornHistory()]);
  return {
    items,
    prefs: {
      styleGoals: prefs.styleGoals,
      neverTogether: prefs.neverTogether,
      lovedColours: prefs.lovedColours,
      avoidedColours: prefs.avoidedColours,
    },
    occasion,
    weather,
    trendPack: STARTER_TRENDS,
    taste,
    history,
    today: date,
  };
}
