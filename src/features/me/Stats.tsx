import { useLocation } from 'wouter';
import { useLiveQuery } from 'dexie-react-hooks';
import { getStats, type Stats } from '../../db/repo';
import { useT, formatDate } from '../../i18n';
import { toast } from '../../store/ui';
import { addDays, todayISO } from '../../lib/dates';
import { Button, PageHeader } from '../../components/ui';

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** The brief's success metrics, measured on the phone only. */
export function summarise(s: Stats, today = todayISO()) {
  const weekStart = addDays(today, -6);
  const med = median(s.lockTimesMs);
  return {
    firstOpen: s.firstOpen,
    daysActive: s.daysOpened.length,
    lastWeek: s.daysOpened.filter((d) => d >= weekStart && d <= today).length,
    suggested: s.suggested,
    rated: s.rated,
    wouldWearPct: s.rated ? Math.round((s.wouldWear / s.rated) * 100) : null,
    medianLockS: med === null ? null : Math.round(med / 1000),
  };
}

export function StatsPage() {
  const { t, lang } = useT();
  const [, navigate] = useLocation();
  const stats = useLiveQuery(() => getStats(), []);
  if (!stats) return <PageHeader title={t('stats.title')} back={() => navigate('/me')} />;
  const s = summarise(stats);
  const rows: [string, string][] = [
    [t('stats.firstOpen'), formatDate(lang, s.firstOpen, { day: 'numeric', month: 'short', year: 'numeric' })],
    [t('stats.daysActive'), String(s.daysActive)],
    [t('stats.lastWeek'), `${s.lastWeek} / 7`],
    [t('stats.suggested'), String(s.suggested)],
    [t('stats.rated'), String(s.rated)],
    [t('stats.wouldWear'), s.wouldWearPct === null ? '—' : `${s.wouldWearPct}%`],
    [t('stats.lockTime'), s.medianLockS === null ? '—' : t('stats.seconds', { n: s.medianLockS })],
  ];
  const share = async () => {
    const text = `Closet Zero tester stats\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* cancelled: fall back to copying */
      }
    }
    await navigator.clipboard?.writeText(text);
    toast(t('stats.copied'));
  };
  return (
    <>
      <PageHeader title={t('stats.title')} back={() => navigate('/me')} />
      <div className="space-y-4 px-4">
        <p className="text-stone-600 dark:text-stone-400">{t('stats.hint')}</p>
        <dl className="divide-y divide-stone-200 rounded-2xl bg-white px-4 ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-800">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-3">
              <dt className="text-stone-700 dark:text-stone-300">{k}</dt>
              <dd className="font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <Button className="w-full" onClick={share}>
          {t('stats.share')}
        </Button>
      </div>
    </>
  );
}
