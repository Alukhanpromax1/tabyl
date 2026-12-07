import { C, Svg, type IlloProps } from './parts';

/** A rounded shield with the house and a lock, small check marks around — "your data is protected". */
export function OnboardShield({ className }: IlloProps) {
  const check = (x: number, y: number, d = 0) => (
    <g transform={`translate(${x} ${y})`} className="anim-twinkle" style={{ animationDelay: `${d}s` }}>
      <circle r="13" fill={C.white} />
      <path d="M-5 0l3.5 3.5L5.5-4" fill="none" stroke={C.primary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
  return (
    <Svg viewBox="0 0 240 200" className={className}>
      <circle cx="120" cy="104" r="92" fill={C.soft} />
      <path
        d="M120 26c18 12 38 18 58 19 4 0 6 3 6 7 0 58-24 98-60 120a8 8 0 0 1-8 0C80 150 56 110 56 52c0-4 2-7 6-7 20-1 40-7 58-19Z"
        fill={C.primary}
      />
      <path d="M120 74 146 96v28H94V96Z" fill={C.white} stroke={C.white} strokeWidth="8" strokeLinejoin="round" />
      <rect x="113" y="105" width="14" height="19" rx="3.5" fill={C.primary} />
      {/* lock badge */}
      <g transform="translate(160 136)">
        <circle r="22" fill={C.warm} />
        <path d="M-7-3v-5a7 7 0 0 1 14 0v5" fill="none" stroke={C.ink} strokeWidth="3.5" strokeLinecap="round" />
        <rect x="-10" y="-4" width="20" height="16" rx="4" fill={C.ink} />
      </g>
      {check(40, 70, 0)}
      {check(204, 84, 0.8)}
      {check(52, 150, 1.6)}
    </Svg>
  );
}
