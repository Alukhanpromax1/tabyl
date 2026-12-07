import { C, Svg } from './parts';

/**
 * Illustrated avatar for the parent home: a child in a jacket with a tag on the collar and a
 * backpack strap — never a photo, no facial details, no words.
 */
export function ChildAvatar({ className, tone = 'primary' }: { className?: string; tone?: 'primary' | 'warm' }) {
  const jacket = tone === 'warm' ? C.warm : C.primary;
  return (
    <Svg viewBox="0 0 80 80" className={className}>
      <defs>
        <clipPath id="tabyl-avatar-clip">
          <circle cx="40" cy="40" r="40" />
        </clipPath>
      </defs>
      <circle cx="40" cy="40" r="40" fill={C.soft} />
      <g clipPath="url(#tabyl-avatar-clip)">
        {/* soft sun behind the head */}
        <circle cx="61" cy="19" r="9" fill={C.warm} opacity="0.55" />
        {/* jacket + hood */}
        <path d="M12 84c1-17 12-28 28-28s27 11 28 28Z" fill={jacket} />
        <path d="M27 58c3 6 8 9 13 9s10-3 13-9c-4-2-8-3-13-3s-9 1-13 3Z" fill={C.ink} opacity="0.22" />
        {/* backpack strap */}
        <path d="M23 62c3 6 4 13 4 22h-6c0-8-1-14-4-19Z" fill={C.warm} />
        {/* collar tag (the Tabyl tag, a tiny pin) */}
        <rect x="45" y="63" width="8" height="9" rx="2" fill={C.white} />
        <path d="M49 70s-2.4-2-2.4-3.4a2.4 2.4 0 0 1 4.8 0c0 1.4-2.4 3.4-2.4 3.4Z" fill={C.primary} />
        {/* neck + head, hair */}
        <rect x="35" y="47" width="10" height="10" rx="4" fill={C.ink} opacity="0.85" />
        <circle cx="40" cy="35" r="14" fill={C.ink} />
        <path d="M27 33c1-9 7-14 13-14 7 0 12 4 13 11-5-4-10-5-15-3-4 1-7 4-11 6Z" fill={C.primary} opacity="0.55" />
      </g>
    </Svg>
  );
}
