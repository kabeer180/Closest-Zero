import type { ItemColour } from '../types/domain';
import { removeBackground } from './cutout';
import { extractColours } from '../colour/extract';

// Photo pipeline, all on the phone: resize -> cut out the background ->
// read colours -> save small WebP files. A 12 MP photo becomes three files
// of about 30-150 KB, so 150 items fit in a few tens of MB.

const PHOTO_MAX = 1024;
const WORK_MAX = 320; // background removal runs on a small copy: fast on a mid-range phone
const CUTOUT_MAX = 768;
const THUMB_MAX = 256;

export interface ProcessedPhoto {
  photo: Blob;
  cutout: Blob;
  thumb: Blob;
  colours: ItemColour[];
  /** 0 if the background could not be removed. */
  cutoutConfidence: number;
}

type Canvas = OffscreenCanvas | HTMLCanvasElement;

function makeCanvas(w: number, h: number): Canvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function ctx2d(c: Canvas): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
  const ctx = c.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings);
  if (!ctx) throw new Error('no-canvas');
  return ctx as CanvasRenderingContext2D;
}

async function toBlob(c: Canvas, quality = 0.82): Promise<Blob> {
  if ('convertToBlob' in c) return c.convertToBlob({ type: 'image/webp', quality });
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('encode-failed'))), 'image/webp', quality),
  );
}

function fit(w: number, h: number, max: number): [number, number] {
  const s = Math.min(1, max / Math.max(w, h));
  return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
}

function drawScaled(src: CanvasImageSource, sw: number, sh: number, max: number): Canvas {
  const [w, h] = fit(sw, sh, max);
  const c = makeCanvas(w, h);
  const g = ctx2d(c);
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  return c;
}

/** Centre ellipse mask, used for colours when the background can't be removed. */
function centreMask(w: number, h: number): Uint8Array {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x - w / 2) / (w * 0.3);
      const dy = (y - h / 2) / (h * 0.35);
      if (dx * dx + dy * dy <= 1) m[y * w + x] = 255;
    }
  return m;
}

export async function processPhoto(file: Blob): Promise<ProcessedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { width: W, height: H } = bitmap;
    const photoCanvas = drawScaled(bitmap, W, H, PHOTO_MAX);
    const photo = await toBlob(photoCanvas);

    const work = drawScaled(bitmap, W, H, WORK_MAX);
    const img = ctx2d(work).getImageData(0, 0, work.width, work.height);
    const cut = removeBackground(img);

    let cutoutCanvas: Canvas;
    let colours: ItemColour[];
    if (cut) {
      colours = extractColours(img, cut.mask);
      // Scale the mask up to cutout size; canvas smoothing softens the edge.
      const maskCanvas = makeCanvas(work.width, work.height);
      const maskData = new ImageData(work.width, work.height);
      for (let i = 0; i < cut.mask.length; i++) maskData.data[i * 4 + 3] = cut.mask[i]!;
      ctx2d(maskCanvas).putImageData(maskData, 0, 0);

      const sx = W / work.width;
      const sy = H / work.height;
      const pad = 4;
      const bx = Math.max(0, (cut.bbox.x - pad) * sx);
      const by = Math.max(0, (cut.bbox.y - pad) * sy);
      const bw = Math.min(W - bx, (cut.bbox.w + pad * 2) * sx);
      const bh = Math.min(H - by, (cut.bbox.h + pad * 2) * sy);
      const [cw, ch] = fit(bw, bh, CUTOUT_MAX);
      cutoutCanvas = makeCanvas(cw, ch);
      const g = ctx2d(cutoutCanvas);
      g.imageSmoothingQuality = 'high';
      g.drawImage(bitmap, bx, by, bw, bh, 0, 0, cw, ch);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(maskCanvas, bx / sx, by / sy, bw / sx, bh / sy, 0, 0, cw, ch);
    } else {
      colours = extractColours(img, centreMask(work.width, work.height));
      cutoutCanvas = drawScaled(bitmap, W, H, CUTOUT_MAX);
    }

    const cutout = await toBlob(cutoutCanvas, 0.85);
    const thumb = await toBlob(drawScaled(cutoutCanvas as CanvasImageSource, cutoutCanvas.width, cutoutCanvas.height, THUMB_MAX), 0.8);
    return { photo, cutout, thumb, colours, cutoutConfidence: cut?.confidence ?? 0 };
  } finally {
    bitmap.close();
  }
}
