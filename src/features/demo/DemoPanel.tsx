import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { Check, Database, ExternalLink, GripHorizontal, Loader2, Presentation, QrCode, RotateCcw, Timer, X } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { hasDemoParam, useDemo, usePresenter } from '../../lib/demoSettings';
import { appUrl, finderUrl } from '../../lib/share';
import { qrDataUrl } from '../../lib/qr';
import { DEMO_CHILD, DEMO_EMAIL, DEMO_PASSWORD, DEMO_TOKEN } from '../../data/demo';
import { unverifiedCount } from '../../data/evidence';
import { reset, rolePath, runStep, STEPS, type ScenarioCtx, type StepId } from './scenario';
import { toast } from '../../components/Toast';
import { LogoMark } from '../../components/Logo';

const POS_KEY = 'tabyl:demo-pos';

function BigQr({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    void qrDataUrl(finderUrl(DEMO_TOKEN), 1200).then(setSrc);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <motion.div
      className="fixed inset-0 z-[1200] flex flex-col items-center justify-center bg-white p-6 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={t('demo.bigQr')}
    >
      <button type="button" onClick={onClose} aria-label={t('common.close')} className="absolute right-4 top-4 grid size-14 place-items-center rounded-full bg-[#E3F1F0] text-[#0B3F3F]">
        <X className="size-7" aria-hidden="true" />
      </button>
      <div className="flex items-center gap-2 text-[22px] font-extrabold text-[#0E6E6E]">
        <LogoMark size={30} />
        tabyl
      </div>
      {src && <img src={src} alt={t('tag.qrAlt', { name: DEMO_CHILD.first_name })} className="mt-4 aspect-square w-[min(78vh,86vw)]" data-testid="big-qr" />}
      <p className="mt-4 text-[clamp(20px,3vw,32px)] font-extrabold text-[#14201f]">{DEMO_CHILD.first_name}</p>
      <p className="text-[clamp(16px,2vw,22px)] font-semibold text-[#4a5a59]">{t('demo.bigQrHint')}</p>
    </motion.div>
  );
}

/**
 * Is anything readable or clickable under this rect? (the presenter toggle must never cover
 * text, inputs or buttons: it steps aside while something is beneath it)
 */
function coversContent(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const pts: [number, number][] = [
    [r.left + 3, r.top + 3],
    [r.right - 3, r.top + 3],
    [r.left + 3, r.bottom - 3],
    [r.right - 3, r.bottom - 3],
    [r.left + r.width / 2, r.top + r.height / 2],
  ];
  for (const [x, y] of pts) {
    for (const hit of document.elementsFromPoint(x, y)) {
      if (el.contains(hit)) continue;
      if (hit.closest('button, a, input, textarea, select, label, [role=button], [role=radio], [role=switch]')) return true;
      const own = [...hit.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
      if (own) return true;
      if (hit === document.body || hit === document.documentElement) break;
      break; // the topmost non-text layer (a card, the page) hides everything below it
    }
  }
  return false;
}

function useStepAside(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!active) return;
    // give the page a free strip at the bottom so there is always a spot where the toggle sits clear
    document.documentElement.classList.add('tabyl-presenter');
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => ref.current && setBlocked(coversContent(ref.current)));
    };
    check();
    const id = window.setInterval(check, 700);
    window.addEventListener('scroll', check, { passive: true, capture: true });
    window.addEventListener('resize', check);
    return () => {
      document.documentElement.classList.remove('tabyl-presenter');
      cancelAnimationFrame(raf);
      clearInterval(id);
      window.removeEventListener('scroll', check, { capture: true });
      window.removeEventListener('resize', check);
    };
  }, [active, ref]);
  return blocked;
}

/** Floating, draggable presenter panel. Toggle: bottom-left button or the D key. */
export function DemoPanel() {
  const { t, i18n } = useTranslation();
  const backend = useBackend();
  const nav = useNavigate();
  const loc = useLocation();
  const reduce = useReducedMotion();
  const drag = useDragControls();
  const { panelOpen, speed, newTab, set } = useDemo();
  const [running, setRunning] = useState<StepId | 'reset' | string | null>(null);
  const [done, setDone] = useState<StepId[]>([]);
  const [current, setCurrent] = useState<StepId>(1);
  const [qr, setQr] = useState(false);
  const constraintsRef = useRef<HTMLDivElement>(null);
  const [pos] = useState<{ x: number; y: number }>(() => {
    try {
      return JSON.parse(localStorage.getItem(POS_KEY) ?? '{"x":0,"y":0}') as { x: number; y: number };
    } catch {
      return { x: 0, y: 0 };
    }
  });

  const publicPage = /^\/(t|h)\//.test(loc.pathname);
  const demoParam = hasDemoParam(loc.search);
  const presenter = usePresenter((s) => s.on);
  const enablePresenter = usePresenter((s) => s.enable);
  useEffect(() => {
    if (demoParam) enablePresenter();
  }, [demoParam, enablePresenter]);
  // never on the public finder/helper pages without ?demo=1 — a stranger's phone must stay clean
  const allowed = publicPage ? demoParam : true;
  const visible = allowed && (presenter || demoParam);
  // on the public finder/helper pages the panel never opens by itself (the setting is shared across tabs)
  const [localOpen, setLocalOpen] = useState(false);
  const open = publicPage ? localOpen : panelOpen;
  const setOpen = (v: boolean) => (publicPage ? setLocalOpen(v) : set({ panelOpen: v }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!allowed || !['d', 'D', 'в', 'В'].includes(e.key)) return;
      if (!usePresenter.getState().on) {
        usePresenter.getState().enable();
        if (publicPage) setLocalOpen(true);
        else set({ panelOpen: true });
        return;
      }
      if (publicPage) setLocalOpen((v) => !v);
      else set({ panelOpen: !useDemo.getState().panelOpen });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allowed, set, publicPage]);

  const toggleRef = useRef<HTMLButtonElement>(null);
  const blocked = useStepAside(toggleRef, visible && !open);

  if (!visible) return null;

  const lang = i18n.language === 'ru' ? 'ru' : 'kk';
  const ctx: ScenarioCtx = {
    backend,
    lang,
    go: (p) => nav(p),
    open: (p) => {
      if (newTab) return void window.open(appUrl(p), '_blank', 'noopener');
      setLocalOpen(true); // the presenter navigated here from the panel: keep it open
      nav(p);
    },
  };

  const step = async (id: StepId) => {
    setRunning(id);
    setCurrent(id);
    try {
      await runStep(id, ctx);
      setDone((d) => [...new Set([...d.filter((x) => x < id), id])]);
      if (id < 8) setCurrent((id + 1) as StepId);
    } catch (e) {
      console.warn(e);
      toast(t('common.error'), 'error');
    } finally {
      setRunning(null);
    }
  };

  const role = async (r: 'parent' | 'finder' | 'helper') => {
    setRunning(r);
    try {
      ctx.open(await rolePath(r, ctx));
    } catch {
      toast(t('common.error'), 'error');
    } finally {
      setRunning(null);
    }
  };

  const doReset = async () => {
    setRunning('reset');
    try {
      await reset(ctx);
      setDone([]);
      setCurrent(1);
      toast(t('demo.resetDone'), 'success');
      nav('/app');
    } finally {
      setRunning(null);
    }
  };

  const unverified = unverifiedCount();

  return (
    <div className="no-print">
      <div ref={constraintsRef} className="pointer-events-none fixed inset-2 z-[990]" aria-hidden="true" />
      {!open && (
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('demo.open')}
          title={`${t('demo.open')} (D)`}
          className={`fixed bottom-[calc(env(safe-area-inset-bottom)+88px)] right-3 z-[995] grid size-11 place-items-center rounded-full border border-line bg-surface/70 text-primary-ink shadow-soft backdrop-blur-md transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 ${
            blocked ? 'pointer-events-none opacity-0' : 'opacity-60'
          }`}
          aria-hidden={blocked || undefined}
          tabIndex={blocked ? -1 : undefined}
          data-testid="demo-toggle"
        >
          <Presentation className="size-5" aria-hidden="true" />
        </button>
      )}
      <AnimatePresence>
        {open && (
          <motion.aside
            drag
            dragListener={false}
            dragControls={drag}
            dragMomentum={false}
            dragConstraints={constraintsRef}
            initial={reduce ? { opacity: 0, ...pos } : { opacity: 0, scale: 0.96, ...pos }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onDragEnd={(_, info) => {
              const next = { x: pos.x + info.offset.x, y: pos.y + info.offset.y };
              localStorage.setItem(POS_KEY, JSON.stringify(next));
            }}
            className="fixed bottom-3 right-3 z-[1000] flex max-h-[min(78vh,720px)] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-[22px] border border-line bg-surface/97 text-text shadow-[0_24px_60px_rgba(11,63,63,.28)] backdrop-blur-xl"
            aria-label={t('demo.title')}
            data-testid="demo-panel"
          >
            {/* header / drag handle */}
            <header
              onPointerDown={(e) => drag.start(e)}
              className="flex cursor-grab touch-none items-center gap-2 border-b border-line/70 bg-primary-soft/60 px-3 py-2.5 active:cursor-grabbing"
            >
              <GripHorizontal className="size-4 text-muted" aria-label={t('demo.drag')} />
              <p className="text-[14.5px] font-extrabold text-primary-ink">{t('demo.title')}</p>
              <span
                className={`ml-1 inline-flex min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold leading-tight ${
                  backend.mode === 'supabase' ? 'bg-safe text-on-safe' : 'bg-warm text-[#14201f]'
                }`}
                data-testid="demo-mode"
                data-mode={backend.mode}
              >
                <Database className="size-3 shrink-0" aria-hidden="true" />
                {backend.mode === 'supabase' ? t('demo.mode_supabase') : t('demo.mode_local')}
              </span>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setOpen(false)}
                aria-label={t('demo.close')}
                className="ml-auto grid size-9 place-items-center rounded-full text-primary-ink hover:bg-surface"
              >
                <X className="size-4.5" aria-hidden="true" />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-3 pb-3 pt-3 [scrollbar-width:thin]">
              {/* roles */}
              <section aria-label={t('demo.roles')}>
                <div className="mb-1.5 flex items-center justify-between">
                  <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-muted">{t('demo.roles')}</h2>
                  <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                    <input type="checkbox" checked={newTab} onChange={(e) => set({ newTab: e.target.checked })} className="size-4 accent-[var(--primary)]" />
                    <ExternalLink className="size-3" aria-hidden="true" />
                    {t('demo.newTab')}
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['parent', 'finder', 'helper'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => void role(r)}
                      disabled={!!running}
                      className="min-h-12 rounded-[12px] border border-line bg-bg px-1.5 py-1.5 text-[12.5px] font-semibold leading-tight text-primary-ink hover:border-primary disabled:opacity-60"
                      data-testid={`demo-role-${r}`}
                    >
                      {running === r ? <Loader2 className="mx-auto size-4 animate-spin" aria-hidden="true" /> : t(`demo.role_${r}`)}
                    </button>
                  ))}
                </div>
              </section>

              {/* scenario */}
              <section aria-label={t('demo.steps')}>
                <h2 className="mb-1.5 text-[11.5px] font-bold uppercase tracking-[0.08em] text-muted">{t('demo.steps')}</h2>
                <ol className="space-y-1">
                  {STEPS.map((id) => {
                    const isDone = done.includes(id);
                    const isCur = current === id;
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => void step(id)}
                          disabled={!!running}
                          aria-current={isCur ? 'step' : undefined}
                          className={`flex w-full items-start gap-2.5 rounded-[12px] px-2.5 py-2 text-left transition disabled:opacity-70 ${
                            isCur ? 'bg-primary-soft ring-1 ring-primary/30' : 'hover:bg-primary-soft/60'
                          }`}
                          data-testid={`demo-step-${id}`}
                        >
                          <span
                            className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-extrabold ${
                              isDone ? 'bg-primary text-on-primary' : isCur ? 'bg-surface text-primary-ink ring-2 ring-primary' : 'bg-bg text-muted ring-1 ring-line'
                            }`}
                          >
                            {running === id ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : isDone ? <Check className="size-3.5" strokeWidth={3} aria-label={t('demo.done')} /> : id}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[13.5px] font-semibold leading-snug text-text">{t(`demo.step${id}`)}</span>
                            {isCur && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{t(`demo.script${id}`)}</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* timer speed */}
              <section className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-muted">
                  <Timer className="size-3.5" aria-hidden="true" />
                  {t('demo.speed')}
                </h2>
                <div role="radiogroup" aria-label={t('demo.speed')} className="flex rounded-full bg-primary-soft p-0.5">
                  {([1, 10, 60] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={speed === s}
                      onClick={() => set({ speed: s })}
                      className={`min-h-8 rounded-full px-3 text-[12.5px] font-bold transition ${speed === s ? 'bg-surface text-primary-ink shadow-soft' : 'text-primary-ink/80'}`}
                      data-testid={`demo-speed-${s}`}
                    >
                      ×{s}
                    </button>
                  ))}
                </div>
              </section>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setQr(true)}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[12px] bg-primary text-[13.5px] font-bold text-on-primary"
                  data-testid="demo-bigqr"
                >
                  <QrCode className="size-4" aria-hidden="true" />
                  {t('demo.bigQr')}
                </button>
                <button
                  type="button"
                  onClick={() => void doReset()}
                  disabled={!!running}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[12px] border border-line bg-bg text-[13.5px] font-semibold text-primary-ink hover:border-primary disabled:opacity-60"
                  data-testid="demo-reset"
                >
                  {running === 'reset' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="size-4" aria-hidden="true" />}
                  {t('demo.reset')}
                </button>
              </div>

              <footer className="space-y-1 border-t border-line/70 pt-2.5 text-[11.5px] leading-snug text-muted">
                <p>{t('demo.login', { email: DEMO_EMAIL, password: DEMO_PASSWORD })}</p>
                {unverified > 0 && <p className="font-semibold">{t('demo.unverifiedCount', { n: unverified })}</p>}
              </footer>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
      <AnimatePresence>{qr && <BigQr onClose={() => setQr(false)} />}</AnimatePresence>
    </div>
  );
}
