import { useEffect, useMemo, useState } from 'react';
import type { ScoredOutfit } from '../../engine/types';
import type { Item, OccasionId } from '../../types/domain';
import { useT } from '../../i18n';
import { Button, Sheet } from '../../components/ui';
import { ItemImage } from '../../components/ItemImage';
import { Icon } from '../../components/Icon';
import { toast } from '../../store/ui';
import { downloadBlob } from '../../services/backup';
import { pollImage, shareImage } from '../../lib/poll';

const FILE = 'closet-zero-a-or-b.png';

/**
 * "Ask friends": two of tomorrow's outfits as one A-or-B picture, shared
 * through the phone's own share sheet (WhatsApp, Instagram, anything). No
 * server: friends just reply, and you tap the one they picked, which counts
 * as a like so suggestions learn from it (D-053).
 */
export function PollSheet({
  open,
  onClose,
  outfits,
  items,
  occasion,
  onPicked,
}: {
  open: boolean;
  onClose: () => void;
  outfits: ScoredOutfit[];
  items: Map<string, Item>;
  occasion: OccasionId;
  onPicked: (index: number) => void;
}) {
  const { t, item: name } = useT();
  const [pair, setPair] = useState<[number, number]>([0, 1]);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const question = t('poll.question', { occasion: t(`occasion.${occasion}`) });
  const reply = t('poll.reply');
  const brand = t('app.name');
  const key = useMemo(() => pair.map((i) => outfits[i]?.itemIds.join()).join('|'), [pair, outfits]);

  useEffect(() => {
    if (!open) {
      setSent(false);
      setPair([0, 1]);
      return;
    }
    const a = outfits[pair[0]];
    const b = outfits[pair[1]];
    if (!a || !b) return;
    let alive = true;
    let objectUrl: string | null = null;
    setBlob(null);
    // Drawn as soon as the pair is picked, so "Share" can open the share
    // sheet straight from the tap (browsers only allow it right after one).
    pollImage([a.slots, b.slots], items, { question, reply, brand }).then((png) => {
      if (!alive) return;
      objectUrl = URL.createObjectURL(png);
      setBlob(png);
      setUrl(objectUrl);
    });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // `key` covers the two outfits; the strings change only with the language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key, question, reply, brand]);

  const toggle = (i: number) => {
    if (pair.includes(i)) return;
    // Picking a third look replaces the older of the two.
    setPair(([, second]) => [second, i]);
  };

  const share = async () => {
    if (!blob) return;
    const res = await shareImage(blob, FILE, `${question} ${reply}`);
    if (res === 'cancelled') return;
    if (res === 'unsupported') {
      downloadBlob(blob, FILE);
      toast(t('poll.saved'));
    }
    setSent(true);
  };

  const save = () => {
    if (!blob) return;
    downloadBlob(blob, FILE);
    toast(t('poll.saved'));
    setSent(true);
  };

  const picked = (letter: 0 | 1) => {
    onPicked(pair[letter]);
    toast(t('poll.noted'));
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('poll.title')}>
      <div className="space-y-4 pb-4">
        <p className="text-stone-700 dark:text-stone-300">{t('poll.pick')}</p>
        <ol className="space-y-2" aria-label={t('poll.pick')}>
          {outfits.map((o, i) => {
            const at = pair.indexOf(i);
            const worn = o.itemIds.map((id) => items.get(id)).filter((x): x is Item => !!x);
            return (
              <li key={o.itemIds.join()}>
                <button
                  type="button"
                  aria-pressed={at >= 0}
                  data-testid="poll-option"
                  onClick={() => toggle(i)}
                  className={`flex min-h-14 w-full items-center gap-2 rounded-2xl p-2 text-left ring-1 ${at >= 0 ? 'bg-emerald-50 ring-emerald-600 dark:bg-emerald-950 dark:ring-emerald-400' : 'bg-white ring-stone-200 dark:bg-stone-900 dark:ring-stone-800'}`}
                >
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-full font-bold ${at >= 0 ? 'bg-emerald-700 text-white' : 'bg-stone-200 text-stone-500 dark:bg-stone-800'}`}>
                    {at === 0 ? 'A' : at === 1 ? 'B' : i + 1}
                  </span>
                  <span className="flex flex-1 gap-1 overflow-hidden" aria-label={worn.map((x) => name(x)).join(', ')}>
                    {worn.map((x) => (
                      <ItemImage key={x.id} item={x} className="size-10 shrink-0 rounded-lg" />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="overflow-hidden rounded-2xl ring-1 ring-stone-200 dark:ring-stone-800">
          {url && blob ? (
            <img src={url} alt={question} data-testid="poll-image" className="w-full" />
          ) : (
            <p className="aspect-[108/70] p-6 text-center text-stone-500" role="status">
              {t('common.loading')}
            </p>
          )}
        </div>
        <p className="flex items-start gap-2 text-sm text-emerald-800 dark:text-emerald-300">
          <Icon name="shield" size={18} className="mt-0.5 shrink-0" /> {t('poll.privacy')}
        </p>

        <div className="flex gap-2">
          <Button variant="secondary" icon="download" onClick={save} disabled={!blob}>
            {t('poll.save')}
          </Button>
          <Button className="flex-1" icon="share" onClick={share} disabled={!blob}>
            {t('poll.share')}
          </Button>
        </div>

        {sent && (
          <section className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800" data-testid="poll-result">
            <p className="font-semibold">{t('poll.which')}</p>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => picked(0)}>
                {t('poll.won', { letter: 'A' })}
              </Button>
              <Button variant="secondary" className="flex-1" onClick={() => picked(1)}>
                {t('poll.won', { letter: 'B' })}
              </Button>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400">{t('poll.learn')}</p>
          </section>
        )}
      </div>
    </Sheet>
  );
}
