import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { giveFeedback, loadSampleCloset, lockOutfit, markOutfitWorn, unlockDay, updateStats } from '../../db/repo';
import { useItemMap, useItems, usePrefs, useTomorrowWeather } from '../../hooks/data';
import { useUi, toast } from '../../store/ui';
import { useT, formatDate, type MessageKey } from '../../i18n';
import { addDays, newId, todayISO } from '../../lib/dates';
import { slotsFromIds } from '../../lib/slots';
import { buildEngineInput } from '../../services/engineInput';
import { buildIcs } from '../../services/reminder';
import { downloadBlob } from '../../services/backup';
import { engine } from '../../engine/client';
import type { EngineInput, EngineResult, ScoredOutfit } from '../../engine/types';
import type { DayPlan, OccasionId, Outfit } from '../../types/domain';
import { OCCASIONS } from '../../data/occasions';
import { OutfitCard } from '../../components/OutfitCard';
import { PollSheet } from './PollSheet';
import { Button, Chip, EmptyState, PageHeader } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { WeatherBar } from './WeatherBar';
import { SwapSheet } from './SwapSheet';

type Vote = 'like' | 'dislike';

/** Tomorrow: weather, occasion, 3 outfits with reasons, lock one in. */
export function Planner() {
  const { t, lang } = useT();
  const prefs = usePrefs();
  const items = useItems();
  const itemMap = useItemMap(items);
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const weather = useTomorrowWeather(prefs?.city, tomorrow);
  const picked = useUi((s) => s.occasion);
  const setOccasion = useUi((s) => s.setOccasion);
  const occasion: OccasionId = picked ?? prefs?.usualOccasions[0] ?? 'college';

  const [result, setResult] = useState<EngineResult | null>(null);
  const [outfits, setOutfits] = useState<ScoredOutfit[]>([]);
  const [shown, setShown] = useState(3);
  const [votes, setVotes] = useState<Record<number, Vote>>({});
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const [polling, setPolling] = useState(false);
  const inputRef = useRef<EngineInput | null>(null);
  const openedAt = useRef(Date.now());

  const plans = useLiveQuery(async () => {
    const [pToday, pTomorrow] = await db.dayPlans.bulkGet([today, tomorrow]);
    const load = async (p?: DayPlan) => {
      const outfit = p ? await db.outfits.get(p.outfitId) : undefined;
      return p && outfit ? { plan: p, outfit } : null;
    };
    return { today: await load(pToday), tomorrow: await load(pTomorrow) };
  }, [today, tomorrow]);

  // Re-run the engine only when something it depends on changes: the clothes
  // (or their laundry status), the occasion or the forecast. Not on likes.
  const itemsSig = useMemo(() => items?.map((i) => `${i.id}:${i.status}:${i.wearCount}`).join('|'), [items]);
  const weatherSig = weather.status === 'ok' ? `${weather.snapshot.date}:${weather.snapshot.feelsLikeC}:${weather.snapshot.rainProb}` : weather.status;
  const prefsSig = prefs ? JSON.stringify([prefs.styleGoals, prefs.neverTogether, prefs.lovedColours, prefs.avoidedColours]) : '';

  useEffect(() => {
    if (!items || !prefs || weather.status === 'loading') return;
    let alive = true;
    (async () => {
      const input = await buildEngineInput(occasion, tomorrow, weather.status === 'ok' ? weather.snapshot : null);
      const res = await engine.suggest(input, 5);
      if (!alive) return;
      inputRef.current = input;
      setResult(res);
      setOutfits(res.outfits);
      setShown(3);
      setVotes({});
      if (res.outfits.length) void updateStats((s) => void (s.suggested += Math.min(3, res.outfits.length)));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsSig, occasion, weatherSig, prefsSig, tomorrow]);

  /** `quiet`: the caller shows its own message (the friend poll). */
  const vote = async (i: number, kind: Vote, quiet = false) => {
    const o = outfits[i];
    if (!o || votes[i] === kind) return;
    setVotes((v) => ({ ...v, [i]: kind }));
    await giveFeedback(kind, o.itemIds, o.features, occasion);
    if (!quiet) toast(t(kind === 'like' ? 'plan.thanksLike' : 'plan.thanksDislike'));
  };

  const lock = async (i: number) => {
    const o = outfits[i];
    if (!o) return;
    const outfit: Outfit = {
      id: newId('o'),
      itemIds: o.itemIds,
      score: o.score,
      reasons: o.reasons,
      occasion,
      weatherSnapshot: weather.status === 'ok' ? weather.snapshot : undefined,
      source: 'engine',
      rating: votes[i] === 'like' ? 1 : votes[i] === 'dislike' ? -1 : 0,
      wornOn: [],
      createdAt: Date.now(),
    };
    await lockOutfit(tomorrow, outfit, occasion);
    await updateStats((s) => void s.lockTimesMs.push(Date.now() - openedAt.current));
  };

  const swapIn = async (next: ScoredOutfit) => {
    if (swapIndex === null) return;
    const old = outfits[swapIndex];
    setOutfits((list) => list.map((o, j) => (j === swapIndex ? next : o)));
    setSwapIndex(null);
    if (old) await giveFeedback('swapOut', old.itemIds, old.features, occasion);
    await giveFeedback('swapIn', next.itemIds, next.features, occasion);
  };

  const woreToday = async (outfit: Outfit, occ: OccasionId) => {
    await markOutfitWorn(outfit, today);
    const input = await buildEngineInput(occ, today, outfit.weatherSnapshot ?? null);
    const scored = (await engine.score(input, outfit.itemIds)).scored;
    if (scored) await giveFeedback('wore', outfit.itemIds, scored.features, occ);
    toast(t('plan.woreDone'));
  };

  const reminder = () => {
    const ics = buildIcs(prefs?.reminderTime ?? '21:00', location.href.split('#')[0]!, t('me.reminder.title'));
    downloadBlob(new Blob([ics], { type: 'text/calendar' }), 'closet-zero-reminder.ics');
  };

  if (!items || !prefs) return <PageHeader title={t('plan.title')} />;

  const occasionOrder = [...prefs.usualOccasions, ...OCCASIONS.map((o) => o.id).filter((id) => !prefs.usualOccasions.includes(id))];
  const tomorrowLabel = formatDate(lang, tomorrow);

  return (
    <>
      <PageHeader title={t('plan.title')} subtitle={t('plan.for', { date: tomorrowLabel })} />

      {plans?.today && (
        <section className="px-4 pb-4" aria-label={t('plan.today')}>
          <LockedCard
            title={t('plan.today')}
            outfit={plans.today.outfit}
            itemMap={itemMap}
            action={
              plans.today.outfit.wornOn.includes(today) ? (
                <p className="flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Icon name="check" /> {t('plan.woreIt')}
                </p>
              ) : (
                <Button icon="check" onClick={() => woreToday(plans.today!.outfit, plans.today!.plan.occasion)}>
                  {t('plan.woreIt')}
                </Button>
              )
            }
          />
        </section>
      )}

      <WeatherBar weather={weather} />

      {plans?.tomorrow ? (
        <section className="space-y-3 px-4 pt-4">
          <LockedCard
            title={t('plan.lockedFor', { date: tomorrowLabel })}
            outfit={plans.tomorrow.outfit}
            itemMap={itemMap}
            action={
              <>
                <Button variant="secondary" icon="lock" onClick={() => unlockDay(tomorrow)}>
                  {t('plan.unlock')}
                </Button>
                <Button variant="ghost" icon="bell" onClick={reminder}>
                  {t('plan.reminder')}
                </Button>
              </>
            }
          />
        </section>
      ) : (
        <>
          <div className="mt-4 flex gap-2 overflow-x-auto px-4 pb-2" role="group" aria-label={t('plan.occasion')}>
            {occasionOrder.map((id) => (
              <Chip key={id} selected={occasion === id} onClick={() => setOccasion(id)}>
                <span aria-hidden>{OCCASIONS.find((o) => o.id === id)?.emoji}</span> {t(`occasion.${id}`)}
              </Chip>
            ))}
          </div>

          {items.length === 0 ? (
            <EmptyState
              title={t('plan.empty.title')}
              action={
                <>
                  <Link href="/add" className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 font-semibold text-white dark:bg-emerald-500 dark:text-stone-950">
                    {t('plan.empty.add')}
                  </Link>
                  <Button variant="secondary" onClick={() => loadSampleCloset()}>
                    {t('onb.finish.sample')}
                  </Button>
                </>
              }
            />
          ) : result === null ? (
            <p className="px-4 py-10 text-center text-stone-600 dark:text-stone-400">{t('common.loading')}</p>
          ) : result.emptyReason ? (
            <EmptyState
              title={t('plan.empty.title')}
              body={t(`plan.empty.${result.emptyReason}` as MessageKey)}
              action={
                <Link href="/closet" className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 font-semibold text-white dark:bg-emerald-500 dark:text-stone-950">
                  {t('nav.closet')}
                </Link>
              }
            />
          ) : (
            <>
              <ol className="space-y-4 px-4 pt-2">
                {outfits.slice(0, shown).map((o, i) => (
                  <li key={o.itemIds.join()} data-testid="outfit">
                    <OutfitCard slots={o.slots} items={itemMap} score={o.score} reasons={o.reasons}>
                      <Button className="flex-1" icon="lock" onClick={() => lock(i)}>
                        {t('plan.lockIt')}
                      </Button>
                      <VoteButton icon="like" label={t('plan.like')} active={votes[i] === 'like'} onClick={() => vote(i, 'like')} />
                      <VoteButton icon="dislike" label={t('plan.dislike')} active={votes[i] === 'dislike'} onClick={() => vote(i, 'dislike')} />
                      <VoteButton icon="swap" label={t('plan.swap')} onClick={() => setSwapIndex(i)} />
                    </OutfitCard>
                  </li>
                ))}
              </ol>
              <div className="space-y-2 px-4 pt-4">
                {shown < outfits.length && (
                  <Button variant="secondary" className="w-full" onClick={() => setShown(outfits.length)}>
                    {t('plan.more')}
                  </Button>
                )}
                {outfits.length >= 2 && (
                  <Button variant="secondary" className="w-full" icon="share" onClick={() => setPolling(true)}>
                    {t('poll.open')}
                  </Button>
                )}
              </div>
              <p className="px-4 pt-4 text-center text-xs text-stone-500 dark:text-stone-400">
                {t('plan.engineTime', { n: result.stats.combinations.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN'), ms: Math.max(1, Math.round(result.stats.ms)) })}
              </p>
            </>
          )}
        </>
      )}

      <PollSheet open={polling} onClose={() => setPolling(false)} outfits={outfits} items={itemMap} occasion={occasion} onPicked={(i) => void vote(i, 'like', true)} />

      <SwapSheet
        outfit={swapIndex === null ? null : (outfits[swapIndex] ?? null)}
        input={inputRef.current}
        items={itemMap}
        onClose={() => setSwapIndex(null)}
        onUse={swapIn}
      />
    </>
  );
}

function VoteButton({ icon, label, active, onClick }: { icon: 'like' | 'dislike' | 'swap'; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex size-11 items-center justify-center rounded-xl ring-1 ${
        active
          ? 'bg-emerald-700 text-white ring-emerald-700 dark:bg-emerald-500 dark:text-stone-950'
          : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-100 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700'
      }`}
    >
      <Icon name={icon} />
    </button>
  );
}

function LockedCard({ title, outfit, itemMap, action }: { title: string; outfit: Outfit; itemMap: Map<string, import('../../types/domain').Item>; action: React.ReactNode }) {
  const slots = slotsFromIds(outfit.itemIds, itemMap);
  if (!slots) return null;
  return (
    <div data-testid="locked">
      <OutfitCard
        slots={slots}
        items={itemMap}
        score={outfit.score}
        reasons={outfit.reasons}
        header={
          <p className="flex items-center gap-2 bg-emerald-700 px-4 py-2 font-semibold text-white dark:bg-emerald-600">
            <Icon name="lock" size={18} /> {title}
          </p>
        }
      >
        {action}
      </OutfitCard>
    </div>
  );
}
