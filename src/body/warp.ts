import type { Item } from '../types/domain';
import { LM, type Pt, type V2, add, dist, lerp, mid, scale, sub, unit } from './landmarks';

// The instant preview: each garment's cut-out is stretched, turned and moved
// (an affine transform) so its shoulders sit on your shoulders and its hem at
// the right height on your body. The photo of you is drawn untouched
// underneath; only the clothes are moved (C6).

/** Canvas transform order: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Affine = readonly [number, number, number, number, number, number];

/** The affine transform that moves three source points onto three target points, or null if the source points are in a line. */
export function affine3(src: readonly [V2, V2, V2], dst: readonly [V2, V2, V2]): Affine | null {
  const [[x1, y1], [x2, y2], [x3, y3]] = src;
  const det = x1 * (y2 - y3) - x2 * (y1 - y3) + x3 * (y1 - y2);
  if (Math.abs(det) < 1e-9) return null;
  // Cramer's rule, once for the x outputs and once for the y outputs.
  const solve = (r1: number, r2: number, r3: number): [number, number, number] => [
    (r1 * (y2 - y3) - r2 * (y1 - y3) + r3 * (y1 - y2)) / det,
    (x1 * (r2 - r3) - x2 * (r1 - r3) + x3 * (r1 - r2)) / det,
    (x1 * (y2 * r3 - y3 * r2) - x2 * (y1 * r3 - y3 * r1) + x3 * (y1 * r2 - y2 * r1)) / det,
  ];
  const [a, c, e] = solve(dst[0][0], dst[1][0], dst[2][0]);
  const [b, d, f] = solve(dst[0][1], dst[1][1], dst[2][1]);
  return [a, b, c, d, e, f];
}

export const applyAffine = (m: Affine, [x, y]: V2): V2 => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Where the garment is in its cut-out image, in pixels (the cut-out has a small margin). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One draw call: copy `src` from the cut-out through transform `m` (from cut-out pixels to photo pixels). */
export interface DrawStep {
  itemId: string;
  src: Box;
  m: Affine;
}

type Kind = 'top' | 'legs' | 'skirt' | 'onePiece' | 'layer' | 'shoes';

/**
 * Hem height on the body as a "level": 0 = shoulders, 1 = hips, 2 = knees,
 * 3 = ankles, in between by straight lines. Values come from how each type is
 * usually worn; the preview is labelled as not an exact fit.
 */
const HEM: Record<string, number> = {
  tshirt: 1.15,
  graphicTee: 1.15,
  polo: 1.15,
  shirt: 1.2,
  formalShirt: 1.2,
  blouse: 1.1,
  cropTop: 0.75,
  tankTop: 1.1,
  sweater: 1.1,
  sweatshirt: 1.1,
  kurta: 1.9,
  shortKurti: 1.5,
  shorts: 1.75,
  skirt: 2.0,
  palazzo: 3.1,
  casualDress: 2.0,
  partyDress: 1.9,
  maxiDress: 3.05,
  jumpsuit: 3.05,
  kurtaSet: 3.05,
  anarkali: 3.05,
  saree: 3.1,
  lehenga: 3.1,
  sherwani: 2.2,
  denimJacket: 1.05,
  bomber: 1.0,
  hoodie: 1.1,
  cardigan: 1.2,
  overshirt: 1.15,
  blazer: 1.25,
  nehruJacket: 1.15,
  shawl: 1.3,
  puffer: 1.05,
  coat: 2.1,
  shrug: 0.7,
};
const DEFAULT_HEM: Record<Kind, number> = { top: 1.15, legs: 3.02, skirt: 2.0, onePiece: 2.0, layer: 1.15, shoes: 3 };

export function garmentKind(item: Item): Kind | null {
  switch (item.category) {
    case 'top':
      return 'top';
    case 'bottom':
      return item.subcategory === 'skirt' ? 'skirt' : 'legs';
    case 'dress':
    case 'ethnicSet':
      return 'onePiece';
    case 'layer':
      return 'layer';
    case 'footwear':
      return 'shoes';
    default:
      return null; // accessories are too small to place well
  }
}

/** Drawing order: what is worn underneath goes first. */
const ORDER: Record<Kind, number> = { legs: 0, skirt: 0, shoes: 1, onePiece: 2, top: 3, layer: 4 };

/** Key body points in photo pixels, and the body's own directions. */
export interface BodyFrame {
  rShoulder: V2;
  lShoulder: V2;
  /** Midline at a level (0 shoulders, 1 hips, 2 knees, 3 ankles). */
  at: (level: number) => V2;
  /** Along one leg at a level (1 hip, 2 knee, 3 ankle). */
  leg: (side: 'r' | 'l', level: number) => V2;
  /** Unit vector from the person's right side to their left. */
  across: V2;
  /** Unit vector down the body. */
  down: V2;
  shoulderW: number;
  hipW: number;
  torso: number;
  /** Lowest point of the feet and the middle of the feet. */
  feetY: number;
  feetMid: V2;
  feetW: number;
}

/** Piecewise-straight line through points at levels 0, 1, 2, 3, extended past both ends. */
function chain(points: V2[], level: number): V2 {
  const i = Math.min(Math.max(Math.floor(level), 0), points.length - 2);
  return lerp(points[i]!, points[i + 1]!, level - i);
}

export function bodyFrame(lm: Pt[], width: number, height: number): BodyFrame {
  const p = (i: number): V2 => [lm[i]!.x * width, lm[i]!.y * height];
  const rs = p(LM.rShoulder);
  const ls = p(LM.lShoulder);
  const rh = p(LM.rHip);
  const lh = p(LM.lHip);
  const sMid = mid(rs, ls);
  const hMid = mid(rh, lh);
  const kMid = mid(p(LM.rKnee), p(LM.lKnee));
  const aMid = mid(p(LM.rAnkle), p(LM.lAnkle));
  const feet = [LM.rHeel, LM.lHeel, LM.rFoot, LM.lFoot].map(p);
  const rFeet = mid(p(LM.rHeel), p(LM.rFoot));
  const lFeet = mid(p(LM.lHeel), p(LM.lFoot));
  return {
    rShoulder: rs,
    lShoulder: ls,
    at: (level) => chain([sMid, hMid, kMid, aMid], level),
    leg: (side, level) =>
      side === 'r'
        ? chain([rs, rh, p(LM.rKnee), p(LM.rAnkle)], level)
        : chain([ls, lh, p(LM.lKnee), p(LM.lAnkle)], level),
    across: unit(sub(ls, rs)),
    down: unit(sub(hMid, sMid)),
    shoulderW: dist(rs, ls),
    hipW: dist(rh, lh),
    torso: dist(sMid, hMid),
    feetY: Math.max(...feet.map((f) => f[1])),
    feetMid: mid(rFeet, lFeet),
    feetW: dist(rFeet, lFeet),
  };
}

/** Source point at fractions (fx, fy) of the garment's box. */
const at = (b: Box, fx: number, fy: number): V2 => [b.x + fx * b.w, b.y + fy * b.h];

/**
 * How one garment is drawn on the body. Trousers are split down the middle so
 * each leg follows the person's own leg; everything else is one piece.
 */
export function placeGarment(item: Item, box: Box, body: BodyFrame): DrawStep[] {
  const kind = garmentKind(item);
  if (!kind) return [];
  const hem = HEM[item.subcategory] ?? DEFAULT_HEM[kind];
  const { across, down, torso } = body;
  const step = (src: Box, s: readonly [V2, V2, V2], d: readonly [V2, V2, V2]): DrawStep[] => {
    const m = affine3(s, d);
    return m ? [{ itemId: item.id, src, m }] : [];
  };

  if (kind === 'top' || kind === 'layer' || kind === 'onePiece') {
    // A flat-lay's shoulder seams sit about a quarter in from each side, near
    // the top. On the body they sit a little outside and above the joints.
    const out = kind === 'layer' ? 0.16 : 0.08;
    const seamX = kind === 'layer' ? 0.24 : 0.27;
    const up = scale(down, -0.08 * torso);
    const rSeam = add(add(body.rShoulder, scale(across, -out * body.shoulderW)), up);
    const lSeam = add(add(body.lShoulder, scale(across, out * body.shoulderW)), up);
    return step(box, [at(box, seamX, 0.06), at(box, 1 - seamX, 0.06), at(box, 0.5, 1)], [rSeam, lSeam, body.at(hem)]);
  }

  if (kind === 'legs' || kind === 'skirt') {
    // Hip joints sit inside the body: the waistband is wider than they are.
    const waist = body.at(0.9);
    const half = body.hipW * 0.85;
    const rWaist = add(waist, scale(across, -half));
    const lWaist = add(waist, scale(across, half));
    if (kind === 'skirt') return step(box, [at(box, 0, 0), at(box, 1, 0), at(box, 0.5, 1)], [rWaist, lWaist, body.at(hem)]);
    // The left half of a flat-lay is the wearer's right leg.
    const rHalf: Box = { x: box.x, y: box.y, w: box.w / 2, h: box.h };
    const lHalf: Box = { x: box.x + box.w / 2, y: box.y, w: box.w / 2, h: box.h };
    return [
      ...step(rHalf, [at(box, 0, 0), at(box, 0.5, 0), at(box, 0.25, 1)], [rWaist, waist, body.leg('r', hem)]),
      ...step(lHalf, [at(box, 0.5, 0), at(box, 1, 0), at(box, 0.75, 1)], [waist, lWaist, body.leg('l', hem)]),
    ];
  }

  // Shoes: an upright box around both feet, keeping the cut-out's shape.
  const w = Math.max(body.feetW + 0.5 * torso, 0.6 * torso);
  const h = (w * box.h) / box.w;
  const bottom = body.feetY + 0.03 * torso;
  const left = body.feetMid[0] - w / 2;
  return step(box, [at(box, 0, 0), at(box, 1, 0), at(box, 0, 1)], [
    [left, bottom - h],
    [left + w, bottom - h],
    [left, bottom],
  ]);
}

/** Every garment of an outfit, in the order to draw them. Accessories and unknown types are left out. */
export function placeOutfit(items: { item: Item; box: Box }[], body: BodyFrame): DrawStep[] {
  return [...items]
    .filter(({ item }) => garmentKind(item))
    .sort((a, b) => ORDER[garmentKind(a.item)!] - ORDER[garmentKind(b.item)!])
    .flatMap(({ item, box }) => placeGarment(item, box, body));
}

/** Bounding box of the opaque pixels of an RGBA image, or null if it is (nearly) all opaque, i.e. not a real cut-out. */
export function alphaBox(rgba: Uint8ClampedArray, width: number, height: number, threshold = 24): Box | null {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  let clear = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3]!;
      if (a < threshold) {
        clear++;
        continue;
      }
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  if (x1 < 0 || clear < width * height * 0.02) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
