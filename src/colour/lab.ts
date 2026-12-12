import type { Lab } from '../types/domain';

// sRGB <-> CIELAB (D65). CIELAB is used because equal distances in it look
// roughly equally different to people, which RGB distances do not.

export interface LCh {
  L: number;
  /** Chroma: 0 = grey, higher = more vivid. */
  C: number;
  /** Hue angle in degrees, 0-360. */
  h: number;
}

const XN = 0.95047;
const YN = 1.0;
const ZN = 1.08883;
const EPS = 216 / 24389;
const KAPPA = 24389 / 27;

/** Lookup table: 8-bit sRGB channel -> linear light. Saves a pow() per pixel. */
const SRGB_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  SRGB_TO_LINEAR[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

const f = (t: number) => (t > EPS ? Math.cbrt(t) : (KAPPA * t + 16) / 116);

export function rgbToLab(r: number, g: number, b: number): Lab {
  const R = SRGB_TO_LINEAR[r & 255]!;
  const G = SRGB_TO_LINEAR[g & 255]!;
  const B = SRGB_TO_LINEAR[b & 255]!;
  const X = 0.4124564 * R + 0.3575761 * G + 0.1804375 * B;
  const Y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
  const Z = 0.0193339 * R + 0.119192 * G + 0.9503041 * B;
  const fx = f(X / XN);
  const fy = f(Y / YN);
  const fz = f(Z / ZN);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function linearToSrgb(v: number): number {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
}

export function labToRgb([L, a, b]: Lab): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const finv = (t: number) => (t ** 3 > EPS ? t ** 3 : (116 * t - 16) / KAPPA);
  const X = XN * finv(fx);
  const Y = YN * (L > KAPPA * EPS ? fy ** 3 : L / KAPPA);
  const Z = ZN * finv(fz);
  return [
    linearToSrgb(3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z),
    linearToSrgb(-0.969266 * X + 1.8760108 * Y + 0.041556 * Z),
    linearToSrgb(0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z),
  ];
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexToLab(hex: string): Lab {
  return rgbToLab(...hexToRgb(hex));
}

export function labToHex(lab: Lab): string {
  return '#' + labToRgb(lab).map((c) => c.toString(16).padStart(2, '0')).join('');
}

export function labToLch([L, a, b]: Lab): LCh {
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return { L, C: Math.hypot(a, b), h: (h + 360) % 360 };
}

/** Shortest angle between two hues, 0-180 degrees. */
export function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}
