import Dexie, { type Table } from 'dexie';
import type { DayPlan, FeedbackEvent, Item, Outfit } from '../types/domain';
import type { Pt } from '../body/landmarks';
import type { View } from '../body/checks';

export interface ImageRow {
  /** `<itemId>:photo`, `<itemId>:cutout` or `<itemId>:thumb`. */
  id: string;
  blob: Blob;
}

export interface KvRow {
  key: string;
  value: unknown;
}

export interface WeatherRow {
  /** "lat,lon" rounded to 2 decimals. */
  key: string;
  fetchedAt: number;
  /** Raw Open-Meteo response. */
  data: unknown;
}

/**
 * One Me-Model photo: the person facing the camera, or turned a little to
 * their left. Taken with the in-app camera only, kept only on this phone and
 * never put in backups.
 */
export interface BodyRow {
  view: View;
  photo: Blob;
  width: number;
  height: number;
  /** The 33 MediaPipe landmarks found in this photo, 0-1 of its width and height. */
  landmarks: Pt[];
  takenAt: number;
}

export type ImageKind = 'photo' | 'cutout' | 'thumb';
export const imageKey = (itemId: string, kind: ImageKind) => `${itemId}:${kind}`;

/**
 * All app data, in IndexedDB on the phone (C2). Photos are kept out of the
 * item rows (in `images`) so listing the closet stays fast.
 */
export class ClosetDB extends Dexie {
  items!: Table<Item, string>;
  images!: Table<ImageRow, string>;
  outfits!: Table<Outfit, string>;
  dayPlans!: Table<DayPlan, string>;
  feedback!: Table<FeedbackEvent, number>;
  kv!: Table<KvRow, string>;
  weather!: Table<WeatherRow, string>;
  body!: Table<BodyRow, View>;

  constructor(name = 'closet-zero') {
    super(name);
    this.version(1).stores({
      items: 'id, category, status, addedAt',
      images: 'id',
      outfits: 'id, createdAt, *wornOn',
      dayPlans: 'date',
      feedback: '++id, at, kind',
      kv: 'key',
      weather: 'key',
    });
    // v2: the Me-Model (Phase 2). Adding a table needs no data migration.
    this.version(2).stores({ body: 'view' });
  }
}

export const db = new ClosetDB();

/** Every table: "delete everything" and "import backup" clear them all (backups never hold the Me-Model). */
export const ALL_TABLES = ['items', 'images', 'outfits', 'dayPlans', 'feedback', 'kv', 'weather', 'body'] as const;
