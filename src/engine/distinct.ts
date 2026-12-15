import type { ScoredOutfit } from './types';

/**
 * Pick where each list starts so the same outfit isn't shown twice on one
 * screen. Remix asks five occasions separately, and the best college look is
 * often also the best date look; this takes the next-best one instead.
 */
export function distinctFirst(lists: ScoredOutfit[][]): number[] {
  const used = new Set<string>();
  return lists.map((outfits) => {
    const keys = outfits.map((o) => [...o.itemIds].sort().join('|'));
    const i = Math.max(0, keys.findIndex((k) => !used.has(k)));
    if (keys[i]) used.add(keys[i]);
    return i;
  });
}
