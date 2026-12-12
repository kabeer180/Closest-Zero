import { describe, expect, it } from 'vitest';
import { removeBackground } from './cutout';

function photo(w: number, h: number, paint: (x: number, y: number) => [number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = paint(x, y);
      data.set([r, g, b, 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

// A deterministic "noise" so the background is not perfectly flat, like a real bedsheet.
const noise = (x: number, y: number) => ((x * 7 + y * 13) % 9) - 4;

describe('removeBackground', () => {
  it('cuts a maroon garment off a light, slightly noisy background', () => {
    const img = photo(120, 160, (x, y) => {
      const inside = x >= 30 && x < 90 && y >= 20 && y < 140;
      if (inside) return [123, 30, 30];
      const n = noise(x, y);
      return [235 + n, 232 + n, 225 + n];
    });
    const res = removeBackground(img)!;
    expect(res).not.toBeNull();
    // The garment box is found to within a pixel or two.
    expect(Math.abs(res.bbox.x - 30)).toBeLessThanOrEqual(2);
    expect(Math.abs(res.bbox.w - 60)).toBeLessThanOrEqual(3);
    expect(res.coverage).toBeCloseTo((60 * 120) / (120 * 160), 1);
    expect(res.confidence).toBeGreaterThan(0.6);
  });

  it('keeps a white logo inside the garment (not connected to the border)', () => {
    const img = photo(100, 100, (x, y) => {
      const garment = x >= 20 && x < 80 && y >= 20 && y < 80;
      const logo = x >= 45 && x < 55 && y >= 45 && y < 55;
      if (logo) return [245, 245, 245];
      if (garment) return [31, 42, 68];
      return [245, 245, 245];
    });
    const res = removeBackground(img)!;
    expect(res.mask[50 * 100 + 50]).toBe(255); // logo kept
    expect(res.mask[5 * 100 + 5]).toBe(0); // corner removed
  });

  it('gives up on a busy background instead of guessing', () => {
    const img = photo(80, 80, (x, y) => ((x >> 2) + (y >> 2)) % 2 ? [20, 20, 20] : [240, 200, 40]);
    expect(removeBackground(img)).toBeNull();
  });
});
