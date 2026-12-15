import type { Item } from '../types/domain';
import { deltaE2000 } from '../colour/deltaE';

/** Same type and nearly the same main colour: "you already own something like it". */
export const SIMILAR_DELTA_E = 10;

/**
 * Items in the closet that look like a duplicate of `candidate`: same type
 * (subcategory) and a main colour within CIEDE2000 10, closest first.
 * Colour maths only, so it works without any AI download.
 */
export function similarOwned(candidate: Item, closet: Item[]): Item[] {
  const main = candidate.colours[0];
  if (!main) return [];
  return closet
    .filter((i) => i.id !== candidate.id && i.subcategory === candidate.subcategory && i.colours[0])
    .map((i) => ({ i, d: deltaE2000(main.lab, i.colours[0]!.lab) }))
    .filter((x) => x.d <= SIMILAR_DELTA_E)
    .sort((a, b) => a.d - b.d)
    .map((x) => x.i);
}

export type Verdict = 'lots' | 'some' | 'few' | 'none';

/** A one-line summary of how many good outfits (score 70+) a piece makes. */
export function verdict(goodOutfits: number): Verdict {
  if (goodOutfits >= 10) return 'lots';
  if (goodOutfits >= 3) return 'some';
  if (goodOutfits >= 1) return 'few';
  return 'none';
}
