import type { RgbaImage } from '../colour/extract';
import type { U2Mask } from './u2net';
import type { MlRequest, TagResult } from './ml.worker';

// Promise wrapper around the model worker. The worker (and the 100+ MB of
// memory a loaded model takes) is created on first use and closed after a
// minute without work, so the models cost nothing while you plan outfits.

const IDLE_MS = 60_000;
let worker: Worker | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./ml.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    if (e.data.error) p.reject(new Error(e.data.error));
    else p.resolve(e.data.result);
    scheduleClose();
  };
  worker.onerror = (e) => {
    for (const p of pending.values()) p.reject(new Error(e.message || 'ml-worker-failed'));
    pending.clear();
    closeWorker();
  };
  return worker;
}

function scheduleClose() {
  clearTimeout(idle);
  if (pending.size === 0) idle = setTimeout(closeWorker, IDLE_MS);
}

/** Stop the worker and free the models' memory (also used after removing a model). */
export function closeWorker() {
  clearTimeout(idle);
  worker?.terminate();
  worker = null;
}

function call<T>(op: MlRequest['op'], img: RgbaImage): Promise<T> {
  if (typeof Worker === 'undefined') return Promise.reject(new Error('no-worker'));
  const w = getWorker();
  clearTimeout(idle);
  const id = nextId++;
  // Copy into a fresh buffer we can hand over without copying again.
  const data = new Uint8ClampedArray(img.data);
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    w.postMessage({ id, op, img: { width: img.width, height: img.height, data } } satisfies MlRequest, [data.buffer]);
  });
}

export const ml = {
  cutout: (img: RgbaImage) => call<U2Mask | null>('cutout', img),
  tag: (img: RgbaImage) => call<TagResult>('tag', img),
};
