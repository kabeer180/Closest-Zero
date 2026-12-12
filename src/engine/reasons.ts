import type { Reason } from '../types/domain';
import type { Component, ReasonCandidate } from './types';

export interface TaggedCandidate extends ReasonCandidate {
  component: Component;
}

const MAX_REASONS = 3;
const MIN_REASONS = 2;

/**
 * Choose the 2-3 reason chips for an outfit from the rules that fired: the
 * strongest reason from each scoring part, then the top 3 overall. One per
 * part keeps the chips varied ("navy + white" and "light layers" rather than
 * three colour facts). No LLM is needed: every chip is a rule that ran.
 */
export function pickReasons(candidates: TaggedCandidate[], occasion: string): Reason[] {
  const bestPerComponent = new Map<Component, TaggedCandidate>();
  for (const c of candidates) {
    const cur = bestPerComponent.get(c.component);
    if (!cur || c.strength > cur.strength) bestPerComponent.set(c.component, c);
  }
  const picked = [...bestPerComponent.values()]
    .sort((a, b) => b.strength - a.strength || a.key.localeCompare(b.key))
    .slice(0, MAX_REASONS)
    .map(({ key, params }) => ({ key, params }));

  if (picked.length < MIN_REASONS) {
    // Fall back to second-best reasons from parts already used.
    const used = new Set(picked.map((r) => r.key));
    const extra = candidates
      .filter((c) => !used.has(c.key))
      .sort((a, b) => b.strength - a.strength)
      .slice(0, MIN_REASONS - picked.length);
    picked.push(...extra.map(({ key, params }) => ({ key, params })));
  }
  if (picked.length < MIN_REASONS) picked.push({ key: 'reason.generic.complete', params: { occasion } });
  return picked;
}
