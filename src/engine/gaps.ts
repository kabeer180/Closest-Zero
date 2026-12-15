import { outfitsWith } from './search';
import type { EngineInput, ScoredOutfit } from './types';
import type { Category, Item } from '../types/domain';

export interface Gap {
  /** The virtual item that was tried (id starts with "basic:"). */
  itemId: string;
  category: Category;
  /** New outfits scoring 70+ that this one item would make possible. */
  good: number;
  /** How many of your own items appear in those outfits. */
  goesWith: number;
  /** False when the closet was big enough for beam search: `good` is then a floor. */
  exact: boolean;
  /** The best outfit with it, to show what it looks like. */
  best?: ScoredOutfit;
}

export interface GapsResult {
  /** Best first. Only basics that make at least one new good outfit. */
  gaps: Gap[];
  /** How many basics were tried. */
  tried: number;
  ms: number;
}

/**
 * "Closet gaps": which one item would add the most good outfits?
 *
 * Each candidate is added to the closet on its own and run through the same
 * anchor search as "Will it go?" (D-039), so every count is an outfit the
 * planner could really suggest. Candidates come from src/data/basics.ts,
 * already filtered to things you don't own.
 */
export function closetGaps(input: EngineInput, candidates: Item[]): GapsResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const gaps: Gap[] = [];
  for (const c of candidates) {
    const r = outfitsWith({ ...input, items: [...input.items, c] }, c.id, 1);
    if (r.blocked || r.good === 0) continue;
    gaps.push({ itemId: c.id, category: c.category, good: r.good, goesWith: r.goesWith.length, exact: r.exact, best: r.outfits[0] });
  }
  gaps.sort((a, b) => b.good - a.good || b.goesWith - a.goesWith || a.itemId.localeCompare(b.itemId));
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { gaps, tried: candidates.length, ms: Math.round(t1 - t0) };
}
