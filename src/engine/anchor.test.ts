import { describe, expect, it } from 'vitest';
import { closet, fakeItem, input } from './testing';
import { GOOD_SCORE, outfitsWith } from './search';
import { similarOwned, verdict } from '../lib/check';
import { distinctFirst } from './distinct';
import type { ScoredOutfit } from './types';

const noWeather = (over = {}) => input({ weather: null, ...over });

describe('outfitsWith (anchor remix, "will it go?")', () => {
  it.each([
    ['a top', 'top-check-shirt'],
    ['a bottom', 'bottom-black-jeans'],
    ['a dress', 'dress-sage-casual'],
    ['shoes', 'shoes-white-sneakers'],
    ['a layer', 'layer-denim-jacket'],
    ['an accessory', 'acc-steel-watch'],
  ])('puts %s in every outfit it suggests', (_, id) => {
    const r = outfitsWith(noWeather(), id, 5);
    expect(r.outfits.length).toBeGreaterThan(0);
    for (const o of r.outfits) expect(o.itemIds).toContain(id);
  });

  it('says why an item does not suit an occasion instead of forcing it', () => {
    const r = outfitsWith(noWeather({ occasion: 'college' }), 'top-white-formal');
    expect(r.blocked).toBe('filter.formality');
    expect(r.outfits).toHaveLength(0);
  });

  it('ignores laundry: ideas use everything you own', () => {
    const items = closet().map((i) => ({ ...i, status: 'laundry' as const }));
    const r = outfitsWith(noWeather({ items }), 'top-check-shirt');
    expect(r.blocked).toBeUndefined();
    expect(r.outfits.length).toBeGreaterThan(0);
  });

  it('counts good outfits consistently with what it lists', () => {
    const r = outfitsWith(noWeather(), 'bottom-black-jeans', 5);
    expect(r.exact).toBe(true);
    expect(r.good).toBeLessThanOrEqual(r.valid);
    expect(r.goesWith).not.toContain('bottom-black-jeans');
    // The best outfit is good, so its other items must be counted as "goes with".
    const best = r.outfits[0]!;
    if (best.score >= GOOD_SCORE) for (const id of best.itemIds.filter((x) => x !== 'bottom-black-jeans')) expect(r.goesWith).toContain(id);
  });

  it('works for a piece you do not own yet', () => {
    const candidate = fakeItem('candidate', 'chinos', 'olive');
    const r = outfitsWith(noWeather({ items: [...closet(), candidate] }), 'candidate', 5);
    expect(r.outfits.length).toBeGreaterThan(0);
    expect(r.valid).toBeGreaterThan(0);
    for (const o of r.outfits) expect(o.slots.bottom).toBe('candidate');
  });

  it('explains when the closet cannot complete the look', () => {
    const items = closet().filter((i) => i.category !== 'bottom' && i.category !== 'dress' && i.category !== 'ethnicSet');
    expect(outfitsWith(noWeather({ items }), 'top-check-shirt').emptyReason).toBe('noBottom');
    expect(outfitsWith(noWeather(), 'no-such-item').emptyReason).toBe('noValid');
  });

  it('is deterministic', () => {
    expect(outfitsWith(noWeather(), 'shoes-tan-loafers')).toEqual({ ...outfitsWith(noWeather(), 'shoes-tan-loafers'), stats: expect.anything() });
  });
});

describe('"will it go?" helpers', () => {
  it('finds the near-duplicate you already own: same type, nearly the same colour', () => {
    const owned = closet();
    const navyTeeLike = fakeItem('candidate', 'chinos', 'navy');
    expect(similarOwned(navyTeeLike, owned).map((i) => i.id)).toEqual(['bottom-navy-chinos']);
    expect(similarOwned(fakeItem('candidate', 'chinos', 'red'), owned)).toEqual([]);
    expect(similarOwned(fakeItem('candidate', 'jeans', 'navy'), owned).map((i) => i.id)).not.toContain('bottom-navy-chinos');
  });

  it('turns the number of good outfits into a short verdict', () => {
    expect([12, 4, 1, 0].map(verdict)).toEqual(['lots', 'some', 'few', 'none']);
  });
});

describe('distinctFirst', () => {
  const o = (...ids: string[]) => ({ itemIds: ids }) as unknown as ScoredOutfit;
  it('starts each list on an outfit not already shown', () => {
    const ab = o('a', 'b');
    const ac = o('a', 'c');
    const ad = o('a', 'd');
    // Item order doesn't matter: b+a is the same outfit as a+b.
    expect(distinctFirst([[ab, ac], [o('b', 'a'), ac, ad], [ab, ac, ad], [ab]])).toEqual([0, 1, 2, 0]);
  });
  it('handles empty lists', () => {
    expect(distinctFirst([[], [o('a')]])).toEqual([0, 0]);
  });
});
