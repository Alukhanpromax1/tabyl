import { C, Person, Svg, type IlloProps } from './parts';

/** Three small figures joined by a dotted path. */
export function EmptyHelpers({ className }: IlloProps) {
  return (
    <Svg viewBox="0 0 240 150" className={className}>
      <ellipse cx="120" cy="128" rx="108" ry="14" fill={C.soft} />
      <path
        d="M44 124c20-30 56-30 76-4s56 24 76-6"
        fill="none"
        stroke={C.primary}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1 10"
        opacity=".6"
      />
      <Person x={44} y={122} s={0.82} body={C.primary} />
      <Person x={120} y={118} s={0.9} body={C.warm} />
      <Person x={196} y={112} s={0.82} body={C.primary} />
    </Svg>
  );
}
