import { Link, useLocation } from 'wouter';
import { Icon, type IconName } from '../components/Icon';
import { useT, type MessageKey } from '../i18n';

const TABS: { path: string; icon: IconName; label: MessageKey; match: string[] }[] = [
  { path: '/', icon: 'tomorrow', label: 'nav.tomorrow', match: ['/'] },
  { path: '/closet', icon: 'closet', label: 'nav.closet', match: ['/closet', '/add'] },
  { path: '/build', icon: 'build', label: 'nav.build', match: ['/build'] },
  { path: '/me', icon: 'me', label: 'nav.me', match: ['/me', '/privacy', '/about', '/stats'] },
];

export function TabBar() {
  const [loc] = useLocation();
  const { t } = useT();
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95"
    >
      <ul className="mx-auto flex max-w-lg">
        {TABS.map((tab) => {
          const active = tab.match.includes(loc);
          return (
            <li key={tab.path} className="flex-1">
              <Link
                href={tab.path}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Icon name={tab.icon} size={24} />
                {t(tab.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
