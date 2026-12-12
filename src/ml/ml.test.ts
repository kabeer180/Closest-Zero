import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { U2_SIZE, u2Input, u2Mask } from './u2net';
import { CLIP_SIZE, clipInput, decodeTable, rankLabels, unit } from './clip';
import { MODELS, type ModelInfo } from './models';
import { downloadModel, isDownloaded, loadModelBytes, removeModel } from './download';
import { bytesNeeded, featureOn } from './store';
import labels from './clipLabels.json';
import { SUBCATEGORIES, PATTERNS } from '../data/catalog';

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

function solid(w: number, h: number, rgba: [number, number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(rgba, i * 4);
  return { width: w, height: h, data };
}

/** A 320 x 320 "prediction": 0.95 inside the given boxes, 0.02 elsewhere. */
function pred(...boxes: [number, number, number, number][]) {
  const p = new Float32Array(U2_SIZE * U2_SIZE).fill(0.02);
  for (const [x0, y0, x1, y1] of boxes) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) p[y * U2_SIZE + x] = 0.95;
  return p;
}

describe('U²-Net pre-processing', () => {
  it('makes a 3 x 320 x 320 tensor scaled by the image max and ImageNet-normalised', () => {
    const t = u2Input(solid(64, 48, [255, 255, 255, 255]));
    expect(t.length).toBe(3 * U2_SIZE * U2_SIZE);
    expect(t[0]).toBeCloseTo((1 - 0.485) / 0.229, 4); // R plane
    expect(t[U2_SIZE * U2_SIZE]).toBeCloseTo((1 - 0.456) / 0.224, 4); // G plane
    expect(t[2 * U2_SIZE * U2_SIZE]).toBeCloseTo((1 - 0.406) / 0.225, 4); // B plane
  });
});

describe('U²-Net mask', () => {
  it('keeps the garment, with a tight box and high confidence', () => {
    const m = u2Mask(pred([80, 60, 240, 260]), 160, 160)!;
    expect(m).not.toBeNull();
    // 320 grid -> 160 px image: the box halves.
    expect(m.bbox.x).toBeGreaterThanOrEqual(39);
    expect(m.bbox.x).toBeLessThanOrEqual(41);
    expect(m.bbox.w).toBeGreaterThanOrEqual(79);
    expect(m.bbox.w).toBeLessThanOrEqual(81);
    expect(m.mask[80 * 160 + 80]).toBe(255); // centre is garment
    expect(m.mask[5 * 160 + 5]).toBe(0); // corner is background
    expect(m.confidence).toBeGreaterThan(0.9);
  });

  it('drops a second, smaller object (a pillow in the corner)', () => {
    const m = u2Mask(pred([80, 60, 240, 260], [280, 280, 315, 315]), 320, 320)!;
    expect(m.mask[297 * 320 + 297]).toBe(0);
    expect(m.bbox.x + m.bbox.w).toBeLessThanOrEqual(241);
  });

  it('refuses a flat or full-frame prediction', () => {
    expect(u2Mask(new Float32Array(U2_SIZE * U2_SIZE).fill(0.5), 100, 100)).toBeNull();
    expect(u2Mask(pred([0, 0, 320, 320], [0, 0, 1, 1]).map((v, i) => (i === 0 ? 0 : v)), 100, 100)).toBeNull();
  });
});

describe('CLIP pre-processing', () => {
  const white = [(1 - 0.48145466) / 0.26862954, (1 - 0.4578275) / 0.26130258, (1 - 0.40821073) / 0.27577711];

  it('puts a transparent background on white', () => {
    const t = clipInput(solid(300, 300, [0, 0, 0, 0]));
    expect(t.length).toBe(3 * CLIP_SIZE * CLIP_SIZE);
    const mid = 112 * CLIP_SIZE + 112;
    for (let c = 0; c < 3; c++) expect(t[c * CLIP_SIZE * CLIP_SIZE + mid]).toBeCloseTo(white[c]!, 3);
  });

  it('fits a tall garment inside a white square without stretching it', () => {
    const t = clipInput(solid(100, 400, [255, 0, 0, 255]));
    const at = (x: number, y: number, c: number) => t[c * CLIP_SIZE * CLIP_SIZE + y * CLIP_SIZE + x]!;
    expect(at(112, 112, 0)).toBeCloseTo(white[0]!, 3); // red stays full
    expect(at(112, 112, 1)).toBeLessThan(-1.5); // no green: garment pixel
    expect(at(10, 112, 1)).toBeCloseTo(white[1]!, 3); // left margin is white
  });
});

describe('zero-shot ranking', () => {
  const table = { ids: ['a', 'b', 'c'], dim: 3, matrix: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]) };

  it('ranks by cosine and returns probabilities that sum to 1', () => {
    const r = rankLabels([0.2, 3, 0.1], table);
    expect(r.map((x) => x.id)).toEqual(['b', 'a', 'c']);
    expect(r.reduce((s, x) => s + x.p, 0)).toBeCloseTo(1, 6);
    expect(r[0]!.p).toBeGreaterThan(0.99); // temperature 100 makes a clear winner
  });

  it('is unaffected by the embedding length', () => {
    expect(rankLabels([0, 10, 0], table)[0]!.p).toBeCloseTo(rankLabels([0, 1, 0], table)[0]!.p, 6);
    expect(Math.hypot(...unit([3, 4]))).toBeCloseTo(1, 6);
  });
});

describe('precomputed CLIP label table', () => {
  it('covers every garment type and pattern in the catalogue, in the same ids', () => {
    expect([...labels.types.ids].sort()).toEqual(SUBCATEGORIES.map((s) => s.id).sort());
    expect([...labels.patterns.ids].sort()).toEqual([...PATTERNS].sort());
  });

  it('decodes to unit-length rows for the pinned model revision', () => {
    // atob is global in Node 16+, as in browsers and workers.
    const types = decodeTable(labels.types, labels.dim);
    for (let k = 0; k < types.ids.length; k++) {
      let n = 0;
      for (let j = 0; j < types.dim; j++) n += types.matrix[k * types.dim + j]! ** 2;
      expect(Math.sqrt(n)).toBeCloseTo(1, 3);
    }
    expect(MODELS.tagger.url).toContain(labels.revision);
  });
});

describe('model files', () => {
  it('the bundled cut-out model matches its registered size and hash', () => {
    const b = readFileSync('public/models/u2netp.onnx');
    expect(b.length).toBe(MODELS.cutout.bytes);
    expect(sha(b)).toBe(MODELS.cutout.sha256);
  });

  it('the installed runtime matches its registered size and hash (fails if onnxruntime-web is upgraded)', () => {
    const path = createRequire(import.meta.url).resolve('onnxruntime-web/ort-wasm-simd-threaded.wasm');
    expect(statSync(path).size).toBe(MODELS.runtime.bytes);
    expect(sha(readFileSync(path))).toBe(MODELS.runtime.sha256);
  });

  it('works out what a feature still needs to download', () => {
    expect(featureOn({ runtime: true, cutout: true }, 'cutout')).toBe(true);
    expect(featureOn({ runtime: true, cutout: true }, 'tagger')).toBe(false);
    expect(bytesNeeded({ runtime: true }, 'tagger')).toBe(MODELS.tagger.bytes);
    expect(bytesNeeded({}, 'cutout')).toBe(MODELS.runtime.bytes + MODELS.cutout.bytes);
  });
});

describe('model download', () => {
  // Minimal in-memory Cache Storage (Node has none).
  const store = new Map<string, Uint8Array>();
  const cache = {
    put: async (url: string, res: Response) => void store.set(url, new Uint8Array(await res.arrayBuffer())),
    match: async (url: string) => (store.has(url) ? new Response(store.get(url)! as BodyInit) : undefined),
    delete: async (url: string) => store.delete(url),
  };
  const body = new TextEncoder().encode('pretend this is a model');
  const model: ModelInfo = { id: 'cutout', url: 'https://example.test/m.onnx', bytes: body.length, sha256: sha(body), host: 'app', licence: 'MIT' };

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('caches', { open: async () => cache });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('verifies, caches and removes a model, reporting progress', async () => {
    vi.stubGlobal('fetch', async () => new Response(body as BodyInit));
    const progress: number[] = [];
    await downloadModel(model, (p) => progress.push(p));
    expect(progress.at(-1)).toBe(1);
    expect(await isDownloaded(model)).toBe(true);
    expect(await loadModelBytes(model)).toEqual(body);
    await removeModel(model);
    expect(await isDownloaded(model)).toBe(false);
  });

  it('refuses a file whose hash does not match, and saves nothing', async () => {
    const tampered = body.slice();
    tampered[0] = tampered[0]! ^ 1;
    vi.stubGlobal('fetch', async () => new Response(tampered as BodyInit));
    await expect(downloadModel(model)).rejects.toThrow('checksum-mismatch');
    expect(await isDownloaded(model)).toBe(false);
  });

  it('sends no cookies or referrer with the request', async () => {
    const spy = vi.fn(async (_url: string, _init?: RequestInit) => new Response(body as BodyInit));
    vi.stubGlobal('fetch', spy);
    await downloadModel(model);
    expect(spy.mock.calls[0]![1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
  });
});
