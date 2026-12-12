import runtimeUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

// The files behind the optional on-device AI. Each one is pinned to one exact
// version and checked against its SHA-256 before use, so a changed or
// corrupted download is refused.

export type ModelId = 'runtime' | 'cutout' | 'tagger';

export interface ModelInfo {
  id: ModelId;
  url: string;
  bytes: number;
  sha256: string;
  /** Where the file comes from, shown to the user. */
  host: 'app' | 'huggingface.co';
  licence: string;
}

const CLIP_REVISION = '6b7c523703ae26e39be4b03774966f8571c7f523';

export const MODELS: Record<ModelId, ModelInfo> = {
  // ONNX Runtime Web (MIT): the engine that runs both models. Plain
  // WebAssembly, one thread (GitHub Pages can't send the headers threads need).
  runtime: {
    id: 'runtime',
    url: runtimeUrl,
    bytes: 14_848_852,
    sha256: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d',
    host: 'app',
    licence: 'MIT',
  },
  // U²-Netp (Apache-2.0), 4.4 MB: small enough to ship with the app, so
  // better cut-outs need no third-party request at all.
  cutout: {
    id: 'cutout',
    url: `${import.meta.env.BASE_URL}models/u2netp.onnx`,
    bytes: 4_574_861,
    sha256: '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8',
    host: 'app',
    licence: 'Apache-2.0',
  },
  // CLIP ViT-B/32 image encoder (MIT), 8-bit: 85 MB, too big to bundle, so
  // it comes from Hugging Face once, when the user turns recognition on.
  tagger: {
    id: 'tagger',
    url: `https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/${CLIP_REVISION}/onnx/vision_model_quantized.onnx`,
    bytes: 89_117_001,
    sha256: '583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299',
    host: 'huggingface.co',
    licence: 'MIT',
  },
};

/** A feature the user can turn on, and the files it needs. */
export type Feature = 'cutout' | 'tagger';
export const FEATURE_FILES: Record<Feature, ModelId[]> = {
  cutout: ['runtime', 'cutout'],
  tagger: ['runtime', 'tagger'],
};
