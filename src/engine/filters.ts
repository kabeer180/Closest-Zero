import type { DerivedItem } from './derive';
import type { Occasion } from '../data/occasions';

export interface FilterContext {
  occasion: Occasion;
  /** Ideal outfit warmth for the day, or null when there's no forecast. */
  target: number | null;
  feelsLikeC: number | null;
  rainy: boolean;
}

/**
 * Pairing rule: churidar and salwar are cut to be worn under a kurta, so
 * they only pair with ethnic tops (kurta, kurti). Jeans and chinos go with both.
 */
export function pairAllowed(top: DerivedItem, bottom: DerivedItem): boolean {
  return !(bottom.ethnic >= 0.9 && top.ethnic < 0.8);
}

const OUTERWEAR = new Set(['coat', 'puffer', 'blazer', 'bomber', 'denimJacket', 'shawl']);
const DRAPED_ETHNIC = new Set(['saree', 'lehenga', 'anarkali']);

/**
 * Layering rules from how Indian and western clothes are actually worn:
 * - a Nehru jacket goes over a kurta or a shirt;
 * - over a saree, lehenga or anarkali only a shawl, cardigan or shrug;
 * - over a sweater only real outerwear (no cardigan on a sweater).
 */
export function layerAllowed(upper: DerivedItem, layer: DerivedItem): boolean {
  const u = upper.item;
  const l = layer.item;
  if (l.subcategory === 'nehruJacket') return upper.ethnic >= 0.8 || u.subcategory === 'shirt' || u.subcategory === 'formalShirt';
  if (DRAPED_ETHNIC.has(u.subcategory)) return layer.ethnic >= 0.8 || l.subcategory === 'cardigan' || l.subcategory === 'shrug';
  if (u.warmth >= 4) return OUTERWEAR.has(l.subcategory);
  return true;
}

/**
 * Hard filters for a single item. Returns null if the item may be used, or
 * the i18n key explaining why not (shown as a warning in the outfit builder).
 */
export function itemBlocked(d: DerivedItem, ctx: FilterContext): string | null {
  const it = d.item;
  if (it.status !== 'clean') return it.status === 'laundry' ? 'filter.laundry' : 'filter.worn';

  const tolerance = it.category === 'accessory' ? 1.5 : 1;
  if (Math.abs(it.formality - ctx.occasion.formality) > tolerance) return 'filter.formality';

  if (ctx.rainy && it.category === 'footwear') {
    if (it.material === 'suede') return 'filter.rainSuede';
    if (it.material === 'canvas' && d.lch.L > 75) return 'filter.rainCanvas';
  }

  if (ctx.target !== null && ctx.feelsLikeC !== null) {
    const hot = ctx.target <= 1.6; // about 29 C feels-like and above
    const cold = ctx.feelsLikeC <= 12;
    const clothing = it.category === 'top' || it.category === 'bottom' || it.category === 'dress' || it.category === 'ethnicSet';
    if (hot && clothing && it.warmth >= 4) return 'filter.tooWarm';
    if (hot && it.category === 'layer' && it.warmth >= 3) return 'filter.tooWarm';
    if (hot && it.category === 'accessory' && it.warmth >= 2) return 'filter.tooWarm'; // wool stole at 34 C
    if (cold && (it.category === 'bottom' || it.category === 'footwear') && it.warmth <= 1) return 'filter.tooCold';
  }
  return null;
}
