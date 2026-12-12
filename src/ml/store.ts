import { create } from 'zustand';
import { FEATURE_FILES, MODELS, type Feature, type ModelId } from './models';
import { downloadModel, isDownloaded, removeModel } from './download';
import { closeWorker } from './client';

// A smart feature is "on" exactly when its files are on this device, so there
// is no separate setting that could disagree with what is really downloaded.

interface MlState {
  have: Partial<Record<ModelId, boolean>>;
  checked: boolean;
  busy: Feature | null;
  /** 0-1 progress of the current download. */
  progress: number;
  error: Feature | null;
  refresh: () => Promise<void>;
  enable: (f: Feature) => Promise<void>;
  disable: (f: Feature) => Promise<void>;
}

const IDS = Object.keys(MODELS) as ModelId[];

export const useMl = create<MlState>()((set, get) => ({
  have: {},
  checked: false,
  busy: null,
  progress: 0,
  error: null,
  refresh: async () => {
    const have: Partial<Record<ModelId, boolean>> = {};
    for (const id of IDS) have[id] = await isDownloaded(MODELS[id]).catch(() => false);
    set({ have, checked: true });
  },
  enable: async (f) => {
    if (get().busy) return;
    const todo = FEATURE_FILES[f].filter((id) => !get().have[id]);
    const total = todo.reduce((s, id) => s + MODELS[id].bytes, 0);
    set({ busy: f, progress: 0, error: null });
    let done = 0;
    try {
      for (const id of todo) {
        await downloadModel(MODELS[id], (p) => set({ progress: (done + p * MODELS[id].bytes) / total }));
        done += MODELS[id].bytes;
        set((s) => ({ have: { ...s.have, [id]: true } }));
      }
      // Ask the browser not to evict the models along with other site data.
      await navigator.storage?.persist?.().catch(() => false);
    } catch {
      set({ error: f });
    } finally {
      set({ busy: null });
    }
  },
  disable: async (f) => {
    const other = (Object.keys(FEATURE_FILES) as Feature[]).filter((x) => x !== f && featureOn(get().have, x));
    const keep = new Set(other.flatMap((x) => FEATURE_FILES[x]));
    closeWorker();
    for (const id of FEATURE_FILES[f]) if (!keep.has(id)) await removeModel(MODELS[id]);
    await get().refresh();
  },
}));

export function featureOn(have: Partial<Record<ModelId, boolean>>, f: Feature): boolean {
  return FEATURE_FILES[f].every((id) => have[id]);
}

/** Bytes still to download to turn a feature on. */
export function bytesNeeded(have: Partial<Record<ModelId, boolean>>, f: Feature): number {
  return FEATURE_FILES[f].filter((id) => !have[id]).reduce((s, id) => s + MODELS[id].bytes, 0);
}

/** Bytes a feature uses on this device. */
export function bytesOf(f: Feature): number {
  return FEATURE_FILES[f].reduce((s, id) => s + MODELS[id].bytes, 0);
}
