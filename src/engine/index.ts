// The outfit engine: pure TypeScript, no React, no DOM, no randomness.
// Same closet + same day + same feedback = same suggestions.
export { suggestOutfits, scoreOutfit, rankSwaps, EXHAUSTIVE_LIMIT } from './search';
export type { BuilderResult, BuilderWarning } from './search';
export { emptyTaste, updateTaste, predictTaste, FEATURE_NAMES } from './taste';
export { targetWarmth, outfitWarmth } from './weather';
export * from './types';
