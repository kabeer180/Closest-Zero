import { coreKey, type OutfitParts, type EngineContext } from '../context';
import type { PenaltyHit } from '../types';

export const PENALTY = {
  repeat: 0.3,
  twoStatements: 0.15,
  neverTogether: 0.4,
  avoidedColour: 0.1,
} as const;

/**
 * Penalties are subtracted from the weighted score:
 * - the same core outfit worn in the last 14 days;
 * - two statement pieces fighting for attention;
 * - a colour pair the user said never to combine;
 * - a colour the user said they avoid.
 */
export function penalties(p: OutfitParts, ctx: EngineContext): PenaltyHit[] {
  const hits: PenaltyHit[] = [];

  if (ctx.recentCores.has(coreKey(p.core.map((d) => d.item.id)))) {
    hits.push({ key: 'penalty.repeat', amount: PENALTY.repeat, params: {} });
  }

  const statements = p.clothing.filter((d) => d.statement);
  if (statements.length >= 2) {
    hits.push({ key: 'penalty.twoStatements', amount: PENALTY.twoStatements, params: {} });
  }

  const colours = new Set(p.all.map((d) => d.colour));
  for (const [a, b] of ctx.input.prefs.neverTogether) {
    if (colours.has(a) && colours.has(b)) {
      hits.push({ key: 'penalty.neverTogether', amount: PENALTY.neverTogether, params: { colourA: a, colourB: b } });
    }
  }

  for (const c of colours) {
    if (ctx.avoided.has(c)) {
      hits.push({ key: 'penalty.avoidedColour', amount: PENALTY.avoidedColour, params: { colour: c } });
    }
  }
  return hits;
}
