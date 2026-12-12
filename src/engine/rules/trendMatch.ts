import type { OutfitParts, EngineContext } from '../context';
import type { ReasonCandidate, RuleResult } from '../types';
import { clamp01 } from '../util';

/**
 * Trend match: overlap with the active TrendPack. For each trend, check the
 * outfit's colours against its palettes, its pieces against key pieces and
 * pairings, and fits against silhouettes. The best-matching trend wins.
 */
export function trendMatch(p: OutfitParts, ctx: EngineContext): RuleResult {
  const pack = ctx.input.trendPack;
  if (!pack || pack.trends.length === 0) return { score: 0, reasons: [] };

  const colours = new Set(p.visible.map((d) => d.colour));
  const subs = new Set(p.all.map((d) => d.item.subcategory));
  const fits = new Set(p.clothing.map((d) => d.item.fit));

  let best = 0;
  let bestId = '';
  for (const t of pack.trends) {
    let palette = 0;
    for (const pal of t.palettes) {
      const hits = pal.filter((c) => colours.has(c)).length;
      palette = Math.max(palette, hits >= 2 ? 1 : hits === 1 ? 0.4 : 0);
    }
    const piece = t.keyPieces.some((s) => subs.has(s)) ? 1 : 0;
    const silhouette = t.silhouettes.some((f) => fits.has(f)) ? 1 : 0;
    const pairing = t.pairings.some(([a, b]) => subs.has(a) && subs.has(b)) ? 1 : 0;
    const avoid = t.avoid.some((x) => subs.has(x) || colours.has(x)) ? 0.5 : 0;
    const m = (0.35 * palette + 0.3 * piece + 0.1 * silhouette + 0.25 * pairing - avoid) * t.weight;
    if (m > best) {
      best = m;
      bestId = t.id;
    }
  }

  const reasons: ReasonCandidate[] = [];
  if (best >= 0.3) reasons.push({ key: 'reason.trend.match', params: { trend: bestId }, strength: 0.3 + best * 0.4 });
  return { score: clamp01(best), reasons };
}
