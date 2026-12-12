import type { RawScore } from './score';

const LAMBDA = 0.7;
const CANDIDATE_POOL = 300;

function coreIds(r: RawScore): string[] {
  return r.parts.core.map((d) => d.item.id);
}

/**
 * Near-duplicates: they share 2 or more core items (same top and bottom with
 * different shoes), or they are the same one-piece (dress, saree...).
 */
export function nearDuplicate(a: RawScore, b: RawScore): boolean {
  if (!a.parts.bottom && !b.parts.bottom && a.parts.upper === b.parts.upper) return true;
  const setB = new Set(coreIds(b));
  return coreIds(a).filter((id) => setB.has(id)).length >= 2;
}

/** Jaccard similarity of all items (0 = nothing shared, 1 = identical). */
function similarity(a: RawScore, b: RawScore): number {
  const A = new Set(a.parts.all.map((d) => d.item.id));
  const B = b.parts.all.map((d) => d.item.id);
  const inter = B.filter((id) => A.has(id)).length;
  return inter / (A.size + B.length - inter);
}

/**
 * Maximal Marginal Relevance: repeatedly pick the outfit with the best
 * trade-off between its own score and how different it is from those already
 * picked:  value = 0.7 * score - 0.3 * (max similarity to picked).
 * Near-duplicates are skipped; if that leaves too few, they are allowed back.
 *
 * @param sorted candidates sorted by score, best first
 */
export function selectDiverse(sorted: RawScore[], count: number): RawScore[] {
  const pool = sorted.slice(0, CANDIDATE_POOL);
  const picked: RawScore[] = [];
  const used = new Set<number>();

  for (const allowNearDuplicates of [false, true]) {
    while (picked.length < count) {
      let bestIdx = -1;
      let bestVal = -Infinity;
      for (let i = 0; i < pool.length; i++) {
        if (used.has(i)) continue;
        const c = pool[i]!;
        if (!allowNearDuplicates && picked.some((s) => nearDuplicate(s, c))) continue;
        const maxSim = picked.length ? Math.max(...picked.map((s) => similarity(s, c))) : 0;
        const val = LAMBDA * c.score - (1 - LAMBDA) * maxSim;
        if (val > bestVal) {
          bestVal = val;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) break;
      used.add(bestIdx);
      picked.push(pool[bestIdx]!);
    }
  }
  return picked;
}
