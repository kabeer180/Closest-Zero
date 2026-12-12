import { mulberry32 } from './random';

export interface KMeansResult {
  /** Flat array of k centroids, 3 numbers each (L, a, b). */
  centroids: Float64Array;
  /** Points assigned to each centroid. */
  counts: number[];
  k: number;
}

/**
 * k-means clustering of 3-D points (Lab colours), with k-means++ starting
 * points and a fixed seed. k-means++ picks starting centres far apart, which
 * avoids two centres landing on the same colour.
 *
 * @param points flat array [L0, a0, b0, L1, a1, b1, ...]
 */
export function kmeans(points: Float64Array, k: number, seed = 42, maxIter = 15): KMeansResult {
  const n = Math.floor(points.length / 3);
  const kk = Math.max(1, Math.min(k, n));
  const rand = mulberry32(seed);
  const centroids = new Float64Array(kk * 3);
  const dist2 = (i: number, c: number) => {
    const dl = points[i * 3]! - centroids[c * 3]!;
    const da = points[i * 3 + 1]! - centroids[c * 3 + 1]!;
    const db = points[i * 3 + 2]! - centroids[c * 3 + 2]!;
    return dl * dl + da * da + db * db;
  };

  if (n === 0) return { centroids, counts: new Array(kk).fill(0), k: kk };

  // k-means++ initialisation.
  const first = Math.floor(rand() * n);
  centroids.set(points.subarray(first * 3, first * 3 + 3), 0);
  const nearest = new Float64Array(n).fill(Infinity);
  for (let c = 1; c < kk; c++) {
    let total = 0;
    for (let i = 0; i < n; i++) {
      const d = dist2(i, c - 1);
      if (d < nearest[i]!) nearest[i] = d;
      total += nearest[i]!;
    }
    let target = rand() * total;
    let pick = n - 1;
    for (let i = 0; i < n; i++) {
      target -= nearest[i]!;
      if (target <= 0) {
        pick = i;
        break;
      }
    }
    centroids.set(points.subarray(pick * 3, pick * 3 + 3), c * 3);
  }

  const assign = new Int32Array(n).fill(-1);
  const counts = new Array<number>(kk).fill(0);
  for (let iter = 0; iter < maxIter; iter++) {
    let changed = 0;
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < kk; c++) {
        const d = dist2(i, c);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      if (assign[i] !== best) {
        assign[i] = best;
        changed++;
      }
    }
    // Recompute centres as the mean of their points.
    const sums = new Float64Array(kk * 3);
    counts.fill(0);
    for (let i = 0; i < n; i++) {
      const c = assign[i]!;
      counts[c]!++;
      sums[c * 3] = sums[c * 3]! + points[i * 3]!;
      sums[c * 3 + 1] = sums[c * 3 + 1]! + points[i * 3 + 1]!;
      sums[c * 3 + 2] = sums[c * 3 + 2]! + points[i * 3 + 2]!;
    }
    for (let c = 0; c < kk; c++) {
      const cnt = counts[c]!;
      if (cnt > 0) {
        centroids[c * 3] = sums[c * 3]! / cnt;
        centroids[c * 3 + 1] = sums[c * 3 + 1]! / cnt;
        centroids[c * 3 + 2] = sums[c * 3 + 2]! / cnt;
      }
    }
    if (changed === 0) break;
  }
  return { centroids, counts, k: kk };
}
