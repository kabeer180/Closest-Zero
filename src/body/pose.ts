import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { MODELS } from '../ml/models';
import { loadModelBytes } from '../ml/download';
import { LANDMARK_COUNT, type Pt } from './landmarks';

// MediaPipe Pose Landmarker, on this phone. It runs on the main thread because
// it reads camera frames straight from the <video> element and uses the GPU
// through WebGL when it can (much faster for a live camera), else the CPU.
// Nothing is sent anywhere: the files come from this app's own site and the
// model bytes from the local cache, checked by their SHA-256 on download.

let task: Promise<PoseLandmarker> | null = null;
let lastTs = 0;

export function loadPose(): Promise<PoseLandmarker> {
  task ??= (async () => {
    const model = await loadModelBytes(MODELS.pose);
    if (!model) throw new Error('not-downloaded');
    // The library itself (~150 KB) is only fetched when the camera opens.
    const { PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const fileset = { wasmLoaderPath: MODELS.poseLoader.url, wasmBinaryPath: MODELS.poseWasm.url };
    const make = (delegate: 'GPU' | 'CPU') =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: model, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    try {
      return await make('GPU');
    } catch {
      return await make('CPU');
    }
  })();
  task.catch(() => {
    task = null;
  });
  return task;
}

/** Landmarks of the one person in a frame, or null if nobody is found. */
export async function detectPose(source: HTMLVideoElement | HTMLCanvasElement): Promise<Pt[] | null> {
  const pose = await loadPose();
  // Video mode needs strictly increasing timestamps.
  lastTs = Math.max(lastTs + 1, Math.round(performance.now()));
  const res = pose.detectForVideo(source, lastTs);
  const lm = res.landmarks[0];
  if (!lm || lm.length < LANDMARK_COUNT) return null;
  return lm.map((p) => ({ x: p.x, y: p.y, z: p.z, v: p.visibility ?? 0 }));
}

export function closePose(): void {
  const t = task;
  task = null;
  void t?.then((p) => p.close()).catch(() => {});
}
