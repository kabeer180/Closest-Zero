import type { RgbaImage } from '../colour/extract';

// CLIP image pre-processing and zero-shot ranking, as pure functions.

export const CLIP_SIZE = 224;
const MEAN = [0.48145466, 0.4578275, 0.40821073] as const;
const STD = [0.26862954, 0.26130258, 0.27577711] as const;
/** CLIP's learned temperature (exp of the logit scale, about 100). */
export const CLIP_SCALE = 100;

/**
 * Cut-out garment (transparent background) -> [1, 3, 224, 224] tensor.
 * The garment is fitted inside a white square, so a photo taken on a bed
 * looks like the catalogue photos CLIP knows best. Each output pixel averages
 * a small grid of source pixels (area filter), so big photos don't alias.
 */
export function clipInput(img: RgbaImage): Float32Array {
  const { width: W, height: H, data } = img;
  const S = CLIP_SIZE;
  const side = Math.max(W, H) * 1.04; // a little white margin, like a product photo
  const ox = (W - side) / 2;
  const oy = (H - side) / 2;
  const step = side / S;
  const taps = Math.max(1, Math.min(4, Math.round(step)));
  const out = new Float32Array(3 * S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let r = 0,
        g = 0,
        b = 0;
      for (let ty = 0; ty < taps; ty++)
        for (let tx = 0; tx < taps; tx++) {
          const sx = Math.floor(ox + (x + (tx + 0.5) / taps) * step);
          const sy = Math.floor(oy + (y + (ty + 0.5) / taps) * step);
          if (sx < 0 || sy < 0 || sx >= W || sy >= H) {
            r += 255;
            g += 255;
            b += 255;
            continue;
          }
          const i = (sy * W + sx) * 4;
          const a = data[i + 3]! / 255;
          r += data[i]! * a + 255 * (1 - a);
          g += data[i + 1]! * a + 255 * (1 - a);
          b += data[i + 2]! * a + 255 * (1 - a);
        }
      const n = taps * taps * 255;
      const o = y * S + x;
      out[o] = (r / n - MEAN[0]) / STD[0];
      out[S * S + o] = (g / n - MEAN[1]) / STD[1];
      out[2 * S * S + o] = (b / n - MEAN[2]) / STD[2];
    }
  return out;
}

export interface LabelTable {
  ids: string[];
  dim: number;
  /** ids.length x dim, each row unit-length. */
  matrix: Float32Array;
}

export function decodeTable(t: { ids: string[]; embeddings: string }, dim = 512): LabelTable {
  const bin = atob(t.embeddings);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const matrix = new Float32Array(bytes.buffer);
  if (matrix.length !== t.ids.length * dim) throw new Error('bad-label-table');
  return { ids: t.ids, dim, matrix };
}

export function unit(v: ArrayLike<number>): Float32Array {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i]! * v[i]!;
  n = Math.sqrt(n) || 1;
  return Float32Array.from(v, (x) => x / n);
}

export interface Ranked {
  id: string;
  /** Softmax probability over all labels in the table. */
  p: number;
}

/** Cosine similarity to every label, softmax with CLIP's temperature, best first. */
export function rankLabels(embedding: ArrayLike<number>, table: LabelTable, scale = CLIP_SCALE): Ranked[] {
  const e = unit(embedding);
  const logits = table.ids.map((_, k) => {
    let d = 0;
    for (let j = 0; j < table.dim; j++) d += e[j]! * table.matrix[k * table.dim + j]!;
    return d * scale;
  });
  const max = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - max));
  const z = exps.reduce((a, b) => a + b, 0);
  return table.ids.map((id, k) => ({ id, p: exps[k]! / z })).sort((a, b) => b.p - a.p);
}
