import { describe, expect, it } from 'vitest';
import { closet, fakeItem, input, weather, TODAY } from './testing';
import { suggestOutfits, scoreOutfit, rankSwaps, EXHAUSTIVE_LIMIT } from './search';
import { emptyTaste, predictTaste, updateTaste, FEATURE_COUNT } from './taste';
import { outfitWarmth, targetWarmth } from './weather';
import type { Item } from '../types/domain';
import type { ScoredOutfit } from './types';
import { SUBCATEGORIES } from '../data/catalog';
import { PALETTE } from '../colour/palette';

const byId = new Map(closet().map((i) => [i.id, i]));
const item = (id: string) => byId.get(id)!;

function assertValid(o: ScoredOutfit, items: Map<string, Item> = byId) {
  const cats = o.itemIds.map((id) => items.get(id)!.category);
  const count = (c: string) => cats.filter((x) => x === c).length;
  const onePiece = count('dress') + count('ethnicSet');
  // Complete structure: top + bottom + footwear, or one-piece + footwear.
  if (onePiece) {
    expect(onePiece).toBe(1);
    expect(count('top') + count('bottom')).toBe(0);
  } else {
    expect(count('top')).toBe(1);
    expect(count('bottom')).toBe(1);
  }
  expect(count('footwear')).toBe(1);
  expect(count('layer')).toBeLessThanOrEqual(1);
  expect(count('accessory')).toBeLessThanOrEqual(1);
  for (const id of o.itemIds) expect(items.get(id)!.status).toBe('clean');
  expect(o.reasons.length).toBeGreaterThanOrEqual(2);
  expect(o.reasons.length).toBeLessThanOrEqual(3);
}

function sharedCore(a: ScoredOutfit, b: ScoredOutfit) {
  const core = (o: ScoredOutfit) => [o.slots.upper, o.slots.bottom, o.slots.footwear].filter(Boolean);
  const B = new Set(core(b));
  return core(a).filter((id) => B.has(id)).length;
}

describe('suggestOutfits on the 40-item fixture', () => {
  const scenarios = [
    ['college', weather(22)],
    ['office', weather(14)],
    ['interview', weather(30, 80)],
    ['festival', weather(24)],
    ['wedding', weather(12)],
    ['weekend', weather(34)],
    ['date', null],
  ] as const;

  it.each(scenarios)('%s: 5 valid, non-duplicate outfits in under 500 ms', (occasion, w) => {
    const res = suggestOutfits(input({ occasion, weather: w }));
    expect(res.outfits).toHaveLength(5);
    expect(res.stats.ms).toBeLessThan(500);
    for (const o of res.outfits) assertValid(o);
    for (let i = 0; i < 5; i++)
      for (let j = i + 1; j < 5; j++) expect(sharedCore(res.outfits[i]!, res.outfits[j]!)).toBeLessThan(2);
    // shown best-first
    const scores = res.outfits.map((o) => o.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it('never suggests suede or white canvas shoes in rain', () => {
    const res = suggestOutfits(input({ occasion: 'college', weather: weather(24, 90) }));
    for (const o of res.outfits) {
      expect(o.itemIds).not.toContain('shoes-tan-loafers');
      expect(o.itemIds).not.toContain('shoes-white-canvas');
    }
  });

  it('keeps every outfit within the warmth tolerance and adds a layer when cold', () => {
    for (const feels of [8, 14, 22, 34]) {
      const res = suggestOutfits(input({ occasion: 'weekend', weather: weather(feels) }));
      for (const o of res.outfits) {
        const ow = outfitWarmth(item(o.slots.upper), o.slots.bottom ? item(o.slots.bottom) : undefined, o.slots.layer ? item(o.slots.layer) : undefined);
        expect(Math.abs(ow - targetWarmth(feels))).toBeLessThanOrEqual(1.5);
        if (feels < 18) expect(o.slots.layer).toBeDefined();
      }
    }
  });

  it('is deterministic: same input, same output', () => {
    const a = suggestOutfits(input({ occasion: 'office', weather: weather(14) }));
    const b = suggestOutfits(input({ occasion: 'office', weather: weather(14) }));
    expect(a.outfits.map((o) => o.itemIds)).toEqual(b.outfits.map((o) => o.itemIds));
  });

  it('says why when nothing can be suggested', () => {
    const noShoes = closet().filter((i) => i.category !== 'footwear');
    expect(suggestOutfits(input({ items: noShoes })).emptyReason).toBe('noFootwear');
    expect(suggestOutfits(input({ items: [] })).emptyReason).toBe('noUpper');
  });

  it('down-ranks an outfit the user just wore', () => {
    const first = suggestOutfits(input()).outfits[0]!;
    const after = suggestOutfits(input({ history: [{ itemIds: first.itemIds, date: TODAY }] }));
    expect(after.outfits.map((o) => o.itemIds.join())).not.toContain(first.itemIds.join());
  });
});

describe('beam search for big closets', () => {
  // 60 tops x 40 bottoms x 25 shoes = 60,000 base outfits: over the 20,000 limit.
  function bigCloset(): Item[] {
    const pick = <T,>(arr: readonly T[], i: number) => arr[i % arr.length]!;
    const subs = (cat: string) => SUBCATEGORIES.filter((s) => s.category === cat && s.id !== 'churidar' && s.id !== 'salwar');
    const items: Item[] = [];
    const add = (cat: string, n: number) => {
      for (let i = 0; i < n; i++) {
        const s = pick(subs(cat), i);
        items.push(fakeItem(`${cat}-${i}`, s.id, pick(PALETTE, i * 7 + cat.length).id, { formality: 2, warmth: Math.min(s.warmth, 3) }));
      }
    };
    add('top', 60);
    add('bottom', 40);
    add('footwear', 25);
    add('layer', 15);
    add('accessory', 10);
    return items;
  }

  it('switches to beam search and still returns 5 valid outfits quickly', () => {
    const items = bigCloset();
    const res = suggestOutfits(input({ items, occasion: 'college', weather: weather(22) }));
    expect(res.stats.combinations).toBeGreaterThan(EXHAUSTIVE_LIMIT);
    expect(res.stats.mode).toBe('beam');
    expect(res.outfits).toHaveLength(5);
    const map = new Map(items.map((i) => [i.id, i]));
    for (const o of res.outfits) assertValid(o, map);
    expect(res.stats.ms).toBeLessThan(2000);
  });
});

describe('outfit builder and swaps', () => {
  it('scores a hand-built outfit and lists what is missing', () => {
    const half = scoreOutfit(input(), ['top-white-tee', 'bottom-blue-jeans']);
    expect(half.problems).toEqual(['problem.needFootwear']);
    expect(half.scored!.score).toBeGreaterThan(0);
    expect(scoreOutfit(input(), ['shoes-white-sneakers']).problems).toContain('problem.needTop');
    expect(scoreOutfit(input(), ['top-white-tee', 'bottom-offwhite-churidar', 'shoes-gold-mojari']).problems).toContain(
      'problem.ethnicBottom',
    );
  });

  it('warns about items that break a hard rule', () => {
    const res = scoreOutfit(input(), ['top-grey-sweatshirt', 'bottom-blue-jeans', 'shoes-white-sneakers']);
    expect(res.warnings).toContainEqual({ key: 'filter.laundry', itemId: 'top-grey-sweatshirt' });
  });

  it('ranks alternative shoes for the same outfit', () => {
    const slots = { upper: 'top-white-tee', bottom: 'bottom-blue-jeans', footwear: 'shoes-white-sneakers' };
    const swaps = rankSwaps(input(), slots, 'footwear');
    expect(swaps.length).toBeGreaterThan(2);
    for (const s of swaps) {
      expect(s.slots.upper).toBe('top-white-tee');
      expect(s.slots.bottom).toBe('bottom-blue-jeans');
      expect(s.slots.footwear).not.toBe('shoes-white-sneakers');
      expect(item(s.slots.footwear!).category).toBe('footwear');
    }
  });
});

describe('personalTaste learning', () => {
  const features = Array.from({ length: FEATURE_COUNT }, (_, i) => (i % 2 ? 0.8 : 0.2));

  it('starts neutral at exactly 0.5', () => {
    expect(predictTaste(emptyTaste(), features, ['a', 'b'])).toBe(0.5);
    const res = suggestOutfits(input());
    for (const o of res.outfits) expect(o.breakdown.personalTaste).toBe(0.5);
  });

  it('learns from likes and dislikes without mutating the old model', () => {
    const m0 = emptyTaste();
    let m = m0;
    for (let i = 0; i < 5; i++) m = updateTaste(m, features, ['a', 'b', 'c'], 'like');
    expect(predictTaste(m, features, ['a', 'b', 'c'])).toBeGreaterThan(0.65);
    expect(m0.updates).toBe(0);
    let d = emptyTaste();
    for (let i = 0; i < 5; i++) d = updateTaste(d, features, ['x', 'y', 'z'], 'dislike');
    expect(predictTaste(d, features, ['x', 'y', 'z'])).toBeLessThan(0.35);
  });

  it('a swap teaches it about the specific items', () => {
    let m = emptyTaste();
    m = updateTaste(m, features, ['top', 'jeans', 'old-shoes'], 'swapOut');
    m = updateTaste(m, features, ['top', 'jeans', 'new-shoes'], 'swapIn');
    expect(m.itemBias['new-shoes']!).toBeGreaterThan(m.itemBias['old-shoes']!);
  });

  it('changes the ranking after feedback', () => {
    const base = suggestOutfits(input());
    const loser = base.outfits[4]!;
    let taste = emptyTaste();
    for (let i = 0; i < 8; i++) taste = updateTaste(taste, loser.features, loser.itemIds, 'wore');
    const after = suggestOutfits(input({ taste }));
    const rank = (r: typeof base) => r.outfits.findIndex((o) => o.itemIds.join() === loser.itemIds.join());
    expect(after.outfits.find((o) => o.itemIds.join() === loser.itemIds.join())?.breakdown.personalTaste ?? 1).toBeGreaterThan(0.6);
    expect(rank(after) === -1 || rank(after) <= rank(base)).toBe(true);
  });
});
