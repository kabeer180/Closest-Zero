import type { OutfitSlots } from '../engine/types';
import type { Item } from '../types/domain';
import { loadCutout } from '../body/render';
import { colourById } from '../colour/palette';
import { flatlayRects, type Area } from './flatlay';

// The friend poll picture: two outfits side by side as flat-lays, labelled
// A and B. Only the clothes' cut-outs are drawn: never the Me-Model, never
// a score, nothing else about you.

export interface PollText {
  /** e.g. "Which one for College?" */
  question: string;
  /** e.g. "Reply A or B" */
  reply: string;
  brand: string;
}

const W = 1080;
const H = 700;
const PAD = 30;
const TITLE_H = 110;
const FOOT_H = 80;
const LETTERS = ['A', 'B'] as const;
const FONT = 'system-ui, "Noto Sans Devanagari", sans-serif';

const SLOT_OF: Record<Area, keyof OutfitSlots> = { upper: 'upper', bottom: 'bottom', layer: 'layer', shoes: 'footwear', acc: 'accessory' };

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Draw one item's cut-out, cropped to the garment and fitted inside `cell`; a colour swatch if it has no cut-out. */
async function drawItem(g: CanvasRenderingContext2D, item: Item, cell: { x: number; y: number; w: number; h: number }) {
  const pad = 8;
  const c = await loadCutout(item);
  if (!c) {
    g.fillStyle = colourById(item.colours[0]?.name ?? '')?.hex ?? '#cccccc';
    const s = Math.min(cell.w, cell.h) * 0.6;
    roundRect(g, cell.x + (cell.w - s) / 2, cell.y + (cell.h - s) / 2, s, s, 16);
    g.fill();
    return;
  }
  const { img, box } = c;
  const k = Math.min((cell.w - 2 * pad) / box.w, (cell.h - 2 * pad) / box.h);
  const w = box.w * k;
  const h = box.h * k;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.18)';
  g.shadowBlur = 10;
  g.shadowOffsetY = 3;
  g.drawImage(img, box.x, box.y, box.w, box.h, cell.x + (cell.w - w) / 2, cell.y + (cell.h - h) / 2, w, h);
  g.restore();
}

/** Draw the A/B poll and return it as a PNG. */
export async function pollImage(outfits: [OutfitSlots, OutfitSlots], items: Map<string, Item>, text: PollText): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fafaf9';
  g.fillRect(0, 0, W, H);

  g.fillStyle = '#1c1917';
  g.font = `700 52px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text.question, W / 2, TITLE_H / 2 + 8, W - 2 * PAD);

  const pw = (W - 3 * PAD) / 2;
  const ph = H - TITLE_H - FOOT_H;
  for (let i = 0; i < 2; i++) {
    const slots = outfits[i]!;
    const px = PAD + i * (pw + PAD);
    const py = TITLE_H;
    const grad = g.createLinearGradient(px, py, px + pw, py + ph);
    grad.addColorStop(0, '#f5f5f4');
    grad.addColorStop(1, '#e7e5e4');
    g.fillStyle = grad;
    roundRect(g, px, py, pw, ph, 36);
    g.fill();

    const inset = 18;
    const rects = flatlayRects(slots, pw - 2 * inset, ph - 2 * inset);
    for (const [area, r] of Object.entries(rects) as [Area, NonNullable<(typeof rects)[Area]>][]) {
      const id = slots[SLOT_OF[area]];
      const item = id ? items.get(id) : undefined;
      if (item) await drawItem(g, item, { x: px + inset + r.x, y: py + inset + r.y, w: r.w, h: r.h });
    }

    // The A / B badge.
    g.fillStyle = '#047857';
    g.beginPath();
    g.arc(px + 48, py + 48, 32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `800 38px ${FONT}`;
    g.fillText(LETTERS[i]!, px + 48, py + 50);
  }

  g.font = `600 32px ${FONT}`;
  g.fillStyle = '#44403c';
  g.textAlign = 'left';
  g.fillText(text.reply, PAD, H - FOOT_H / 2);
  g.font = `500 26px ${FONT}`;
  g.fillStyle = '#78716c';
  g.textAlign = 'right';
  g.fillText(text.brand, W - PAD, H - FOOT_H / 2);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
}

/** Share through the phone's share sheet when it can take files; otherwise the caller saves it. */
export async function shareImage(blob: Blob, filename: string, text: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  const file = new File([blob], filename, { type: blob.type });
  if (typeof navigator.canShare !== 'function' || !navigator.canShare({ files: [file] })) return 'unsupported';
  try {
    await navigator.share({ files: [file], text });
    return 'shared';
  } catch (e) {
    // The user closed the share sheet.
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}
