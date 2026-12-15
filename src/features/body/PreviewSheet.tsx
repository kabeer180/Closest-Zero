import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Item } from '../../types/domain';
import { useT } from '../../i18n';
import { Button, Chip, Sheet } from '../../components/ui';
import { downloadBlob } from '../../services/backup';
import { drawPreview, loadGarments, loadImage } from '../../body/render';
import type { View } from '../../body/checks';

/** True when this phone has a Me-Model, so outfits can offer "On me". */
export function useHasBody(): boolean {
  return (useLiveQuery(() => db.body.count(), []) ?? 0) > 0;
}

/**
 * The instant preview: an outfit laid over the Me-Model photo. Unlimited and
 * offline, because it is drawn on the phone. Clearly labelled as a preview.
 */
export function PreviewSheet({ open, onClose, items }: { open: boolean; onClose: () => void; items: Item[] }) {
  const { t, item: name } = useT();
  const rows = useLiveQuery(() => db.body.toArray(), []);
  const [view, setView] = useState<View>('front');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [skipped, setSkipped] = useState<Item[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ids = items.map((i) => i.id).join(',');
  // A plain string, so it is a stable effect dependency (`t` is new every render).
  const label = t('preview.label');

  useEffect(() => {
    if (!open || !rows) return;
    const row = rows.find((r) => r.view === view) ?? rows[0];
    if (!row) return setState('error');
    let alive = true;
    setState('loading');
    (async () => {
      try {
        const [photo, { garments, skipped: left }] = await Promise.all([loadImage(row.photo), loadGarments(items)]);
        if (!alive || !canvas.current) return;
        drawPreview(canvas.current, row, photo, garments, label);
        setSkipped(left);
        setState('ready');
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => {
      alive = false;
    };
    // `ids` stands for `items`, which is a new array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rows, view, ids, label]);

  const save = () => canvas.current?.toBlob((b) => b && downloadBlob(b, 'closet-zero-preview.jpg'), 'image/jpeg', 0.9);
  const views = (rows ?? []).map((r) => r.view).sort((a, b) => (a === b ? 0 : a === 'front' ? -1 : 1));

  return (
    <Sheet open={open} onClose={onClose} title={t('preview.title')}>
      <div className="space-y-3 pb-4">
        {views.length > 1 && (
          <div className="flex gap-2" role="group" aria-label={t('preview.title')}>
            {views.map((v) => (
              <Chip key={v} selected={view === v} onClick={() => setView(v)}>
                {t(v === 'front' ? 'body.front' : 'body.side')}
              </Chip>
            ))}
          </div>
        )}
        <div className="relative overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800">
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${t('preview.label')}: ${items.map(name).join(', ')}`}
            data-testid="preview-canvas"
            data-state={state}
            className={`block h-auto max-h-[60dvh] w-full object-contain ${state === 'ready' ? '' : 'opacity-0'}`}
          />
          {state !== 'ready' && (
            <p role="status" className="absolute inset-0 grid place-items-center p-4 text-center text-stone-600 dark:text-stone-300">
              {state === 'error' ? t('preview.missing') : t('common.loading')}
            </p>
          )}
        </div>
        <p className="text-sm text-stone-600 dark:text-stone-400">{t('preview.note')}</p>
        {skipped.length > 0 && <p className="text-sm text-stone-600 dark:text-stone-400">{t('preview.skipped', { items: skipped.map(name).join(', ') })}</p>}
        <Button variant="secondary" icon="download" className="w-full" disabled={state !== 'ready'} onClick={save}>
          {t('preview.save')}
        </Button>
      </div>
    </Sheet>
  );
}
