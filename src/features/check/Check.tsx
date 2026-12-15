import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useItems, usePrefs } from '../../hooks/data';
import { addItem } from '../../db/repo';
import { useT, type MessageKey } from '../../i18n';
import { toast } from '../../store/ui';
import { newId, todayISO } from '../../lib/dates';
import { similarOwned, verdict } from '../../lib/check';
import { processPhoto, type ProcessedPhoto } from '../../imaging/process';
import { buildEngineInput } from '../../services/engineInput';
import { engine } from '../../engine/client';
import type { AnchorResult } from '../../engine/search';
import { OCCASIONS } from '../../data/occasions';
import type { Item, OccasionId } from '../../types/domain';
import { OutfitCard } from '../../components/OutfitCard';
import { ItemFields } from '../../components/ItemFields';
import { ItemImage, previewImages } from '../../components/ItemImage';
import { Button, Chip, EmptyState, PageHeader, Sheet } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { FileButton, draftFrom, smartOptions } from '../add/AddItems';
import { blockedKey } from '../remix/Remix';

/** The piece being checked never gets a real id until the user adds it. */
const CANDIDATE = 'candidate';

type Stage = 'pick' | 'processing' | 'edit' | 'result';

/**
 * "Will it go?": photograph a piece in a shop (or a friend's) and see what it
 * goes with in your closet before you buy it. Everything runs on the phone,
 * and nothing is saved unless you tap "I bought it".
 */
export function Check() {
  const { t, item: name } = useT();
  const [, navigate] = useLocation();
  const items = useItems();
  const prefs = usePrefs();
  const [stage, setStage] = useState<Stage>('pick');
  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);
  const [draft, setDraft] = useState<Item | null>(null);
  const [picked, setPicked] = useState<OccasionId | null>(null);
  const [result, setResult] = useState<AnchorResult | null>(null);
  const [editing, setEditing] = useState(false);
  const occasion: OccasionId = picked ?? prefs?.usualOccasions[0] ?? 'college';

  // The photo is held in memory only; forget it when leaving the screen.
  useEffect(() => () => void previewImages.delete(CANDIDATE), []);

  const pick = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setStage('processing');
    setResult(null);
    try {
      const res = await processPhoto(file, await smartOptions());
      previewImages.set(CANDIDATE, { photo: res.photo, cutout: res.cutout, thumb: res.thumb });
      const d: Item = { ...draftFrom(res, 'tshirt'), id: CANDIDATE };
      setPhoto(res);
      setDraft(d);
      // Without a confident AI guess, ask what it is first: results for the wrong type would mislead.
      setStage((d.tagConfidence?.category ?? 0) > 0 ? 'result' : 'edit');
    } catch {
      toast(t('add.error'));
      setStage('pick');
    }
  };

  useEffect(() => {
    if (stage !== 'result' || !draft) return;
    let alive = true;
    (async () => {
      const input = await buildEngineInput(occasion, todayISO(), null);
      input.items = [...input.items, draft];
      const r = await engine.around(input, CANDIDATE, 5);
      if (alive) setResult(r);
    })();
    return () => {
      alive = false;
    };
  }, [stage, draft, occasion, items?.length]);

  const owned = useMemo(() => items ?? [], [items]);
  const itemMap = useMemo(() => new Map([...owned.map((i) => [i.id, i] as const), ...(draft ? [[CANDIDATE, draft] as const] : [])]), [owned, draft]);
  const similar = useMemo(() => (draft ? similarOwned(draft, owned) : []), [draft, owned]);

  const reset = () => {
    previewImages.delete(CANDIDATE);
    setPhoto(null);
    setDraft(null);
    setResult(null);
    setStage('pick');
  };

  const addToCloset = async () => {
    if (!draft || !photo) return;
    await addItem({ ...draft, id: newId('item'), addedAt: Date.now() }, { photo: photo.photo, cutout: photo.cutout, thumb: photo.thumb });
    toast(t('check.added'));
    reset();
    navigate('/closet');
  };

  if (!items || !prefs) return <PageHeader title={t('check.title')} />;
  if (items.length === 0)
    return (
      <>
        <PageHeader title={t('check.title')} subtitle={t('check.subtitle')} />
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

  if (stage === 'pick')
    return (
      <>
        <PageHeader title={t('check.title')} subtitle={t('check.subtitle')} />
        <div className="space-y-4 px-4">
          <div className="grid grid-cols-2 gap-3">
            <FileButton icon="camera" label={t('add.camera')} capture onFiles={pick} />
            <FileButton icon="image" label={t('add.gallery')} onFiles={pick} />
          </div>
          <p className="flex items-start gap-2 text-sm text-emerald-800 dark:text-emerald-300">
            <Icon name="shield" size={18} className="mt-0.5 shrink-0" /> {t('check.privacy')}
          </p>
        </div>
      </>
    );

  if (stage === 'processing' || !draft)
    return (
      <>
        <PageHeader title={t('check.title')} />
        <p className="px-4 py-16 text-center text-stone-600 dark:text-stone-400" role="status" aria-live="polite">
          {t('check.processing')}
        </p>
      </>
    );

  const preview = <ItemImage item={draft} kind="cutout" className="mx-auto h-44 w-full rounded-3xl bg-stone-100 p-2 dark:bg-stone-800" />;

  if (stage === 'edit')
    return (
      <>
        <PageHeader title={t('check.title')} subtitle={t('check.confirm')} />
        <div className="space-y-5 px-4">
          {preview}
          <ItemFields item={draft} onChange={setDraft} />
          <div className="sticky bottom-16 flex gap-2 bg-stone-50 py-3 dark:bg-stone-950">
            <Button variant="ghost" onClick={reset}>
              {t('common.cancel')}
            </Button>
            <Button className="min-h-12 flex-1 text-base" onClick={() => setStage('result')}>
              {t('check.run')}
            </Button>
          </div>
        </div>
      </>
    );

  const occName = t(`occasion.${occasion}`);
  const clothes = owned.length;
  return (
    <>
      <PageHeader title={t('check.title')} />
      <div className="space-y-4 px-4 pb-4">
        {preview}
        <div className="flex items-center justify-between gap-2">
          <p className="text-lg font-bold first-letter:uppercase">{name(draft)}</p>
          <Button variant="ghost" onClick={() => setEditing(true)}>
            {t('check.edit')}
          </Button>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label={t('plan.occasion')}>
          {OCCASIONS.map((o) => (
            <Chip key={o.id} selected={occasion === o.id} onClick={() => setPicked(o.id)}>
              <span aria-hidden>{o.emoji}</span> {t(`occasion.${o.id}`)}
            </Chip>
          ))}
        </div>

        <section data-testid="check-summary" aria-live="polite" className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
          {!result ? (
            <p role="status">{t('common.loading')}</p>
          ) : result.blocked ? (
            <p className="font-semibold">{t(blockedKey(result.blocked, draft, occasion), { occasion: occName })}</p>
          ) : result.emptyReason ? (
            <p>{t(`remix.empty.${result.emptyReason}` as MessageKey)}</p>
          ) : (
            <>
              <p className="text-lg font-bold">{t(`check.verdict.${verdict(result.good)}`)}</p>
              <p>{t('check.goesWith', { n: result.goesWith.length, total: clothes })}</p>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {t(!result.exact ? 'check.goodMin' : result.good === 1 ? 'check.goodOne' : 'check.good', { n: result.good, occasion: occName })}
              </p>
            </>
          )}
          {similar.length > 0 && (
            <div className="border-t border-stone-200 pt-2 dark:border-stone-800">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{t('check.similar')}</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {similar.slice(0, 3).map((i) => (
                  <li key={i.id} className="flex items-center gap-2 rounded-xl bg-stone-100 py-1 pl-1 pr-3 text-sm dark:bg-stone-800">
                    <ItemImage item={i} className="size-10 rounded-lg" />
                    {name(i)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {result?.outfits.map((o) => (
          <div key={o.itemIds.join()} data-testid="check-outfit">
            <OutfitCard slots={o.slots} items={itemMap} score={o.score} reasons={o.reasons} />
          </div>
        ))}

        <div className="sticky bottom-16 flex gap-2 bg-stone-50 py-3 dark:bg-stone-950">
          <Button variant="ghost" onClick={reset}>
            {t('check.another')}
          </Button>
          <Button className="min-h-12 flex-1" icon="plus" onClick={addToCloset}>
            {t('check.add')}
          </Button>
        </div>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title={t('check.edit')}>
        <ItemFields item={draft} onChange={setDraft} />
        <div className="sticky bottom-0 -mx-4 bg-stone-50 px-4 py-3 dark:bg-stone-900">
          <Button className="w-full" onClick={() => setEditing(false)}>
            {t('common.done')}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
