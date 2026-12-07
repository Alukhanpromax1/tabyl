import { useId } from 'react';

/** Very light repeating pattern of tiny pins and dots (currentColor; ≈4% opacity by default) behind hero/cards. */
export function PatternBg({ className = 'text-primary opacity-[.045]' }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg aria-hidden="true" focusable="false" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}>
      <defs>
        <pattern id={`p${id}`} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="currentColor">
            <path transform="translate(8 6) scale(.09)" d="M100 198C100 198 28 132 28 90a72 72 0 0 1 144 0c0 42-72 108-72 108Z" />
            <circle cx="40" cy="14" r="2.4" />
            <circle cx="44" cy="42" r="1.8" />
            <circle cx="20" cy="44" r="2.4" />
            <path transform="translate(32 26) scale(.07)" d="M100 198C100 198 28 132 28 90a72 72 0 0 1 144 0c0 42-72 108-72 108Z" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#p${id})`} />
    </svg>
  );
}
