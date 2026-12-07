import { C, Pin, Svg, type IlloProps } from './parts';

/** A child's jacket with a small tag sewn on; the tag carries the pin mark. */
export function OnboardTag({ className }: IlloProps) {
  return (
    <Svg viewBox="0 0 240 200" className={className}>
      <circle cx="120" cy="104" r="92" fill={C.soft} />
      {/* hood behind the neck */}
      <path d="M96 50c2-18 12-26 24-26s22 8 24 26c-8-4-16-6-24-6s-16 2-24 6Z" fill={C.ink} opacity=".75" />
      {/* sleeves */}
      <path d="M86 56C68 62 58 74 54 92l-9 52a6 6 0 0 0 6 7h15a6 6 0 0 0 6-5l8-46Z" fill={C.primary} />
      <path d="M154 56c18 6 28 18 32 36l9 52a6 6 0 0 1-6 7h-15a6 6 0 0 1-6-5l-8-46Z" fill={C.primary} />
      <rect x="44" y="140" width="28" height="8" rx="4" fill={C.ink} opacity=".35" />
      <rect x="168" y="140" width="28" height="8" rx="4" fill={C.ink} opacity=".35" />
      {/* jacket body */}
      <path d="M82 56c12-8 24-12 38-12s26 4 38 12v124a8 8 0 0 1-8 8H90a8 8 0 0 1-8-8Z" fill={C.primary} />
      {/* collar */}
      <path d="M104 46c4 10 10 15 16 15s12-5 16-15l8 4c-4 14-14 21-24 21s-20-7-24-21Z" fill={C.ink} opacity=".55" />
      {/* zipper */}
      <path d="M120 70v110" stroke={C.ink} strokeWidth="3" strokeLinecap="round" opacity=".45" />
      {/* pockets */}
      <rect x="90" y="136" width="20" height="5" rx="2.5" fill={C.ink} opacity=".35" />
      <rect x="130" y="136" width="20" height="5" rx="2.5" fill={C.ink} opacity=".35" />
      {/* the sewn tag */}
      <g transform="rotate(-6 151 96)">
        <rect x="132" y="80" width="40" height="34" rx="6" fill={C.white} />
        <rect x="132" y="80" width="40" height="34" rx="6" fill="none" stroke={C.warm} strokeWidth="2" strokeDasharray="3 3" />
        <Pin x={140} y={86} h={22} />
        <g fill={C.ink} opacity=".7">
          <rect x="160" y="88" width="6" height="6" rx="1.5" />
          <rect x="160" y="98" width="6" height="6" rx="1.5" />
          <rect x="164" y="106" width="3" height="3" rx="1" />
        </g>
      </g>
      {/* sparkle */}
      <g fill={C.warm}>
        <circle cx="190" cy="60" r="4" className="anim-twinkle" />
        <circle cx="202" cy="78" r="2.5" className="anim-twinkle" style={{ animationDelay: '1s' }} />
      </g>
    </Svg>
  );
}
