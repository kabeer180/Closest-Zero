import type { FeedbackKind, TasteModel } from '../types/domain';
import type { OutfitParts } from './context';
import type { ReasonCandidate, RuleResult } from './types';
import { clamp01, mean, sigmoid } from './util';

/**
 * personalTaste: a small logistic regression that runs on the phone.
 *
 *   p(like) = sigmoid(bias + w . (x - 0.5) + mean(itemBias of the outfit's items))
 *
 * All weights start at 0, so every outfit starts at exactly 0.5 (neutral).
 * Features are centred on 0.5 so a feature can push the score either way.
 * The per-item bias lets "swap this shirt out" teach the model about that
 * shirt specifically.
 */

export const FEATURE_NAMES = [
  'colourHarmony',
  'styleCoherence',
  'formality',
  'hasLayer',
  'hasBoldPattern',
  'ethnic',
  'neutralShare',
  'warmShare',
  'coolShare',
  'lightness',
  'contrast',
  'hasAccessory',
] as const;

export const FEATURE_COUNT = FEATURE_NAMES.length;

export function emptyTaste(): TasteModel {
  return { version: 1, bias: 0, weights: new Array(FEATURE_COUNT).fill(0), itemBias: {}, updates: 0 };
}

export function outfitFeatures(p: OutfitParts, harmony: number, coherence: number): number[] {
  const vis = p.visible;
  const n = vis.length;
  return [
    harmony,
    coherence,
    (mean(vis.map((d) => d.item.formality)) - 1) / 4,
    p.layer ? 1 : 0,
    p.clothing.some((d) => d.bold) ? 1 : 0,
    Math.max(...p.clothing.map((d) => d.ethnic)),
    vis.filter((d) => d.neutral).length / n,
    vis.filter((d) => d.warm).length / n,
    vis.filter((d) => d.cool).length / n,
    mean(vis.map((d) => d.lch.L)) / 100,
    p.bottom ? Math.abs(p.upper.lch.L - p.bottom.lch.L) / 100 : 0,
    p.accessory ? 1 : 0,
  ];
}

export function predictTaste(model: TasteModel, features: number[], itemIds: string[]): number {
  let z = model.bias;
  for (let i = 0; i < FEATURE_COUNT; i++) z += (model.weights[i] ?? 0) * ((features[i] ?? 0.5) - 0.5);
  z += mean(itemIds.map((id) => model.itemBias[id] ?? 0));
  return sigmoid(z);
}

/** How each kind of feedback is used as a training label. */
export const FEEDBACK_LABEL: Record<FeedbackKind, { label: 0 | 1; weight: number }> = {
  like: { label: 1, weight: 1 },
  dislike: { label: 0, weight: 1 },
  wore: { label: 1, weight: 1.5 }, // actually wearing it is the strongest signal
  swapIn: { label: 1, weight: 0.6 },
  swapOut: { label: 0, weight: 0.6 },
};

const LEARNING_RATE = 0.5;
const L2 = 0.002;
const ITEM_BIAS_LIMIT = 3;

/** One step of stochastic gradient descent. Returns a new model (no mutation). */
export function updateTaste(model: TasteModel, features: number[], itemIds: string[], kind: FeedbackKind): TasteModel {
  const { label, weight } = FEEDBACK_LABEL[kind];
  const p = predictTaste(model, features, itemIds);
  const g = (label - p) * weight; // gradient of the log-likelihood
  const weights = model.weights.map(
    (w, i) => w + LEARNING_RATE * (g * ((features[i] ?? 0.5) - 0.5) - L2 * w),
  );
  const itemBias = { ...model.itemBias };
  const share = itemIds.length ? 1 / itemIds.length : 0;
  for (const id of itemIds) {
    const v = (itemBias[id] ?? 0) + LEARNING_RATE * g * share * 2;
    itemBias[id] = Math.max(-ITEM_BIAS_LIMIT, Math.min(ITEM_BIAS_LIMIT, v));
  }
  return { version: 1, bias: model.bias + LEARNING_RATE * 0.5 * g, weights, itemBias, updates: model.updates + 1 };
}

export function personalTaste(model: TasteModel, features: number[], itemIds: string[]): RuleResult {
  const score = clamp01(predictTaste(model, features, itemIds));
  const reasons: ReasonCandidate[] = [];
  if (model.updates >= 3 && score >= 0.62) {
    reasons.push({ key: 'reason.taste.like', params: {}, strength: 0.3 + (score - 0.5) });
  }
  return { score, reasons };
}
