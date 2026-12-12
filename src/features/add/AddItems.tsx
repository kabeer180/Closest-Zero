import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { processPhoto, type ProcessedPhoto } from '../../imaging/process';
import { addItem } from '../../db/repo';
import { subcategoryById } from '../../data/catalog';
import { colourById } from '../../colour/palette';
import { useT } from '../../i18n';
import { newId } from '../../lib/dates';
import { toast } from '../../store/ui';
import type { Item } from '../../types/domain';
import { ItemFields } from '../../components/ItemFields';
import { Button, PageHeader } from '../../components/ui';
import { Icon } from '../../components/Icon';

interface Entry {
  file: File;
  result?: ProcessedPhoto;
  failed?: boolean;
}

/** New item with smart defaults from the type the user picked last time. */
export function draftFrom(res: ProcessedPhoto, subId: string): Item {
  const s = subcategoryById(subId) ?? subcategoryById('tshirt')!;
  const grey = colourById('grey')!;
  return {
    id: newId('item'),
    category: s.category,
    subcategory: s.id,
    colours: res.colours.length ? res.colours : [{ name: grey.id, lab: grey.lab, share: 1 }],
    pattern: 'solid',
    warmth: s.warmth,
    formality: s.formality,
    fit: s.fit,
    material: s.material,
    seasons: s.seasons,
    tags: [],
    status: 'clean',
    wearCount: 0,
    addedAt: Date.now(),
    tagConfidence: { cutout: res.cutoutConfidence, category: 0 },
  };
}

/**
 * Photo -> cut-out -> colours -> one-screen editor -> "Save & next".
 * Photos are processed one at a time, ahead of the editor, all on the phone.
 */
export function AddItems() {
  const { t } = useT();
  const [queue, setQueue] = useState<Entry[]>([]);
  const [index, setIndex] = useState(0);
  const [added, setAdded] = useState(0);
  const [draft, setDraft] = useState<Item | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const busy = useRef(false);
  const lastSub = useRef('tshirt');

  // Process the next unprocessed photo.
  useEffect(() => {
    if (busy.current) return;
    const i = queue.findIndex((e) => !e.result && !e.failed);
    if (i < 0) return;
    busy.current = true;
    // Clear the flag before the state update, so the next effect run can start the next photo.
    processPhoto(queue[i]!.file).then(
      (result) => {
        busy.current = false;
        setQueue((q) => q.map((e, j) => (j === i ? { ...e, result } : e)));
      },
      () => {
        busy.current = false;
        setQueue((q) => q.map((e, j) => (j === i ? { ...e, failed: true } : e)));
      },
    );
  }, [queue]);

  const current = queue[index];

  // A failed photo is skipped with a message.
  useEffect(() => {
    if (current?.failed) {
      toast(t('add.error'));
      setIndex((i) => i + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.failed]);

  // Make the draft and preview when the current photo is ready.
  useEffect(() => {
    if (!current?.result) {
      setDraft(null);
      setPreview(null);
      return;
    }
    setDraft(draftFrom(current.result, lastSub.current));
    const url = URL.createObjectURL(current.result.cutout);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [current?.result]);

  const pick = (files: FileList | null) => {
    if (!files?.length) return;
    const fresh = [...files].filter((f) => f.type.startsWith('image/') || f.type === '').map((file) => ({ file }));
    if (index >= queue.length) {
      setQueue(fresh);
      setIndex(0);
      setAdded(0);
    } else setQueue((q) => [...q, ...fresh]);
  };

  const save = async () => {
    if (!draft || !current?.result) return;
    const { photo, cutout, thumb } = current.result;
    await addItem(draft, { photo, cutout, thumb });
    lastSub.current = draft.subcategory;
    setAdded((n) => n + 1);
    setIndex((i) => i + 1);
  };

  const pickers = (
    <div className="grid grid-cols-2 gap-3">
      <FileButton icon="camera" label={t('add.camera')} capture onFiles={pick} />
      <FileButton icon="image" label={t('add.gallery')} multiple onFiles={pick} />
    </div>
  );

  // Done with this batch.
  if (queue.length > 0 && index >= queue.length)
    return (
      <>
        <PageHeader title={t('add.title')} />
        <div className="space-y-4 px-4 pt-6 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <Icon name="check" size={36} />
          </div>
          <p className="text-xl font-bold" role="status">
            {t('add.done', { n: added })}
          </p>
          {pickers}
          <Link href="/closet" className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 font-semibold text-white dark:bg-emerald-500 dark:text-stone-950">
            {t('add.toCloset')}
          </Link>
          <Link href="/" className="inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 font-semibold text-stone-700 dark:text-stone-300">
            {t('nav.tomorrow')}
          </Link>
        </div>
      </>
    );

  // Nothing picked yet.
  if (!current)
    return (
      <>
        <PageHeader title={t('add.title')} />
        <div className="space-y-4 px-4">
          {pickers}
          <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
            <p className="text-stone-700 dark:text-stone-300">{t('add.tips')}</p>
            <p className="mt-3 flex items-center gap-2 text-sm text-emerald-800 dark:text-emerald-300">
              <Icon name="shield" size={18} /> {t('add.privacy')}
            </p>
          </div>
        </div>
      </>
    );

  return (
    <>
      <PageHeader title={t('item.newTitle', { n: index + 1, total: queue.length })} />
      {!current.result || !draft ? (
        <p className="px-4 py-16 text-center text-stone-600 dark:text-stone-400" role="status" aria-live="polite">
          {t('add.processing', { n: index + 1, total: queue.length })}
        </p>
      ) : (
        <div className="space-y-5 px-4">
          <figure>
            {preview && <img src={preview} alt="" className="mx-auto h-56 w-full rounded-3xl bg-stone-100 object-contain p-2 dark:bg-stone-800" />}
            <figcaption className="mt-2 text-center text-sm text-stone-600 dark:text-stone-400">
              {current.result.cutoutConfidence > 0 ? t('item.auto', { pct: Math.round(current.result.cutoutConfidence * 100) }) : t('item.noCutout')}
            </figcaption>
          </figure>
          <ItemFields item={draft} onChange={setDraft} />
          <div className="sticky bottom-16 flex gap-2 bg-stone-50 py-3 dark:bg-stone-950">
            <Button variant="ghost" onClick={() => setIndex((i) => i + 1)}>
              {t('add.skip')}
            </Button>
            <Button className="min-h-12 flex-1 text-base" icon="check" onClick={save}>
              {index + 1 < queue.length ? t('item.saveNext') : t('common.save')}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function FileButton({ icon, label, capture, multiple, onFiles }: { icon: 'camera' | 'image'; label: string; capture?: boolean; multiple?: boolean; onFiles: (f: FileList | null) => void }) {
  return (
    <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl bg-emerald-700 p-4 font-semibold text-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-600 dark:bg-emerald-500 dark:text-stone-950">
      <Icon name={icon} size={32} />
      {label}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        {...(capture ? { capture: 'environment' as const } : {})}
        multiple={multiple}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </label>
  );
}
