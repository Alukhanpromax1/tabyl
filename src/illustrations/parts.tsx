/* Shared drawing vocabulary so every illustration looks like one illustrator made it. */
import type { SVGProps } from 'react';

export const C = {
  primary: 'var(--primary)',
  soft: 'var(--primary-soft)',
  ink: 'var(--primary-ink)',
  warm: 'var(--warm)',
  white: 'var(--surface)',
  line: 'var(--line)',
  safe: 'var(--safe)',
  water: 'var(--water)',
} as const;

export type IlloProps = { className?: string; animate?: boolean };

export function Svg({ children, ...rest }: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

/** The Tabyl pin (same geometry as the logo), drawn in a 200×210 box. */
export function Pin({
  x,
  y,
  h,
  fill = C.primary,
  house = C.white,
  door = C.primary,
  className,
}: {
  x: number;
  y: number;
  h: number;
  fill?: string;
  house?: string;
  door?: string;
  className?: string;
}) {
  const s = h / 210;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className={className}>
      <path d="M100 198C100 198 28 132 28 90a72 72 0 0 1 144 0c0 42-72 108-72 108Z" fill={fill} />
      <path d="M100 54 137 85v34H63V85Z" fill={house} stroke={house} strokeWidth="9" strokeLinejoin="round" />
      <rect x="91" y="97" width="18" height="22" rx="4" fill={door} />
    </g>
  );
}

/** Simple rounded person: head + soft body. No facial features. */
export function Person({
  x,
  y,
  s = 1,
  body = C.primary,
  head = C.ink,
}: {
  x: number;
  y: number;
  s?: number;
  body?: string;
  head?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx="0" cy="-58" r="11" fill={head} />
      <path d="M-17 -40c0-6 5-10 11-10h12c6 0 11 4 11 10v26c0 4-3 6-6 6h-1v8h-20v-8h-1c-3 0-6-2-6-6Z" fill={body} />
      <rect x="-12" y="-4" width="9" height="4" rx="2" fill={head} />
      <rect x="3" y="-4" width="9" height="4" rx="2" fill={head} />
    </g>
  );
}

export function Tree({ x, y, s = 1, fill = C.primary }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2.5" y="-14" width="5" height="16" rx="2.5" fill={C.ink} opacity=".55" />
      <circle cx="0" cy="-24" r="14" fill={fill} />
    </g>
  );
}
