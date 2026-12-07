import { useTranslation } from 'react-i18next';
import { Check, ExternalLink, Minus, Rocket, Sprout } from 'lucide-react';
import { TopBar } from '../../components/TopBar';
import { Page } from '../../components/Page';
import { evidence, evidenceLabel, publicSource, publicValue, shareText, surveyVisible } from '../../data/evidence';
import { useDemo } from '../../lib/demoSettings';

const COLS = ['noInstall', 'guidance', 'privacy', 'searchPlan'] as const;

function Unverified() {
  const { t } = useTranslation();
  return <span className="ml-1.5 rounded-full bg-warm/25 px-2 py-0.5 align-middle text-[11px] font-bold text-primary-ink">{t('about.unverified')}</span>;
}

/** Everything here is rendered from src/data/evidence.ts — the single source of truth. */
export default function AboutPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  // "тексерілуде" badges only for presenters (dev build or demo panel open), never for the public
  const showBadges = useDemo((s) => s.panelOpen) || import.meta.env.DEV;
  const s = evidence.survey;

  return (
    <>
      <TopBar back={() => (history.length > 1 ? history.back() : (location.hash = '#/'))} title={t('about.title')} />
      <Page className="space-y-8 pb-16 pt-1">
        <p className="text-pretty text-[17px] leading-relaxed text-muted">{t('about.intro')}</p>

        {/* problem */}
        <section aria-labelledby="h-problem">
          <h2 id="h-problem" className="mb-3 text-[22px]">
            {t('about.problemTitle')}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {evidence.problem.map((p) => {
              const v = publicValue(p);
              return (
                <li key={p.id} className="flex flex-col rounded-[20px] border border-line/70 bg-surface p-4 shadow-soft">
                  <p className="text-[30px] font-extrabold leading-none tracking-tight tabular-nums text-primary-ink">
                    {v ?? '—'}
                    {showBadges && !p.verified && <Unverified />}
                  </p>
                  <p className="mt-2 flex-1 text-[15.5px] leading-snug text-text">{evidenceLabel(p, lang)}</p>
                  <p className="mt-3 border-t border-line/70 pt-2 text-[12.5px] text-muted">
                    {t('about.source')}:{' '}
                    {p.url ? (
                      <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline">
                        {publicSource(p)}
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    ) : (
                      publicSource(p)
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        {/* survey — hidden automatically while pending */}
        {surveyVisible() && (
          <section aria-labelledby="h-survey" className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5" data-testid="survey">
            <h2 id="h-survey" className="text-[22px]">
              {t('about.surveyTitle')}
            </h2>
            {s.respondents != null && s.target != null && (
              <p className="mt-1 text-[15px] leading-snug text-muted">{t('about.respondentsTarget', { n: s.respondents, target: s.target })}</p>
            )}
            {s.breakdown.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t('about.breakdown')}>
                {s.breakdown.map((b) => (
                  <li
                    key={b.group_kk}
                    className={`rounded-full px-3 py-1 text-[13px] font-semibold ${b.target ? 'bg-primary-soft text-primary-ink' : 'border border-line text-muted'}`}
                  >
                    {lang === 'ru' ? b.group_ru : b.group_kk} · <span className="tabular-nums">{b.count}</span>
                  </li>
                ))}
              </ul>
            )}
            {s.keyFindings.length > 0 && (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {s.keyFindings.map((f) => (
                  <li key={f.label_kk} className="rounded-[16px] bg-primary-soft p-3.5">
                    <p className="text-[26px] font-extrabold tabular-nums leading-none text-primary-ink">{shareText(f.share, lang)}</p>
                    <p className="mt-1.5 text-[15px] leading-snug text-text">{evidenceLabel(f, lang)}</p>
                  </li>
                ))}
              </ul>
            )}
            {s.featureRanking.length > 0 && (
              <figure className="mt-5">
                <figcaption className="text-[15px] font-bold text-text">{t('about.q4Title', { n: s.featureRanking[0].share.of })}</figcaption>
                <ul className="mt-2.5 space-y-2.5">
                  {s.featureRanking.map((f) => (
                    <li key={f.feature}>
                      <div className="flex items-baseline justify-between gap-3 text-[14.5px] text-text">
                        <span className="min-w-0 font-semibold">{evidenceLabel(f, lang)}</span>
                        <span className="shrink-0 tabular-nums text-muted">{shareText(f.share, lang)}</span>
                      </div>
                      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-primary-soft" aria-hidden="true">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${f.percent}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </figure>
            )}
            {s.quotes.length > 0 && (
              <div className="mt-5 space-y-3">
                {s.quotes.slice(0, 3).map((q) => (
                  <figure key={q.text} className="border-l-4 border-primary/40 pl-3">
                    <blockquote className="text-[15.5px] italic leading-snug text-text">«{q.text}»</blockquote>
                    <figcaption className="mt-1 text-[13px] font-semibold text-muted">— {lang === 'ru' ? q.role_ru : q.role_kk}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
        )}

        {evidence.interviews.length > 0 && (
          <section aria-labelledby="h-int">
            <h2 id="h-int" className="mb-3 text-[22px]">
              {t('about.interviewsTitle')}
            </h2>
            <ul className="space-y-3">
              {evidence.interviews.map((iv) => (
                <li key={iv.insight_kk} className="rounded-[18px] border border-line/70 bg-surface p-4 shadow-soft">
                  <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-muted">{iv.role}</p>
                  <p className="mt-1 text-[16px] text-text">{lang === 'ru' ? iv.insight_ru : iv.insight_kk}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* competitors */}
        <section aria-labelledby="h-comp">
          <h2 id="h-comp" className="mb-3 text-[22px]">
            {t('about.competitorsTitle')}
          </h2>
          <div className="overflow-x-auto rounded-[20px] border border-line/70 bg-surface shadow-soft">
            <table className="w-full min-w-[560px] border-collapse text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="px-4 py-3 font-bold text-muted">
                    {t('about.colSolution')}
                  </th>
                  {COLS.map((c) => (
                    <th key={c} scope="col" className="px-2 py-3 text-center font-bold text-muted">
                      {t(`about.col_${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {evidence.competitors.map((c) => {
                  const us = c.name === 'Tabyl';
                  return (
                    <tr key={c.name} className={`border-b border-line/70 last:border-0 ${us ? 'bg-primary-soft/70' : ''}`}>
                      <th scope="row" className={`px-4 py-3 font-semibold ${us ? 'text-primary-ink' : 'text-text'}`}>
                        {c.name}
                      </th>
                      {COLS.map((k) => (
                        <td key={k} className="px-2 py-3 text-center">
                          {c.has[k] ? (
                            <span className={`inline-grid size-7 place-items-center rounded-full ${us ? 'bg-primary text-on-primary' : 'bg-primary-soft text-primary'}`}>
                              <Check className="size-4" strokeWidth={3} aria-label={t('about.has')} />
                            </span>
                          ) : (
                            <span className="inline-grid size-7 place-items-center text-muted">
                              <Minus className="size-4" aria-label={t('about.hasNot')} />
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* roadmap */}
        <section aria-labelledby="h-future">
          <h2 id="h-future" className="mb-3 text-[22px]">
            {t('about.futureTitle')}
          </h2>
          <div className="on-color mb-3 flex items-center gap-3 rounded-[20px] bg-primary p-4 text-on-primary shadow-soft">
            <Sprout className="size-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-[12.5px] font-bold uppercase tracking-[0.08em] opacity-80">{t('about.pilotTitle')}</p>
              <p className="text-[17px] font-bold">{lang === 'ru' ? evidence.pilot.ru : evidence.pilot.kk}</p>
            </div>
          </div>
          <ol className="relative space-y-2.5 border-l-2 border-line pl-5">
            {evidence.future.map((f) => (
              <li key={f.kk} className="relative text-[16px] text-text">
                <span className="absolute -left-[27px] top-1.5 size-3 rounded-full border-2 border-primary bg-surface" aria-hidden="true" />
                {lang === 'ru' ? f.ru : f.kk}
              </li>
            ))}
          </ol>
        </section>

        <a
          href={s.formUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 rounded-[16px] border-2 border-line bg-surface px-4 py-3.5 text-[16px] font-semibold text-primary-ink hover:border-primary"
        >
          <Rocket className="size-5 text-primary" aria-hidden="true" />
          {t('about.surveyForm')}
        </a>
      </Page>
    </>
  );
}
