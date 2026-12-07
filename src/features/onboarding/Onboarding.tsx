import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { LangSwitch } from '../../components/TopBar';
import { Button } from '../../components/Button';
import { OnboardPhone, OnboardShield, OnboardTag } from '../../illustrations';

const SLIDES = [
  { k: 's1', Illo: OnboardTag },
  { k: 's2', Illo: OnboardPhone },
  { k: 's3', Illo: OnboardShield },
] as const;

/** 3 swipeable, skippable slides with a dots indicator. */
export default function Onboarding() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const last = i === SLIDES.length - 1;

  const go = (n: number) => {
    if (n < 0 || n >= SLIDES.length) return;
    setDir(n > i ? 1 : -1);
    setI(n);
  };
  const finish = () => {
    localStorage.setItem('tabyl:onboarded', '1');
    nav('/register');
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -400) go(i + 1);
    else if (info.offset.x > 60 || info.velocity.x > 400) go(i - 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(i + 1);
      if (e.key === 'ArrowLeft') go(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const { k, Illo } = SLIDES[i];
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="pt-[var(--safe-top)]">
        <div className="mx-auto flex h-16 w-full max-w-xl items-center gap-2 px-4">
          <Link to="/" aria-label={t('common.logoLabel')} className="rounded-lg">
            {/* the wordmark yields to "Skip" on narrow phones (ru "Пропустить" is long) */}
            <Logo size={28} label={false} className="max-[400px]:hidden" />
            <Logo size={28} label={false} variant="mark" className="min-[401px]:hidden" />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <LangSwitch />
            {!last && (
              <button type="button" onClick={finish} className="min-h-12 shrink-0 rounded-full px-3.5 text-[16px] font-semibold text-primary hover:bg-primary-soft">
                {t('onboarding.skip')}
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4" aria-roledescription="carousel">
        <div className="relative flex flex-1 flex-col overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.section
              key={k}
              aria-roledescription="slide"
              aria-label={t('onboarding.slide', { n: i + 1, total: SLIDES.length })}
              drag={reduce ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.25}
              onDragEnd={onDragEnd}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 48 * dir }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -48 * dir }}
              transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
              className="flex flex-1 cursor-grab touch-pan-y flex-col items-center justify-center pb-6 pt-2 text-center active:cursor-grabbing"
            >
              <div className="relative grid w-full place-items-center">
                <div className="absolute size-[78%] max-w-[340px] rounded-full bg-primary-soft/70 blur-2xl" aria-hidden="true" />
                <Illo className="relative w-[78%] max-w-[340px]" />
              </div>
              <h1 className="mt-8 text-balance text-[28px] leading-tight sm:text-[32px]">{t(`onboarding.${k}Title`)}</h1>
              <p className="mt-3 max-w-sm text-pretty text-[17px] leading-relaxed text-muted">{t(`onboarding.${k}Text`)}</p>
            </motion.section>
          </AnimatePresence>
        </div>

        <div className="pb-[max(env(safe-area-inset-bottom),20px)]">
          <div className="mb-6 flex justify-center gap-2" role="tablist" aria-label={t('onboarding.slide', { n: i + 1, total: SLIDES.length })}>
            {SLIDES.map((s, n) => (
              <button
                key={s.k}
                type="button"
                role="tab"
                aria-selected={n === i}
                aria-label={t('onboarding.slide', { n: n + 1, total: SLIDES.length })}
                onClick={() => go(n)}
                className="grid h-6 place-items-center px-0.5"
              >
                <span className={`block h-2 rounded-full transition-all duration-300 ease-tabyl ${n === i ? 'w-7 bg-primary' : 'w-2 bg-line'}`} />
              </button>
            ))}
          </div>
          {last ? (
            <Button size="xl" onClick={finish} data-testid="onboarding-start">
              {t('onboarding.start')}
            </Button>
          ) : (
            <Button size="xl" onClick={() => go(i + 1)} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
              {t('onboarding.next')}
            </Button>
          )}
          <Link to="/login" className="mt-3 block py-2 text-center text-[16px] font-semibold text-primary">
            {t('onboarding.haveAccount')}
          </Link>
        </div>
      </main>
    </div>
  );
}
