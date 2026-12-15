// MediaPipe Pose gives 33 landmarks per person. x and y are 0-1 fractions of
// the image width and height; z is depth (smaller = nearer the camera);
// v is visibility, 0-1. "Left" and "right" are the person's own left and
// right, so in a photo of someone facing you, their left shoulder is on
// your right.

export interface Pt {
  x: number;
  y: number;
  z: number;
  v: number;
}

export const LM = {
  nose: 0,
  lShoulder: 11,
  rShoulder: 12,
  lElbow: 13,
  rElbow: 14,
  lWrist: 15,
  rWrist: 16,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28,
  lHeel: 29,
  rHeel: 30,
  lFoot: 31,
  rFoot: 32,
} as const;

export const LANDMARK_COUNT = 33;

/** A point in pixels. */
export type V2 = readonly [number, number];

export const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
export const scale = (a: V2, k: number): V2 => [a[0] * k, a[1] * k];
export const mid = (a: V2, b: V2): V2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const len = (a: V2): number => Math.hypot(a[0], a[1]);
export const dist = (a: V2, b: V2): number => len(sub(a, b));
export const unit = (a: V2): V2 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
/** Linear interpolation from a (t = 0) to b (t = 1); t outside 0-1 extends the line. */
export const lerp = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
