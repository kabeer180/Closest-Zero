import type { EngineInput, EngineResult, OutfitSlots, ScoredOutfit, Slot } from './types';
import type { AnchorResult, BuilderResult } from './search';
import type { GapsResult } from './gaps';
import type { Item } from '../types/domain';
import type { EngineMethod } from './engine.worker';

// Small promise wrapper around the engine Web Worker. Falls back to running
// on the main thread if workers are unavailable.

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof Worker === 'undefined') return null;
  try {
    worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.error) p.reject(new Error(e.data.error));
      else p.resolve(e.data.result);
    };
    return worker;
  } catch {
    return null;
  }
}

async function call<T>(method: EngineMethod, ...args: unknown[]): Promise<T> {
  const w = getWorker();
  if (!w) {
    const mod = { ...(await import('./search')), ...(await import('./gaps')) };
    return (mod[method] as (...a: unknown[]) => T)(...args);
  }
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    w.postMessage({ id, method, args });
  });
}

export const engine = {
  suggest: (input: EngineInput, count = 5) => call<EngineResult>('suggestOutfits', input, count),
  score: (input: EngineInput, itemIds: string[]) => call<BuilderResult>('scoreOutfit', input, itemIds),
  swaps: (input: EngineInput, slots: OutfitSlots, slot: Slot) => call<ScoredOutfit[]>('rankSwaps', input, slots, slot),
  around: (input: EngineInput, anchorId: string, count = 5) => call<AnchorResult>('outfitsWith', input, anchorId, count),
  gaps: (input: EngineInput, candidates: Item[]) => call<GapsResult>('closetGaps', input, candidates),
};
