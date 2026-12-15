import type { OutfitSlots } from '../engine/types';

// The flat-lay layout shared by the outfit card (CSS grid) and the friend
// poll picture (canvas), so both arrange an outfit the same way.

export type Area = 'upper' | 'bottom' | 'layer' | 'shoes' | 'acc';

/** Column and row sizes of the 3 x 3 grid, as fractions. */
export const COLS: readonly number[] = [1, 1, 0.9];
export const ROWS: readonly number[] = [1, 1, 0.8];

/** Which area fills each cell; the layout changes with what's in the outfit, so it stays balanced. */
export function flatlayAreas(slots: Pick<OutfitSlots, 'bottom' | 'layer' | 'accessory'>): Area[][] {
  const side: Area = slots.layer ? 'layer' : slots.accessory ? 'acc' : 'shoes';
  const mid: Area = slots.layer && slots.accessory ? 'acc' : slots.layer ? 'layer' : side;
  const body: Area = slots.bottom ? 'bottom' : 'upper';
  return [
    ['upper', 'upper', side],
    [body, body, mid],
    [body, body, 'shoes'],
  ];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Each area's rectangle inside a w x h box. */
export function flatlayRects(slots: Pick<OutfitSlots, 'bottom' | 'layer' | 'accessory'>, w: number, h: number): Partial<Record<Area, Rect>> {
  const cw = COLS.map((c) => (c / COLS.reduce((a, b) => a + b, 0)) * w);
  const rh = ROWS.map((r) => (r / ROWS.reduce((a, b) => a + b, 0)) * h);
  const x0 = (i: number) => cw.slice(0, i).reduce((a, b) => a + b, 0);
  const y0 = (i: number) => rh.slice(0, i).reduce((a, b) => a + b, 0);
  const out: Partial<Record<Area, Rect>> = {};
  flatlayAreas(slots).forEach((row, r) =>
    row.forEach((area, c) => {
      const cell = { x: x0(c), y: y0(r), w: cw[c]!, h: rh[r]! };
      const prev = out[area];
      out[area] = prev
        ? (() => {
            const x = Math.min(prev.x, cell.x);
            const y = Math.min(prev.y, cell.y);
            return { x, y, w: Math.max(prev.x + prev.w, cell.x + cell.w) - x, h: Math.max(prev.y + prev.h, cell.y + cell.h) - y };
          })()
        : cell;
    }),
  );
  return out;
}

/** The CSS grid-template-areas string for the same layout. */
export function flatlayCss(slots: Pick<OutfitSlots, 'bottom' | 'layer' | 'accessory'>): string {
  return flatlayAreas(slots)
    .map((row) => `"${row.join(' ')}"`)
    .join(' ');
}
