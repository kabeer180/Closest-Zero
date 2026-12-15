import { useLocation } from 'wouter';
import { useT, type MessageKey } from '../../i18n';
import { PageHeader } from '../../components/ui';

const SECTIONS = ['stored', 'sent', 'models', 'body', 'never', 'rights'] as const;

export function Privacy() {
  const { t } = useT();
  const [, navigate] = useLocation();
  return (
    <>
      <PageHeader title={t('privacy.title')} back={() => navigate('/me')} />
      <div className="space-y-4 px-4">
        {SECTIONS.map((s) => (
          <section key={s} className="rounded-2xl bg-white p-4 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
            <h2 className="mb-1 font-semibold">{t(`privacy.${s}.title` as MessageKey)}</h2>
            <p className="text-stone-700 dark:text-stone-300">{t(`privacy.${s}.body` as MessageKey)}</p>
          </section>
        ))}
      </div>
    </>
  );
}
