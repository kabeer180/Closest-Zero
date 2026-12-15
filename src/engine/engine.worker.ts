// Runs the engine off the main thread so scrolling and taps never freeze,
// even on a 4 GB phone with a big closet.
import { suggestOutfits, scoreOutfit, rankSwaps, outfitsWith } from './search';
import { closetGaps } from './gaps';

const METHODS = { suggestOutfits, scoreOutfit, rankSwaps, outfitsWith, closetGaps } as const;
export type EngineMethod = keyof typeof METHODS;

self.onmessage = (e: MessageEvent<{ id: number; method: EngineMethod; args: unknown[] }>) => {
  const { id, method, args } = e.data;
  try {
    const fn = METHODS[method] as (...a: unknown[]) => unknown;
    self.postMessage({ id, result: fn(...args) });
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
