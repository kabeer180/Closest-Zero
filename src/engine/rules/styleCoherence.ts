import type { OutfitParts, EngineContext } from '../context';
import { dot } from '../derive';
import type { ReasonCandidate, RuleResult } from '../types';
import { clamp01 } from '../util';

/**
 * Style coherence: do the pieces belong together, and do they match the
 * user's style goals?
 * - pair part: mean pairwise cosine similarity of the items' vectors;
 * - goal part: similarity of the outfit's average style to the user's goals.
 */
export function styleCoherence(p: OutfitParts, ctx: EngineContext): RuleResult {
  // Accessories count here, so a watch or stole is only added when it suits the look.
  const ds = p.all;
  let sum = 0;
  let pairs = 0;
  for (let i = 0; i < ds.length; i++) {
    for (let j = i + 1; j < ds.length; j++) {
      sum += ctx.sim(ds[i]!, ds[j]!);
      pairs++;
    }
  }
  const pair = pairs ? sum / pairs : 1;

  const reasons: ReasonCandidate[] = [];
  if (!ctx.goalVector) {
    if (pair >= 0.85) reasons.push({ key: 'reason.style.coherent', params: {}, strength: 0.4 });
    return { score: clamp01(pair), reasons };
  }

  const centroid = new Array<number>(8).fill(0);
  for (const d of ds) d.style.forEach((x, i) => (centroid[i]! += x));
  const n = Math.hypot(...centroid) || 1;
  const unitCentroid = centroid.map((x) => x / n);
  const align = dot(unitCentroid, ctx.goalVector);

  const score = 0.6 * pair + 0.4 * align;
  if (align >= 0.8) {
    let best = ctx.goals[0]!;
    let bestDot = -1;
    for (const g of ctx.goals) {
      const v = dot(unitCentroid, g.vector);
      if (v > bestDot) {
        bestDot = v;
        best = g;
      }
    }
    reasons.push({ key: 'reason.style.goal', params: { style: best.id }, strength: 0.3 + (align - 0.8) * 2 });
  } else if (pair >= 0.85) {
    reasons.push({ key: 'reason.style.coherent', params: {}, strength: 0.4 });
  }
  return { score: clamp01(score), reasons };
}
