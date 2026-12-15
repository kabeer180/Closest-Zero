import { db, imageKey, type BodyRow } from '../db/db';
import { previewImages } from '../components/ItemImage';
import type { Item } from '../types/domain';
import { alphaBox, bodyFrame, garmentKind, placeOutfit, type Box } from './warp';

// Drawing the instant preview: the Me-Model photo, untouched, with each
// garment's cut-out moved onto it. Everything happens on this phone, so it
// works offline and has no limit.

/** Decode an image blob. An <img> also handles SVG cut-outs (the sample closet). */
export async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // Decoded images stay usable after the URL is revoked.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

async function cutoutBlob(itemId: string): Promise<Blob | undefined> {
  return previewImages.get(itemId)?.cutout ?? (await db.images.get(imageKey(itemId, 'cutout')))?.blob;
}

export interface Garment {
  item: Item;
  /** The cut-out drawn onto a canvas of known size, so SVG and photos behave the same. */
  img: HTMLCanvasElement;
  box: Box;
}

/** Longest side of a garment as drawn for the preview, in pixels. */
const GARMENT_MAX = 800;

/**
 * Draw a cut-out onto a canvas at a known size. Browsers give an SVG with only
 * a viewBox a made-up "natural" size, and copy parts of it unreliably, so
 * every image is first turned into plain pixels.
 */
function rasterise(img: HTMLImageElement): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const k = GARMENT_MAX / Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Where the garment is inside its cut-out, found on a small copy for speed. */
function findBox(c: HTMLCanvasElement): Box | null {
  const k = Math.min(1, 200 / Math.max(c.width, c.height));
  const sw = Math.max(1, Math.round(c.width * k));
  const sh = Math.max(1, Math.round(c.height * k));
  const small = document.createElement('canvas');
  small.width = sw;
  small.height = sh;
  const g = small.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(c, 0, 0, sw, sh);
  const b = alphaBox(g.getImageData(0, 0, sw, sh).data, sw, sh);
  return b && { x: b.x / k, y: b.y / k, w: b.w / k, h: b.h / k };
}

/** An item's cut-out as plain pixels, and where the garment is inside it; null if it has none. */
export async function loadCutout(item: Item): Promise<{ img: HTMLCanvasElement; box: Box } | null> {
  const blob = await cutoutBlob(item.id);
  const pic = blob ? await loadImage(blob).catch(() => null) : null;
  const img = pic && rasterise(pic);
  const box = img && findBox(img);
  return img && box ? { img, box } : null;
}

/** Load the garments of an outfit; items that can't be placed come back in `skipped`. */
export async function loadGarments(items: Item[]): Promise<{ garments: Garment[]; skipped: Item[] }> {
  const garments: Garment[] = [];
  const skipped: Item[] = [];
  for (const item of items) {
    const c = garmentKind(item) ? await loadCutout(item) : null;
    if (c) garments.push({ item, ...c });
    else skipped.push(item);
  }
  return { garments, skipped };
}

/** Draw the preview at the photo's own size, with the "preview" label burnt in so a saved copy can't pass as a real photo. */
export function drawPreview(canvas: HTMLCanvasElement, row: BodyRow, photo: HTMLImageElement, garments: Garment[], label: string): void {
  canvas.width = row.width;
  canvas.height = row.height;
  const g = canvas.getContext('2d')!;
  g.drawImage(photo, 0, 0, row.width, row.height);
  const body = bodyFrame(row.landmarks, row.width, row.height);
  const byId = new Map(garments.map((x) => [x.item.id, x]));
  g.imageSmoothingQuality = 'high';
  for (const step of placeOutfit(garments, body)) {
    const gm = byId.get(step.itemId)!;
    g.save();
    // A soft shadow lifts the clothes off the photo a little.
    g.shadowColor = 'rgba(0,0,0,0.25)';
    g.shadowBlur = Math.round(row.height / 120);
    g.setTransform(...step.m);
    g.drawImage(gm.img, step.src.x, step.src.y, step.src.w, step.src.h, step.src.x, step.src.y, step.src.w, step.src.h);
    g.restore();
  }
  const size = Math.max(14, Math.round(row.height / 36));
  g.font = `600 ${size}px system-ui, sans-serif`;
  const pad = size * 0.6;
  const w = g.measureText(label).width + pad * 2;
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(pad, row.height - size * 2.4, w, size * 1.8);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.fillText(label, pad * 2, row.height - size * 1.5);
}
