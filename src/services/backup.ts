import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { db, ALL_TABLES } from '../db/db';
import type { DayPlan, FeedbackEvent, Item, Outfit } from '../types/domain';
import type { KvRow } from '../db/db';

// Backup = one zip with closet-zero.json (all data) and an images/ folder.
// The packing is pure (no IndexedDB), so it is unit-tested in Node.

export const BACKUP_APP = 'closet-zero';
export const BACKUP_VERSION = 1;

export interface BackupData {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  items: Item[];
  outfits: Outfit[];
  dayPlans: DayPlan[];
  feedback: FeedbackEvent[];
  kv: KvRow[];
  images: { id: string; file: string; type: string }[];
}

export interface BackupImage {
  id: string;
  type: string;
  bytes: Uint8Array;
}

const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' };

export function packBackup(data: Omit<BackupData, 'images' | 'app' | 'version'>, images: BackupImage[]): Uint8Array {
  const files: Zippable = {};
  const manifest: BackupData['images'] = [];
  images.forEach((img, i) => {
    // ids contain ":", which some systems don't allow in file names.
    const file = `images/${i}-${img.id.replace(/[^a-zA-Z0-9_-]/g, '_')}.${EXT[img.type] ?? 'bin'}`;
    files[file] = [img.bytes, { level: 0 }]; // images are already compressed
    manifest.push({ id: img.id, file, type: img.type });
  });
  const full: BackupData = { app: BACKUP_APP, version: BACKUP_VERSION, ...data, images: manifest };
  files['closet-zero.json'] = [strToU8(JSON.stringify(full)), { level: 6 }];
  return zipSync(files);
}

export function unpackBackup(zip: Uint8Array): { data: BackupData; images: BackupImage[] } {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zip);
  } catch {
    throw new Error('not-a-backup');
  }
  const json = files['closet-zero.json'];
  if (!json) throw new Error('not-a-backup');
  const data = JSON.parse(strFromU8(json)) as BackupData;
  if (data.app !== BACKUP_APP || typeof data.version !== 'number' || data.version > BACKUP_VERSION) throw new Error('not-a-backup');
  const images = data.images
    .filter((m) => files[m.file])
    .map((m) => ({ id: m.id, type: m.type, bytes: files[m.file]! }));
  return { data, images };
}

export async function exportBackup(): Promise<Blob> {
  const [items, outfits, dayPlans, feedback, kv, imageRows] = await Promise.all([
    db.items.toArray(),
    db.outfits.toArray(),
    db.dayPlans.toArray(),
    db.feedback.toArray(),
    db.kv.toArray(),
    db.images.toArray(),
  ]);
  const images = await Promise.all(
    imageRows.map(async (r) => ({ id: r.id, type: r.blob.type || 'image/webp', bytes: new Uint8Array(await r.blob.arrayBuffer()) })),
  );
  const zip = packBackup({ exportedAt: new Date().toISOString(), items, outfits, dayPlans, feedback, kv }, images);
  return new Blob([zip as BlobPart], { type: 'application/zip' });
}

/** Replace everything on this phone with the backup. Returns the item count. */
export async function importBackup(file: Blob): Promise<number> {
  const { data, images } = unpackBackup(new Uint8Array(await file.arrayBuffer()));
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) await db.table(t).clear();
    await db.items.bulkPut(data.items);
    await db.outfits.bulkPut(data.outfits);
    await db.dayPlans.bulkPut(data.dayPlans);
    await db.feedback.bulkPut(data.feedback);
    await db.kv.bulkPut(data.kv);
    await db.images.bulkPut(images.map((i) => ({ id: i.id, blob: new Blob([i.bytes as BlobPart], { type: i.type }) })));
  });
  return data.items.length;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
