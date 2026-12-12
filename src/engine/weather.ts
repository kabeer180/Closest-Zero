import type { Item, WeatherSnapshot } from '../types/domain';

// Feels-like temperature (C) -> ideal outfit warmth (1-5). Points chosen for
// Indian weather: 35 C+ is "as light as possible", 5 C is "everything warm".
const ANCHORS: [number, number][] = [
  [35, 1],
  [30, 1.4],
  [25, 2],
  [20, 2.8],
  [15, 3.6],
  [10, 4.3],
  [5, 5],
];

export function targetWarmth(feelsLikeC: number): number {
  if (feelsLikeC >= ANCHORS[0]![0]) return 1;
  for (let i = 1; i < ANCHORS.length; i++) {
    const [t1, w1] = ANCHORS[i - 1]!;
    const [t2, w2] = ANCHORS[i]!;
    if (feelsLikeC >= t2) return w1 + ((t1 - feelsLikeC) / (t1 - t2)) * (w2 - w1);
  }
  return 5;
}

/**
 * Warmth of a whole outfit, 1-5. The upper body counts most; a layer adds
 * warmth on top of what's under it.
 */
export function outfitWarmth(upper: Item, bottom?: Item, layer?: Item): number {
  let up = upper.warmth;
  if (layer) up = Math.min(5, Math.max(up, layer.warmth) + 0.5);
  const low = bottom ? bottom.warmth : upper.warmth;
  return 0.75 * up + 0.25 * low;
}

/** Outfits further than this from the target warmth are not suggested at all. */
export const WARMTH_TOLERANCE = 1.5;

export const RAIN_THRESHOLD = 50;
export const isRainy = (w: WeatherSnapshot | null) => !!w && w.rainProb >= RAIN_THRESHOLD;
/** Below this feels-like temperature a layer becomes part of the base outfit. */
export const LAYER_REQUIRED_BELOW_C = 18;
/** At or above this target warmth an optional layer may be tried. */
export const LAYER_OPTIONAL_FROM = 2.3;
