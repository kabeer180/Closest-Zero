import type { OccasionId, StyleGoal } from '../types/domain';
import type { StyleVector } from './catalog';

export interface Occasion {
  id: OccasionId;
  /** Target formality 1-5. Items must be within 1 step of it. */
  formality: number;
  /** 0-1: how much ethnic wear is preferred. */
  ethnic: number;
  /** Whether sporty pieces (joggers, sports shoes) are fine. */
  sportyOk: boolean;
  /** Whether loud prints, embroidery and very vivid colours are fine. */
  statementOk: boolean;
  emoji: string;
}

export const OCCASIONS: Occasion[] = [
  { id: 'college', formality: 2, ethnic: 0.1, sportyOk: true, statementOk: true, emoji: '🎒' },
  { id: 'office', formality: 3, ethnic: 0.15, sportyOk: false, statementOk: true, emoji: '💼' },
  { id: 'interview', formality: 4, ethnic: 0, sportyOk: false, statementOk: false, emoji: '🤝' },
  { id: 'date', formality: 3, ethnic: 0.1, sportyOk: false, statementOk: true, emoji: '☕' },
  { id: 'party', formality: 3, ethnic: 0.1, sportyOk: false, statementOk: true, emoji: '🎉' },
  { id: 'festival', formality: 3, ethnic: 0.7, sportyOk: false, statementOk: true, emoji: '🪔' },
  { id: 'wedding', formality: 4, ethnic: 0.9, sportyOk: false, statementOk: true, emoji: '💐' },
  { id: 'weekend', formality: 1.5, ethnic: 0, sportyOk: true, statementOk: true, emoji: '🌤️' },
];

const BY_ID = new Map(OCCASIONS.map((o) => [o.id, o]));
export function occasionById(id: OccasionId): Occasion {
  return BY_ID.get(id) ?? OCCASIONS[0]!;
}

// style: [formal, ethnic, sporty, minimal, street, festive, relaxed, classic]
export const STYLE_GOALS: { id: StyleGoal; vector: StyleVector }[] = [
  { id: 'minimal', vector: [0.4, 0, 0, 1, 0, 0, 0.3, 0.6] },
  { id: 'streetwear', vector: [0, 0, 0.4, 0.2, 1, 0, 0.7, 0] },
  { id: 'smartCasual', vector: [0.6, 0, 0, 0.7, 0.2, 0, 0.3, 0.8] },
  { id: 'ethnicFusion', vector: [0.3, 1, 0, 0.3, 0.3, 0.6, 0.4, 0.3] },
  { id: 'classic', vector: [0.7, 0, 0, 0.6, 0, 0, 0.1, 1] },
  { id: 'sporty', vector: [0, 0, 1, 0.3, 0.4, 0, 0.8, 0] },
];
