import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { usePrefs } from '../../hooks/data';
import { deleteEverything, loadSampleCloset, removeSampleCloset, savePrefs } from '../../db/repo';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSettings, type Theme } from '../../store/settings';
import { useT } from '../../i18n';
import { toast } from '../../store/ui';
import { exportBackup, importBackup, downloadBlob } from '../../services/backup';
import { buildIcs, googleCalendarUrl } from '../../services/reminder';
import { todayISO } from '../../lib/dates';
import { useInstallPrompt } from '../../lib/install';
import { OCCASIONS, STYLE_GOALS } from '../../data/occasions';
import { PALETTE } from '../../colour/palette';
import type { City, StyleGoal, OccasionId } from '../../types/domain';
import { Button, Chip, IconButton, PageHeader, Section, Sheet, Toggle3 } from '../../components/ui';
import { CityPicker } from '../../components/CityPicker';
import { ColourGrid, Swatch } from '../../components/ColourGrid';
import { Icon, type IconName } from '../../components/Icon';
import { formatBytes } from '../../lib/format';
import { SmartFeatures } from './SmartFeatures';

const card = 'rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800';

export function Me() {
  const { t, colour } = useT();
  const { lang, setLang, theme, setTheme } = useSettings();
  const prefs = usePrefs();
  const install = useInstallPrompt();
  const [sheet, setSheet] = useState<'city' | 'colours' | 'pair' | null>(null);
  const [pairA, setPairA] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ used: number; persisted: boolean } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const hasSample = useLiveQuery(async () => (await db.items.filter((i) => i.tags.includes('sample')).count()) > 0, []);

  useEffect(() => {
    (async () => {
      const est = await navigator.storage?.estimate?.();
      const persisted = (await navigator.storage?.persisted?.()) ?? false;
      setStorage({ used: est?.usage ?? 0, persisted });
    })();
  }, [hasSample]);

  if (!prefs) return <PageHeader title={t('me.title')} />;

  const appUrl = location.href.split('#')[0]!;
  const toggle = <T,>(list: T[], v: T, max = 99) => (list.includes(v) ? list.filter((x) => x !== v) : list.length < max ? [...list, v] : list);

  const doExport = async () => {
    downloadBlob(await exportBackup(), `closet-zero-backup-${todayISO()}.zip`);
    toast(t('me.exported'));
  };
  const doImport = async (file?: File) => {
    if (!file || !confirm(t('me.importConfirm'))) return;
    try {
      const n = await importBackup(file);
      toast(t('me.imported', { n }));
    } catch {
      toast(t('me.importError'));
    }
  };
  const doDeleteAll = async () => {
    if (!confirm(t('me.deleteConfirm'))) return;
    await deleteEverything();
    location.replace(appUrl);
  };

  return (
    <>
      <PageHeader title={t('me.title')} />

      <Section>
        <div className={`${card} space-y-4`}>
          <Row label={t('me.language')}>
            <Toggle3 label={t('me.language')} value={lang} onChange={(v) => setLang(v as 'en' | 'hi')} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिन्दी' }]} />
          </Row>
          <Row label={t('me.theme')}>
            <Toggle3
              label={t('me.theme')}
              value={theme}
              onChange={(v) => setTheme(v as Theme)}
              options={(['system', 'light', 'dark'] as const).map((v) => ({ value: v, label: t(`me.theme.${v}`) }))}
            />
          </Row>
          {install && (
            <Button icon="download" className="w-full" onClick={install}>
              {t('me.install')}
            </Button>
          )}
        </div>
      </Section>

      <Section>
        <div className={`${card} space-y-5`}>
          <Row label={t('me.city')}>
            <Button variant="secondary" icon="location" onClick={() => setSheet('city')}>
              {prefs.city ? prefs.city.name : t('me.cityNone')}
            </Button>
          </Row>
          <Sub label={t('me.style')}>
            {STYLE_GOALS.map((g) => (
              <Chip key={g.id} selected={prefs.styleGoals.includes(g.id)} onClick={() => savePrefs({ styleGoals: toggle<StyleGoal>(prefs.styleGoals, g.id, 3) })}>
                {t(`style.${g.id}`)}
              </Chip>
            ))}
          </Sub>
          <Sub label={t('me.occasions')}>
            {OCCASIONS.map((o) => (
              <Chip key={o.id} selected={prefs.usualOccasions.includes(o.id)} onClick={() => savePrefs({ usualOccasions: toggle<OccasionId>(prefs.usualOccasions, o.id) })}>
                {t(`occasion.${o.id}`)}
              </Chip>
            ))}
          </Sub>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">{t('me.colours')}</p>
              <Button variant="ghost" onClick={() => setSheet('colours')}>
                {t('common.change')}
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {prefs.lovedColours.map((c) => (
                <span key={c} className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs dark:bg-emerald-950">
                  <Icon name="heart" size={12} /> <Swatch id={c} size={14} /> {colour(c)}
                </span>
              ))}
              {prefs.avoidedColours.map((c) => (
                <span key={c} className="flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-xs dark:bg-red-950">
                  <Icon name="close" size={12} /> <Swatch id={c} size={14} /> {colour(c)}
                </span>
              ))}
              {!prefs.lovedColours.length && !prefs.avoidedColours.length && <span className="text-sm text-stone-500">{t('common.none')}</span>}
            </div>
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold text-stone-700 dark:text-stone-300">{t('me.neverTogether')}</p>
            <p className="mb-2 text-sm text-stone-600 dark:text-stone-400">{t('me.neverTogether.hint')}</p>
            <ul className="mb-2 flex flex-wrap gap-2">
              {prefs.neverTogether.map(([a, b], i) => (
                <li key={`${a}-${b}`} className="flex items-center gap-1.5 rounded-full bg-stone-100 py-0.5 pl-3 text-sm dark:bg-stone-800">
                  <Swatch id={a} size={14} /> {colour(a)} + <Swatch id={b} size={14} /> {colour(b)}
                  <IconButton icon="close" label={t('common.delete')} onClick={() => savePrefs({ neverTogether: prefs.neverTogether.filter((_, j) => j !== i) })} />
                </li>
              ))}
            </ul>
            <Button variant="secondary" icon="plus" onClick={() => (setPairA(null), setSheet('pair'))}>
              {t('me.neverTogether.add')}
            </Button>
          </div>
        </div>
      </Section>

      <Section title={t('smart.title')}>
        <SmartFeatures className={card} />
      </Section>

      <Section>
        <nav className={`${card} p-0`}>
          <NavRow href="/me-model" icon="body" label={t('me.body')} hint={t('me.bodyHint')} />
        </nav>
      </Section>

      <Section title={t('me.reminder')}>
        <div className={`${card} space-y-3`}>
          <label className="flex items-center justify-between gap-3">
            <span className="font-medium">{t('me.reminderTime')}</span>
            <input
              type="time"
              value={prefs.reminderTime}
              onChange={(e) => e.target.value && savePrefs({ reminderTime: e.target.value })}
              className="min-h-11 rounded-xl bg-stone-100 px-3 dark:bg-stone-800"
            />
          </label>
          <Button
            variant="secondary"
            icon="bell"
            className="w-full"
            onClick={() => downloadBlob(new Blob([buildIcs(prefs.reminderTime, appUrl, t('me.reminder.title'))], { type: 'text/calendar' }), 'closet-zero-reminder.ics')}
          >
            {t('me.reminder.ics')}
          </Button>
          <p className="text-sm text-stone-600 dark:text-stone-400">{t('me.reminder.icsNote')}</p>
          <a
            href={googleCalendarUrl(prefs.reminderTime, appUrl, t('me.reminder.title'))}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 dark:text-stone-300 dark:ring-stone-700"
          >
            {t('me.reminder.google')}
          </a>
          <p className="text-sm text-stone-600 dark:text-stone-400">{t('me.reminder.googleNote')}</p>
        </div>
      </Section>

      <Section title={t('me.data')}>
        <div className={`${card} space-y-3`}>
          {storage && (
            <p className="text-sm text-stone-700 dark:text-stone-300">
              {t('me.storage', { used: formatBytes(storage.used) })}. {storage.persisted ? t('me.persisted') : t('me.notPersisted')}
            </p>
          )}
          <Button variant="secondary" icon="download" className="w-full" onClick={doExport}>
            {t('me.export')}
          </Button>
          <Button variant="secondary" icon="upload" className="w-full" onClick={() => importRef.current?.click()}>
            {t('me.import')}
          </Button>
          <input ref={importRef} type="file" accept=".zip,application/zip" className="hidden" onChange={(e) => (doImport(e.target.files?.[0]), (e.target.value = ''))} />
          {hasSample ? (
            <Button variant="secondary" className="w-full" onClick={async () => (await removeSampleCloset(), toast(t('me.sample.removed')))}>
              {t('me.sample.remove')}
            </Button>
          ) : (
            <Button variant="secondary" icon="sparkle" className="w-full" onClick={async () => (await loadSampleCloset(), toast(t('me.sample.added')))}>
              {t('me.sample.add')}
            </Button>
          )}
          <Button variant="danger" icon="trash" className="w-full" onClick={doDeleteAll}>
            {t('me.deleteAll')}
          </Button>
        </div>
      </Section>

      <Section>
        <nav className={`${card} divide-y divide-stone-200 p-0 dark:divide-stone-800`}>
          <NavRow href="/privacy" icon="shield" label={t('me.privacy')} />
          <NavRow href="/about" icon="info" label={t('me.about')} />
          <NavRow href="/stats" icon="chart" label={t('me.stats')} />
        </nav>
      </Section>

      <Sheet open={sheet === 'city'} onClose={() => setSheet(null)} title={t('me.city')}>
        <CityPicker
          value={prefs.city}
          onChange={async (c: City | null) => {
            await savePrefs({ city: c });
            setSheet(null);
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'colours'} onClose={() => setSheet(null)} title={t('me.colours')}>
        <ColourGrid loved={prefs.lovedColours} avoided={prefs.avoidedColours} onChange={(l, a) => savePrefs({ lovedColours: l, avoidedColours: a })} />
      </Sheet>
      <Sheet open={sheet === 'pair'} onClose={() => setSheet(null)} title={pairA ? `${colour(pairA)} + …` : t('me.neverTogether.add')}>
        <ul className="grid grid-cols-4 gap-2">
          {PALETTE.filter((c) => c.id !== pairA).map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={async () => {
                  if (!pairA) return setPairA(c.id);
                  await savePrefs({ neverTogether: [...prefs.neverTogether, [pairA, c.id]] });
                  setSheet(null);
                }}
                className="flex w-full flex-col items-center gap-1 rounded-2xl p-1.5 text-xs hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <span className="size-10 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} aria-hidden />
                <span className="line-clamp-1">{colour(c.id)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-medium">{label}</span>
      {children}
    </div>
  );
}

function Sub({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-stone-700 dark:text-stone-300">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function NavRow({ href, icon, label, hint }: { href: string; icon: IconName; label: string; hint?: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium">
      <Icon name={icon} className="text-stone-500" />
      <span className="flex-1">
        {label}
        {hint && <span className="block text-sm font-normal text-stone-600 dark:text-stone-400">{hint}</span>}
      </span>
      <Icon name="chevron" size={18} className="text-stone-400" />
    </Link>
  );
}
