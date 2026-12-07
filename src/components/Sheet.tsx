import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  tone?: 'default' | 'alarm' | 'safe';
};

/** Bottom sheet dialog: focus moves in, Esc closes, focus returns on close. */
export function Sheet({ open, onClose, title, children, tone = 'default' }: Props) {
  const id = useId();
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
        );
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const tm = setTimeout(() => ref.current?.querySelector<HTMLElement>('[data-autofocus], button')?.focus(), 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      clearTimeout(tm);
      prev?.focus?.();
    };
  }, [open, onClose]);

  const bar = tone === 'alarm' ? 'bg-alarm' : tone === 'safe' ? 'bg-safe' : 'bg-line';

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center">
          <motion.div
            className="absolute inset-0 bg-[#0B3F3F]/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            className="relative w-full max-w-lg rounded-t-[28px] bg-surface px-5 pb-[calc(var(--safe-bottom)+20px)] pt-3 shadow-lift sm:rounded-[28px] sm:mb-0 max-h-[92dvh] overflow-y-auto"
            initial={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className={`mx-auto mb-3 h-1.5 w-12 rounded-full ${bar}`} aria-hidden="true" />
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 id={id} className="pt-2 text-[22px]">
                {title}
              </h2>
              <button
                onClick={onClose}
                aria-label={t('common.close')}
                className="-mr-2 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-muted hover:bg-primary-soft"
              >
                <X className="size-6" aria-hidden="true" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
