import { Icon } from '../../components/Icon';
import { useT } from '../../i18n';
import type { WeatherState } from '../../hooks/data';
import { weatherIcon } from '../../services/weather';

export function WeatherBar({ weather }: { weather: WeatherState }) {
  const { t } = useT();
  let body: React.ReactNode;
  if (weather.status === 'none') body = <p className="text-sm">{t('plan.weatherNone')}</p>;
  else if (weather.status === 'loading') body = <p className="text-sm">{t('plan.weatherLoading')}</p>;
  else if (weather.status === 'error') body = <p className="text-sm">{t('plan.weatherError')}</p>;
  else {
    const w = weather.snapshot;
    const ago = Math.max(1, Math.round((Date.now() - w.fetchedAt) / 3_600_000));
    body = (
      <div className="flex items-center gap-3">
        <Icon name={weatherIcon(w.weatherCode)} size={32} className="shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <p className="font-semibold">
            {t('plan.weather', { temp: Math.round(w.feelsLikeC), min: Math.round(w.minC), max: Math.round(w.maxC), rain: w.rainProb })}
          </p>
          {weather.stale && <p className="text-sm text-stone-600 dark:text-stone-400">{t('plan.weatherStale', { ago: `${ago} h` })}</p>}
        </div>
      </div>
    );
  }
  return (
    <div className="mx-4 rounded-2xl bg-white px-4 py-3 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800" data-testid="weather">
      {body}
      {weather.status === 'ok' && (
        // CC BY 4.0 attribution required by Open-Meteo.
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-stone-600 underline dark:text-stone-400">
          {t('plan.attribution')}
        </a>
      )}
    </div>
  );
}
