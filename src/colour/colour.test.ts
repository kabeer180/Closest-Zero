import { describe, expect, it } from 'vitest';
import { hexToLab, labToHex, labToLch, rgbToLab, hueDistance } from './lab';
import { deltaE2000 } from './deltaE';
import { kmeans } from './kmeans';
import { PALETTE, nearestColour, colourById } from './palette';
import { extractColours } from './extract';
import type { Lab } from '../types/domain';

describe('sRGB to Lab', () => {
  it('maps white, black and pure red to known values', () => {
    const white = rgbToLab(255, 255, 255);
    expect(white[0]).toBeCloseTo(100, 1);
    expect(Math.abs(white[1])).toBeLessThan(0.01);
    expect(Math.abs(white[2])).toBeLessThan(0.01);
    expect(rgbToLab(0, 0, 0)[0]).toBeCloseTo(0, 5);
    const red = rgbToLab(255, 0, 0);
    expect(red[0]).toBeCloseTo(53.24, 1);
    expect(red[1]).toBeCloseTo(80.09, 1);
    expect(red[2]).toBeCloseTo(67.2, 1);
  });

  it('round-trips hex through Lab', () => {
    for (const hex of ['#1f2a44', '#e0115f', '#d4a017', '#0b4a36', '#fafafa']) {
      expect(labToHex(hexToLab(hex))).toBe(hex);
    }
  });

  it('gives grey zero chroma and measures hue distance the short way round', () => {
    expect(labToLch(hexToLab('#808080')).C).toBeLessThan(0.01);
    expect(hueDistance(350, 10)).toBe(20);
    expect(hueDistance(0, 180)).toBe(180);
  });
});

describe('CIEDE2000', () => {
  // Reference pairs from Sharma, Wu & Dalal (2005), the paper that defines
  // the test data for this formula.
  const cases: [Lab, Lab, number][] = [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 2.8361, -74.02], [50, 0, -82.7485], 3.4412],
    [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
    [[50, 0, 0], [50, -1, 2], 2.3669],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[50, 2.5, 0], [61, -5, 29], 22.8977],
    [[50, 2.5, 0], [56, -27, -3], 31.903],
    [[50, 2.5, 0], [58, 24, 15], 19.4535],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  ];
  it.each(cases)('%j vs %j = %d', (a, b, expected) => {
    expect(deltaE2000(a, b)).toBeCloseTo(expected, 4);
    expect(deltaE2000(b, a)).toBeCloseTo(expected, 4); // symmetric
  });
});

describe('named palette', () => {
  it('has about 60 unique colours with Hindi names', () => {
    expect(PALETTE.length).toBeGreaterThanOrEqual(55);
    expect(new Set(PALETTE.map((c) => c.id)).size).toBe(PALETTE.length);
    for (const c of PALETTE) expect(c.hi.length).toBeGreaterThan(0);
  });

  it('names every palette colour as itself', () => {
    for (const c of PALETTE) expect(nearestColour(c.lab).id).toBe(c.id);
  });

  it('names common real-world shades sensibly', () => {
    expect(nearestColour(hexToLab('#000080')).id).toMatch(/navy|indigo|cobalt/);
    expect(nearestColour(hexToLab('#E30B5C')).id).toBe('rani-pink');
    expect(nearestColour(hexToLab('#FFFFFF')).id).toBe('white');
    expect(nearestColour(hexToLab('#E1AD01')).id).toBe('mustard');
    expect(colourById('navy')?.neutral).toBe(true);
    expect(colourById('rani-pink')?.neutral).toBe(false);
  });
});

describe('k-means', () => {
  it('finds two well-separated clusters with the right sizes', () => {
    const pts: number[] = [];
    for (let i = 0; i < 60; i++) pts.push(30 + (i % 3), 10, -40); // blue-ish
    for (let i = 0; i < 40; i++) pts.push(90, (i % 3) - 1, 5); // near white
    const res = kmeans(new Float64Array(pts), 2);
    const counts = [...res.counts].sort((a, b) => a - b);
    expect(counts).toEqual([40, 60]);
  });

  it('is deterministic for the same seed', () => {
    const pts = new Float64Array(Array.from({ length: 300 }, (_, i) => (i * 37) % 100));
    expect(kmeans(pts, 4, 7).centroids).toEqual(kmeans(pts, 4, 7).centroids);
  });
});

describe('extractColours', () => {
  function image(w: number, h: number, paint: (x: number, y: number) => [number, number, number]) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [r, g, b] = paint(x, y);
        const i = (y * w + x) * 4;
        data.set([r, g, b, 255], i);
      }
    return { width: w, height: h, data };
  }

  it('finds navy and white in a 70/30 striped image', () => {
    const img = image(100, 100, (_x, y) => (y % 10 < 7 ? [31, 42, 68] : [250, 250, 250]));
    const colours = extractColours(img);
    expect(colours[0]!.name).toBe('navy');
    expect(colours[0]!.share).toBeCloseTo(0.7, 1);
    expect(colours[1]!.name).toBe('white');
  });

  it('respects the garment mask', () => {
    const img = image(10, 10, (x) => (x < 5 ? [224, 17, 95] : [250, 250, 250]));
    const mask = new Uint8Array(100);
    for (let i = 0; i < 100; i++) mask[i] = i % 10 < 5 ? 255 : 0;
    const colours = extractColours(img, mask);
    expect(colours).toHaveLength(1);
    expect(colours[0]!.name).toBe('rani-pink');
  });
});
