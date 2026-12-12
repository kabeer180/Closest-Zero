import type { RgbaImage } from '../colour/extract';
import { largestComponent } from '../imaging/cutout';

// Pre- and post-processing for U²-Netp, as pure functions so they can be
// unit-tested without the model. Matches rembg's reference pipeline.

export const U2_SIZE = 320;
const MEAN = [0.485, 0.456, 0.406] as const;
const STD = [0.229, 0.224, 0.225] as const;

/** Bilinear sample of channel c at (x, y) in source pixel coordinates. */
function sample(img: RgbaImage, x: number, y: number, c: number): number {
  const { width: W, height: H, data } = img;
  const x0 = Math.max(0, Math.min(W - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(H - 1, Math.floor(y)));
  const x1 = Math.min(W - 1, x0 + 1);
  const y1 = Math.min(H - 1, y0 + 1);
  const fx = Math.max(0, Math.min(1, x - x0));
  const fy = Math.max(0, Math.min(1, y - y0));
  const p = (xx: number, yy: number) => data[(yy * W + xx) * 4 + c]!;
  return (p(x0, y0) * (1 - fx) + p(x1, y0) * fx) * (1 - fy) + (p(x0, y1) * (1 - fx) + p(x1, y1) * fx) * fy;
}

/** RGBA image -> [1, 3, 320, 320] float tensor: stretched to a square, scaled by the image max, ImageNet-normalised. */
export function u2Input(img: RgbaImage): Float32Array {
  const S = U2_SIZE;
  const out = new Float32Array(3 * S * S);
  let max = 1e-6;
  for (let i = 0; i < img.data.length; i += 4) max = Math.max(max, img.data[i]!, img.data[i + 1]!, img.data[i + 2]!);
  const sx = img.width / S;
  const sy = img.height / S;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      for (let c = 0; c < 3; c++) {
        const v = sample(img, (x + 0.5) * sx - 0.5, (y + 0.5) * sy - 0.5, c) / max;
        out[c * S * S + y * S + x] = (v - MEAN[c]!) / STD[c]!;
      }
  return out;
}

export interface U2Mask {
  /** Soft alpha, 0-255, at the source image size. */
  mask: Uint8Array;
  bbox: { x: number; y: number; w: number; h: number };
  coverage: number;
  /** 0-1: how clear-cut the model's answer is (1 = every pixel clearly in or out). */
  confidence: number;
}

/**
 * Model output (320 x 320 saliency) -> soft mask at the source size.
 * Min-max normalised as in rembg, edges sharpened with a smoothstep, then only
 * the largest blob is kept (drops a pillow or a stray sock in the corner).
 * Returns null when the result can't be a single garment.
 */
export function u2Mask(pred: Float32Array, width: number, height: number): U2Mask | null {
  const S = U2_SIZE;
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of pred) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const range = hi - lo;
  if (!(range > 1e-6)) return null;

  const N = width * height;
  const soft = new Uint8Array(N);
  const hard = new Uint8Array(N);
  let unsure = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      // bilinear upsample from the 320 grid
      const gx = Math.max(0, Math.min(S - 1, ((x + 0.5) * S) / width - 0.5));
      const gy = Math.max(0, Math.min(S - 1, ((y + 0.5) * S) / height - 0.5));
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const x1 = Math.min(S - 1, x0 + 1);
      const y1 = Math.min(S - 1, y0 + 1);
      const fx = gx - x0;
      const fy = gy - y0;
      const v =
        (pred[y0 * S + x0]! * (1 - fx) + pred[y0 * S + x1]! * fx) * (1 - fy) + (pred[y1 * S + x0]! * (1 - fx) + pred[y1 * S + x1]! * fx) * fy;
      const p = (v - lo) / range;
      const t = Math.max(0, Math.min(1, (p - 0.2) / 0.6));
      const i = y * width + x;
      soft[i] = Math.round(t * t * (3 - 2 * t) * 255);
      hard[i] = p >= 0.5 ? 255 : 0;
      unsure += Math.min(p, 1 - p);
    }

  const keep = largestComponent(hard, width, height, new Int32Array(N));
  // Keep the soft edge only next to the main blob: grow it by 2 px, and drop
  // everything outside (faint halos round a second object).
  const near = dilate(keep, width, height, 2);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let i = 0; i < N; i++) {
    if (!near[i] || (hard[i] && !keep[i])) soft[i] = 0;
    if (!keep[i]) continue;
    count++;
    const x = i % width;
    const y = (i - x) / width;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const coverage = count / N;
  if (coverage < 0.03 || coverage > 0.97) return null;
  return {
    mask: soft,
    bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
    coverage,
    confidence: Math.max(0, Math.min(1, 1 - (2 * unsure) / N)),
  };
}

/** Square dilation by r pixels, as two separable passes. */
function dilate(m: Uint8Array, W: number, H: number, r: number): Uint8Array {
  const tmp = new Uint8Array(W * H);
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (let d = -r; d <= r && !v; d++) {
        const xx = x + d;
        if (xx >= 0 && xx < W) v = m[y * W + xx]!;
      }
      tmp[y * W + x] = v ? 255 : 0;
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (let d = -r; d <= r && !v; d++) {
        const yy = y + d;
        if (yy >= 0 && yy < H) v = tmp[yy * W + x]!;
      }
      out[y * W + x] = v ? 255 : 0;
    }
  return out;
}
