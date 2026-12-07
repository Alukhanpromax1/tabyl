import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

type Props = {
  label: string;
  hint: string;
  ariaLabel: string;
  onConfirm: () => void;
  duration?: number;
};

/**
 * The big round "Жоғалды!" button. Hold for `duration` ms: a ring fills
 * around it. Keyboard: hold Space/Enter. Release early to cancel.
 */
export function HoldButton({ label, hint, ariaLabel, onConfirm, duration = 1000 }: Props) {
  const [progress, setProgress] = useState(0);
  const start = useRef<number | null>(null);
  const raf = useRef<number>(0);
  const fired = useRef(false);
  const reduce = useReducedMotion();

  const stop = () => {
    cancelAnimationFrame(raf.current);
    start.current = null;
    if (!fired.current) setProgress(0);
  };

  const tick = (now: number) => {
    if (start.current == null) return;
    const p = Math.min(1, (now - start.current) / duration);
    setProgress(p);
    if (p >= 1) {
      fired.current = true;
      start.current = null;
      navigator.vibrate?.(60);
      onConfirm();
      setTimeout(() => {
        fired.current = false;
        setProgress(0);
      }, 400);
      return;
    }
    raf.current = requestAnimationFrame(tick);
  };

  const begin = () => {
    if (start.current != null) return;
    fired.current = false;
    start.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const R = 46;
  const C = 2 * Math.PI * R;

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        aria-label={ariaLabel}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          begin();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onPointerLeave={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            begin();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') stop();
        }}
        className="relative grid size-[min(210px,56vw)] touch-none select-none place-items-center rounded-full bg-alarm text-on-alarm shadow-lift dark:bg-[#dc3c3d] dark:text-white
          transition-transform duration-200 ease-tabyl active:scale-[.98] focus-visible:outline-offset-8"
        style={{ WebkitTouchCallout: 'none' }}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-[-14px] rounded-full border-[10px] border-alarm/15 ${reduce ? '' : 'animate-[tabyl-breathe_3s_ease-in-out_infinite]'}`}
        />
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={R} fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
          />
        </svg>
        <span className="relative px-6 text-center text-[clamp(18px,7.5vw,30px)] font-extrabold max-[300px]:px-3 leading-tight tracking-[-0.02em]">{label}</span>
      </button>
      <p className="text-[15px] font-medium text-muted">{hint}</p>
    </div>
  );
}
