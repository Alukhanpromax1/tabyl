import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, GlassWater, Toilet, Users, House } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';

const CARDS = [
  { key: 'yes', icon: Check },
  { key: 'no', icon: X },
  { key: 'water', icon: GlassWater },
  { key: 'toilet', icon: Toilet },
  { key: 'parents', icon: Users },
  { key: 'home', icon: House },
] as const;

/** Communication cards: big icon + word; tap shows it full-screen to the child. */
export function CommCards() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<(typeof CARDS)[number] | null>(null);
  return (
    <>
      <p className="mb-3 text-[16px] text-muted">{t('finder.cardsHint')}</p>
      <ul className="grid grid-cols-3 gap-2.5">
        {CARDS.map((c) => (
          <li key={c.key}>
            <button
              type="button"
              onClick={() => setOpen(c)}
              className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-line bg-surface text-primary-ink shadow-soft transition active:scale-[.97] hover:border-primary"
            >
              <c.icon className="size-10 text-primary" strokeWidth={2} aria-hidden="true" />
              <span className="max-w-full break-words px-1 text-center text-[15px] font-bold leading-tight min-[400px]:text-[17px]">{t(`finder.card_${c.key}`)}</span>
            </button>
          </li>
        ))}
      </ul>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.button
              type="button"
              onClick={() => setOpen(null)}
              aria-label={t('common.close')}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[1300] flex flex-col items-center justify-center gap-6 bg-surface p-6 text-primary-ink"
            >
              <open.icon className="size-[45vmin] text-primary" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[clamp(48px,14vw,96px)] font-extrabold tracking-[-0.02em]">{t(`finder.card_${open.key}`)}</span>
              <span className="flex items-center gap-2 text-[17px] text-muted">
                <X className="size-5" aria-hidden="true" />
                {t('common.close')}
              </span>
            </motion.button>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
