import Dexie, { type Table } from 'dexie';
import type { DayPlan, FeedbackEvent, Item, Outfit } from '../types/domain';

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
  }
}

export const db = new ClosetDB();

export const ALL_TABLES = ['items', 'images', 'outfits', 'dayPlans', 'feedback', 'kv', 'weather'] as const;
