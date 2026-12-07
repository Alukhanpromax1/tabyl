import { C, Pin, Svg, type IlloProps } from './parts';

/** A hand holding a phone; a notification bubble with the pin and a soft "ding". */
export function OnboardPhone({ className }: IlloProps) {
  return (
    <Svg viewBox="0 0 240 200" className={className}>
      <circle cx="120" cy="104" r="92" fill={C.soft} />
      {/* phone */}
      <rect x="84" y="34" width="72" height="136" rx="14" fill={C.ink} />
      <rect x="90" y="44" width="60" height="116" rx="9" fill={C.white} />
      <rect x="110" y="38" width="20" height="3" rx="1.5" fill={C.white} opacity=".4" />
      {/* screen content: tiny map + rings */}
      <rect x="96" y="104" width="48" height="46" rx="7" fill={C.soft} />
      <circle cx="120" cy="127" r="14" fill="none" stroke={C.primary} strokeWidth="1.5" opacity=".5" />
      <circle cx="120" cy="127" r="7" fill="none" stroke={C.primary} strokeWidth="1.5" opacity=".8" />
      <circle cx="120" cy="127" r="3" fill={C.primary} />
      {/* hand: palm below, thumb on the left edge, fingers wrapping the right edge */}
      <path d="M78 200c-1-18 2-34 10-46 3-4 8-6 13-6h38c8 0 14 5 16 12l4 40Z" fill={C.primary} />
      <rect x="72" y="112" width="15" height="40" rx="7.5" fill={C.primary} transform="rotate(-14 79 132)" />
      <rect x="146" y="104" width="18" height="13" rx="6.5" fill={C.primary} />
      <rect x="146" y="119" width="20" height="13" rx="6.5" fill={C.primary} />
      <rect x="146" y="134" width="19" height="13" rx="6.5" fill={C.primary} />
      {/* notification bubble */}
      <g className="anim-float">
        <rect x="120" y="56" width="88" height="40" rx="14" fill={C.white} stroke={C.line} strokeWidth="2" />
        <path d="M134 96 128 106l14-10Z" fill={C.white} />
        <Pin x={128} y={63} h={26} />
        <rect x="156" y="68" width="40" height="6" rx="3" fill={C.ink} opacity=".7" />
        <rect x="156" y="79" width="28" height="6" rx="3" fill={C.ink} opacity=".3" />
      </g>
      {/* ding arcs */}
      <g fill="none" stroke={C.warm} strokeWidth="4" strokeLinecap="round">
        <path d="M212 50a20 20 0 0 1 8 22" className="anim-ding" />
        <path d="M222 38a34 34 0 0 1 12 38" className="anim-ding" style={{ animationDelay: '.3s' }} />
      </g>
    </Svg>
  );
}
