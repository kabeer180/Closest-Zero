import { LM, type Pt, type V2, dist, mid } from './landmarks';

// Live checks while taking the Me-Model photos. They are pure functions of the
// landmarks MediaPipe finds and the frame's brightness, so they are
// unit-tested with made-up poses and behave the same on every phone.

export type View = 'front' | 'side';

export type Hint =
  | 'tooDark'
  | 'tooBright'
  | 'noPerson'
  | 'showHead'
  | 'showFeet'
  | 'stepBack'
  | 'comeCloser'
  | 'centre'
  | 'faceFront'
  | 'turnLeft'
  | 'turnLess'
  | 'ok';

/** Below this, MediaPipe is guessing where a point is. */
export const VISIBLE = 0.5;
/** Mean brightness (0-255) outside this range makes a poor photo. */
export const LIGHT_MIN = 55;
export const LIGHT_MAX = 225;

export interface BodyMeasure {
  /** Estimated top of the head and lowest point of the feet, 0-1 of the frame height. */
  top: number;
  bottom: number;
  /** Centre of the hips, 0-1 of the frame width. */
  centreX: number;
  /** Shoulder width divided by torso length; about 0.7-0.9 facing the camera, lower when turned. */
  ratio: number;
  /** How far the nose sits from the middle of the shoulders, in shoulder widths. Positive = towards the person's left. */
  facing: number;
  headSeen: boolean;
  feetSeen: boolean;
}

/** Measure a pose. `aspect` is frame width / height, so distances are in true proportion. */
export function measure(lm: Pt[], aspect: number): BodyMeasure {
  const px = (i: number): V2 => [lm[i]!.x * aspect, lm[i]!.y];
  const ls = px(LM.lShoulder);
  const rs = px(LM.rShoulder);
  const sMid = mid(ls, rs);
  const hMid = mid(px(LM.lHip), px(LM.rHip));
  const nose = px(LM.nose);
  const shoulderW = dist(ls, rs);
  const torso = dist(sMid, hMid) || 1e-6;
  // The crown is about 0.7 of the nose-to-shoulders drop above the nose.
  const top = nose[1] - 0.7 * Math.max(0, sMid[1] - nose[1]);
  const feet = [LM.lAnkle, LM.rAnkle, LM.lHeel, LM.rHeel, LM.lFoot, LM.rFoot];
  const bottom = Math.max(...feet.map((i) => lm[i]!.y));
  // Direction from the person's right shoulder to their left one.
  const across: V2 = [(ls[0] - rs[0]) / (shoulderW || 1e-6), (ls[1] - rs[1]) / (shoulderW || 1e-6)];
  const facing = ((nose[0] - sMid[0]) * across[0] + (nose[1] - sMid[1]) * across[1]) / (shoulderW || 1e-6);
  return {
    top,
    bottom,
    centreX: hMid[0] / aspect,
    ratio: shoulderW / torso,
    facing,
    headSeen: lm[LM.nose]!.v >= VISIBLE,
    feetSeen: lm[LM.lAnkle]!.v >= VISIBLE && lm[LM.rAnkle]!.v >= VISIBLE,
  };
}

// Body proportions differ a lot (a real person measured 0.62 facing the
// camera, a textbook average gives 0.77), so "facing" is judged mainly by the
// nose sitting between the shoulders, and "turned" against this person's own
// front photo rather than a fixed number.

/** Facing the camera: nose between the shoulders, and not side-on. */
export const FRONT_FACING_MAX = 0.08;
export const FRONT_RATIO_MIN = 0.4;
/** Turned a little: shoulders look at most 80% as wide as in the front photo, nose towards the person's left. */
export const SIDE_NARROWING = 0.8;
export const SIDE_FACING_MIN = 0.06;
/** Turned too far (nearly side-on) hides one arm and the garment front. */
export const SIDE_RATIO_MIN = 0.25;

/**
 * The one thing to fix next, in the order a person would fix it: light, then
 * getting into the picture, then distance, then the pose. `frontRatio` is the
 * ratio measured in the front photo, so "turned" is judged against this person.
 */
export function checkFrame(lm: Pt[] | null, brightness: number, aspect: number, want: View, frontRatio = 0.8): Hint {
  if (brightness < LIGHT_MIN) return 'tooDark';
  if (brightness > LIGHT_MAX) return 'tooBright';
  if (!lm || lm.length < 33) return 'noPerson';
  const core = [LM.lShoulder, LM.rShoulder, LM.lHip, LM.rHip];
  if (core.some((i) => lm[i]!.v < VISIBLE)) return 'noPerson';
  const m = measure(lm, aspect);
  const height = m.bottom - m.top;
  if (m.top < 0.01 && m.bottom > 0.99) return 'stepBack';
  if (!m.headSeen || m.top < 0.01) return 'showHead';
  if (!m.feetSeen || m.bottom > 0.99) return 'showFeet';
  if (height > 0.96) return 'stepBack';
  if (height < 0.5) return 'comeCloser';
  if (Math.abs(m.centreX - 0.5) > 0.2) return 'centre';
  if (want === 'front') return m.ratio >= FRONT_RATIO_MIN && Math.abs(m.facing) <= FRONT_FACING_MAX ? 'ok' : 'faceFront';
  if (m.ratio < SIDE_RATIO_MIN * frontRatio) return 'turnLess';
  return m.ratio <= SIDE_NARROWING * frontRatio && m.facing >= SIDE_FACING_MIN ? 'ok' : 'turnLeft';
}

/** Mean movement of the main joints between two frames, as a fraction of the frame. */
export function movement(a: Pt[] | null, b: Pt[] | null): number {
  if (!a || !b) return 1;
  const ids: number[] = [LM.nose, LM.lShoulder, LM.rShoulder, LM.lHip, LM.rHip, LM.lAnkle, LM.rAnkle];
  return ids.reduce((s, i) => s + Math.hypot(a[i]!.x - b[i]!.x, a[i]!.y - b[i]!.y), 0) / ids.length;
}

/** Below this between checks (about 10 a second), the person counts as holding still. */
export const STILL = 0.012;

/** Average brightness (0-255) of RGBA pixels, using the usual luma weights. */
export function brightnessOf(rgba: Uint8ClampedArray): number {
  let sum = 0;
  const n = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) sum += 0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!;
  return n ? sum / n : 0;
}
