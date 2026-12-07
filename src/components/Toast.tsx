import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react';

type Toast = { id: number; text: string; tone: 'info' | 'success' | 'error' };
type Store = { toasts: Toast[]; push: (text: string, tone?: Toast['tone']) => void; dismiss: (id: number) => void };

let seq = 0;
export const useToasts = create<Store>((set, get) => ({
  toasts: [],
  push: (text, tone = 'info') => {
    const id = ++seq;
    set({ toasts: [...get().toasts.slice(-2), { id, text, tone }] });
    setTimeout(() => get().dismiss(id), 3600);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = (text: string, tone?: Toast['tone']) => useToasts.getState().push(text, tone);

export function ToastHost() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+12px)] z-[1200] flex flex-col items-center gap-2 px-4"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className="pointer-events-auto flex min-w-0 max-w-full items-center gap-2.5 [overflow-wrap:anywhere] sm:max-w-md rounded-2xl bg-primary-ink px-4 py-3 text-[15px] font-medium text-surface shadow-lift"
          >
            {t.tone === 'success' ? (
              <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
            ) : t.tone === 'error' ? (
              <TriangleAlert className="size-5 shrink-0" aria-hidden="true" />
            ) : (
              <Info className="size-5 shrink-0" aria-hidden="true" />
            )}
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
