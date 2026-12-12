import { db, imageKey, ALL_TABLES } from './db';
import type { DayPlan, FeedbackEvent, FeedbackKind, Item, ItemStatus, OccasionId, Outfit, Preferences, TasteModel } from '../types/domain';
import { emptyTaste, updateTaste } from '../engine/taste';
import type { WornRecord } from '../engine/types';
import { buildCloset40 } from '../data/closet40';
import { garmentSvg } from '../imaging/garmentSvg';
import { todayISO } from '../lib/dates';

// The only module that writes to IndexedDB. Screens call these functions,
// so every write rule lives in one place.

export const DEFAULT_PREFS: Preferences = {
  styleGoals: [],
  neverTogether: [],
  usualOccasions: ['college'],
  city: null,
  lovedColours: [],
  avoidedColours: [],
  reminderTime: '21:00',
};

export async function getPrefs(): Promise<Preferences> {
  const row = await db.kv.get('prefs');
  return { ...DEFAULT_PREFS, ...((row?.value as Partial<Preferences>) ?? {}) };
}

export async function savePrefs(patch: Partial<Preferences>): Promise<void> {
  const cur = await getPrefs();
  await db.kv.put({ key: 'prefs', value: { ...cur, ...patch } });
}

export async function getTaste(): Promise<TasteModel> {
  const row = await db.kv.get('taste');
  return (row?.value as TasteModel) ?? emptyTaste();
}

// ---------- Items ----------

export interface ItemImages {
  photo?: Blob;
  cutout?: Blob;
  thumb?: Blob;
}

export async function addItem(item: Item, images: ItemImages): Promise<void> {
  await db.transaction('rw', db.items, db.images, async () => {
    await db.items.put(item);
    for (const kind of ['photo', 'cutout', 'thumb'] as const) {
      const blob = images[kind];
      if (blob) await db.images.put({ id: imageKey(item.id, kind), blob });
    }
  });
}

export async function updateItem(id: string, patch: Partial<Item>): Promise<void> {
  await db.items.update(id, patch);
}

export async function deleteItem(id: string): Promise<void> {
  await db.transaction('rw', db.items, db.images, async () => {
    await db.items.delete(id);
    await db.images.bulkDelete(['photo', 'cutout', 'thumb'].map((k) => `${id}:${k}`));
  });
}

export async function setStatus(ids: string[], status: ItemStatus): Promise<void> {
  await db.items.where('id').anyOf(ids).modify({ status });
}

/**
 * "Wore it": count the wear on every item. Tops, dresses and ethnic sets go
 * to "worn" (they usually need a wash); jeans, layers, shoes and accessories
 * stay clean because they are normally worn again before washing.
 */
export async function recordWear(itemIds: string[], date: string): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    for (const id of itemIds) {
      const it = await db.items.get(id);
      if (!it) continue;
      const toWorn = it.category === 'top' || it.category === 'dress' || it.category === 'ethnicSet';
      await db.items.update(id, {
        wearCount: it.wearCount + 1,
        lastWorn: date,
        status: toWorn ? 'worn' : it.status,
      });
    }
  });
}

// ---------- Outfits, plans, feedback ----------

export async function saveOutfit(outfit: Outfit): Promise<void> {
  await db.outfits.put(outfit);
}

export async function deleteOutfit(id: string): Promise<void> {
  await db.transaction('rw', db.outfits, db.dayPlans, async () => {
    await db.outfits.delete(id);
    // dayPlans is small (one row per planned day), so a scan is fine.
    await db.dayPlans.filter((p) => p.outfitId === id).delete();
  });
}

export async function lockOutfit(date: string, outfit: Outfit, occasion: OccasionId): Promise<void> {
  await db.transaction('rw', db.outfits, db.dayPlans, async () => {
    await db.outfits.put(outfit);
    await db.dayPlans.put({ date, outfitId: outfit.id, occasion, lockedAt: Date.now() } satisfies DayPlan);
  });
}

export async function unlockDay(date: string): Promise<void> {
  await db.dayPlans.delete(date);
}

export async function markOutfitWorn(outfit: Outfit, date: string): Promise<void> {
  const wornOn = outfit.wornOn.includes(date) ? outfit.wornOn : [...outfit.wornOn, date];
  await db.outfits.put({ ...outfit, wornOn });
  await recordWear(outfit.itemIds, date);
}

/** Everything worn, for the "same outfit in the last 14 days" penalty. */
export async function wornHistory(): Promise<WornRecord[]> {
  const outfits = await db.outfits.toArray();
  return outfits.flatMap((o) => o.wornOn.map((date) => ({ itemIds: o.itemIds, date })));
}

/** Store the feedback and train the taste model one step. */
export async function giveFeedback(kind: FeedbackKind, itemIds: string[], features: number[], occasion: OccasionId): Promise<void> {
  const event: FeedbackEvent = { at: Date.now(), kind, itemIds, features, occasion };
  await db.transaction('rw', db.feedback, db.kv, async () => {
    await db.feedback.add(event);
    const taste = await getTaste();
    await db.kv.put({ key: 'taste', value: updateTaste(taste, features, itemIds, kind) });
    const stats = await getStats();
    if (kind === 'like' || kind === 'dislike' || kind === 'wore') {
      stats.rated++;
      if (kind !== 'dislike') stats.wouldWear++;
      await db.kv.put({ key: 'stats', value: stats });
    }
  });
}

// ---------- Tester stats (local only) ----------

export interface Stats {
  firstOpen: string;
  daysOpened: string[];
  suggested: number;
  rated: number;
  wouldWear: number;
  lockTimesMs: number[];
}

export async function getStats(): Promise<Stats> {
  const row = await db.kv.get('stats');
  return (row?.value as Stats) ?? { firstOpen: todayISO(), daysOpened: [], suggested: 0, rated: 0, wouldWear: 0, lockTimesMs: [] };
}

export async function updateStats(fn: (s: Stats) => void): Promise<void> {
  await db.transaction('rw', db.kv, async () => {
    const s = await getStats();
    fn(s);
    s.daysOpened = s.daysOpened.slice(-366);
    s.lockTimesMs = s.lockTimesMs.slice(-100);
    await db.kv.put({ key: 'stats', value: s });
  });
}

export async function recordOpen(date = todayISO()): Promise<void> {
  await updateStats((s) => {
    if (!s.daysOpened.includes(date)) s.daysOpened.push(date);
  });
}

// ---------- Sample closet ----------

export async function loadSampleCloset(today = todayISO()): Promise<number> {
  const items = buildCloset40(today);
  await db.transaction('rw', db.items, db.images, async () => {
    for (const item of items) {
      const svg = new Blob([garmentSvg(item)], { type: 'image/svg+xml' });
      await db.items.put(item);
      await db.images.bulkPut([
        { id: imageKey(item.id, 'cutout'), blob: svg },
        { id: imageKey(item.id, 'thumb'), blob: svg },
      ]);
    }
  });
  return items.length;
}

export async function removeSampleCloset(): Promise<void> {
  const ids = (await db.items.toArray()).filter((i) => i.tags.includes('sample')).map((i) => i.id);
  for (const id of ids) await deleteItem(id);
}

// ---------- Delete everything (DPDP: right to erasure) ----------

export async function deleteEverything(): Promise<void> {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) await db.table(t).clear();
  });
  try {
    localStorage.removeItem('closet-zero-settings');
  } catch {
    /* private mode */
  }
  if (typeof caches !== 'undefined') {
    // App shell caches are re-downloaded on next load; no personal data is in them.
    for (const k of await caches.keys()) if (k.startsWith('closet-zero')) await caches.delete(k);
  }
}
