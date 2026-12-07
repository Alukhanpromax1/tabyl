import { C, Svg, type IlloProps } from './parts';

/** The house with its door open, warm light spilling out, a short gentle confetti. */
export function FoundCelebration({ className, animate = true }: IlloProps) {
  const bits: [number, number, string, number][] = [
    [58, 30, C.safe, 0],
    [84, 18, C.warm, 0.4],
    [150, 22, C.safe, 0.8],
    [178, 34, C.warm, 0.2],
    [112, 12, C.warm, 1.1],
    [196, 16, C.safe, 1.4],
    [40, 14, C.warm, 1.7],
  ];
  return (
    <Svg viewBox="0 0 240 190" className={className}>
      <circle cx="120" cy="108" r="80" fill={C.soft} />
      {/* light on the ground */}
      <path d="M108 166h24l40 18H68Z" fill={C.warm} opacity=".35" />
      {/* house */}
      <path d="M64 100 120 54l56 46v62a6 6 0 0 1-6 6H70a6 6 0 0 1-6-6Z" fill={C.white} />
      <path d="M54 104 120 48l66 56" fill="none" stroke={C.primary} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      {/* warm doorway + open door */}
      <rect x="106" y="122" width="28" height="46" rx="5" fill={C.warm} />
      <path d="M106 122 92 128v40l14 0Z" fill={C.primary} />
      <circle cx="96" cy="148" r="2" fill={C.white} />
      {/* windows glow */}
      <rect x="78" y="106" width="18" height="16" rx="4" fill={C.warm} opacity=".7" />
      <rect x="144" y="106" width="18" height="16" rx="4" fill={C.warm} opacity=".7" />
      {/* confetti */}
      {bits.map(([x, y, fill, d], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width="8"
          height="5"
          rx="2"
          fill={fill}
          className={animate ? 'anim-fall' : undefined}
          style={{ animationDelay: `${d}s`, animationIterationCount: 2 }}
        />
      ))}
    </Svg>
  );
}
