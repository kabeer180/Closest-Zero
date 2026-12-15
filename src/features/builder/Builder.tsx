import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { deleteOutfit, giveFeedback, markOutfitWorn, saveOutfit } from '../../db/repo';
import { useItemMap, useItems, usePrefs, useTomorrowWeather } from '../../hooks/data';
import { useUi, toast } from '../../store/ui';
import { useT, type MessageKey } from '../../i18n';
import { newId, todayISO } from '../../lib/dates';
import { slotOfCategory, slotsFromIds } from '../../lib/slots';
import { buildEngineInput } from '../../services/engineInput';
import { engine } from '../../engine/client';
import type { BuilderResult } from '../../engine/search';
import type { OutfitSlots, Slot } from '../../engine/types';
import type { Category, Item, OccasionId, Outfit } from '../../types/domain';
import { CATEGORIES } from '../../data/catalog';
import { OCCASIONS } from '../../data/occasions';
import { OutfitCard } from '../../components/OutfitCard';
import { ItemImage } from '../../components/ItemImage';
import { Button, Chip, IconButton, PageHeader, Section } from '../../components/ui';
import { Icon, type IconName } from '../../components/Icon';
import { Link } from 'wouter';

type Selection = Partial<Record<Slot, string>>;

/** Build an outfit by hand; the engine scores it live and explains why. */
export function Builder() {
  const { t, item: name } = useT();
  const items = useItems();
  const itemMap = useItemMap(items);
  const prefs = usePrefs();
  const weather = useTomorrowWeather(prefs?.city);
  const picked = useUi((s) => s.occasion);
  const occasion: OccasionId = picked ?? prefs?.usualOccasions[0] ?? 'college';
  const setOccasion = useUi((s) => s.setOccasion);
  const [sel, setSel] = useState<Selection>({});
  const [category, setCategory] = useState<Category>('top');
  const [live, setLive] = useState<BuilderResult | null>(null);

  const ids = useMemo(() => Object.values(sel).filter(Boolean) as string[], [sel]);
  const snap = weather.status === 'ok' ? weather.snapshot : null;

  useEffect(() => {
    if (!ids.length) return setLive(null);
    let alive = true;
    (async () => {
      const input = await buildEngineInput(occasion, todayISO(), snap);
      const res = await engine.score(input, ids);
      if (alive) setLive(res);
    })();
    return () => {
      alive = false;
    };
  }, [ids, occasion, snap]);

  const toggle = (it: Item) => {
    const slot = slotOfCategory(it.category);
    setSel((s) => {
      if (s[slot] === it.id) {
        const next = { ...s };
        delete next[slot];
        return next;
      }
      const next = { ...s, [slot]: it.id };
      // Dresses and ethnic sets replace the bottom.
      if (slot === 'upper' && it.category !== 'top') delete next.bottom;
      if (slot === 'bottom' && s.upper && itemMap.get(s.upper)?.category !== 'top') delete next.upper;
      return next;
    });
  };

  const save = async () => {
    if (!live?.scored) return;
    const outfit: Outfit = {
      id: newId('o'),
      itemIds: ids,
      score: live.scored.score,
      reasons: live.scored.reasons,
      occasion,
      source: 'user',
      rating: 0,
      wornOn: [],
      createdAt: Date.now(),
      saved: true,
    };
    await saveOutfit(outfit);
    toast(t('build.saved'));
    setSel({});
  };

  const saved = useLiveQuery(async () => (await db.outfits.filter((o) => !!o.saved).toArray()).sort((a, b) => b.createdAt - a.createdAt), []);

  const wore = async (o: Outfit) => {
    const today = todayISO();
    await markOutfitWorn(o, today);
    const input = await buildEngineInput(o.occasion, today, null);
    const scored = (await engine.score(input, o.itemIds)).scored;
    if (scored) await giveFeedback('wore', o.itemIds, scored.features, o.occasion);
    toast(t('plan.woreDone'));
  };

  const slots = sel.upper ? (sel as OutfitSlots) : null;
  const pool = (items ?? []).filter((i) => i.category === category);
  const canSave = !!live?.scored && live.problems.length === 0;

  return (
    <>
      <PageHeader title={t('build.title')} subtitle={t('build.hint')} action={ids.length > 0 && <Button variant="ghost" onClick={() => setSel({})}>{t('build.clear')}</Button>} />

      <div className="space-y-2 px-4 pb-3">
        <EntryLink href="/check" icon="sparkle" title={t('check.title')} hint={t('check.entryHint')} />
        <EntryLink href="/gaps" icon="closet" title={t('gaps.title')} hint={t('gaps.entryHint')} />
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 pb-3" role="group" aria-label={t('plan.occasion')}>
        {OCCASIONS.map((o) => (
          <Chip key={o.id} selected={occasion === o.id} onClick={() => setOccasion(o.id)}>
            <span aria-hidden>{o.emoji}</span> {t(`occasion.${o.id}`)}
          </Chip>
        ))}
      </div>

      <div className="px-4" aria-live="polite">
        {slots ? (
          <OutfitCard
            slots={slots}
            items={itemMap}
            score={live?.scored?.score}
            reasons={live?.scored?.reasons ?? []}
            warnings={[
              ...(live?.problems ?? []).map((p) => t(p as MessageKey)),
              ...(live?.warnings ?? []).map((w) => {
                const it = w.itemId ? itemMap.get(w.itemId) : undefined;
                return it ? `${name(it)}: ${t(w.key as MessageKey)}` : t(w.key as MessageKey);
              }),
            ]}
          >
            <Button className="flex-1" disabled={!canSave} onClick={save}>
              {t('build.save')}
            </Button>
          </OutfitCard>
        ) : (
          <div className="rounded-3xl border border-dashed border-stone-300 p-5 text-center text-stone-600 dark:border-stone-700 dark:text-stone-400">
            {ids.length ? (
              <>
                <div className="mb-2 flex justify-center gap-2">
                  {ids.map((id) => {
                    const it = itemMap.get(id);
                    return it ? <ItemImage key={id} item={it} className="size-16" /> : null;
                  })}
                </div>
                {(live?.problems ?? []).map((p) => (
                  <p key={p}>{t(p as MessageKey)}</p>
                ))}
              </>
            ) : (
              t('build.empty')
            )}
          </div>
        )}
      </div>

      <div className="sticky top-[4.5rem] z-10 mt-4 flex gap-2 overflow-x-auto bg-stone-50/95 px-4 py-2 dark:bg-stone-950/95">
        {CATEGORIES.map((c) => (
          <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
            {t(`category.${c}`)}
          </Chip>
        ))}
      </div>
      <ul className="grid grid-cols-4 gap-2 px-4 pt-1">
        {pool.map((it) => {
          const on = ids.includes(it.id);
          return (
            <li key={it.id}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={name(it)}
                onClick={() => toggle(it)}
                className={`relative w-full rounded-2xl bg-white p-1 ring-2 dark:bg-stone-900 ${on ? 'ring-emerald-600' : 'ring-transparent'} ${it.status !== 'clean' ? 'opacity-60' : ''}`}
              >
                <ItemImage item={it} className="aspect-square w-full" />
              </button>
            </li>
          );
        })}
      </ul>

      <Section title={t('build.savedList')} className="pt-6">
        {!saved?.length ? (
          <p className="text-stone-600 dark:text-stone-400">{t('build.noSaved')}</p>
        ) : (
          <ul className="space-y-4">
            {saved.map((o) => {
              const s = slotsFromIds(o.itemIds, itemMap);
              if (!s) return null;
              const woreToday = o.wornOn.includes(todayISO());
              return (
                <li key={o.id}>
                  <OutfitCard slots={s} items={itemMap} score={o.score} reasons={o.reasons}>
                    <Button className="flex-1" icon="check" disabled={woreToday} onClick={() => wore(o)}>
                      {t('build.woreToday')}
                    </Button>
                    <IconButton icon="trash" label={t('common.delete')} onClick={() => deleteOutfit(o.id)} />
                  </OutfitCard>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}

function EntryLink({ href, icon, title, hint }: { href: string; icon: IconName; title: string; hint: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
        <Icon name={icon} />
      </span>
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-stone-600 dark:text-stone-400">{hint}</span>
      </span>
      <Icon name="chevron" size={18} className="text-stone-400" />
    </Link>
  );
}
