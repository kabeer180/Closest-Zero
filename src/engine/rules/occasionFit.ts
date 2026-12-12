import type { OutfitParts, EngineContext } from '../context';
import type { ReasonCandidate, RuleResult } from '../types';
import { clamp01, mean } from '../util';

/**
 * Occasion fit: how close each piece's formality is to the occasion, plus
 * ethnic wear preferred for festivals and weddings, and no gym wear at an
 * interview.
 */
export function occasionFit(p: OutfitParts, ctx: EngineContext): RuleResult {
  const occ = ctx.occasion;
  // Being a little overdressed is better than underdressed, so extra
  // formality counts half as much as missing formality.
  const dev = mean(
    p.visible.map((d) => {
      const diff = d.item.formality - occ.formality;
      return diff > 0 ? diff * 0.5 : -diff;
    }),
  );
  let score = 1 - dev / 1.5;

  const ethnicShare = Math.max(p.upper.ethnic, (p.layer?.ethnic ?? 0) * 0.7, (p.bottom?.ethnic ?? 0) * 0.5);
  if (occ.ethnic > 0) score += occ.ethnic * (ethnicShare - 0.5) * 0.4;

  if (!occ.sportyOk) {
    const sporty = Math.max(...p.visible.map((d) => d.sporty));
    if (sporty > 0.6) score -= 0.2;
  }
  if (!occ.statementOk && p.clothing.some((d) => d.statement)) score -= 0.25;

  const reasons: ReasonCandidate[] = [];
  if (occ.ethnic >= 0.5 && ethnicShare >= 0.8) {
    reasons.push({ key: 'reason.occasion.ethnic', params: { occasion: occ.id }, strength: 0.8 });
  } else if (dev <= 0.5) {
    reasons.push({ key: 'reason.occasion.formality', params: { occasion: occ.id }, strength: 0.5 });
  }
  return { score: clamp01(score), reasons };
}
