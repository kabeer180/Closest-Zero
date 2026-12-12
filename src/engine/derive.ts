import type { Item, Lab } from '../types/domain';
import { labToLch, type LCh } from '../colour/lab';
import { colourById, nearestColour } from '../colour/palette';
import { subcategoryById, type StyleVector } from '../data/catalog';

/**
 * Everything the rules need about one item, computed once per engine run.
 * Precomputing keeps the inner scoring loop to cheap lookups.
 */
export interface DerivedItem {
  item: Item;
  /** Index in the engine's item list, for the pairwise cache. */
  idx: number;
  /** Dominant colour. */
  lab: Lab;
  lch: LCh;
  /** Palette id of the dominant colour. */
  colour: string;
  /** All named colours on the item. */
  colourNames: string[];
  neutral: boolean;
  /** Stripes, checks or prints. */
  bold: boolean;
  /** Prints, embroidery or a very vivid colour: draws the eye. */
  statement: boolean;
  warm: boolean;
  cool: boolean;
  /** Unit-length style vector (8 axes, see catalog.ts). */
  style: number[];
  /** Unit-length image embedding, when an on-device model produced one. */
  embedding?: number[];
  ethnic: number;
  sporty: number;
}

const GREY: Lab = [55, 0, 0];

function normalise(v: number[]): number[] {
  const n = Math.hypot(...v);
  return n > 0 ? v.map((x) => x / n) : v.map(() => 0);
}

export function styleVectorOf(item: Item): number[] {
  const base = subcategoryById(item.subcategory)?.style ?? ([0.3, 0, 0, 0.5, 0.2, 0, 0.5, 0.3] as StyleVector);
  const v = [...base];
  // Blend the catalogue's formality with the item's own formality rating.
  v[0] = 0.5 * v[0]! + 0.5 * ((item.formality - 1) / 4);
  if (item.fit === 'oversized') v[4] = Math.min(1, v[4]! + 0.25);
  if (item.fit === 'relaxed') v[6] = Math.min(1, v[6]! + 0.1);
  if (item.pattern === 'embroidery') v[5] = Math.min(1, v[5]! + 0.3);
  if (item.pattern === 'print') v[4] = Math.min(1, v[4]! + 0.15);
  if (item.tags.includes('festive')) v[5] = Math.min(1, v[5]! + 0.2);
  return v;
}

export function deriveItem(item: Item, idx: number): DerivedItem {
  const main = item.colours[0];
  const lab = main?.lab ?? GREY;
  const lch = labToLch(lab);
  const named = main ? (colourById(main.name) ?? nearestColour(lab)) : nearestColour(lab);
  const neutral = named.neutral || lch.C < 12;
  const warm = !neutral && (lch.h < 100 || lch.h >= 330);
  const rawStyle = styleVectorOf(item);
  return {
    item,
    idx,
    lab,
    lch,
    colour: named.id,
    colourNames: item.colours.map((c) => c.name),
    neutral,
    bold: item.pattern === 'stripe' || item.pattern === 'check' || item.pattern === 'print',
    statement:
      item.pattern === 'print' ||
      item.pattern === 'embroidery' ||
      item.tags.includes('statement') ||
      (!neutral && lch.C >= 55),
    warm,
    cool: !neutral && !warm,
    style: normalise(rawStyle),
    embedding: item.embedding?.length ? normalise(item.embedding) : undefined,
    ethnic: rawStyle[1]!,
    sporty: rawStyle[2]!,
  };
}

export function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length && i < b.length; i++) s += a[i]! * b[i]!;
  return s;
}
