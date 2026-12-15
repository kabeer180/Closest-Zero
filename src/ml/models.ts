import runtimeUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import poseLoaderUrl from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import poseWasmUrl from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';

// The files behind the optional on-device AI. Each one is pinned to one exact
// version and checked against its SHA-256 before use, so a changed or
// corrupted download is refused.

export type ModelId = 'runtime' | 'cutout' | 'tagger' | 'poseLoader' | 'poseWasm' | 'pose';

export interface ModelInfo {
  id: ModelId;
  url: string;
  bytes: number;
  sha256: string;
  /** Where the file comes from, shown to the user. */
  host: 'app' | 'huggingface.co';
  licence: string;
  /** Content type to store it with, when the browser loads it by URL (not just its bytes). */
  type?: string;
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
  // MediaPipe Tasks Vision 0.10.35 (Apache-2.0), the last release without
  // built-in usage logging to Google. Its loader script and WebAssembly are
  // served by this app and loaded by URL, so the service worker answers those
  // requests from the model cache when offline.
  poseLoader: {
    id: 'poseLoader',
    url: poseLoaderUrl,
    bytes: 322_044,
    sha256: 'e7fd9858e8e8f221d9b96eddc11f8e077f263e0b7bbd79d3cbe882b134274f8c',
    host: 'app',
    licence: 'Apache-2.0',
    type: 'text/javascript',
  },
  poseWasm: {
    id: 'poseWasm',
    url: poseWasmUrl,
    bytes: 11_153_617,
    sha256: '6a5c64584c2ab61c763b6e204afbdbc7ce1caf7f5216187322bca8df94f646bc',
    host: 'app',
    licence: 'Apache-2.0',
    type: 'application/wasm',
  },
  // Pose Landmarker lite (BlazePose GHUM 3D, Apache-2.0), 5.5 MB, shipped with the app.
  pose: {
    id: 'pose',
    url: `${import.meta.env.BASE_URL}models/pose_landmarker_lite.task`,
    bytes: 5_777_746,
    sha256: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
    host: 'app',
    licence: 'Apache-2.0',
  },
};

/** A feature the user can turn on, and the files it needs. */
export type Feature = 'cutout' | 'tagger' | 'body';
export const FEATURE_FILES: Record<Feature, ModelId[]> = {
  cutout: ['runtime', 'cutout'],
  tagger: ['runtime', 'tagger'],
  body: ['poseLoader', 'poseWasm', 'pose'],
};
