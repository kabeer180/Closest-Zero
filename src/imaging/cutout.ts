import { rgbToLab } from '../colour/lab';
import type { RgbaImage } from '../colour/extract';

export interface CutoutResult {
  /** 255 = garment, 0 = background. Same size as the image. */
  mask: Uint8Array;
  /** Tight box around the garment. */
  bbox: { x: number; y: number; w: number; h: number };
  /** Share of the image that is garment. */
  coverage: number;
  /** 0-1: how sure we are that the background was separated cleanly. */
  confidence: number;
}

/**
 * Offline background removal for clothes photographed on a plain surface
 * (bed, floor, wall). No ML model, no download:
 *
 * 1. Estimate the background colour from the image border (median Lab).
 * 2. Flood-fill inwards from the border through pixels close to that colour.
 *    Only background connected to the edge is removed, so a white logo in the
 *    middle of a shirt is kept.
 * 3. Clean up specks with a morphological opening, keep the largest blob.
 *
 * Returns null when the photo doesn't fit the method (busy background), so
 * the caller can fall back to the full photo.
 */
export function removeBackground(img: RgbaImage): CutoutResult | null {
  const { width: W, height: H, data } = img;
  const N = W * H;
  if (N === 0) return null;

  const L = new Float32Array(N);
  const A = new Float32Array(N);
  const B = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const lab = rgbToLab(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!);
    L[i] = lab[0];
    A[i] = lab[1];
    B[i] = lab[2];
  }

  // 1. Border ring, 2% of the shorter side (at least 2 px).
  const ring = Math.max(2, Math.round(Math.min(W, H) * 0.02));
  const border: number[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (x < ring || y < ring || x >= W - ring || y >= H - ring) border.push(y * W + x);
    }
  }
  const median = (arr: Float32Array) => {
    const v = border.map((i) => arr[i]!).sort((p, q) => p - q);
    return v[Math.floor(v.length / 2)]!;
  };
  const bg = [median(L), median(A), median(B)] as const;
  const dist = (i: number) => Math.hypot(L[i]! - bg[0], A[i]! - bg[1], B[i]! - bg[2]);

  // How uniform is the background? 90th-percentile distance of border pixels.
  const borderD = border.map(dist).sort((p, q) => p - q);
  const p90 = borderD[Math.floor(borderD.length * 0.9)]!;
  if (p90 > 25) return null; // busy background: this method won't work
  const threshold = Math.min(30, Math.max(10, p90 * 1.6 + 6));

  // 2. Flood fill from the border.
  const isBg = new Uint8Array(N);
  const queue = new Int32Array(N);
  let head = 0;
  let tail = 0;
  for (const i of border) {
    if (!isBg[i] && dist(i) < threshold) {
      isBg[i] = 1;
      queue[tail++] = i;
    }
  }
  while (head < tail) {
    const i = queue[head++]!;
    const x = i % W;
    const y = (i - x) / W;
    const visit = (j: number) => {
      if (!isBg[j] && dist(j) < threshold) {
        isBg[j] = 1;
        queue[tail++] = j;
      }
    };
    if (x > 0) visit(i - 1);
    if (x < W - 1) visit(i + 1);
    if (y > 0) visit(i - W);
    if (y < H - 1) visit(i + W);
  }

  // 3. Foreground, opened (erode then dilate) to remove specks and threads.
  let fg: Uint8Array = new Uint8Array(N);
  for (let i = 0; i < N; i++) fg[i] = isBg[i] ? 0 : 1;
  fg = dilate(erode(fg, W, H), W, H);
  fg = largestComponent(fg, W, H, queue);

  let count = 0;
  let minX = W;
  let minY = H;
  let maxX = -1;
  let maxY = -1;
  let fgDist = 0;
  for (let i = 0; i < N; i++) {
    if (!fg[i]) continue;
    count++;
    fgDist += dist(i);
    const x = i % W;
    const y = (i - x) / W;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const coverage = count / N;
  if (coverage < 0.03 || coverage > 0.97) return null;

  const mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) mask[i] = fg[i] ? 255 : 0;

  // Confidence: a uniform background and a garment that stands out from it.
  const uniformity = 1 - Math.min(1, p90 / 25);
  const separation = Math.min(1, fgDist / count / 40);
  const confidence = Math.round((0.5 * uniformity + 0.5 * separation) * 100) / 100;

  return {
    mask,
    bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
    coverage,
    confidence,
  };
}

function erode(m: Uint8Array, W: number, H: number): Uint8Array {
  const out = new Uint8Array(m.length);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      out[i] = m[i] && m[i - 1] && m[i + 1] && m[i - W] && m[i + W] ? 1 : 0;
    }
  }
  return out;
}

function dilate(m: Uint8Array, W: number, H: number): Uint8Array {
  const out = new Uint8Array(m.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      out[i] =
        m[i] || (x > 0 && m[i - 1]) || (x < W - 1 && m[i + 1]) || (y > 0 && m[i - W]) || (y < H - 1 && m[i + W])
          ? 1
          : 0;
    }
  }
  return out;
}

/** Keep only the biggest connected blob (the garment), dropping stray bits. */
export function largestComponent(m: Uint8Array, W: number, H: number, queue: Int32Array): Uint8Array {
  const label = new Int32Array(m.length);
  let next = 1;
  let bestLabel = 0;
  let bestSize = 0;
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || label[s]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = s;
    label[s] = next;
    let size = 0;
    while (head < tail) {
      const i = queue[head++]!;
      size++;
      const x = i % W;
      const y = (i - x) / W;
      const visit = (j: number) => {
        if (m[j] && !label[j]) {
          label[j] = next;
          queue[tail++] = j;
        }
      };
      if (x > 0) visit(i - 1);
      if (x < W - 1) visit(i + 1);
      if (y > 0) visit(i - W);
      if (y < H - 1) visit(i + W);
    }
    if (size > bestSize) {
      bestSize = size;
      bestLabel = next;
    }
    next++;
  }
  const out = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) out[i] = label[i] === bestLabel && bestLabel ? 1 : 0;
  return out;
}
