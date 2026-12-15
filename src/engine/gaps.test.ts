import { describe, expect, it } from 'vitest';
import { closet, fakeItem, input } from './testing';
import { closetGaps } from './gaps';
import { outfitsWith } from './search';
import { BASICS, BASIC_PREFIX, basicItem, basicsFor } from '../data/basics';

const noWeather = (over = {}) => input({ weather: null, ...over });

describe('basicsFor (what Closet gaps tries)', () => {
  it('builds a valid item for every basic', () => {
    for (const b of BASICS) expect(basicItem(b).id.startsWith(BASIC_PREFIX)).toBe(true);
  });

  it('skips basics you already own: same type, nearly the same colour', () => {
    const ids = basicsFor(closet()).map((i) => i.id);
    expect(ids).not.toContain('basic:tshirt-white'); // the sample has a white tee
    expect(ids).not.toContain('basic:sneakers-white');
    expect(ids).toContain('basic:sneakers-black'); // it has black sports shoes, not sneakers
  });

  it("only suggests kinds of clothes from families you already wear", () => {
    const menswear = [
      fakeItem('t', 'shirt', 'white'),
      fakeItem('b', 'jeans', 'denim'),
      fakeItem('f', 'sneakers', 'white'),
    ];
    const ids = basicsFor(menswear).map((i) => i.subcategory);
    expect(ids).not.toContain('heels');
    expect(ids).not.toContain('palazzo');
    expect(ids).not.toContain('nehruJacket'); // needs a kurta to go over
    expect(ids).toContain('chinos');
    const withDress = basicsFor([...menswear, fakeItem('d', 'casualDress', 'sage')]).map((i) => i.subcategory);
    expect(withDress).toContain('flats');
  });
});

describe('closetGaps', () => {
  const candidates = basicsFor(closet());

  it('ranks by new good outfits, best first, and each count matches "Will it go?"', () => {
    const r = closetGaps(noWeather(), candidates);
    expect(r.tried).toBe(candidates.length);
    expect(r.gaps.length).toBeGreaterThan(5);
    for (let i = 1; i < r.gaps.length; i++) expect(r.gaps[i - 1]!.good).toBeGreaterThanOrEqual(r.gaps[i]!.good);
    const top = r.gaps[0]!;
    const c = candidates.find((x) => x.id === top.itemId)!;
    const direct = outfitsWith(noWeather({ items: [...closet(), c] }), c.id, 1);
    expect(top.good).toBe(direct.good);
  });

  it("shows an example outfit that contains the new piece", () => {
    for (const g of closetGaps(noWeather(), candidates).gaps) {
      expect(g.good).toBeGreaterThan(0);
      expect(g.best?.itemIds).toContain(g.itemId);
    }
  });

  it('leaves out pieces that do not suit the occasion', () => {
    const r = closetGaps(noWeather({ occasion: 'interview' }), candidates);
    const subs = r.gaps.map((g) => g.itemId);
    expect(subs.some((id) => id.startsWith('basic:tshirt-'))).toBe(false);
  });

  it('is deterministic', () => {
    const a = closetGaps(noWeather(), candidates).gaps.map((g) => `${g.itemId}:${g.good}`);
    const b = closetGaps(noWeather(), candidates).gaps.map((g) => `${g.itemId}:${g.good}`);
    expect(a).toEqual(b);
  });
});
