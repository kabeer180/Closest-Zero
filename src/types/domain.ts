// The data model from docs/SPEC.md, plus the additions agreed in DECISIONS.md
// (material, thumb, tagConfidence, DayPlan, FeedbackEvent, TasteModel).

/** CIELAB colour: [L 0-100, a, b]. */
export type Lab = readonly [number, number, number];

export type Category = 'top' | 'bottom' | 'dress' | 'ethnicSet' | 'layer' | 'footwear' | 'accessory';
export type Pattern = 'solid' | 'stripe' | 'check' | 'print' | 'embroidery';
export type Fit = 'slim' | 'regular' | 'relaxed' | 'oversized';
export type Material = 'cotton' | 'denim' | 'linen' | 'wool' | 'silk' | 'leather' | 'suede' | 'canvas' | 'synthetic';
export type Season = 'summer' | 'monsoon' | 'winter' | 'spring';
export type ItemStatus = 'clean' | 'worn' | 'laundry';

export interface ItemColour {
  /** Id of a named colour in src/colour/palette.ts, e.g. "rani-pink". */
  name: string;
  lab: Lab;
  /** Share of the garment's pixels, 0-1. */
  share: number;
}

/**
 * A clothing item. Photos are not stored on this row: they live in the
 * `images` table (keys `<id>:photo`, `<id>:cutout`, `<id>:thumb`) so that
 * listing 150 items never loads 150 photos into memory.
 */
export interface Item {
  id: string;
  category: Category;
  /** Id from src/data/catalog.ts, e.g. "kurta", "chinos". */
  subcategory: string;
  colours: ItemColour[];
  pattern: Pattern;
  /** 1 (very light) to 5 (very warm). */
  warmth: number;
  /** 1 (lounge/sport) to 5 (formal). */
  formality: number;
  fit: Fit;
  material?: Material;
  seasons: Season[];
  tags: string[];
  /** Optional image embedding from an on-device model (phase 1 runs without it). */
  embedding?: number[];
  status: ItemStatus;
  wearCount: number;
  /** Local date YYYY-MM-DD. */
  lastWorn?: string;
  price?: number;
  addedAt: number;
  /** 0-1 confidence of automatic detection, per field. */
  tagConfidence?: Partial<Record<'cutout' | 'colours' | 'category', number>>;
  /** Optional user label, e.g. "Diwali kurta". */
  label?: string;
}

export type OccasionId =
  | 'college'
  | 'office'
  | 'interview'
  | 'date'
  | 'party'
  | 'festival'
  | 'wedding'
  | 'weekend';

export type StyleGoal = 'minimal' | 'streetwear' | 'smartCasual' | 'ethnicFusion' | 'classic' | 'sporty';

export interface Reason {
  /** i18n key, e.g. "reason.colour.contrast". */
  key: string;
  /** Values for the template. Keys starting with "colour", "sub", "occasion",
   * "trend" or "style" are translated when rendered. */
  params: Record<string, string | number>;
}

export interface WeatherSnapshot {
  /** The day this forecast describes, YYYY-MM-DD. */
  date: string;
  /** Mean "feels like" temperature between 9 am and 6 pm, in Celsius. */
  feelsLikeC: number;
  minC: number;
  maxC: number;
  /** Highest chance of rain that day, 0-100. */
  rainProb: number;
  weatherCode: number;
  fetchedAt: number;
}

export type OutfitSource = 'engine' | 'user' | 'remix';

export interface Outfit {
  id: string;
  itemIds: string[];
  /** 0-1. */
  score: number;
  reasons: Reason[];
  occasion: OccasionId;
  weatherSnapshot?: WeatherSnapshot;
  source: OutfitSource;
  rating: -1 | 0 | 1;
  /** Dates (YYYY-MM-DD) this outfit was worn. */
  wornOn: string[];
  createdAt: number;
  saved?: boolean;
}

export interface City {
  name: string;
  state: string;
  lat: number;
  lon: number;
}

export interface Preferences {
  styleGoals: StyleGoal[];
  /** Colour id pairs that must never appear together. */
  neverTogether: [string, string][];
  usualOccasions: OccasionId[];
  city: City | null;
  lovedColours: string[];
  avoidedColours: string[];
  /** Local time "HH:MM" for the daily planning reminder. */
  reminderTime: string;
  onboardedAt?: number;
}

export interface DayPlan {
  /** YYYY-MM-DD */
  date: string;
  outfitId: string;
  occasion: OccasionId;
  lockedAt: number;
}

export type FeedbackKind = 'like' | 'dislike' | 'wore' | 'swapOut' | 'swapIn';

export interface FeedbackEvent {
  id?: number;
  at: number;
  kind: FeedbackKind;
  itemIds: string[];
  occasion: OccasionId;
  /** Engine features of the outfit at the time, so the model can be retrained. */
  features: number[];
}

/** Logistic-regression weights for the personalTaste score. */
export interface TasteModel {
  version: 1;
  bias: number;
  weights: number[];
  /** Learned like/dislike per item, so a swap teaches "less of this shirt". */
  itemBias: Record<string, number>;
  updates: number;
}

export interface Trend {
  id: string;
  name: { en: string; hi: string };
  /** Each palette is a list of colour ids. */
  palettes: string[][];
  /** Subcategory ids. */
  keyPieces: string[];
  silhouettes: Fit[];
  /** Subcategory pairs that are on-trend together. */
  pairings: [string, string][];
  /** Subcategory or colour ids that are out this month. */
  avoid: string[];
  /** 0-1 importance. */
  weight: number;
}

export interface TrendPack {
  version: number;
  /** YYYY-MM */
  month: string;
  region: string;
  trends: Trend[];
}

/** Phase 2. Declared now so backups and the delete button already cover it. */
export interface MeModel {
  id: 'me';
  heightCm?: number;
  poseLandmarks?: number[][];
  proportions?: { shoulderToHip: number; torsoToLeg: number };
  fitPreferences: Partial<Record<Category, Fit>>;
  /** Chosen by the user. Never inferred from skin (C6). */
  colourPreferences: string[];
  consentAt: number;
}
