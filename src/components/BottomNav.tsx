import { NavLink } from 'react-router-dom';
import { House, QrCode, History, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const items = [
  { to: '/app', end: true, icon: House, key: 'nav.home' },
  { to: '/app/tag', end: false, icon: QrCode, key: 'nav.tag' },
  { to: '/app/history', end: false, icon: History, key: 'nav.history' },
  { to: '/app/profile', end: false, icon: UserRound, key: 'nav.profile' },
] as const;

export function BottomNav() {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('nav.label')}
      className="no-print fixed inset-x-0 bottom-0 z-[600] border-t border-line bg-surface/95 backdrop-blur-md pb-[var(--safe-bottom)]"
    >
      <ul className="mx-auto grid h-16 max-w-2xl grid-cols-4 overflow-hidden">
        {items.map(({ to, end, icon: Icon, key }) => (
          <li key={to} className="min-w-0">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-16 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold transition-colors duration-200
                ${isActive ? 'text-primary' : 'text-muted hover:text-primary-ink'}`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-14 max-w-full items-center justify-center rounded-full transition-colors duration-200 ${isActive ? 'bg-primary-soft' : ''}`}
                  >
                    <Icon className="size-[22px]" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="max-w-full truncate px-0.5 max-[300px]:sr-only">{t(key)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
