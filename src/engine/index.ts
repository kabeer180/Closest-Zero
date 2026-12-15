// The outfit engine: pure TypeScript, no React, no DOM, no randomness.
// Same closet + same day + same feedback = same suggestions.
export { suggestOutfits, scoreOutfit, rankSwaps, outfitsWith, EXHAUSTIVE_LIMIT, GOOD_SCORE } from './search';
export { distinctFirst } from './distinct';
export { closetGaps } from './gaps';
export type { Gap, GapsResult } from './gaps';
export type { AnchorResult, BuilderResult, BuilderWarning } from './search';
export { emptyTaste, updateTaste, predictTaste, FEATURE_NAMES } from './taste';
export { targetWarmth, outfitWarmth } from './weather';
export * from './types';
