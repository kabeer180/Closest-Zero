import type { EngineInput, OutfitSlots } from './types';
import { deriveItem, dot, type DerivedItem } from './derive';
import { occasionById, STYLE_GOALS, type Occasion } from '../data/occasions';
import { isRainy, targetWarmth } from './weather';
import type { FilterContext } from './filters';
import { daysBetween } from '../lib/dates';
import type { StyleGoal } from '../types/domain';

export interface OutfitParts {
  upper: DerivedItem;
  bottom?: DerivedItem;
  footwear?: DerivedItem;
  layer?: DerivedItem;
  accessory?: DerivedItem;
  /** upper, bottom, layer: the clothes themselves. */
  clothing: DerivedItem[];
  /** clothing + footwear: everything that counts for colour. */
  visible: DerivedItem[];
  /** visible + accessory. */
  all: DerivedItem[];
  /** upper, bottom, footwear: what defines "the same outfit". */
  core: DerivedItem[];
}

export function makeParts(
  upper: DerivedItem,
  bottom?: DerivedItem,
  footwear?: DerivedItem,
  layer?: DerivedItem,
  accessory?: DerivedItem,
): OutfitParts {
  const clothing = [upper];
  if (bottom) clothing.push(bottom);
  if (layer) clothing.push(layer);
  const visible = footwear ? [...clothing, footwear] : clothing;
  const all = accessory ? [...visible, accessory] : visible;
  const core = [upper];
  if (bottom) core.push(bottom);
  if (footwear) core.push(footwear);
  return { upper, bottom, footwear, layer, accessory, clothing, visible, all, core };
}

export function slotsOf(p: OutfitParts): OutfitSlots {
  return {
    upper: p.upper.item.id,
    bottom: p.bottom?.item.id,
    footwear: p.footwear?.item.id,
    layer: p.layer?.item.id,
    accessory: p.accessory?.item.id,
  };
}

/** Identity of an outfit's core, independent of order. */
export function coreKey(ids: (string | undefined)[]): string {
  return ids.filter((x): x is string => !!x).sort().join('|');
}

export interface EngineContext {
  input: EngineInput;
  derived: DerivedItem[];
  byId: Map<string, DerivedItem>;
  occasion: Occasion;
  filter: FilterContext;
  /** Unit vectors of the user's style goals. */
  goals: { id: StyleGoal; vector: number[] }[];
  /** Mean of the goal vectors, unit length, or null if no goals were chosen. */
  goalVector: number[] | null;
  loved: Set<string>;
  avoided: Set<string>;
  /** Core keys of outfits worn in the 14 days before `today`. */
  recentCores: Set<string>;
  /** Cached cosine similarity of two items' style vectors. */
  sim(a: DerivedItem, b: DerivedItem): number;
}

const REPEAT_WINDOW_DAYS = 14;
const CORE_CATEGORIES = new Set(['top', 'bottom', 'dress', 'ethnicSet', 'footwear']);

function unit(v: number[]): number[] {
  const n = Math.hypot(...v);
  return n > 0 ? v.map((x) => x / n) : v;
}

export function buildContext(input: EngineInput): EngineContext {
  const derived = input.items.map((it, i) => deriveItem(it, i));
  const byId = new Map(derived.map((d) => [d.item.id, d]));
  const occasion = occasionById(input.occasion);
  const w = input.weather;
  const filter: FilterContext = {
    occasion,
    target: w ? targetWarmth(w.feelsLikeC) : null,
    feelsLikeC: w ? w.feelsLikeC : null,
    rainy: isRainy(w),
  };

  const goals = STYLE_GOALS.filter((g) => input.prefs.styleGoals.includes(g.id)).map((g) => ({
    id: g.id,
    vector: unit([...g.vector]),
  }));
  const goalVector = goals.length
    ? unit(goals.reduce((acc, g) => acc.map((x, i) => x + g.vector[i]!), new Array(8).fill(0) as number[]))
    : null;

  const recentCores = new Set<string>();
  for (const rec of input.history) {
    const age = daysBetween(rec.date, input.today);
    if (age < 0 || age > REPEAT_WINDOW_DAYS) continue;
    const coreIds = rec.itemIds.filter((id) => {
      const d = byId.get(id);
      return d && CORE_CATEGORIES.has(d.item.category);
    });
    recentCores.add(coreKey(coreIds));
  }

  // Pairwise similarity cache: n x n, filled on demand. 150 items = 22,500 cells.
  const n = derived.length;
  const cache = new Float32Array(n * n).fill(NaN);
  const sim = (a: DerivedItem, b: DerivedItem) => {
    const k = a.idx * n + b.idx;
    const cached = cache[k]!;
    if (!Number.isNaN(cached)) return cached;
    // Always the hand-made style vectors, even when an item has a CLIP image
    // embedding: two photos that look alike (two white shirts) are not two
    // items that go together, and CLIP cosines live on a different scale.
    const v = dot(a.style, b.style); // non-negative vectors, so already 0..1
    cache[k] = v;
    cache[b.idx * n + a.idx] = v;
    return v;
  };

  return {
    input,
    derived,
    byId,
    occasion,
    filter,
    goals,
    goalVector,
    loved: new Set(input.prefs.lovedColours),
    avoided: new Set(input.prefs.avoidedColours),
    recentCores,
    sim,
  };
}
