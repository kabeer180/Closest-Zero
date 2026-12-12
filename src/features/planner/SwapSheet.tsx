import { useEffect, useState } from 'react';
import { Sheet, Button, Chip, ScoreRing } from '../../components/ui';
import { ItemImage } from '../../components/ItemImage';
import { useT, type MessageKey } from '../../i18n';
import { engine } from '../../engine/client';
import type { EngineInput, ScoredOutfit, Slot } from '../../engine/types';
import type { Item } from '../../types/domain';

const SLOTS: Slot[] = ['upper', 'bottom', 'footwear', 'layer', 'accessory'];

/** Keep the rest of the outfit and pick a different item for one slot. */
export function SwapSheet({
  outfit,
  input,
  items,
  onClose,
  onUse,
}: {
  outfit: ScoredOutfit | null;
  input: EngineInput | null;
  items: Map<string, Item>;
  onClose: () => void;
  onUse: (next: ScoredOutfit) => void;
}) {
  const { t, reason, item: name } = useT();
  const [slot, setSlot] = useState<Slot>('footwear');
  const [options, setOptions] = useState<ScoredOutfit[] | null>(null);
  const onePiece = outfit ? items.get(outfit.slots.upper)?.category !== 'top' : false;
  const slots = SLOTS.filter((s) => !(s === 'bottom' && onePiece));

  useEffect(() => {
    if (!outfit || !input) return;
    let alive = true;
    setOptions(null);
    engine.swaps(input, outfit.slots, slot).then((r) => alive && setOptions(r));
    return () => {
      alive = false;
    };
  }, [outfit, input, slot]);

  return (
    <Sheet open={!!outfit} onClose={onClose} title={t('swap.title')}>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {slots.map((s) => (
          <Chip key={s} selected={slot === s} onClick={() => setSlot(s)}>
            {t(`swap.slot.${s}` as MessageKey)}
          </Chip>
        ))}
      </div>
      {options === null ? (
        <p className="py-6 text-center text-stone-600">{t('common.loading')}</p>
      ) : options.length === 0 ? (
        <p className="py-6 text-center text-stone-600 dark:text-stone-400">{t('swap.none')}</p>
      ) : (
        <ul className="space-y-2">
          {options.map((o) => {
            const it = items.get(o.slots[slot] ?? '');
            if (!it) return null;
            return (
              <li key={it.id} className="flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-stone-200 dark:bg-stone-950 dark:ring-stone-800">
                <ItemImage item={it} className="size-16 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{name(it)}</p>
                  <p className="line-clamp-2 text-sm text-stone-600 dark:text-stone-400">{o.reasons.map(reason).join(' · ')}</p>
                </div>
                <ScoreRing score={o.score} size={40} />
                <Button variant="secondary" onClick={() => onUse(o)} aria-label={`${t('swap.use')}: ${name(it)}`}>
                  {t('swap.use')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
