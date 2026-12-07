import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'soft' | 'outline' | 'alarm' | 'alarmOutline' | 'safe' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'xl';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:brightness-95 active:brightness-90 shadow-soft',
  soft: 'bg-primary-soft text-primary-ink hover:brightness-[.97] active:brightness-95',
  outline: 'bg-surface text-primary-ink border-2 border-line hover:border-primary active:brightness-95',
  alarm: 'bg-alarm text-on-alarm hover:brightness-95 active:brightness-90 shadow-soft font-bold',
  alarmOutline: 'bg-surface text-alarm border-2 border-alarm hover:bg-alarm/5 active:brightness-95 !font-bold',
  safe: 'bg-safe text-on-safe hover:brightness-95 active:brightness-90 shadow-soft font-bold',
  ghost: 'bg-transparent text-primary hover:bg-primary-soft active:brightness-95',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-12 px-4 text-[15px] rounded-[14px]',
  md: 'min-h-14 px-5 text-[17px] rounded-[16px]',
  xl: 'min-h-[72px] px-6 text-[20px] rounded-[18px]',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  block?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', size = 'md', loading, icon, iconRight, block = true, className = '', children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`relative inline-flex items-center justify-center gap-2.5 font-semibold leading-tight text-center
        transition-[transform,filter,background-color,border-color] duration-200 ease-tabyl active:scale-[.98]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none
        ${block ? 'w-full' : ''} ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : icon}
      <span className="min-w-0">{children}</span>
      {iconRight}
    </button>
  );
});

/** Same look as Button, for real links (tel:, external, routes). */
export function LinkButton({
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode }) {
  return (
    <a
      className={`relative inline-flex w-full items-center justify-center gap-2.5 font-semibold leading-tight text-center no-underline
        transition-[transform,filter,background-color] duration-200 ease-tabyl active:scale-[.98] select-none
        ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </a>
  );
}

export function IconButton({
  label,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`inline-flex size-12 items-center justify-center rounded-full text-primary-ink hover:bg-primary-soft
        active:scale-[.96] transition duration-200 ease-tabyl ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
