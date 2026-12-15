import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useItemMap, useItems, usePrefs } from '../../hooks/data';
import { saveOutfit } from '../../db/repo';
import { useT, type MessageKey } from '../../i18n';
import { toast } from '../../store/ui';
import { newId, todayISO } from '../../lib/dates';
import { buildEngineInput } from '../../services/engineInput';
import { engine } from '../../engine/client';
import type { AnchorResult } from '../../engine/search';
import { distinctFirst } from '../../engine/distinct';
import type { ScoredOutfit } from '../../engine/types';
import { occasionById } from '../../data/occasions';
import type { Item, OccasionId } from '../../types/domain';
import { OutfitCard } from '../../components/OutfitCard';
import { ItemImage } from '../../components/ItemImage';
import { Button, PageHeader } from '../../components/ui';

/** The five situations from the brief: one look for each. */
export const REMIX_OCCASIONS: OccasionId[] = ['college', 'date', 'festival', 'interview', 'weekend'];

/** Why an anchor can't be worn somewhere, in words: too dressy or too casual. */
export function blockedKey(blocked: string, item: Item, occasion: OccasionId): MessageKey {
  if (blocked === 'filter.formality') return item.formality > occasionById(occasion).formality ? 'remix.tooFormal' : 'remix.tooCasual';
  return blocked as MessageKey;
}

/**
 * Anchor remix: pick one item, get a look built around it for college, a
 * date, a festival, an interview and the weekend. Weather and laundry are
 * ignored, because these are ideas, not tomorrow's plan.
 */
export function Remix({ id }: { id: string }) {
  const { t, item: name } = useT();
  const [, navigate] = useLocation();
  const items = useItems();
  const itemMap = useItemMap(items);
  const prefs = usePrefs();
  const anchor = itemMap.get(id);
  const [results, setResults] = useState<Partial<Record<OccasionId, AnchorResult>>>({});
  const [shown, setShown] = useState<Partial<Record<OccasionId, number>>>({});

  useEffect(() => {
    if (!anchor || !prefs) return;
    let alive = true;
    (async () => {
      const next: Partial<Record<OccasionId, AnchorResult>> = {};
      for (const occ of REMIX_OCCASIONS) {
        next[occ] = await engine.around(await buildEngineInput(occ, todayISO(), null), anchor.id, 5);
        if (!alive) return;
      }
      setResults(next);
      // Start each occasion on a look not already shown above it.
      const starts = distinctFirst(REMIX_OCCASIONS.map((occ) => next[occ]?.outfits ?? []));
      setShown(Object.fromEntries(REMIX_OCCASIONS.map((occ, k) => [occ, starts[k] ?? 0])));
    })();
    return () => {
      alive = false;
    };
    // Re-run when the closet changes, not on every render of the item object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor?.id, items?.length, prefs?.styleGoals.join()]);

  if (!items || !prefs) return <PageHeader title={t('remix.title')} />;
  if (!anchor)
    return (
      <>
        <PageHeader title={t('remix.title')} back={() => navigate('/closet')} />
        <p className="px-4 text-stone-600 dark:text-stone-400">{t('remix.missing')}</p>
      </>
    );

  const save = async (o: ScoredOutfit, occasion: OccasionId) => {
    await saveOutfit({
      id: newId('o'),
      itemIds: o.itemIds,
      score: o.score,
      reasons: o.reasons,
      occasion,
      source: 'remix',
      rating: 0,
      wornOn: [],
      createdAt: Date.now(),
      saved: true,
    });
    toast(t('remix.saved'));
  };

  return (
    <>
      <PageHeader title={t('remix.title')} subtitle={t('remix.subtitle', { item: name(anchor) })} back={() => navigate('/closet')} />
      <div className="flex items-center gap-3 px-4 pb-2">
        <ItemImage item={anchor} className="size-16 rounded-xl bg-stone-100 p-1 dark:bg-stone-800" />
        <p className="text-sm text-stone-600 dark:text-stone-400">{t('remix.note')}</p>
      </div>
      <div className="space-y-6 px-4 pb-6" aria-busy={Object.keys(results).length === 0}>
        {Object.keys(results).length === 0 && (
          <p role="status" className="py-10 text-center text-stone-600 dark:text-stone-400">
            {t('common.loading')}
          </p>
        )}
        {REMIX_OCCASIONS.map((occ) => {
          const r = results[occ];
          if (!r) return null;
          const o = occasionById(occ);
          const i = Math.min(shown[occ] ?? 0, Math.max(0, r.outfits.length - 1));
          const outfit = r.outfits[i];
          return (
            <section key={occ} aria-labelledby={`remix-${occ}`} data-testid="remix-look">
              <h2 id={`remix-${occ}`} className="mb-2 text-lg font-bold">
                <span aria-hidden>{o.emoji}</span> {t(`occasion.${occ}`)}
              </h2>
              {r.blocked ? (
                <p className="rounded-2xl bg-white p-4 text-stone-700 ring-1 ring-stone-200 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-800">
                  {t(blockedKey(r.blocked, anchor, occ), { occasion: t(`occasion.${occ}`) })}
                </p>
              ) : !outfit ? (
                <p className="rounded-2xl bg-white p-4 text-stone-700 ring-1 ring-stone-200 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-800">
                  {t(`remix.empty.${r.emptyReason ?? 'noValid'}` as MessageKey)}
                </p>
              ) : (
                <OutfitCard slots={outfit.slots} items={itemMap} score={outfit.score} reasons={outfit.reasons}>
                  {r.outfits.length > 1 && (
                    <Button variant="secondary" icon="swap" onClick={() => setShown((s) => ({ ...s, [occ]: (i + 1) % r.outfits.length }))}>
                      {t('remix.another')}
                    </Button>
                  )}
                  <Button className="flex-1" icon="heart" onClick={() => save(outfit, occ)}>
                    {t('remix.save')}
                  </Button>
                </OutfitCard>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
