import { buildContext, makeParts, type EngineContext } from './context';
import type { DerivedItem } from './derive';
import { itemBlocked, layerAllowed, pairAllowed } from './filters';
import { selectDiverse } from './mmr';
import { finalise, scoreParts, type RawScore } from './score';
import type { EngineInput, EngineResult, EngineStats, OutfitSlots, ScoredOutfit, Slot } from './types';
import { LAYER_OPTIONAL_FROM, LAYER_REQUIRED_BELOW_C, WARMTH_TOLERANCE, outfitWarmth } from './weather';

/** Above this many base outfits, switch from scoring everything to beam search. */
export const EXHAUSTIVE_LIMIT = 20_000;
/** Beam width: how many top + bottom pairs survive the first stage. */
const BEAM_PAIRS = 80;
/** How many of the best base outfits get a layer and accessory tried on. */
const ENRICH_TOP = 60;

interface Pools {
  tops: DerivedItem[];
  bottoms: DerivedItem[];
  onePieces: DerivedItem[];
  footwear: DerivedItem[];
  layers: DerivedItem[];
  accessories: DerivedItem[];
}

function buildPools(ctx: EngineContext): Pools {
  const pools: Pools = { tops: [], bottoms: [], onePieces: [], footwear: [], layers: [], accessories: [] };
  for (const d of ctx.derived) {
    if (itemBlocked(d, ctx.filter)) continue; // hard filters
    switch (d.item.category) {
      case 'top':
        pools.tops.push(d);
        break;
      case 'bottom':
        pools.bottoms.push(d);
        break;
      case 'dress':
      case 'ethnicSet':
        pools.onePieces.push(d);
        break;
      case 'footwear':
        pools.footwear.push(d);
        break;
      case 'layer':
        pools.layers.push(d);
        break;
      case 'accessory':
        pools.accessories.push(d);
        break;
    }
  }
  return pools;
}

function warmthOk(ctx: EngineContext, upper: DerivedItem, bottom?: DerivedItem, layer?: DerivedItem): boolean {
  const target = ctx.filter.target;
  if (target === null) return true;
  return Math.abs(outfitWarmth(upper.item, bottom?.item, layer?.item) - target) <= WARMTH_TOLERANCE;
}

const byScore = (a: RawScore, b: RawScore) =>
  b.score - a.score || a.parts.all.map((d) => d.item.id).join().localeCompare(b.parts.all.map((d) => d.item.id).join());

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

interface SearchOptions {
  /** Put this layer in every outfit (used when the anchor item is a layer). */
  forceLayer?: DerivedItem;
  /** Put this accessory in every outfit (used when the anchor item is an accessory). */
  forceAccessory?: DerivedItem;
}

interface SearchOutput {
  /** Best first, after stage 2. */
  scored: RawScore[];
  /** Every complete outfit scored in stage 1, before optional extras were tried. */
  stage1: RawScore[];
  mode: 'exhaustive' | 'beam';
  combinations: number;
  evaluated: number;
  emptyReason?: EngineResult['emptyReason'];
}

/**
 * Stage 1: score every base outfit (top + bottom + shoes, or one-piece +
 *   shoes; plus a layer when it's cold). Above 20,000 base outfits, beam
 *   search keeps only the 80 best top + bottom pairs before adding shoes.
 * Stage 2: for the 60 best, try adding an optional layer and accessory, and
 *   keep them only if they raise the score.
 */
function search(ctx: EngineContext, pools: Pools, opts: SearchOptions = {}): SearchOutput {
  const empty = (emptyReason: SearchOutput['emptyReason']): SearchOutput => ({
    scored: [],
    stage1: [],
    mode: 'exhaustive',
    combinations: 0,
    evaluated: 0,
    emptyReason,
  });
  if (pools.tops.length + pools.onePieces.length === 0) return empty('noUpper');
  if (pools.footwear.length === 0) return empty('noFootwear');
  if (pools.bottoms.length === 0 && pools.onePieces.length === 0) return empty('noBottom');

  const feels = ctx.filter.feelsLikeC;
  const layerRequired = !opts.forceLayer && feels !== null && feels < LAYER_REQUIRED_BELOW_C && pools.layers.length > 0;
  const layerChoices: (DerivedItem | undefined)[] = opts.forceLayer ? [opts.forceLayer] : layerRequired ? pools.layers : [undefined];
  const accessory = opts.forceAccessory;
  const combinations =
    (pools.tops.length * pools.bottoms.length + pools.onePieces.length) * pools.footwear.length * layerChoices.length;
  const mode = combinations <= EXHAUSTIVE_LIMIT ? 'exhaustive' : 'beam';

  let evaluated = 0;
  let pairs: [DerivedItem, DerivedItem | undefined][] = [];
  for (const t of pools.tops) for (const b of pools.bottoms) if (pairAllowed(t, b)) pairs.push([t, b]);
  for (const o of pools.onePieces) pairs.push([o, undefined]);

  if (mode === 'beam') {
    // Stage 1a: rank pairs on their own (no shoes, no layer), keep the best.
    const ranked = pairs.map((pair) => {
      evaluated++;
      return { pair, score: scoreParts(makeParts(pair[0], pair[1]), ctx).score };
    });
    ranked.sort((a, b) => b.score - a.score);
    pairs = ranked.slice(0, BEAM_PAIRS).map((r) => r.pair);
  }

  // Stage 1b: complete outfits.
  const scored: RawScore[] = [];
  for (const [u, b] of pairs) {
    for (const f of pools.footwear) {
      let best: RawScore | null = null;
      for (const l of layerChoices) {
        if (l && !layerAllowed(u, l)) continue;
        if (!warmthOk(ctx, u, b, l)) continue;
        const raw = scoreParts(makeParts(u, b, f, l, accessory), ctx);
        evaluated++;
        if (mode === 'exhaustive') scored.push(raw);
        else if (!best || raw.score > best.score) best = raw;
      }
      if (best) scored.push(best);
    }
  }
  if (scored.length === 0) return { ...empty('noValid'), mode, combinations, evaluated };
  scored.sort(byScore);
  const stage1 = scored.slice();

  // Stage 2: optional layer and accessory for the leaders.
  const target = ctx.filter.target;
  const tryLayer = !opts.forceLayer && !layerRequired && target !== null && target >= LAYER_OPTIONAL_FROM;
  for (let i = 0; i < Math.min(ENRICH_TOP, scored.length); i++) {
    let best = scored[i]!;
    const p = best.parts;
    if (tryLayer && !p.layer) {
      for (const l of pools.layers) {
        if (!layerAllowed(p.upper, l)) continue;
        if (!warmthOk(ctx, p.upper, p.bottom, l)) continue;
        const raw = scoreParts(makeParts(p.upper, p.bottom, p.footwear, l, accessory), ctx);
        evaluated++;
        if (raw.score > best.score) best = raw;
      }
    }
    if (!accessory) {
      for (const a of pools.accessories) {
        const bp = best.parts;
        const raw = scoreParts(makeParts(bp.upper, bp.bottom, bp.footwear, bp.layer, a), ctx);
        evaluated++;
        if (raw.score > best.score) best = raw;
      }
    }
    scored[i] = best;
  }
  scored.sort(byScore);
  return { scored, stage1, mode, combinations, evaluated };
}

/**
 * Suggest the best `count` diverse outfits: search (see above), then
 * Maximal Marginal Relevance picks a varied top 5.
 */
export function suggestOutfits(input: EngineInput, count = 5): EngineResult {
  const t0 = now();
  const ctx = buildContext(input);
  const res = search(ctx, buildPools(ctx));
  const stats = { mode: res.mode, combinations: res.combinations, evaluated: res.evaluated, ms: Math.round((now() - t0) * 10) / 10 };
  if (res.emptyReason) return { outfits: [], stats, emptyReason: res.emptyReason };
  // MMR picks in "most useful next" order; show them best-first.
  const outfits = selectDiverse(res.scored, count)
    .sort(byScore)
    .map((r) => finalise(r, ctx));
  return { outfits, stats };
}

/** An outfit scoring this much or more counts as a good one ("unlocks N outfits"). */
export const GOOD_SCORE = 0.7;

export interface AnchorResult {
  /** The best varied outfits that include the anchor item. */
  outfits: ScoredOutfit[];
  /** Complete outfits with the anchor that pass every rule. */
  valid: number;
  /** How many of those score GOOD_SCORE or more. */
  good: number;
  /** Other items that appear in at least one good outfit with the anchor. */
  goesWith: string[];
  /** False when the closet was big enough for beam search: counts are then a floor. */
  exact: boolean;
  /** i18n key: why the anchor itself doesn't suit this occasion (e.g. too casual). */
  blocked?: string;
  emptyReason?: EngineResult['emptyReason'];
  stats: EngineStats;
}

/**
 * Outfits built around one item ("anchor remix", and "will it go?" for a
 * piece you don't own yet). Every outfit contains the anchor; everything
 * else comes from the closet.
 *
 * Laundry status is ignored: this is for ideas and shopping decisions, not
 * tomorrow, so a shirt in the wash still counts as something you own.
 * Weather is whatever the input says (null = any weather).
 */
export function outfitsWith(input: EngineInput, anchorId: string, count = 5): AnchorResult {
  const t0 = now();
  const ctx = buildContext({ ...input, items: input.items.map((i) => (i.status === 'clean' ? i : { ...i, status: 'clean' as const })) });
  const result = (extra: Partial<AnchorResult>, mode: 'exhaustive' | 'beam' = 'exhaustive', combinations = 0, evaluated = 0): AnchorResult => ({
    outfits: [],
    valid: 0,
    good: 0,
    goesWith: [],
    exact: mode === 'exhaustive',
    stats: { mode, combinations, evaluated, ms: Math.round((now() - t0) * 10) / 10 },
    ...extra,
  });

  const anchor = ctx.byId.get(anchorId);
  if (!anchor) return result({ emptyReason: 'noValid' });
  const blocked = itemBlocked(anchor, ctx.filter);
  if (blocked) return result({ blocked });

  const pools = buildPools(ctx);
  const opts: SearchOptions = {};
  switch (anchor.item.category) {
    case 'top':
      pools.tops = [anchor];
      pools.onePieces = [];
      break;
    case 'bottom':
      pools.bottoms = [anchor];
      pools.onePieces = [];
      break;
    case 'dress':
    case 'ethnicSet':
      pools.onePieces = [anchor];
      pools.tops = [];
      pools.bottoms = [];
      break;
    case 'footwear':
      pools.footwear = [anchor];
      break;
    case 'layer':
      opts.forceLayer = anchor;
      break;
    case 'accessory':
      opts.forceAccessory = anchor;
      break;
  }

  const res = search(ctx, pools, opts);
  if (res.emptyReason) return result({ emptyReason: res.emptyReason }, res.mode, res.combinations, res.evaluated);

  // Outfits are counted from stage 1, where each base outfit was scored once.
  // "Goes with" also includes layers and accessories that stage 2 added to a
  // good outfit, so every item shown in a suggestion is counted.
  const goodOnes = res.stage1.filter((r) => r.score >= GOOD_SCORE);
  const goesWith = new Set<string>();
  for (const r of [...goodOnes, ...res.scored.filter((x) => x.score >= GOOD_SCORE)])
    for (const d of r.parts.all) if (d.item.id !== anchorId) goesWith.add(d.item.id);

  const outfits = selectDiverse(res.scored, count)
    .sort(byScore)
    .map((r) => finalise(r, ctx));
  return result(
    { outfits, valid: res.stage1.length, good: goodOnes.length, goesWith: [...goesWith].sort() },
    res.mode,
    res.combinations,
    res.evaluated,
  );
}

export interface BuilderWarning {
  key: string;
  itemId?: string;
}

export interface BuilderResult {
  scored: ScoredOutfit | null;
  /** Structural problems: the outfit is incomplete or has two of something. */
  problems: string[];
  /** Hard-filter rules this outfit breaks (still shown, but flagged). */
  warnings: BuilderWarning[];
}

/** Score a hand-built outfit live, for the outfit builder. */
export function scoreOutfit(input: EngineInput, itemIds: string[]): BuilderResult {
  const ctx = buildContext(input);
  const ds = itemIds.map((id) => ctx.byId.get(id)).filter((d): d is DerivedItem => !!d);
  const of = (...cats: string[]) => ds.filter((d) => cats.includes(d.item.category));
  const uppers = of('top', 'dress', 'ethnicSet');
  const bottoms = of('bottom');
  const footwear = of('footwear');
  const layers = of('layer');
  const accessories = of('accessory');

  const problems: string[] = [];
  const upper = uppers[0];
  if (!upper) problems.push('problem.needTop');
  if ([uppers, bottoms, footwear, layers, accessories].some((g) => g.length > 1)) problems.push('problem.oneEach');
  if (upper?.item.category === 'top' && bottoms.length === 0) problems.push('problem.needBottom');
  if (upper && upper.item.category !== 'top' && bottoms.length > 0) problems.push('problem.onePieceNoBottom');
  if (upper?.item.category === 'top' && bottoms[0] && !pairAllowed(upper, bottoms[0])) problems.push('problem.ethnicBottom');
  if (upper && layers[0] && !layerAllowed(upper, layers[0])) problems.push('problem.layerMismatch');
  if (footwear.length === 0) problems.push('problem.needFootwear');

  const warnings: BuilderWarning[] = [];
  for (const d of ds) {
    const key = itemBlocked(d, ctx.filter);
    if (key) warnings.push({ key, itemId: d.item.id });
  }
  if (!upper) return { scored: null, problems, warnings };

  const bottom = upper.item.category === 'top' ? bottoms[0] : undefined;
  if (!warmthOk(ctx, upper, bottom, layers[0])) {
    const ow = outfitWarmth(upper.item, bottom?.item, layers[0]?.item);
    warnings.push({ key: ow > (ctx.filter.target ?? 0) ? 'filter.outfitTooWarm' : 'filter.outfitTooCold' });
  }
  const raw = scoreParts(makeParts(upper, bottom, footwear[0], layers[0], accessories[0]), ctx);
  return { scored: finalise(raw, ctx), problems, warnings };
}

/**
 * "Swap one item": keep the rest of the outfit and rank every allowed
 * alternative for one slot (e.g. different shoes).
 */
export function rankSwaps(input: EngineInput, slots: OutfitSlots, slot: Slot, limit = 8): ScoredOutfit[] {
  const ctx = buildContext(input);
  const pools = buildPools(ctx);
  const get = (id?: string) => (id ? ctx.byId.get(id) : undefined);
  const cur = {
    upper: get(slots.upper),
    bottom: get(slots.bottom),
    footwear: get(slots.footwear),
    layer: get(slots.layer),
    accessory: get(slots.accessory),
  };
  if (!cur.upper) return [];

  const isOnePiece = cur.upper.item.category !== 'top';
  const pool: DerivedItem[] =
    slot === 'upper'
      ? isOnePiece
        ? pools.onePieces
        : pools.tops
      : slot === 'bottom'
        ? pools.bottoms
        : slot === 'footwear'
          ? pools.footwear
          : slot === 'layer'
            ? pools.layers
            : pools.accessories;

  const results: RawScore[] = [];
  for (const c of pool) {
    if (c.item.id === slots[slot]) continue;
    const next = { ...cur, [slot]: c };
    if (next.bottom && next.upper!.item.category === 'top' && !pairAllowed(next.upper!, next.bottom)) continue;
    if (next.layer && !layerAllowed(next.upper!, next.layer)) continue;
    if (!warmthOk(ctx, next.upper!, next.bottom, next.layer)) continue;
    results.push(scoreParts(makeParts(next.upper!, next.bottom, next.footwear, next.layer, next.accessory), ctx));
  }
  results.sort(byScore);
  return results.slice(0, limit).map((r) => finalise(r, ctx));
}
