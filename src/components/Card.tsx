import type { HTMLAttributes } from 'react';

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-[20px] bg-surface p-5 shadow-soft border border-line/60 ${className}`} {...rest} />;
}

export function SectionTitle({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`text-[19px] mb-3 ${className}`}>{children}</h2>;
}
