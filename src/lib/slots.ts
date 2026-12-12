import type { Category, Item } from '../types/domain';
import type { OutfitSlots, Slot } from '../engine/types';

export function slotOfCategory(c: Category): Slot {
  if (c === 'top' || c === 'dress' || c === 'ethnicSet') return 'upper';
  if (c === 'bottom') return 'bottom';
  if (c === 'footwear') return 'footwear';
  if (c === 'layer') return 'layer';
  return 'accessory';
}

/** Rebuild slots from a saved outfit's item ids (items deleted since are skipped). */
export function slotsFromIds(ids: string[], items: Map<string, Item>): OutfitSlots | null {
  const slots: Partial<OutfitSlots> = {};
  for (const id of ids) {
    const it = items.get(id);
    if (it) slots[slotOfCategory(it.category)] = id;
  }
  return slots.upper ? (slots as OutfitSlots) : null;
}
