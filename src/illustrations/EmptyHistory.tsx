import { C, Svg, type IlloProps } from './parts';

/** A sleeping pin under a small moon — "no scans yet, that's good". */
export function EmptyHistory({ className }: IlloProps) {
  return (
    <Svg viewBox="0 0 240 180" className={className}>
      <circle cx="120" cy="96" r="78" fill={C.soft} />
      {/* moon */}
      <path d="M180 34a22 22 0 1 0 18 34 18 18 0 1 1-18-34Z" fill={C.warm} />
      <g fill={C.warm}>
        <circle cx="60" cy="40" r="3" className="anim-twinkle" />
        <circle cx="44" cy="70" r="2" className="anim-twinkle" style={{ animationDelay: '1s' }} />
        <circle cx="206" cy="104" r="2.5" className="anim-twinkle" style={{ animationDelay: '2s' }} />
      </g>
      {/* sleeping pin */}
      <ellipse cx="120" cy="162" rx="30" ry="6" fill={C.ink} opacity=".1" />
      <g transform="translate(76 60) scale(0.46)">
        <path d="M95 210C95 210 0 125 0 85a95 95 0 0 1 190 0c0 40-95 125-95 125Z" fill={C.primary} />
        {/* closed eyes */}
        <path d="M58 86q10 10 20 0M112 86q10 10 20 0" fill="none" stroke={C.white} strokeWidth="9" strokeLinecap="round" />
        <circle cx="95" cy="122" r="7" fill={C.white} opacity=".6" />
      </g>
      {/* dreaming dots instead of letters */}
      <g fill={C.primary} opacity=".45">
        <circle cx="84" cy="62" r="4" />
        <circle cx="72" cy="48" r="5.5" />
      </g>
    </Svg>
  );
}
