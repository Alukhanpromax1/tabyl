import { C, Svg, type IlloProps } from './parts';

/** An adult kneeling at child height at a respectful distance, a small house-heart between them. */
export function FinderWelcome({ className }: IlloProps) {
  return (
    <Svg viewBox="0 0 240 160" className={className}>
      <ellipse cx="120" cy="140" rx="104" ry="14" fill={C.soft} />
      {/* adult, kneeling on one knee (left), facing the child */}
      <g>
        <circle cx="64" cy="54" r="13" fill={C.ink} />
        {/* back leg: knee on the ground, shin along the ground */}
        <rect x="47" y="104" width="16" height="32" rx="8" fill={C.ink} />
        <rect x="26" y="124" width="34" height="12" rx="6" fill={C.ink} />
        {/* front leg: thigh forward, shin down */}
        <rect x="56" y="104" width="42" height="15" rx="7.5" fill={C.ink} />
        <rect x="84" y="106" width="14" height="30" rx="7" fill={C.ink} />
        <rect x="84" y="130" width="22" height="8" rx="4" fill={C.ink} />
        {/* torso */}
        <path d="M46 80c0-8 6-13 13-13h10c8 0 13 6 13 13v32H46Z" fill={C.primary} />
        {/* arm resting on the knee */}
        <path d="M74 80c6 8 12 14 18 22" stroke={C.primary} strokeWidth="10" strokeLinecap="round" fill="none" />
      </g>
      {/* small house-heart between them */}
      <g className="anim-float">
        <path
          d="M120 86c-8-8-20-4-20 6 0 10 12 18 20 24 8-6 20-14 20-24 0-10-12-14-20-6Z"
          fill={C.warm}
        />
        <path d="M120 88 128 95v8h-16v-8Z" fill={C.white} />
      </g>
      {/* child (right), standing */}
      <g>
        <circle cx="176" cy="74" r="10" fill={C.ink} />
        <path d="M163 94c0-6 4-10 10-10h7c6 0 10 4 10 10v20h-27Z" fill={C.warm} />
        <rect x="165" y="112" width="9" height="24" rx="4" fill={C.ink} opacity=".85" />
        <rect x="179" y="112" width="9" height="24" rx="4" fill={C.ink} opacity=".85" />
        {/* holding a toy car */}
        <rect x="186" y="104" width="16" height="8" rx="3" fill={C.primary} />
        <circle cx="190" cy="113" r="2.6" fill={C.ink} />
        <circle cx="198" cy="113" r="2.6" fill={C.ink} />
      </g>
    </Svg>
  );
}
