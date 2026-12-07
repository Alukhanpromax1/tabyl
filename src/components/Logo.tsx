import { useTranslation } from 'react-i18next';

type Props = {
  variant?: 'full' | 'mark';
  tone?: 'color' | 'white';
  size?: number; // height of the mark in px
  className?: string;
  label?: boolean;
};

/** Tabyl mark: a map pin with a house inside — "found, back home". */
export function LogoMark({ tone = 'color', size = 32, className }: { tone?: 'color' | 'white'; size?: number; className?: string }) {
  const pin = tone === 'white' ? '#FFFFFF' : 'var(--primary)';
  const house = tone === 'white' ? 'var(--primary)' : 'var(--surface)';
  return (
    <svg
      viewBox="0 0 200 210"
      width={(size * 200) / 210}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M100 198C100 198 28 132 28 90a72 72 0 0 1 144 0c0 42-72 108-72 108Z" fill={pin} />
      <path d="M100 54 137 85v34H63V85Z" fill={house} stroke={house} strokeWidth="9" strokeLinejoin="round" />
      <rect x="91" y="97" width="18" height="22" rx="4" fill={pin} />
    </svg>
  );
}

export function Logo({ variant = 'full', tone = 'color', size = 32, className = '', label = true }: Props) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex items-center gap-2 select-none ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label ? 'Tabyl' : undefined}
      title={label ? t('common.logoLabel') : undefined}
    >
      <LogoMark tone={tone} size={size} />
      {variant === 'full' && (
        <span
          aria-hidden="true"
          className="font-extrabold leading-none tracking-[-0.03em]"
          style={{ fontSize: size * 0.82, color: tone === 'white' ? '#FFFFFF' : 'var(--primary-ink)' }}
        >
          tabyl
        </span>
      )}
    </span>
  );
}
