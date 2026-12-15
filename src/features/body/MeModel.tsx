import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type BodyRow } from '../../db/db';
import { useT } from '../../i18n';
import { toast } from '../../store/ui';
import { useMl, featureOn, bytesNeeded, bytesOf } from '../../ml/store';
import { closePose } from '../../body/pose';
import { formatBytes } from '../../lib/format';
import { Button, PageHeader } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { BodyCamera, type Shot } from './BodyCamera';

const card = 'rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800';

function BlobImg({ blob, alt }: { blob: Blob; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url ? <img src={url} alt={alt} className="aspect-[3/4] w-full rounded-xl bg-stone-200 object-contain dark:bg-stone-800" /> : null;
}

/**
 * The Me-Model: consent first, then the guided camera, then a review before
 * anything is saved. Delete any time.
 */
export function MeModel() {
  const { t } = useT();
  const [, navigate] = useLocation();
  const rows = useLiveQuery(() => db.body.toArray(), []);
  const ml = useMl();
  const [consent, setConsent] = useState({ me: false, store: false });
  const [stage, setStage] = useState<'home' | 'camera' | 'review'>('home');
  const [shots, setShots] = useState<Shot[]>([]);

  useEffect(() => {
    void ml.refresh();
    return () => closePose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = featureOn(ml.have, 'body');
  const start = async () => {
    if (!ready) {
      await ml.enable('body');
      if (!featureOn(useMl.getState().have, 'body')) return;
    }
    setStage('camera');
  };
  const save = async () => {
    const now = Date.now();
    const out: BodyRow[] = shots.map((s) => ({ view: s.view, photo: s.blob, width: s.width, height: s.height, landmarks: s.landmarks, takenAt: now }));
    await db.transaction('rw', db.body, async () => {
      await db.body.clear();
      await db.body.bulkPut(out);
    });
    setShots([]);
    setStage('home');
    toast(t('body.saved'));
  };
  const remove = async () => {
    if (!confirm(t('body.deleteConfirm'))) return;
    await db.body.clear();
    toast(t('body.deleted'));
  };

  if (stage === 'camera')
    return (
      <BodyCamera
        onCancel={() => setStage('home')}
        onDone={(s) => {
          setShots(s);
          setStage('review');
        }}
      />
    );

  const order = (v: { view: string }) => (v.view === 'front' ? 0 : 1);

  if (stage === 'review')
    return (
      <>
        <PageHeader title={t('body.review')} back={() => setStage('home')} />
        <div className="space-y-4 px-4 pb-6">
          <div className="grid grid-cols-2 gap-3">
            {[...shots].sort((a, b) => order(a) - order(b)).map((s) => (
              <figure key={s.view}>
                <BlobImg blob={s.blob} alt={t(s.view === 'front' ? 'body.front' : 'body.side')} />
                <figcaption className="mt-1 text-center text-sm text-stone-600 dark:text-stone-400">{t(s.view === 'front' ? 'body.front' : 'body.side')}</figcaption>
              </figure>
            ))}
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-400">{t('body.private')}</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStage('camera')}>
              {t('body.retake')}
            </Button>
            <Button className="flex-1" icon="check" onClick={save}>
              {t('body.save')}
            </Button>
          </div>
        </div>
      </>
    );

  const have = rows && rows.length > 0;
  const busy = ml.busy === 'body';

  return (
    <>
      <PageHeader title={t('body.title')} subtitle={t('body.subtitle')} back={() => navigate('/me')} />
      <div className="space-y-4 px-4 pb-6">
        {have ? (
          <>
            <div className="grid grid-cols-2 gap-3" data-testid="body-photos">
              {[...rows].sort((a, b) => order(a) - order(b)).map((r) => (
                <figure key={r.view}>
                  <BlobImg blob={r.photo} alt={t(r.view === 'front' ? 'body.front' : 'body.side')} />
                  <figcaption className="mt-1 text-center text-sm text-stone-600 dark:text-stone-400">{t(r.view === 'front' ? 'body.front' : 'body.side')}</figcaption>
                </figure>
              ))}
            </div>
            <p className={`${card} text-stone-700 dark:text-stone-300`}>{t('body.ready')}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon="camera" onClick={start} disabled={busy}>
                {t('body.retake')}
              </Button>
              <Button variant="danger" icon="trash" onClick={remove}>
                {t('body.delete')}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className={`${card} space-y-3`}>
              <p>{t('body.what')}</p>
              <p className="flex gap-2 text-sm text-emerald-900 dark:text-emerald-200">
                <Icon name="shield" className="mt-0.5 shrink-0" />
                <span>{t('body.private')}</span>
              </p>
              <p className="text-sm text-stone-600 dark:text-stone-400">{t('body.respect')}</p>
            </div>
            <div className={card}>
              <h2 className="mb-2 font-semibold">{t('body.tipsTitle')}</h2>
              <ul className="list-disc space-y-1 pl-5 text-stone-700 dark:text-stone-300">
                <li>{t('body.tip1')}</li>
                <li>{t('body.tip2')}</li>
                <li>{t('body.tip3')}</li>
              </ul>
            </div>
            <fieldset className={`${card} space-y-3`}>
              {(['me', 'store'] as const).map((k) => (
                <label key={k} className="flex min-h-11 items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 accent-emerald-700"
                    checked={consent[k]}
                    onChange={(e) => setConsent((c) => ({ ...c, [k]: e.target.checked }))}
                  />
                  <span>{t(k === 'me' ? 'body.consentMe' : 'body.consentStore')}</span>
                </label>
              ))}
            </fieldset>
            <Button className="w-full" icon="camera" disabled={!consent.me || !consent.store || busy} onClick={start}>
              {busy
                ? t('body.downloading', { pct: Math.round(ml.progress * 100) })
                : ready
                  ? t('body.start')
                  : t('body.download', { size: formatBytes(bytesNeeded(ml.have, 'body')) })}
            </Button>
            {!ready && !busy && <p className="text-sm text-stone-600 dark:text-stone-400">{t('body.downloadNote')}</p>}
            {ml.error === 'body' && (
              <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                {t('smart.error')}
              </p>
            )}
          </>
        )}
        {ready && (
          <button type="button" className="min-h-11 text-sm text-stone-600 underline dark:text-stone-400" onClick={() => ml.disable('body').then(closePose)}>
            {t('body.removeChecker', { size: formatBytes(bytesOf('body')) })}
          </button>
        )}
      </div>
    </>
  );
}
