import type { EngineContext, OutfitParts } from './context';
import { slotsOf } from './context';
import { COMPONENTS, WEIGHTS, type Component, type PenaltyHit, type ScoredOutfit } from './types';
import { colourHarmony } from './rules/colourHarmony';
import { styleCoherence } from './rules/styleCoherence';
import { occasionFit } from './rules/occasionFit';
import { weatherFit } from './rules/weatherFit';
import { trendMatch } from './rules/trendMatch';
import { freshness } from './rules/freshness';
import { penalties } from './rules/penalties';
import { outfitFeatures, personalTaste } from './taste';
import { pickReasons, type TaggedCandidate } from './reasons';
import { clamp01 } from './util';

export interface RawScore {
  parts: OutfitParts;
  score: number;
  breakdown: Record<Component, number>;
  penalties: PenaltyHit[];
  candidates: TaggedCandidate[];
  features: number[];
}

/**
 * score = 0.30 colourHarmony + 0.20 styleCoherence + 0.15 occasionFit
 *       + 0.10 weatherFit + 0.10 trendMatch + 0.10 personalTaste
 *       + 0.05 freshness - penalties
 */
export function scoreParts(p: OutfitParts, ctx: EngineContext): RawScore {
  const harmony = colourHarmony(p, ctx);
  const coherence = styleCoherence(p, ctx);
  const features = outfitFeatures(p, harmony.score, coherence.score);
  const itemIds = p.all.map((d) => d.item.id);
  const results = {
    colourHarmony: harmony,
    styleCoherence: coherence,
    occasionFit: occasionFit(p, ctx),
    weatherFit: weatherFit(p, ctx),
    trendMatch: trendMatch(p, ctx),
    personalTaste: personalTaste(ctx.input.taste, features, itemIds),
    freshness: freshness(p, ctx),
  };

  const breakdown = {} as Record<Component, number>;
  const candidates: TaggedCandidate[] = [];
  let total = 0;
  for (const c of COMPONENTS) {
    const r = results[c];
    breakdown[c] = r.score;
    total += WEIGHTS[c] * r.score;
    for (const reason of r.reasons) candidates.push({ ...reason, component: c });
  }
  const pens = penalties(p, ctx);
  for (const pen of pens) total -= pen.amount;

  return { parts: p, score: clamp01(total), breakdown, penalties: pens, candidates, features };
}

/** Turn a raw score into the public result, choosing its reason chips. */
export function finalise(raw: RawScore, ctx: EngineContext): ScoredOutfit {
  return {
    slots: slotsOf(raw.parts),
    itemIds: raw.parts.all.map((d) => d.item.id),
    score: raw.score,
    breakdown: raw.breakdown,
    penalties: raw.penalties,
    reasons: pickReasons(raw.candidates, ctx.occasion.id),
    features: raw.features,
  };
}
