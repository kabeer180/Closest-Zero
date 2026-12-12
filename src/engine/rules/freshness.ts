import type { OutfitParts, EngineContext } from '../context';
import type { ReasonCandidate, RuleResult } from '../types';
import { mean } from '../util';
import { daysBetween } from '../../lib/dates';

const FRESH_AFTER_DAYS = 7;
const FORGOTTEN_AFTER_DAYS = 21;

/**
 * Freshness: favours items not worn in the last 7 days, and calls out a
 * forgotten favourite (worn before, but not for 3+ weeks).
 */
export function freshness(p: OutfitParts, ctx: EngineContext): RuleResult {
  const today = ctx.input.today;
  const perItem = p.core.map((d) => {
    const days = d.item.lastWorn ? daysBetween(d.item.lastWorn, today) : Infinity;
    return { d, days, f: days >= FRESH_AFTER_DAYS ? 1 : Math.max(0, days) / FRESH_AFTER_DAYS };
  });
  const score = mean(perItem.map((x) => x.f));

  const reasons: ReasonCandidate[] = [];
  const forgotten = perItem
    .filter((x) => x.d.item.wearCount > 0 && x.days >= FORGOTTEN_AFTER_DAYS && Number.isFinite(x.days))
    .sort((a, b) => b.days - a.days)[0];
  if (forgotten) {
    reasons.push({
      key: 'reason.fresh.bringBack',
      params: { colour: forgotten.d.colour, sub: forgotten.d.item.subcategory, days: forgotten.days },
      strength: 0.3 + Math.min(0.15, forgotten.days / 300),
    });
  } else if (perItem.every((x) => x.days >= FRESH_AFTER_DAYS)) {
    reasons.push({ key: 'reason.fresh.notRecent', params: {}, strength: 0.2 });
  }
  return { score, reasons };
}
