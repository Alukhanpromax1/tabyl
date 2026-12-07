import { useTranslation } from 'react-i18next';
import { Ban, Camera, Database, Eye, FileClock, Landmark, MessageCircle, MessagesSquare, Phone, ShieldCheck, Trash2, Wind } from 'lucide-react';
import { TopBar } from '../../components/TopBar';
import { Page } from '../../components/Page';
import { FinderWelcome, OnboardShield } from '../../illustrations';
import { DEMO_CHILD } from '../../data/demo';
import { evidence, shareText } from '../../data/evidence';

function Block({ icon: Icon, title, children, tone = 'primary' }: { icon: typeof Eye; title: string; children: React.ReactNode; tone?: 'primary' | 'alarm' }) {
  return (
    <section className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5" aria-label={title}>
      <h2 className="mb-2.5 flex items-center gap-2.5 text-[19px]">
        <span className={`grid size-9 place-items-center rounded-[11px] ${tone === 'alarm' ? 'bg-alarm/10 text-alarm' : 'bg-primary-soft text-primary'}`} aria-hidden="true">
          <Icon className="size-[18px]" />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A literal, non-interactive preview of what the finder sees (same strings as the real page). */
function FinderPreview() {
  const { t } = useTranslation();
  const c = DEMO_CHILD;
  return (
    <div className="mx-auto max-w-[320px] rounded-[30px] border-[6px] border-primary-ink/85 bg-bg p-3 shadow-lift" aria-label={t('privacy.finderTitle')} role="img">
      <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-line" aria-hidden="true" />
      <div className="rounded-[18px] bg-surface p-3.5 text-left shadow-soft">
        <FinderWelcome className="mx-auto w-24" />
        <p className="mt-2 text-[15px] font-bold leading-snug text-primary-ink">
          {t('finder.hello', { name: c.first_name, age: t('common.ageAt', { count: c.age }) })}
        </p>
        <p className="mt-1.5 text-[12.5px] leading-snug text-text">{t(`finder.explain_${c.speaks}_${c.responds_to_name === 'no' ? 'no' : 'yes'}`)}</p>
      </div>
      <div className="mt-2.5 space-y-1.5" aria-hidden="true">
        <div className="grid min-h-10 place-items-center rounded-[12px] bg-primary text-[13px] font-bold text-on-primary">{t('finder.notify')}</div>
        <div className="grid min-h-10 place-items-center rounded-[12px] bg-primary-soft text-[13px] font-semibold text-primary-ink">{t('finder.calm')}</div>
        <div className="grid min-h-10 place-items-center rounded-[12px] border-2 border-alarm bg-surface text-[13px] font-bold text-primary-ink">{t('finder.call102')}</div>
      </div>
    </div>
  );
}

export default function PrivacyPage() {
  const { t, i18n } = useTranslation();
  const ru = i18n.language === 'ru';
  const concerns = evidence.survey.status === 'ready' ? evidence.survey.concerns : [];
  const store = [
    { k: 'store1', icon: Database },
    { k: 'store2', icon: Wind },
    { k: 'store3', icon: MessageCircle },
    { k: 'store4', icon: FileClock },
  ];
  const never = ['never1', 'never2', 'never3', 'never4', 'never5'];
  return (
    <>
      <TopBar back={() => (history.length > 1 ? history.back() : (location.hash = '#/'))} title={t('privacy.title')} />
      <Page className="space-y-4 pb-16 pt-1">
        <div className="flex flex-col items-center px-2 pb-2 text-center">
          <OnboardShield className="w-48" />
          <p className="mt-2 max-w-md text-pretty text-[17px] leading-relaxed text-text">{t('privacy.intro')}</p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-warm/20 px-3 py-1 text-[13px] font-bold text-primary-ink">{t('privacy.disclaimer')}</p>
        </div>

        {concerns.length > 0 && (
          <Block icon={MessagesSquare} title={t('privacy.askedTitle')}>
            <p className="mb-3 text-[15px] leading-snug text-muted">{t('privacy.askedText')}</p>
            <dl className="space-y-3" data-testid="privacy-asked">
              {concerns.map((c) => (
                <div key={c.q_kk} className="rounded-[16px] bg-bg p-3.5">
                  <dt className="flex items-baseline justify-between gap-3 text-[16px] font-bold text-text">
                    <span>{ru ? c.q_ru : c.q_kk}</span>
                    <span className="shrink-0 text-[13px] font-semibold tabular-nums text-muted">{shareText(c.share, i18n.language)}</span>
                  </dt>
                  <dd className="mt-1 text-[15px] leading-snug text-text">{ru ? c.a_ru : c.a_kk}</dd>
                </div>
              ))}
            </dl>
          </Block>
        )}

        <Block icon={Database} title={t('privacy.storeTitle')}>
          <ul className="space-y-2">
            {store.map(({ k, icon: Icon }) => (
              <li key={k} className="flex items-start gap-2.5 text-[16px] text-text">
                <Icon className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden="true" />
                {t(`privacy.${k}`)}
              </li>
            ))}
          </ul>
        </Block>

        <Block icon={Eye} title={t('privacy.finderTitle')}>
          <p className="mb-4 text-[15.5px] text-muted">{t('privacy.finderText')}</p>
          <FinderPreview />
        </Block>

        <Block icon={Ban} title={t('privacy.neverTitle')} tone="alarm">
          <ul className="flex flex-wrap gap-2">
            {never.map((k) => (
              <li key={k} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-3 py-1.5 text-[15px] font-medium text-text">
                <span className="text-alarm" aria-hidden="true">
                  ✕
                </span>
                {t(`privacy.${k}`)}
              </li>
            ))}
          </ul>
        </Block>

        <Block icon={Camera} title={t('privacy.photoTitle')}>
          <p className="text-[16px] leading-relaxed text-text">{t('privacy.photoText')}</p>
        </Block>
        <Block icon={Trash2} title={t('privacy.deleteTitle')}>
          <p className="text-[16px] leading-relaxed text-text">{t('privacy.deleteText')}</p>
        </Block>
        <Block icon={FileClock} title={t('privacy.scanTitle')}>
          <p className="text-[16px] leading-relaxed text-text">{t('privacy.scanText')}</p>
        </Block>
        <Block icon={Landmark} title={t('privacy.lawTitle')}>
          <p className="text-[16px] leading-relaxed text-text">{t('privacy.lawText')}</p>
        </Block>

        <p className="flex items-start gap-2 px-1 text-[13.5px] text-muted">
          <Phone className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t('finder.privacyLine')}
        </p>
        <p className="flex items-start gap-2 px-1 text-[13.5px] text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          {t('privacy.disclaimer')}
        </p>
      </Page>
    </>
  );
}
