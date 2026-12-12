import { useState } from 'react';
import { searchCities, nearestCity } from '../data/cities';
import type { City } from '../types/domain';
import { useT } from '../i18n';
import { Button } from './ui';
import { Icon } from './Icon';

/**
 * City search runs on a list bundled with the app, so typing sends nothing.
 * "Use my location" reads GPS on the phone and snaps to the nearest listed
 * city; the exact position is never stored or sent.
 */
export function CityPicker({ value, onChange }: { value: City | null; onChange: (c: City | null) => void }) {
  const { t } = useT();
  const [q, setQ] = useState('');
  const [gpsError, setGpsError] = useState(false);
  const results = q.trim() ? searchCities(q) : [];

  const useGps = () => {
    setGpsError(false);
    if (!('geolocation' in navigator)) return setGpsError(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => onChange(nearestCity(pos.coords.latitude, pos.coords.longitude)),
      () => setGpsError(true),
      { maximumAge: 3_600_000, timeout: 10_000 },
    );
  };

  return (
    <div className="space-y-3">
      {value && (
        <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 font-semibold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          <Icon name="location" />
          {value.name}, {value.state}
        </p>
      )}
      <label className="block">
        <span className="sr-only">{t('onb.city.search')}</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('onb.city.search')}
          autoComplete="off"
          className="min-h-12 w-full rounded-xl bg-white px-4 ring-1 ring-stone-300 dark:bg-stone-900 dark:ring-stone-700"
        />
      </label>
      {results.length > 0 && (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl bg-white ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-800">
          {results.map((c) => (
            <li key={`${c.name}-${c.state}`}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-100 dark:hover:bg-stone-800"
                onClick={() => {
                  onChange(c);
                  setQ('');
                }}
              >
                <span className="font-medium">{c.name}</span>
                <span className="text-sm text-stone-600 dark:text-stone-400">{c.state}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon="location" onClick={useGps}>
          {t('onb.city.gps')}
        </Button>
        <Button variant="ghost" onClick={() => onChange(null)}>
          {t('onb.city.none')}
        </Button>
      </div>
      {gpsError && <p className="text-sm text-red-700 dark:text-red-400">{t('onb.city.gpsError')}</p>}
    </div>
  );
}
