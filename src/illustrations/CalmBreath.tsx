import { C, Svg, type IlloProps } from './parts';

/** Soft breathing circles used behind the calm screen. Slow, low contrast. */
export function CalmBreath({ className, animate = true }: IlloProps) {
  const cls = animate ? 'anim-breathe' : undefined;
  return (
    <Svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className={className}>
      <rect width="400" height="400" fill={C.soft} opacity=".55" />
      <circle cx="200" cy="170" r="170" fill={C.soft} className={cls} />
      <circle cx="200" cy="170" r="120" fill={C.white} opacity=".55" className={cls} style={{ animationDelay: '1s' }} />
      <circle cx="200" cy="170" r="72" fill={C.soft} opacity=".9" className={cls} style={{ animationDelay: '2s' }} />
      <circle cx="70" cy="340" r="60" fill={C.warm} opacity=".12" className={cls} style={{ animationDelay: '3s' }} />
      <circle cx="340" cy="320" r="44" fill={C.primary} opacity=".07" className={cls} style={{ animationDelay: '1.5s' }} />
    </Svg>
  );
}
