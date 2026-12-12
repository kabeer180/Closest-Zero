import type { ItemColour, Lab } from '../types/domain';
import { kmeans } from './kmeans';
import { nearestColour } from './palette';
import { rgbToLab } from './lab';

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

const MAX_SAMPLES = 4000;
const MIN_SHARE = 0.06;

/**
 * Find a garment's main colours: sample up to 4,000 garment pixels, cluster
 * them in Lab with k-means (k = 4), name each cluster, merge clusters that get
 * the same name, and drop anything under 6% of the garment.
 *
 * @param mask optional garment mask (non-zero = garment). Without one, the
 *   whole image is used.
 */
export function extractColours(img: RgbaImage, mask?: Uint8Array | null, k = 4): ItemColour[] {
  const total = img.width * img.height;
  const idx: number[] = [];
  for (let i = 0; i < total; i++) {
    if (mask && !mask[i]) continue;
    if (img.data[i * 4 + 3]! < 128) continue; // transparent
    idx.push(i);
  }
  if (idx.length === 0) return [];
  const stride = Math.max(1, Math.floor(idx.length / MAX_SAMPLES));
  const n = Math.ceil(idx.length / stride);
  const pts = new Float64Array(n * 3);
  let p = 0;
  for (let j = 0; j < idx.length && p < n; j += stride, p++) {
    const i = idx[j]! * 4;
    const lab = rgbToLab(img.data[i]!, img.data[i + 1]!, img.data[i + 2]!);
    pts[p * 3] = lab[0];
    pts[p * 3 + 1] = lab[1];
    pts[p * 3 + 2] = lab[2];
  }
  const res = kmeans(pts.subarray(0, p * 3), k);

  // Merge clusters by colour name, keeping a share-weighted mean Lab.
  const merged = new Map<string, { L: number; a: number; b: number; count: number }>();
  for (let c = 0; c < res.k; c++) {
    const count = res.counts[c]!;
    if (count === 0) continue;
    const lab: Lab = [res.centroids[c * 3]!, res.centroids[c * 3 + 1]!, res.centroids[c * 3 + 2]!];
    const name = nearestColour(lab).id;
    const m = merged.get(name) ?? { L: 0, a: 0, b: 0, count: 0 };
    m.L += lab[0] * count;
    m.a += lab[1] * count;
    m.b += lab[2] * count;
    m.count += count;
    merged.set(name, m);
  }
  const sum = [...merged.values()].reduce((s, m) => s + m.count, 0);
  return [...merged.entries()]
    .map(([name, m]) => ({
      name,
      lab: [m.L / m.count, m.a / m.count, m.b / m.count] as Lab,
      share: m.count / sum,
    }))
    .filter((c) => c.share >= MIN_SHARE)
    .sort((x, y) => y.share - x.share)
    .slice(0, 3)
    .map((c, _, arr) => {
      // Re-normalise shares after dropping small clusters.
      const s = arr.reduce((t, x) => t + x.share, 0);
      return { ...c, share: Math.round((c.share / s) * 100) / 100 };
    });
}
