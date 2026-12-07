import { C, Svg } from './parts';

/** Illustrated avatar for the parent home — never a photo, no facial details. */
export function ChildAvatar({ className, tone = 'primary' }: { className?: string; tone?: 'primary' | 'warm' }) {
  return (
    <Svg viewBox="0 0 80 80" className={className}>
      <circle cx="40" cy="40" r="40" fill={C.soft} />
      <circle cx="40" cy="32" r="13" fill={C.ink} />
      <path d="M17 72c2-14 11-22 23-22s21 8 23 22a40 40 0 0 1-46 0Z" fill={tone === 'warm' ? C.warm : C.primary} />
    </Svg>
  );
}
