import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Phone, Siren } from 'lucide-react';
import type { Child, Incident } from '../../lib/backend/types';
import { asT, policeCard } from '../../lib/police';
import { clock } from '../../lib/format';
import { copyText } from '../../lib/share';
import { toast } from '../../components/Toast';
import { useNow } from '../../lib/useNow';

/** 102 card: generated text in kk and ru (switchable independently of the UI language), copy + call. */
export function PoliceCard({ child, incident }: { child: Child; incident: Incident }) {
  const { t, i18n } = useTranslation();
  const [lang, setLang] = useState<'kk' | 'ru'>(i18n.language === 'ru' ? 'ru' : 'kk');
  const now = useNow(30000);
  const text = useMemo(
    () =>
      policeCard(asT(i18n.getFixedT(lang)), {
        first_name: child.first_name,
        age: child.age,
        speaks: child.speaks,
        responds_to_name: child.responds_to_name,
        attractions: child.attractions,
        clothing_today: incident.clothing_today,
        last_seen_text: incident.last_seen_text,
        last_seen_lat: incident.last_seen_lat,
        last_seen_lng: incident.last_seen_lng,
        last_seen_at: incident.last_seen_at,
        now,
        clock,
      }),
    [i18n, lang, child, incident, now],
  );

  const copy = async () => {
    toast((await copyText(text)) ? t('common.copied') : t('common.error'), 'success');
  };

  return (
    <section id="s-102" aria-labelledby="h-102" className="scroll-mt-28 overflow-hidden rounded-[22px] border border-line/70 bg-surface shadow-soft">
      <header className="flex items-start gap-3 border-b border-line/70 px-4 pb-3 pt-4 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-alarm/10 text-alarm" aria-hidden="true">
          <Siren className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="h-102" className="text-[19px] leading-tight">
            {t('lost.card102')}
          </h2>
          <p className="mt-0.5 text-[14.5px] text-muted">{t('lost.card102Tip')}</p>
        </div>
      </header>
      <div className="px-4 pb-4 pt-3 sm:px-5">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <p className="text-[13px] font-bold uppercase tracking-[0.06em] text-muted">{t('lost.sayThis')}</p>
          <div role="radiogroup" aria-label={t('lost.card102Lang')} className="flex rounded-full bg-primary-soft p-1">
            {(['kk', 'ru'] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={lang === l}
                onClick={() => setLang(l)}
                className={`min-h-9 rounded-full px-3.5 text-[13px] font-bold transition ${lang === l ? 'bg-surface text-primary-ink shadow-soft' : 'text-primary-ink/70'}`}
              >
                {l === 'kk' ? t('common.langKk') : t('common.langRu')}
              </button>
            ))}
          </div>
        </div>
        <pre
          lang={lang}
          data-testid="police-text"
          className="whitespace-pre-wrap rounded-[16px] border border-line bg-bg px-4 py-3.5 font-sans text-[16px] leading-relaxed text-text"
        >
          {text}
        </pre>
        <div className="mt-3 grid grid-cols-[1fr_1.35fr] gap-2.5">
          <button
            type="button"
            onClick={copy}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-[16px] border-2 border-line bg-surface px-3 text-[16px] font-semibold text-primary-ink transition hover:border-primary"
          >
            <Copy className="size-5" aria-hidden="true" />
            {t('common.copy')}
          </button>
          <a
            href="tel:102"
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-[16px] bg-alarm px-3 text-[16px] font-bold text-on-alarm shadow-soft transition hover:brightness-95"
          >
            <Phone className="size-5" aria-hidden="true" />
            {t('lost.call102')}
          </a>
        </div>
      </div>
    </section>
  );
}
