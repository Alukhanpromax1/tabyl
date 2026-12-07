import { Svg, type IlloProps } from './parts';

/** Rings over a minimal map grid, drawn in currentColor (sits on the alarm header). */
export function LostRadar({ className, animate = true }: IlloProps) {
  return (
    <Svg viewBox="0 0 160 160" className={className}>
      <g stroke="currentColor" strokeWidth="1" opacity=".18">
        {[20, 50, 80, 110, 140].map((v) => (
          <g key={v}>
            <path d={`M${v} 0v160`} />
            <path d={`M0 ${v}h160`} />
          </g>
        ))}
      </g>
      <path d="M0 104c30-6 50-30 80-24s50 30 80 20" fill="none" stroke="currentColor" strokeWidth="6" opacity=".22" strokeLinecap="round" />
      <g fill="none" stroke="currentColor" strokeWidth="2.5">
        <circle cx="80" cy="80" r="22" opacity=".9" />
        <circle cx="80" cy="80" r="44" opacity=".55" />
        <circle cx="80" cy="80" r="70" opacity=".3" />
      </g>
      {animate && <circle cx="80" cy="80" r="44" fill="none" stroke="currentColor" strokeWidth="3" className="anim-pulse" />}
      <circle cx="80" cy="80" r="7" fill="currentColor" />
    </Svg>
  );
}
