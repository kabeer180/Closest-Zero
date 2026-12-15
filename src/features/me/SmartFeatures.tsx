import { useEffect } from 'react';
import { useT } from '../../i18n';
import { bytesNeeded, bytesOf, featureOn, useMl } from '../../ml/store';
import { FEATURE_FILES, MODELS, type Feature } from '../../ml/models';
import { Button } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { formatBytes } from '../../lib/format';
import { useOnline } from '../../hooks/data';

// The Me-Model's pose checker is turned on from its own screen, where it is used.
const FEATURES: Exclude<Feature, 'body'>[] = ['cutout', 'tagger'];

/**
 * Opt-in on-device AI. Each feature is one download, shown with its size and
 * where it comes from before anything is fetched. Photos never leave the phone:
 * the models come to the photos, not the other way round.
 */
export function SmartFeatures({ className }: { className: string }) {
  const { t } = useT();
  const { have, busy, progress, error, refresh, enable, disable } = useMl();
  const online = useOnline();

  // Check what is really on the phone each time (the browser may have cleared it).
  useEffect(() => void refresh(), [refresh]);

  return (
    <div className={`${className} space-y-5`}>
      {FEATURES.map((f) => {
        const on = featureOn(have, f);
        const need = bytesNeeded(have, f);
        const loading = busy === f;
        return (
          <div key={f} className="space-y-2" aria-busy={loading}>
            <div className="flex items-start gap-3">
              <Icon name={f === 'cutout' ? 'image' : 'sparkle'} className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <div className="flex-1">
                <p className="font-semibold">{t(`smart.${f}`)}</p>
                <p className="text-sm text-stone-600 dark:text-stone-400">{t(`smart.${f}.what`)}</p>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                  {on
                    ? t('smart.onSize', { size: formatBytes(bytesOf(f)) })
                    : t(FEATURE_FILES[f].some((id) => !have[id] && MODELS[id].host !== 'app') ? 'smart.sizeHf' : 'smart.sizeApp', { size: formatBytes(need) })}
                </p>
              </div>
            </div>
            {loading ? (
              <div role="status" aria-live="polite">
                <div className="h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                  <div className="h-full bg-emerald-600 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{t('smart.downloading', { pct: Math.round(progress * 100) })}</p>
              </div>
            ) : on ? (
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                  <Icon name="check" size={18} /> {t('smart.on')}
                </span>
                <Button variant="ghost" icon="trash" onClick={() => disable(f)}>
                  {t('smart.remove')}
                </Button>
              </div>
            ) : (
              <Button variant="secondary" icon="download" className="w-full" disabled={!online || !!busy} onClick={() => enable(f)}>
                {t('smart.turnOn', { size: formatBytes(need) })}
              </Button>
            )}
            {error === f && !loading && <p className="text-sm text-red-700 dark:text-red-400">{t('smart.error')}</p>}
          </div>
        );
      })}
      <p className="flex items-start gap-2 text-sm text-emerald-800 dark:text-emerald-300">
        <Icon name="shield" size={18} className="mt-0.5 shrink-0" /> {t('smart.privacy')}
      </p>
    </div>
  );
}
