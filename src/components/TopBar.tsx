import { Moon, Sun, ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from './Logo';
import { setLang, type Lang } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import type { ReactNode } from 'react';

export function LangSwitch({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const current = i18n.language as Lang;
  return (
    <div role="group" aria-label={t('common.language')} className="inline-flex rounded-full bg-primary-soft p-1">
      {(['kk', 'ru'] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={current === l}
          title={l === 'kk' ? t('common.langKkFull') : t('common.langRuFull')}
          onClick={() => setLang(l)}
          className={`min-h-10 min-w-12 rounded-full px-3 text-[14px] font-bold transition duration-200 ease-tabyl max-[300px]:min-w-9 max-[300px]:px-1.5
            ${compact ? 'min-w-11 px-2.5' : ''}
            ${current === l ? 'bg-surface text-primary-ink shadow-soft' : 'text-muted hover:text-primary-ink'}`}
        >
          {l === 'kk' ? t('common.langKk') : t('common.langRu')}
          {/* the accessible name keeps the visible label ("ҚАЗ") and spells it out */}
          <span className="sr-only"> — {l === 'kk' ? t('common.langKkFull') : t('common.langRuFull')}</span>
        </button>
      ))}
    </div>
  );
}

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? t('common.themeLight') : t('common.themeDark')}
      title={dark ? t('common.themeLight') : t('common.themeDark')}
      className="inline-flex size-12 items-center justify-center rounded-full text-primary-ink hover:bg-primary-soft transition max-[300px]:hidden"
    >
      {dark ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
    </button>
  );
}

type TopBarProps = {
  back?: string | (() => void);
  title?: string;
  right?: ReactNode;
  logo?: 'full' | 'mark' | false;
  theme?: boolean;
  lang?: boolean;
  logoTo?: string;
};

export function TopBar({ back, title, right, logo = 'full', theme = false, lang = true, logoTo = '/' }: TopBarProps) {
  const { t } = useTranslation();
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-[500] bg-bg/90 backdrop-blur-md pt-[var(--safe-top)]">
      <div className="mx-auto flex h-16 max-w-2xl items-center gap-2 px-4 max-[300px]:gap-1 max-[300px]:px-2">
        {back && (
          <button
            type="button"
            onClick={() => (typeof back === 'string' ? nav(back) : back())}
            aria-label={t('common.back')}
            className="-ml-2 inline-flex size-12 items-center justify-center rounded-full text-primary-ink hover:bg-primary-soft"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
        )}
        {title ? (
          <h1 className="line-clamp-2 min-w-0 text-[19px] leading-tight">{title}</h1>
        ) : logo ? (
          <Link to={logoTo} aria-label={t('common.logoLabel')} className="rounded-lg">
            {/* at 200% zoom on a small phone (~195 px) the wordmark gives way to the mark */}
            <Logo variant={logo} size={30} label={false} className={logo === 'full' ? 'max-[300px]:hidden' : ''} />
            {logo === 'full' && <Logo variant="mark" size={30} label={false} className="min-[301px]:hidden" />}
          </Link>
        ) : null}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {right}
          {theme && <ThemeToggle />}
          {lang && <LangSwitch />}
        </div>
      </div>
    </header>
  );
}
