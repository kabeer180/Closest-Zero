import type { Item, OccasionId, Preferences, Reason, TasteModel, TrendPack, WeatherSnapshot } from '../types/domain';

export type Component =
  | 'colourHarmony'
  | 'styleCoherence'
  | 'occasionFit'
  | 'weatherFit'
  | 'trendMatch'
  | 'personalTaste'
  | 'freshness';

/** The score formula from the brief. The weights add up to 1. */
export const WEIGHTS: Record<Component, number> = {
  colourHarmony: 0.3,
  styleCoherence: 0.2,
  occasionFit: 0.15,
  weatherFit: 0.1,
  trendMatch: 0.1,
  personalTaste: 0.1,
  freshness: 0.05,
};

export const COMPONENTS = Object.keys(WEIGHTS) as Component[];

/** A record of what was worn on a day, for the "same outfit in 14 days" penalty. */
export interface WornRecord {
  itemIds: string[];
  date: string;
}

export interface EngineInput {
  items: Item[];
  prefs: Pick<Preferences, 'styleGoals' | 'neverTogether' | 'lovedColours' | 'avoidedColours'>;
  occasion: OccasionId;
  weather: WeatherSnapshot | null;
  trendPack: TrendPack | null;
  taste: TasteModel;
  history: WornRecord[];
  /** The day being dressed for, YYYY-MM-DD. */
  today: string;
}

export type Slot = 'upper' | 'bottom' | 'footwear' | 'layer' | 'accessory';

/** Item ids by slot. `upper` is a top, dress or ethnic set. */
export interface OutfitSlots {
  upper: string;
  bottom?: string;
  footwear?: string;
  layer?: string;
  accessory?: string;
}

export interface ReasonCandidate extends Reason {
  /** How strongly this reason applies, 0-1. Used to pick the best 2-3. */
  strength: number;
}

export interface RuleResult {
  score: number;
  reasons: ReasonCandidate[];
}

export interface PenaltyHit {
  key: string;
  amount: number;
  params: Record<string, string | number>;
}

export interface ScoredOutfit {
  slots: OutfitSlots;
  itemIds: string[];
  /** Final score 0-1 after penalties. */
  score: number;
  breakdown: Record<Component, number>;
  penalties: PenaltyHit[];
  reasons: Reason[];
  /** Feature vector used by personalTaste; stored with feedback for learning. */
  features: number[];
}

export interface EngineStats {
  mode: 'exhaustive' | 'beam';
  /** Base outfits (top + bottom + shoes or one-piece + shoes) in the search space. */
  combinations: number;
  evaluated: number;
  ms: number;
}

export interface EngineResult {
  outfits: ScoredOutfit[];
  stats: EngineStats;
  /** Why the engine could not find outfits, if it couldn't. */
  emptyReason?: 'noUpper' | 'noBottom' | 'noFootwear' | 'noValid';
}
