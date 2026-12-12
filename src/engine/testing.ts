// Shared helpers for engine tests. Not imported by the app.
import type { Item, WeatherSnapshot } from '../types/domain';
import type { EngineInput } from './types';
import { buildCloset40 } from '../data/closet40';
import { STARTER_TRENDS } from '../data/trends';
import { emptyTaste } from './taste';
import { buildContext, makeParts, type EngineContext, type OutfitParts } from './context';
import { colourById } from '../colour/palette';
import { subcategoryById } from '../data/catalog';

export const TODAY = '2026-12-12';
export const closet = () => buildCloset40(TODAY);

export function weather(feelsLikeC: number, rainProb = 10): WeatherSnapshot {
  return { date: TODAY, feelsLikeC, minC: feelsLikeC - 5, maxC: feelsLikeC + 3, rainProb, weatherCode: 1, fetchedAt: 0 };
}

export function input(overrides: Partial<EngineInput> = {}): EngineInput {
  return {
    items: closet(),
    prefs: { styleGoals: [], neverTogether: [], lovedColours: [], avoidedColours: [] },
    occasion: 'college',
    weather: weather(22),
    trendPack: STARTER_TRENDS,
    taste: emptyTaste(),
    history: [],
    today: TODAY,
    ...overrides,
  };
}

/** A made-up item for rule tests, with catalogue defaults. */
export function fakeItem(id: string, sub: string, colour: string, extra: Partial<Item> = {}): Item {
  const s = subcategoryById(sub)!;
  const c = colourById(colour)!;
  return {
    id,
    category: s.category,
    subcategory: sub,
    colours: [{ name: colour, lab: c.lab, share: 1 }],
    pattern: 'solid',
    warmth: s.warmth,
    formality: s.formality,
    fit: s.fit,
    material: s.material,
    seasons: s.seasons,
    tags: [],
    status: 'clean',
    wearCount: 0,
    addedAt: 0,
    ...extra,
  };
}

/** Build an engine context and a function to assemble outfits by item id. */
export function rig(overrides: Partial<EngineInput> = {}): { ctx: EngineContext; parts: (...ids: (string | undefined)[]) => OutfitParts } {
  const ctx = buildContext(input(overrides));
  const get = (id?: string) => {
    if (!id) return undefined;
    const d = ctx.byId.get(id);
    if (!d) throw new Error(`No item ${id}`);
    return d;
  };
  return {
    ctx,
    // order: upper, bottom, footwear, layer, accessory
    parts: (u, b, f, l, a) => makeParts(get(u)!, get(b), get(f), get(l), get(a)),
  };
}
