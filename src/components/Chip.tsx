import { Check, X } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Chip({
  selected,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex min-h-12 items-center gap-1.5 rounded-full border-2 px-4 text-[16px] font-medium
        transition duration-200 ease-tabyl active:scale-[.97]
        ${selected ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface text-text hover:border-primary'} ${className}`}
      {...rest}
    >
      {selected && <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Static, non-interactive status chip. */
export function StatusChip({
  tone,
  children,
  icon,
}: {
  tone: 'safe' | 'alarm' | 'primary' | 'muted';
  children: ReactNode;
  icon?: ReactNode;
}) {
  const tones = {
    // light: tinted chip with dark ink (white on #1F9D55 is only 3.5:1); dark: solid green with dark ink
    safe: 'bg-safe/15 text-primary-ink ring-1 ring-inset ring-safe/50 [&>svg]:text-safe dark:bg-safe dark:text-on-safe dark:ring-0 dark:[&>svg]:text-on-safe',
    alarm: 'bg-alarm text-on-alarm',
    primary: 'bg-primary-soft text-primary-ink',
    muted: 'bg-primary-soft text-muted',
  } as const;
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[14px] font-bold ${tones[tone]}`}>
      {icon}
      {children}
    </span>
  );
}

export function RemovableChip({ children, onRemove, label }: { children: ReactNode; onRemove: () => void; label: string }) {
  return (
    <span className="inline-flex min-h-12 items-center gap-1 rounded-full border-2 border-primary bg-primary pl-4 pr-1 text-[16px] font-medium text-on-primary">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={label}
        className="inline-flex size-10 items-center justify-center rounded-full hover:bg-white/15"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </span>
  );
}
