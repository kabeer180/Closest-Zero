import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useItems, usePrefs } from '../../hooks/data';
import { useT } from '../../i18n';
import { todayISO } from '../../lib/dates';
import { buildEngineInput } from '../../services/engineInput';
import { engine } from '../../engine/client';
import type { Gap, GapsResult } from '../../engine/gaps';
import { basicsFor } from '../../data/basics';
import { garmentSvg } from '../../imaging/garmentSvg';
import { OCCASIONS } from '../../data/occasions';
import type { Item, OccasionId } from '../../types/domain';
import { OutfitCard } from '../../components/OutfitCard';
import { ItemImage, previewImages } from '../../components/ItemImage';
import { Chip, EmptyState, PageHeader } from '../../components/ui';
import { Icon } from '../../components/Icon';

/** How many tops, bottoms and shoes to list, and how many layers. */
const SHOW_MAIN = 5;
const SHOW_LAYERS = 2;

/**
 * "Closet gaps": which single basic would add the most good outfits for an
 * occasion. Each basic from src/data/basics.ts is tried on its own with the
 * same engine as the planner (D-050). Nothing is saved and nothing leaves
 * the phone; there are no shop links (C3).
 */
export function Gaps() {
  const { t, item: name } = useT();
  const [, navigate] = useLocation();
  const items = useItems();
  const prefs = usePrefs();
  const [picked, setPicked] = useState<OccasionId | null>(null);
  const [result, setResult] = useState<GapsResult | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const occasion: OccasionId = picked ?? prefs?.usualOccasions[0] ?? 'college';

  // The basics worth trying, drawn like the sample closet so outfit cards
  // (and "On me") can show them. Held in memory only.
  const candidates = useMemo(() => (items ? basicsFor(items) : []), [items]);
  useEffect(() => {
    for (const c of candidates) {
      const svg = new Blob([garmentSvg(c)], { type: 'image/svg+xml' });
      previewImages.set(c.id, { cutout: svg, thumb: svg });
    }
    return () => candidates.forEach((c) => previewImages.delete(c.id));
  }, [candidates]);

  useEffect(() => {
    if (!items?.length) return;
    let alive = true;
    setResult(null);
    (async () => {
      const input = await buildEngineInput(occasion, todayISO(), null);
      const r = await engine.gaps(input, candidates);
      if (alive) setResult(r);
    })();
    return () => {
      alive = false;
    };
  }, [occasion, candidates, items?.length]);

  const itemMap = useMemo(() => new Map<string, Item>([...(items ?? []), ...candidates].map((i) => [i.id, i])), [items, candidates]);

  if (!items || !prefs) return <PageHeader title={t('gaps.title')} />;
  const header = <PageHeader title={t('gaps.title')} subtitle={t('gaps.subtitle')} back={() => navigate('/build')} />;
  if (items.length === 0)
    return (
      <>
        {header}
        <EmptyState
          title={t('check.emptyCloset')}
          action={
            <Link href="/add" className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 font-semibold text-white dark:bg-emerald-500 dark:text-stone-950">
              {t('closet.add')}
            </Link>
          }
        />
      </>
    );

  const occName = t(`occasion.${occasion}`);
  const main = result?.gaps.filter((g) => g.category !== 'layer').slice(0, SHOW_MAIN) ?? [];
  const layers = result?.gaps.filter((g) => g.category === 'layer').slice(0, SHOW_LAYERS) ?? [];
  const selected = [...main, ...layers].find((g) => g.itemId === chosen) ?? main[0] ?? layers[0];

  const adds = (g: Gap) =>
    t(g.category === 'layer' ? 'gaps.addsLayer' : g.exact ? (g.good === 1 ? 'gaps.addsOne' : 'gaps.adds') : 'gaps.addsMin', { n: g.good, occasion: occName });

  const row = (g: Gap) => {
    const it = itemMap.get(g.itemId)!;
    const on = selected?.itemId === g.itemId;
    return (
      <li key={g.itemId}>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => setChosen(g.itemId)}
          data-testid="gap-row"
          className={`flex min-h-14 w-full items-center gap-3 rounded-2xl p-2 text-left ring-1 ${on ? 'bg-emerald-50 ring-emerald-600 dark:bg-emerald-950 dark:ring-emerald-400' : 'bg-white ring-stone-200 dark:bg-stone-900 dark:ring-stone-800'}`}
        >
          <ItemImage item={it} className="size-12 shrink-0 rounded-xl bg-stone-100 p-1 dark:bg-stone-800" />
          <span className="flex-1">
            <span className="block font-semibold first-letter:uppercase">{name(it)}</span>
            <span className="block text-sm text-stone-600 dark:text-stone-400">{adds(g)}</span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <>
      {header}
      <div className="space-y-4 px-4 pb-6">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label={t('plan.occasion')}>
          {OCCASIONS.map((o) => (
            <Chip key={o.id} selected={occasion === o.id} onClick={() => { setPicked(o.id); setChosen(null); }}>
              <span aria-hidden>{o.emoji}</span> {t(`occasion.${o.id}`)}
            </Chip>
          ))}
        </div>

        {!result ? (
          <p className="py-10 text-center text-stone-600 dark:text-stone-400" role="status" aria-live="polite">
            {t('gaps.working', { n: candidates.length })}
          </p>
        ) : !selected ? (
          <EmptyState title={t('gaps.none', { occasion: occName })} body={t('gaps.noneBody')} />
        ) : (
          <>
            <section data-testid="gap-best" aria-live="polite" className="space-y-1 rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
              <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                {selected === main[0] ? t('gaps.best') : selected.category === 'layer' ? t('gaps.layers') : t('gaps.more')}
              </p>
              <div className="flex items-center gap-3">
                <ItemImage item={itemMap.get(selected.itemId)!} kind="cutout" className="size-20 shrink-0 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800" />
                <div>
                  <p className="text-lg font-bold first-letter:uppercase">{name(itemMap.get(selected.itemId)!)}</p>
                  <p className="font-semibold">{adds(selected)}</p>
                  <p className="text-sm text-stone-600 dark:text-stone-400">{t('gaps.goesWith', { n: selected.goesWith, total: items.length })}</p>
                </div>
              </div>
            </section>

            {selected.best && (
              <div data-testid="gap-outfit">
                <p className="mb-2 text-sm font-semibold text-stone-600 dark:text-stone-400">{t('gaps.example')}</p>
                <OutfitCard slots={selected.best.slots} items={itemMap} score={selected.best.score} reasons={selected.best.reasons} />
              </div>
            )}

            {main.length > 0 && (
              <section>
                <h2 className="mb-2 font-semibold">{t('gaps.ranked')}</h2>
                <ol className="space-y-2">{main.map(row)}</ol>
              </section>
            )}
            {layers.length > 0 && (
              <section>
                <h2 className="font-semibold">{t('gaps.layers')}</h2>
                <p className="mb-2 text-sm text-stone-600 dark:text-stone-400">{t('gaps.layersNote')}</p>
                <ol className="space-y-2">{layers.map(row)}</ol>
              </section>
            )}
          </>
        )}

        <p className="text-sm text-stone-600 dark:text-stone-400">{t('gaps.how')}</p>
        <Link href="/check" className="flex items-center gap-2 font-semibold text-emerald-800 underline dark:text-emerald-300">
          <Icon name="sparkle" size={18} /> {t('gaps.check')}
        </Link>
      </div>
    </>
  );
}
