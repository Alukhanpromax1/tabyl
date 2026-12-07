import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BellRing, HeartHandshake, MessageSquareQuote, PlayCircle, QrCode, ScanLine, ShieldCheck, Smartphone, UserRound } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useSession } from '../../lib/backend/hooks';
import { usePresenter } from '../../lib/demoSettings';
import { enterDemo } from '../auth/Auth';
import { Logo } from '../../components/Logo';
import { LangSwitch, ThemeToggle } from '../../components/TopBar';
import { Button } from '../../components/Button';
import { HeroCity, PatternBg } from '../../illustrations';
import { CodeEntry } from './CodeEntry';
import { evidence, evidenceLabel, landingStats, publicSource, publicValue } from '../../data/evidence';

export const GITHUB_URL = 'https://github.com/alukhanpromax1/tabyl';

const BENEFITS = [
  { k: 'b1', icon: HeartHandshake },
  { k: 'b2', icon: BellRing },
  { k: 'b3', icon: ShieldCheck },
] as const;
const HOW = [
  { k: 'how1', icon: UserRound },
  { k: 'how2', icon: QrCode },
  { k: 'how3', icon: ScanLine },
  { k: 'how4', icon: Smartphone },
] as const;

export default function Landing() {
  const { t, i18n } = useTranslation();
  const backend = useBackend();
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const stats = landingStats();

  const demo = async () => {
    setBusy(true);
    usePresenter.getState().enable();
    try {
      await enterDemo(backend, (to) => nav(to));
    } finally {
      setBusy(false);
    }
  };

  const rise = (i: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 14 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: 0.35, delay: i * 0.06 } };

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-50 bg-bg/85 pt-[var(--safe-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 max-[300px]:px-2 sm:px-6">
          <Link to="/" aria-label={t('common.logoLabel')} className="rounded-lg">
            <Logo size={30} label={false} className="max-[300px]:hidden" />
            <Logo size={30} label={false} variant="mark" className="min-[301px]:hidden" />
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <LangSwitch />
          </div>
        </div>
      </header>

      <main id="main">
        {/* ── Hero ── */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_60%_at_80%_0%,var(--primary-soft),transparent_70%)]" aria-hidden="true" />
          <PatternBg />
          <div className="relative mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-center gap-4 px-4 pb-10 pt-2 sm:gap-6 sm:px-6 sm:pt-4 md:grid-cols-[1.05fr_1fr] md:gap-10 md:pb-16 md:pt-10">
            <div className="order-2 md:order-1">
              <motion.h1
                className="text-balance text-[clamp(30px,8.6vw,40px)] leading-[1.1] tracking-[-0.025em] md:text-[48px]"
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                {t('landing.headline')}
              </motion.h1>
              <motion.p
                className="mt-3 max-w-xl text-pretty text-[16.5px] leading-snug text-muted sm:mt-4 sm:text-[18px] sm:leading-relaxed"
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.08 }}
              >
                {t('landing.sub')}
              </motion.p>
              <div className="mt-5 grid gap-3 sm:mt-7 sm:max-w-md">
                <Button size="xl" onClick={demo} loading={busy} icon={<PlayCircle className="size-6" aria-hidden="true" />} data-testid="landing-demo">
                  {t('landing.ctaDemo')}
                </Button>
              {evidence.survey.headline && (
                <p className="-mt-0.5 flex items-start gap-2 text-[14.5px] font-semibold leading-snug text-primary-ink" data-testid="survey-line">
                  <MessageSquareQuote className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden="true" />
                  <Link to="/about" className="underline-offset-2 hover:underline">
                    {i18n.language === 'ru' ? evidence.survey.headline.ru : evidence.survey.headline.kk}
                  </Link>
                </p>
              )}
                {session.data ? (
                  <Button variant="outline" onClick={() => nav('/app')} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
                    {t('nav.home')}
                  </Button>
                ) : (
                  <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                    <Button variant="outline" onClick={() => nav('/login')}>
                      {t('landing.ctaLogin')}
                    </Button>
                    <Link to="/onboarding" className="rounded-lg px-3 py-2 text-[17px] font-semibold text-primary underline-offset-4 hover:underline">
                      {t('landing.ctaRegister')}
                    </Link>
                  </div>
                )}
                <CodeEntry />
              </div>
            </div>
            <div className="order-1 md:order-2">
              <HeroCity className="mx-auto max-h-[38vh] w-full max-w-[460px] drop-shadow-[0_24px_40px_rgba(14,110,110,0.12)] md:max-h-none" animate={!reduce} />
            </div>
          </div>
        </section>

        {/* ── Benefits ── */}
        <section className="mx-auto max-w-5xl px-4 sm:px-6" aria-label={t('landing.howTitle')}>
          <ul className="grid gap-3 md:grid-cols-3">
            {BENEFITS.map(({ k, icon: Icon }, i) => (
              <motion.li key={k} {...rise(i)} className="flex gap-4 rounded-[22px] border border-line/70 bg-surface p-5 shadow-soft max-[300px]:flex-col max-[300px]:gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-primary-soft text-primary" aria-hidden="true">
                  <Icon className="size-6" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[18px] leading-tight [overflow-wrap:anywhere]">{t(`landing.${k}Title`)}</h2>
                  <p className="mt-1 text-[15.5px] leading-snug text-muted">{t(`landing.${k}Text`)}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        </section>

        {/* ── How it works ── */}
        <section className="mx-auto mt-14 max-w-5xl px-4 sm:px-6" aria-labelledby="how-title">
          <h2 id="how-title" className="text-[26px] sm:text-[30px]">
            {t('landing.howTitle')}
          </h2>
          <ol className="relative mt-6 grid gap-4 md:grid-cols-4">
            {HOW.map(({ k, icon: Icon }, i) => (
              <motion.li key={k} {...rise(i)} className="relative flex gap-4 md:flex-col md:gap-3">
                <div className="relative flex flex-col items-center md:flex-row">
                  <span className="z-10 grid size-12 shrink-0 place-items-center rounded-full bg-primary text-on-primary shadow-soft" aria-hidden="true">
                    <Icon className="size-5" />
                  </span>
                  {i < HOW.length - 1 && <span className="mt-1 w-px flex-1 bg-line md:ml-1 md:mt-0 md:h-px md:w-auto md:flex-1" aria-hidden="true" />}
                </div>
                <div className="pb-2 md:pr-4">
                  <p className="text-[12.5px] font-bold uppercase tracking-[0.1em] text-muted">0{i + 1}</p>
                  <p className="mt-0.5 text-[17px] font-semibold leading-snug text-text">{t(`landing.${k}`)}</p>
                </div>
              </motion.li>
            ))}
          </ol>
        </section>

        {/* ── Why the first 60 minutes ── */}
        {stats.length > 0 && (
          <section className="mx-auto mt-14 max-w-5xl px-4 sm:px-6" aria-labelledby="stats-title">
            <div className="relative overflow-hidden rounded-[28px] border border-primary/15 bg-primary-soft px-5 py-7 text-primary-ink dark:border-line dark:bg-surface dark:text-text sm:px-8 sm:py-9">
              <PatternBg className="text-primary opacity-[.06]" />
              <h2 id="stats-title" className="relative text-[24px] !text-primary-ink sm:text-[28px] dark:!text-text">
                {t('landing.statsTitle')}
              </h2>
              <dl className="relative mt-5 grid gap-3">
                {stats.map((s, i) => (
                  <motion.div
                    key={s.id}
                    {...rise(i)}
                    className="grid gap-x-5 gap-y-1.5 rounded-[20px] bg-surface/85 p-4 shadow-soft dark:bg-bg/60 sm:grid-cols-[minmax(0,15rem)_1fr] sm:items-center sm:p-5"
                  >
                    <dt
                      className={`whitespace-nowrap font-extrabold leading-none tracking-tight tabular-nums text-primary ${
                        (publicValue(s) ?? '').length > 14 ? 'text-[clamp(20px,5.8vw,30px)]' : 'text-[clamp(28px,8vw,36px)]'
                      }`}
                    >
                      {publicValue(s)}
                    </dt>
                    <dd className="min-w-0">
                      <p className="text-[15.5px] leading-snug text-text">{evidenceLabel(s, i18n.language)}</p>
                      <p className="mt-1.5 text-[12.5px] text-muted">
                        {s.url ? (
                          <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2 hover:text-primary">
                            {publicSource(s)}
                          </a>
                        ) : (
                          publicSource(s)
                        )}
                      </p>
                    </dd>
                  </motion.div>
                ))}
              </dl>
            </div>
          </section>
        )}
      </main>

      <footer className="mx-auto mt-14 max-w-5xl px-4 pb-[max(env(safe-area-inset-bottom),28px)] sm:px-6">
        <div className="flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Logo size={24} label={false} />
          <nav aria-label={t('landing.footerNav')} className="flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-semibold">
            <Link to="/privacy" className="text-primary-ink hover:text-primary">
              {t('landing.footerPrivacy')}
            </Link>
            <Link to="/about" className="text-primary-ink hover:text-primary">
              {t('landing.footerAbout')}
            </Link>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="text-primary-ink hover:text-primary">
              {t('landing.footerGithub')}
            </a>
          </nav>
        </div>
        <p className="mt-4 text-[13px] text-muted">{t('landing.footerNote')}</p>
      </footer>
    </div>
  );
}
