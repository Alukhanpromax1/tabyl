import { C, Pin, Svg, Tree, type IlloProps } from './parts';

/** Landing hero: a calm Shymkent-like street, mountains far away, a road to a small house,
 * and the Tabyl pin floating above it with three soft pulsing rings. */
export function HeroCity({ className, animate = true }: IlloProps) {
  return (
    <Svg viewBox="0 0 360 260" className={className}>
      {/* background blob */}
      <rect x="0" y="0" width="360" height="260" rx="28" fill={C.soft} />
      {/* sun */}
      <circle cx="296" cy="58" r="22" fill={C.warm} opacity=".9" />
      <circle cx="296" cy="58" r="34" fill={C.warm} opacity=".18" />
      {/* far mountains (Kazygurt hint) */}
      <path d="M0 150 52 112l30 20 46-46 44 44 30-22 54 42 38-30 66 34v26H0Z" fill={C.primary} opacity=".14" />
      <path d="M128 86 144 102h-10l-6-6-6 6h-10Z" fill={C.white} opacity=".7" />
      {/* low buildings */}
      <g fill={C.white}>
        <rect x="18" y="132" width="46" height="58" rx="6" />
        <rect x="70" y="146" width="34" height="44" rx="6" />
        <rect x="112" y="124" width="54" height="66" rx="6" />
        <rect x="300" y="138" width="44" height="52" rx="6" />
      </g>
      <g fill={C.primary} opacity=".28">
        {[0, 1, 2].map((r) =>
          [0, 1].map((c) => <rect key={`a${r}${c}`} x={27 + c * 16} y={142 + r * 14} width="10" height="8" rx="2.5" />),
        )}
        {[0, 1].map((r) => <rect key={`b${r}`} x={81} y={156 + r * 14} width="12" height="8" rx="2.5" />)}
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => <rect key={`c${r}${c}`} x={121 + c * 14} y={134 + r * 15} width="9" height="8" rx="2.5" />),
        )}
        {[0, 1].map((r) =>
          [0, 1].map((c) => <rect key={`d${r}${c}`} x={310 + c * 14} y={148 + r * 14} width="9" height="8" rx="2.5" />),
        )}
      </g>
      {/* ground */}
      <path d="M0 186h360v54a20 20 0 0 1-20 20H20A20 20 0 0 1 0 240Z" fill={C.primary} opacity=".1" />
      {/* curving road to the house */}
      <path d="M40 260C70 226 150 230 196 214c26-9 40-14 58-20" fill="none" stroke={C.white} strokeWidth="22" strokeLinecap="round" />
      <path
        d="M40 260C70 226 150 230 196 214c26-9 40-14 58-20"
        fill="none"
        stroke={C.warm}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 12"
        opacity=".9"
      />
      {/* trees */}
      <Tree x={182} y={192} s={0.9} />
      <Tree x={88} y={196} s={0.75} />
      <Tree x={340} y={198} s={0.8} />
      <Tree x={12} y={200} s={0.7} />
      {/* the small house */}
      <g>
        <path d="M232 168 262 144l30 24v24a4 4 0 0 1-4 4h-52a4 4 0 0 1-4-4Z" fill={C.white} />
        <path d="M226 170 262 140l36 30" fill="none" stroke={C.ink} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="255" y="174" width="14" height="22" rx="3" fill={C.warm} />
      </g>
      {/* rings + floating pin above the house */}
      <g transform="translate(262 96)">
        {[0, 1, 2].map((i) => (
          <circle
            key={i}
            r="40"
            fill="none"
            stroke={C.primary}
            strokeWidth="2.5"
            className={animate ? 'anim-pulse' : undefined}
            style={{ animationDelay: `${i * 1.2}s`, opacity: animate ? undefined : 0.25 - i * 0.07 }}
            transform={animate ? undefined : `scale(${0.7 + i * 0.35})`}
          />
        ))}
      </g>
      <g className={animate ? 'anim-float' : undefined}>
        <ellipse cx="262" cy="134" rx="14" ry="3.5" fill={C.ink} opacity=".12" />
        <Pin x={233} y={62} h={64} />
      </g>
    </Svg>
  );
}
