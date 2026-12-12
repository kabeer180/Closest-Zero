import { describe, expect, it } from 'vitest';
import { closet, fakeItem, input, rig, weather, TODAY } from './testing';
import { buildContext } from './context';
import { itemBlocked, layerAllowed, pairAllowed } from './filters';
import { colourHarmony } from './rules/colourHarmony';
import { styleCoherence } from './rules/styleCoherence';
import { occasionFit } from './rules/occasionFit';
import { weatherFit } from './rules/weatherFit';
import { trendMatch } from './rules/trendMatch';
import { freshness } from './rules/freshness';
import { penalties, PENALTY } from './rules/penalties';
import { targetWarmth, outfitWarmth } from './weather';
import { scoreParts } from './score';
import { WEIGHTS } from './types';
import { addDays } from '../lib/dates';

const keys = (r: { reasons: { key: string }[] }) => r.reasons.map((x) => x.key);

describe('score formula', () => {
  it('uses the weights from the brief, adding up to 1', () => {
    expect(WEIGHTS).toEqual({
      colourHarmony: 0.3,
      styleCoherence: 0.2,
      occasionFit: 0.15,
      weatherFit: 0.1,
      trendMatch: 0.1,
      personalTaste: 0.1,
      freshness: 0.05,
    });
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it('is the weighted sum of the parts minus penalties', () => {
    const { ctx, parts } = rig({ prefs: { styleGoals: [], neverTogether: [['white', 'denim']], lovedColours: [], avoidedColours: [] } });
    const raw = scoreParts(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx);
    const weighted = Object.entries(raw.breakdown).reduce((s, [k, v]) => s + WEIGHTS[k as keyof typeof WEIGHTS] * v, 0);
    expect(raw.penalties.map((p) => p.key)).toContain('penalty.neverTogether');
    expect(raw.score).toBeCloseTo(Math.max(0, weighted - PENALTY.neverTogether), 10);
  });
});

describe('hard filters', () => {
  const blocked = (id: string, overrides = {}) => {
    const ctx = buildContext(input(overrides));
    return itemBlocked(ctx.byId.get(id)!, ctx.filter);
  };

  it('only allows clean items', () => {
    expect(blocked('top-grey-sweatshirt')).toBe('filter.laundry');
    expect(blocked('top-white-tee')).toBeNull();
  });

  it('keeps formality within 1 step of the occasion', () => {
    expect(blocked('top-white-tee', { occasion: 'interview' })).toBe('filter.formality'); // 1 vs 4
    expect(blocked('top-white-formal', { occasion: 'interview' })).toBeNull(); // 4 vs 4
    expect(blocked('top-white-formal', { occasion: 'weekend' })).toBe('filter.formality'); // 4 vs 1.5
  });

  it('removes suede and white canvas shoes when rain is forecast', () => {
    const rain = { weather: weather(24, 80) };
    expect(blocked('shoes-tan-loafers', rain)).toBe('filter.rainSuede');
    expect(blocked('shoes-white-canvas', rain)).toBe('filter.rainCanvas');
    expect(blocked('shoes-white-sneakers', rain)).toBeNull();
    expect(blocked('shoes-white-canvas', { weather: weather(24, 20) })).toBeNull();
  });

  it('removes very warm clothes in heat and very light ones in cold', () => {
    expect(blocked('top-bottle-sweater', { weather: weather(34) })).toBe('filter.tooWarm');
    expect(blocked('acc-cream-stole', { weather: weather(34) })).toBe('filter.tooWarm');
    expect(blocked('bottom-khaki-shorts', { weather: weather(8), occasion: 'weekend' })).toBe('filter.tooCold');
    expect(blocked('top-bottle-sweater', { weather: weather(12), occasion: 'office' })).toBeNull();
  });

  it('pairs churidar only with ethnic tops', () => {
    const { ctx } = rig();
    const d = (id: string) => ctx.byId.get(id)!;
    expect(pairAllowed(d('top-offwhite-kurta'), d('bottom-offwhite-churidar'))).toBe(true);
    expect(pairAllowed(d('top-white-tee'), d('bottom-offwhite-churidar'))).toBe(false);
    expect(pairAllowed(d('top-offwhite-kurta'), d('bottom-blue-jeans'))).toBe(true);
  });

  it('follows layering rules (Nehru jacket over kurta, nothing western over a saree)', () => {
    const { ctx } = rig();
    const d = (id: string) => ctx.byId.get(id)!;
    expect(layerAllowed(d('top-offwhite-kurta'), d('layer-gold-nehru'))).toBe(true);
    expect(layerAllowed(d('top-bottle-sweater'), d('layer-gold-nehru'))).toBe(false);
    expect(layerAllowed(d('set-peacock-saree'), d('layer-denim-jacket'))).toBe(false);
    expect(layerAllowed(d('set-peacock-saree'), d('layer-grey-cardigan'))).toBe(true);
  });
});

describe('weather maths', () => {
  it('maps feels-like temperature to target warmth', () => {
    expect(targetWarmth(40)).toBe(1);
    expect(targetWarmth(25)).toBeCloseTo(2);
    expect(targetWarmth(15)).toBeCloseTo(3.6);
    expect(targetWarmth(0)).toBe(5);
    expect(targetWarmth(27.5)).toBeCloseTo(1.7); // halfway between 30 and 25
  });

  it('adds warmth for a layer', () => {
    const items = closet();
    const get = (id: string) => items.find((i) => i.id === id)!;
    const tee = get('top-white-tee');
    const jeans = get('bottom-blue-jeans');
    expect(outfitWarmth(tee, jeans)).toBeCloseTo(1.5);
    expect(outfitWarmth(tee, jeans, get('layer-denim-jacket'))).toBeCloseTo(3.375);
  });
});

describe('colourHarmony', () => {
  it('rewards strong lightness contrast between neutrals ("navy + white: classic contrast")', () => {
    const { ctx, parts } = rig();
    const r = colourHarmony(parts('top-white-tee', 'bottom-navy-chinos', 'shoes-white-sneakers'), ctx);
    expect(r.score).toBeGreaterThanOrEqual(0.85);
    expect(r.reasons.find((x) => x.key === 'reason.colour.contrast')?.params).toEqual({ colourA: 'white', colourB: 'navy' });
  });

  it('likes neutrals plus one accent', () => {
    const { ctx, parts } = rig();
    const r = colourHarmony(parts('top-mustard-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx);
    expect(r.score).toBeGreaterThanOrEqual(0.9);
    expect(keys(r)).toContain('reason.colour.accent');
  });

  it('ranks one accent > complementary pair > clashing pair', () => {
    const items = [
      ...closet(),
      fakeItem('t-rani', 'tshirt', 'rani-pink'),
      fakeItem('b-emerald', 'skirt', 'emerald'),
      fakeItem('b-parrot', 'skirt', 'parrot-green'),
      fakeItem('b-white', 'skirt', 'white'),
    ];
    const { ctx, parts } = rig({ items });
    const s = (b: string) => colourHarmony(parts('t-rani', b, 'shoes-white-sneakers'), ctx).score;
    expect(s('b-white')).toBeGreaterThan(s('b-emerald'));
    expect(s('b-emerald')).toBeGreaterThan(s('b-parrot'));
    expect(keys(colourHarmony(parts('t-rani', 'b-emerald', 'shoes-white-sneakers'), ctx))).toContain('reason.colour.complementary');
  });

  it('allows at most one bold pattern', () => {
    const items = [...closet(), fakeItem('b-stripe', 'chinos', 'navy', { pattern: 'stripe' })];
    const { ctx, parts } = rig({ items });
    const one = colourHarmony(parts('top-check-shirt', 'bottom-navy-chinos', 'shoes-tan-loafers'), ctx);
    const two = colourHarmony(parts('top-check-shirt', 'b-stripe', 'shoes-tan-loafers'), ctx);
    expect(one.score - two.score).toBeGreaterThanOrEqual(0.3);
    expect(keys(one)).toContain('reason.colour.onePattern');
  });

  it('penalises two different colours with almost the same lightness', () => {
    const items = [...closet(), fakeItem('b-taupe', 'chinos', 'taupe')];
    const { ctx, parts } = rig({ items });
    const muddy = colourHarmony(parts('top-grey-graphic', 'b-taupe', 'shoes-white-sneakers'), ctx);
    const crisp = colourHarmony(parts('top-grey-graphic', 'bottom-black-jeans', 'shoes-white-sneakers'), ctx);
    expect(crisp.score).toBeGreaterThan(muddy.score);
  });

  it('gives a bonus and a reason for a colour the user loves', () => {
    const loved = rig({ prefs: { styleGoals: [], neverTogether: [], lovedColours: ['mustard'], avoidedColours: [] } });
    const plain = rig();
    const ids = ['top-mustard-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'] as const;
    const a = colourHarmony(loved.parts(...ids), loved.ctx);
    const b = colourHarmony(plain.parts(...ids), plain.ctx);
    expect(a.score).toBeGreaterThan(b.score);
    expect(keys(a)).toContain('reason.colour.loved');
  });
});

describe('styleCoherence', () => {
  it('scores a coherent casual outfit above a mismatched one', () => {
    const { ctx, parts } = rig();
    const casual = styleCoherence(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx).score;
    const mismatch = styleCoherence(parts('top-white-formal', 'bottom-olive-cargo', 'shoes-gold-mojari'), ctx).score;
    expect(casual).toBeGreaterThan(mismatch);
  });

  it('leans toward the user style goals', () => {
    const ids = ['top-offwhite-kurta', 'bottom-blue-jeans', 'shoes-brown-kolhapuri'] as const;
    const fusion = rig({ prefs: { styleGoals: ['ethnicFusion'], neverTogether: [], lovedColours: [], avoidedColours: [] } });
    const sporty = rig({ prefs: { styleGoals: ['sporty'], neverTogether: [], lovedColours: [], avoidedColours: [] } });
    const a = styleCoherence(fusion.parts(...ids), fusion.ctx);
    const b = styleCoherence(sporty.parts(...ids), sporty.ctx);
    expect(a.score).toBeGreaterThan(b.score);
  });

  it('ignores image embeddings for style: looking alike is not going together', () => {
    const plain = rig({});
    const items = closet().map((i) =>
      i.id === 'top-white-tee' || i.id === 'bottom-blue-jeans' ? { ...i, embedding: [1, 0, 0] } : i,
    );
    const { ctx } = rig({ items });
    const pair = (c: typeof ctx) => c.sim(c.byId.get('top-white-tee')!, c.byId.get('bottom-blue-jeans')!);
    expect(pair(ctx)).toBeCloseTo(pair(plain.ctx));
  });
});

describe('occasionFit', () => {
  it('rewards matching formality', () => {
    const { ctx, parts } = rig({ occasion: 'interview' });
    const formal = occasionFit(parts('top-white-formal', 'bottom-charcoal-trousers', 'shoes-black-formal'), ctx).score;
    const casual = occasionFit(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx).score;
    expect(formal).toBeGreaterThan(0.8);
    expect(formal).toBeGreaterThan(casual + 0.4);
  });

  it('prefers ethnic wear for festivals, with a reason chip', () => {
    const { ctx, parts } = rig({ occasion: 'festival' });
    const kurta = occasionFit(parts('top-rani-kurta', 'bottom-offwhite-churidar', 'shoes-gold-mojari'), ctx);
    const polo = occasionFit(parts('top-navy-polo', 'bottom-beige-chinos', 'shoes-tan-loafers'), ctx);
    expect(kurta.score).toBeGreaterThan(polo.score);
    expect(keys(kurta)).toContain('reason.occasion.ethnic');
  });

  it('marks down statement pieces at an interview', () => {
    const { ctx, parts } = rig({ occasion: 'interview' });
    const plain = occasionFit(parts('top-offwhite-kurta', 'bottom-charcoal-trousers', 'shoes-black-formal'), ctx).score;
    const loud = occasionFit(parts('top-rani-kurta', 'bottom-charcoal-trousers', 'shoes-black-formal'), ctx).score;
    expect(plain).toBeGreaterThan(loud);
  });
});

describe('weatherFit', () => {
  it('prefers light outfits at 34 C and explains it', () => {
    const { ctx, parts } = rig({ weather: weather(34) });
    const light = weatherFit(parts('top-white-tee', 'bottom-beige-chinos', 'shoes-white-sneakers'), ctx);
    const heavy = weatherFit(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers', 'layer-denim-jacket'), ctx);
    expect(light.score).toBeGreaterThan(heavy.score);
    expect(light.reasons[0]).toEqual({ key: 'reason.weather.light', params: { temp: 34 }, strength: 0.65 });
  });

  it('credits the layer when it is cold', () => {
    const { ctx, parts } = rig({ weather: weather(14) });
    const r = weatherFit(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers', 'layer-denim-jacket'), ctx);
    expect(keys(r)).toContain('reason.weather.layer');
  });

  it('mentions rain-safe shoes when rain is likely', () => {
    const { ctx, parts } = rig({ weather: weather(26, 80) });
    expect(keys(weatherFit(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx))).toContain('reason.weather.rain');
  });

  it('is neutral (0.5) without a forecast', () => {
    const { ctx, parts } = rig({ weather: null });
    expect(weatherFit(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx).score).toBe(0.5);
  });
});

describe('trendMatch', () => {
  it('matches kurta + jeans to the indo-western trend', () => {
    const { ctx, parts } = rig();
    const r = trendMatch(parts('top-offwhite-kurta', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx);
    expect(r.score).toBeGreaterThanOrEqual(0.3);
    expect(r.reasons[0]?.params).toEqual({ trend: 'indo-western' });
  });

  it('scores 0 without a trend pack', () => {
    const { ctx, parts } = rig({ trendPack: null });
    expect(trendMatch(parts('top-offwhite-kurta', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx).score).toBe(0);
  });
});

describe('freshness', () => {
  it('favours items not worn in the last 7 days', () => {
    const { ctx, parts } = rig();
    // jeans and sneakers were worn yesterday, the white tee 2 days ago
    const recent = freshness(parts('top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx).score;
    const rested = freshness(parts('top-powder-shirt', 'bottom-beige-chinos', 'shoes-brown-kolhapuri'), ctx).score;
    expect(rested).toBe(1);
    expect(recent).toBeLessThan(0.3);
  });

  it('calls out a forgotten favourite', () => {
    const { ctx, parts } = rig();
    const r = freshness(parts('top-check-shirt', 'bottom-beige-chinos', 'shoes-brown-kolhapuri'), ctx);
    expect(r.reasons[0]).toMatchObject({ key: 'reason.fresh.bringBack', params: { sub: 'shirt', colour: 'maroon', days: 40 } });
  });
});

describe('penalties', () => {
  const core = ['top-white-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'] as const;

  it('penalises the same outfit worn in the last 14 days, not older', () => {
    const recent = rig({ history: [{ itemIds: [...core, 'acc-steel-watch'], date: addDays(TODAY, -3) }] });
    const old = rig({ history: [{ itemIds: [...core], date: addDays(TODAY, -20) }] });
    expect(penalties(recent.parts(...core), recent.ctx).map((p) => p.key)).toContain('penalty.repeat');
    expect(penalties(old.parts(...core), old.ctx)).toEqual([]);
  });

  it('penalises two statement pieces', () => {
    const items = [...closet(), fakeItem('b-print', 'palazzo', 'mustard', { pattern: 'print' })];
    const { ctx, parts } = rig({ items });
    expect(penalties(parts('top-rani-kurta', 'b-print', 'shoes-gold-mojari'), ctx).map((p) => p.key)).toContain('penalty.twoStatements');
  });

  it('penalises a never-together colour pair and avoided colours', () => {
    const { ctx, parts } = rig({
      prefs: { styleGoals: [], neverTogether: [['navy', 'black']], lovedColours: [], avoidedColours: ['mustard'] },
    });
    expect(penalties(parts('top-navy-polo', 'bottom-black-jeans', 'shoes-white-sneakers'), ctx)[0]).toMatchObject({
      key: 'penalty.neverTogether',
      params: { colourA: 'navy', colourB: 'black' },
    });
    expect(penalties(parts('top-mustard-tee', 'bottom-blue-jeans', 'shoes-white-sneakers'), ctx).map((p) => p.key)).toEqual([
      'penalty.avoidedColour',
    ]);
  });
});
