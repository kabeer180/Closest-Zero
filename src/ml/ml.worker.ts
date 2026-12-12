/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import { MODELS, type ModelId } from './models';
import { loadModelBytes } from './download';
import { U2_SIZE, u2Input, u2Mask, type U2Mask } from './u2net';
import { CLIP_SIZE, clipInput, decodeTable, rankLabels, unit, type Ranked } from './clip';
import labels from './clipLabels.json';
import type { RgbaImage } from '../colour/extract';

// Runs the two optional models off the main thread, so the screen never
// freezes. Model files are read from this device's Cache Storage: by the
// time this worker runs, nothing is fetched from the network.

// One thread: multi-threaded WebAssembly needs cross-origin isolation
// headers, which GitHub Pages can't send.
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

export interface TagResult {
  /** Top 5 garment types, best first. */
  types: Ranked[];
  pattern: Ranked;
  /** Unit-length 512-d CLIP image embedding. */
  embedding: Float32Array;
}

export type MlRequest =
  | { id: number; op: 'cutout'; img: RgbaImage }
  | { id: number; op: 'tag'; img: RgbaImage };

let runtime: Promise<void> | null = null;
const sessions = new Map<Exclude<ModelId, 'runtime'>, Promise<ort.InferenceSession>>();
let typeTable: ReturnType<typeof decodeTable> | null = null;
let patternTable: ReturnType<typeof decodeTable> | null = null;

async function bytesOf(id: ModelId): Promise<Uint8Array> {
  const b = await loadModelBytes(MODELS[id]);
  if (!b) throw new Error('not-downloaded');
  return b;
}

function session(id: Exclude<ModelId, 'runtime'>): Promise<ort.InferenceSession> {
  let s = sessions.get(id);
  if (!s) {
    s = (async () => {
      runtime ??= bytesOf('runtime').then((bin) => {
        ort.env.wasm.wasmBinary = bin;
      });
      try {
        await runtime;
      } catch (e) {
        runtime = null;
        throw e;
      }
      return ort.InferenceSession.create(await bytesOf(id), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    })();
    s.catch(() => sessions.delete(id));
    sessions.set(id, s);
  }
  return s;
}

async function cutout(img: RgbaImage): Promise<U2Mask | null> {
  const s = await session('cutout');
  const input = new ort.Tensor('float32', u2Input(img), [1, 3, U2_SIZE, U2_SIZE]);
  const out = await s.run({ [s.inputNames[0]!]: input });
  // The first output is the fused, full-resolution prediction.
  const pred = out[s.outputNames[0]!]!.data as Float32Array;
  return u2Mask(pred, img.width, img.height);
}

async function tag(img: RgbaImage): Promise<TagResult> {
  const s = await session('tagger');
  const input = new ort.Tensor('float32', clipInput(img), [1, 3, CLIP_SIZE, CLIP_SIZE]);
  const out = await s.run({ pixel_values: input });
  const embedding = unit(out.image_embeds!.data as Float32Array);
  typeTable ??= decodeTable(labels.types, labels.dim);
  patternTable ??= decodeTable(labels.patterns, labels.dim);
  return {
    types: rankLabels(embedding, typeTable).slice(0, 5),
    pattern: rankLabels(embedding, patternTable)[0]!,
    embedding,
  };
}

self.onmessage = async (e: MessageEvent<MlRequest>) => {
  const { id, op, img } = e.data;
  try {
    const result = op === 'cutout' ? await cutout(img) : await tag(img);
    const transfer = result && 'mask' in result ? [result.mask.buffer] : result && 'embedding' in result ? [result.embedding.buffer] : [];
    (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, result }, transfer as Transferable[]);
  } catch (err) {
    (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
