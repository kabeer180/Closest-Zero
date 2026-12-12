import type { OutfitParts, EngineContext } from '../context';
import type { ReasonCandidate, RuleResult } from '../types';
import { clamp01 } from '../util';
import { outfitWarmth } from '../weather';

const RAIN_SAFE = new Set(['leather', 'synthetic']);

/**
 * Weather fit: outfit warmth vs the ideal warmth for tomorrow's feels-like
 * temperature, plus rain sense (no white bottoms in a downpour).
 * Without a forecast it returns a neutral 0.5 so it changes no ranking.
 */
export function weatherFit(p: OutfitParts, ctx: EngineContext): RuleResult {
  const w = ctx.input.weather;
  const target = ctx.filter.target;
  if (!w || target === null) return { score: 0.5, reasons: [] };

  const ow = outfitWarmth(p.upper.item, p.bottom?.item, p.layer?.item);
  const diff = Math.abs(ow - target);
  let score = 1 - diff / 2;
  const temp = Math.round(w.feelsLikeC);
  const reasons: ReasonCandidate[] = [];

  if (ctx.filter.rainy) {
    if (p.bottom && p.bottom.lch.L > 85) score -= 0.15;
    if (p.footwear?.item.material && RAIN_SAFE.has(p.footwear.item.material)) {
      reasons.push({ key: 'reason.weather.rain', params: { prob: w.rainProb }, strength: 0.55 });
    }
  }

  if (target <= 2 && diff <= 0.6) {
    reasons.push({ key: 'reason.weather.light', params: { temp }, strength: 0.65 });
  } else if (p.layer && target >= 2.6 && diff <= 0.8) {
    reasons.push({ key: 'reason.weather.layer', params: { sub: p.layer.item.subcategory, temp }, strength: 0.7 });
  } else if (target >= 3.5 && ow >= 3.4) {
    reasons.push({ key: 'reason.weather.warm', params: { temp }, strength: 0.6 });
  } else if (diff <= 0.5) {
    reasons.push({ key: 'reason.weather.right', params: { temp }, strength: 0.4 });
  }
  return { score: clamp01(score), reasons };
}
