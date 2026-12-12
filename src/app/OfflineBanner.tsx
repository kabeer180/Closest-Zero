import { useOnline } from '../hooks/data';
import { useT } from '../i18n';

export function OfflineBanner() {
  const online = useOnline();
  const { t } = useT();
  if (online) return null;
  return (
    <p role="status" className="bg-stone-800 px-4 py-2 text-center text-sm text-white dark:bg-stone-200 dark:text-stone-900">
      {t('app.offline')}
    </p>
  );
}
