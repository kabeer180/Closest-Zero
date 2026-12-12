import { create } from 'zustand';
import type { OccasionId } from '../types/domain';

interface UiState {
  /** Occasion picked in the planner (per session). */
  occasion: OccasionId | null;
  setOccasion: (o: OccasionId) => void;
  toast: { id: number; text: string } | null;
  showToast: (text: string) => void;
  clearToast: () => void;
}

let toastId = 0;

export const useUi = create<UiState>()((set) => ({
  occasion: null,
  setOccasion: (occasion) => set({ occasion }),
  toast: null,
  showToast: (text) => set({ toast: { id: ++toastId, text } }),
  clearToast: () => set({ toast: null }),
}));

export const toast = (text: string) => useUi.getState().showToast(text);
