import { useState } from 'react';
import { useLocation } from 'wouter';
import { Button, Chip } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { CityPicker } from '../../components/CityPicker';
import { ColourGrid } from '../../components/ColourGrid';
import { useT } from '../../i18n';
import { useSettings } from '../../store/settings';
import { OCCASIONS, STYLE_GOALS } from '../../data/occasions';
import { loadSampleCloset, savePrefs } from '../../db/repo';
import type { City, OccasionId, StyleGoal } from '../../types/domain';

const TOTAL = 6;

/** Six short steps; everything can be skipped and changed later in Me. */
export function Onboarding() {
  const { t } = useT();
  const { lang, setLang } = useSettings();
  const [, navigate] = useLocation();
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<StyleGoal[]>([]);
  const [city, setCity] = useState<City | null>(null);
  const [occasions, setOccasions] = useState<OccasionId[]>(['college']);
  const [loved, setLoved] = useState<string[]>([]);
  const [avoided, setAvoided] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const finish = async (withSample: boolean) => {
    setBusy(true);
    if (withSample) await loadSampleCloset();
    navigate(withSample ? '/' : '/add');
    await savePrefs({
      styleGoals: goals,
      city,
      usualOccasions: occasions.length ? occasions : ['college'],
      lovedColours: loved,
      avoidedColours: avoided,
      onboardedAt: Date.now(),
    });
    // Ask the browser not to evict our data under storage pressure.
    void navigator.storage?.persist?.();
  };

  const next = () => setStep((s) => Math.min(TOTAL - 1, s + 1));
  const toggle = <T,>(list: T[], v: T, max = 99) => (list.includes(v) ? list.filter((x) => x !== v) : list.length < max ? [...list, v] : list);

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-6 pb-safe">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-stone-600 dark:text-stone-400">{t('onb.step', { n: step + 1, total: TOTAL })}</p>
        <div className="flex gap-1" aria-hidden>
          {Array.from({ length: TOTAL }, (_, i) => (
            <span key={i} className={`h-1.5 w-6 rounded-full ${i <= step ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-stone-700'}`} />
          ))}
        </div>
      </div>

      <div className="flex-1">
        {step === 0 && (
          <div className="space-y-5">
            <div className="flex justify-end">
              <Button variant="secondary" icon="globe" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}>
                {lang === 'en' ? 'हिन्दी' : 'English'}
              </Button>
            </div>
            <div className="flex size-16 items-center justify-center rounded-3xl bg-emerald-700 text-white">
              <Icon name="closet" size={36} />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{t('app.name')}</h1>
            <p className="text-lg text-stone-700 dark:text-stone-300">{t('onb.welcome.body')}</p>
            <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
                <Icon name="shield" className="text-emerald-700 dark:text-emerald-400" />
                {t('onb.privacy.title')}
              </h2>
              <ul className="list-disc space-y-2 pl-5 text-stone-700 dark:text-stone-300">
                <li>{t('onb.privacy.p1')}</li>
                <li>{t('onb.privacy.p2')}</li>
                <li>{t('onb.privacy.p3')}</li>
              </ul>
            </div>
          </div>
        )}

        {step === 1 && (
          <StepBody title={t('onb.goals.title')} hint={t('onb.goals.hint')}>
            <div className="flex flex-wrap gap-2">
              {STYLE_GOALS.map((g) => (
                <Chip key={g.id} selected={goals.includes(g.id)} onClick={() => setGoals(toggle(goals, g.id, 3))}>
                  {t(`style.${g.id}`)}
                </Chip>
              ))}
            </div>
          </StepBody>
        )}

        {step === 2 && (
          <StepBody title={t('onb.city.title')} hint={t('onb.city.hint')}>
            <CityPicker value={city} onChange={setCity} />
          </StepBody>
        )}

        {step === 3 && (
          <StepBody title={t('onb.occasions.title')} hint={t('onb.occasions.hint')}>
            <div className="flex flex-wrap gap-2">
              {OCCASIONS.map((o) => (
                <Chip key={o.id} selected={occasions.includes(o.id)} onClick={() => setOccasions(toggle(occasions, o.id))}>
                  <span aria-hidden>{o.emoji}</span> {t(`occasion.${o.id}`)}
                </Chip>
              ))}
            </div>
          </StepBody>
        )}

        {step === 4 && (
          <StepBody title={t('onb.colours.title')} hint={t('onb.colours.hint')}>
            <ColourGrid
              loved={loved}
              avoided={avoided}
              onChange={(l, a) => {
                setLoved(l);
                setAvoided(a);
              }}
            />
          </StepBody>
        )}

        {step === 5 && (
          <div className="space-y-5 pt-6">
            <div className="flex size-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              <Icon name="check" size={36} />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{t('onb.finish.title')}</h1>
            <p className="text-lg text-stone-700 dark:text-stone-300">{t('onb.finish.body')}</p>
            <div className="flex flex-col gap-3">
              <Button icon="camera" disabled={busy} onClick={() => finish(false)} className="min-h-12 text-base">
                {t('onb.finish.add')}
              </Button>
              <Button variant="secondary" icon="sparkle" disabled={busy} onClick={() => finish(true)} className="min-h-12 text-base">
                {t('onb.finish.sample')}
              </Button>
            </div>
          </div>
        )}
      </div>

      {step < TOTAL - 1 && (
        <div className="sticky bottom-0 flex gap-3 bg-stone-50 py-4 dark:bg-stone-950">
          {step > 0 && (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              {t('common.back')}
            </Button>
          )}
          <Button className="min-h-12 flex-1 text-base" onClick={next}>
            {step === 0 ? t('onb.start') : t('common.next')}
          </Button>
        </div>
      )}
    </div>
  );
}

function StepBody({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="text-stone-700 dark:text-stone-300">{hint}</p>
      {children}
    </div>
  );
}
