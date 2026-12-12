import { hueDistance } from '../../colour/lab';
import type { OutfitParts, EngineContext } from '../context';
import type { DerivedItem } from '../derive';
import type { ReasonCandidate, RuleResult } from '../types';
import { clamp01 } from '../util';

/** Accent colours closer than this in hue count as one colour family. */
const SAME_FAMILY_DEG = 25;
const ANALOGOUS_MAX_DEG = 50;
const COMPLEMENTARY_MIN_DEG = 150;

/**
 * Colour harmony, worked out in LCh (lightness, chroma, hue):
 * - neutrals plus at most one accent colour family scores best;
 * - two accent families must be analogous (close on the colour wheel) or
 *   complementary (opposite), otherwise they clash;
 * - top and bottom need enough lightness contrast;
 * - at most one bold pattern.
 */
export function colourHarmony(p: OutfitParts, ctx: EngineContext): RuleResult {
  const reasons: ReasonCandidate[] = [];
  const accents = p.visible.filter((d) => !d.neutral);

  const families: DerivedItem[][] = [];
  for (const a of accents) {
    const fam = families.find((f) => hueDistance(f[0]!.lch.h, a.lch.h) < SAME_FAMILY_DEG);
    if (fam) fam.push(a);
    else families.push([a]);
  }

  let score: number;
  if (families.length === 0) {
    score = 0.8;
    reasons.push({ key: 'reason.colour.neutral', params: {}, strength: 0.35 });
  } else if (families.length === 1) {
    const fam = families[0]!;
    score = 0.92;
    if (fam.length >= 2) reasons.push({ key: 'reason.colour.tonal', params: { colour: fam[0]!.colour }, strength: 0.6 });
    else reasons.push({ key: 'reason.colour.accent', params: { colour: fam[0]!.colour }, strength: 0.7 });
  } else if (families.length === 2) {
    const a = families[0]![0]!;
    const b = families[1]![0]!;
    const d = hueDistance(a.lch.h, b.lch.h);
    if (d <= ANALOGOUS_MAX_DEG) {
      score = 0.82;
      reasons.push({ key: 'reason.colour.analogous', params: { colourA: a.colour, colourB: b.colour }, strength: 0.6 });
    } else if (d >= COMPLEMENTARY_MIN_DEG) {
      // A complementary pair works best when one of the two is muted.
      score = Math.min(a.lch.C, b.lch.C) < 35 ? 0.8 : 0.7;
      reasons.push({ key: 'reason.colour.complementary', params: { colourA: a.colour, colourB: b.colour }, strength: 0.5 });
    } else {
      score = 0.4; // clash
    }
  } else {
    score = Math.max(0.1, 0.3 - 0.05 * (families.length - 3));
  }

  // Lightness contrast between top and bottom.
  if (p.bottom) {
    const dL = Math.abs(p.upper.lch.L - p.bottom.lch.L);
    if (dL >= 35) {
      score += 0.06;
      reasons.push({
        key: 'reason.colour.contrast',
        params: { colourA: p.upper.colour, colourB: p.bottom.colour },
        strength: 0.75,
      });
    } else if (dL < 8) {
      if (p.upper.colour === p.bottom.colour) {
        reasons.push({ key: 'reason.colour.monochrome', params: { colour: p.upper.colour }, strength: 0.45 });
      } else {
        score -= 0.12; // two different colours of the same lightness look muddy
      }
    }
  }

  // Patterns: one is interesting, two fight each other.
  const bold = p.clothing.filter((d) => d.bold);
  if (bold.length >= 2) score -= 0.35;
  else if (bold.length === 1) {
    score += 0.03;
    reasons.push({ key: 'reason.colour.onePattern', params: { pattern: bold[0]!.item.pattern }, strength: 0.3 });
  }

  const loved = p.all.find((d) => ctx.loved.has(d.colour));
  if (loved) {
    score += 0.05;
    reasons.push({ key: 'reason.colour.loved', params: { colour: loved.colour }, strength: 0.5 });
  }

  return { score: clamp01(score), reasons };
}
