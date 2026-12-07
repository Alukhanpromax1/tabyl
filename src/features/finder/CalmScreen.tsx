import { ChevronLeft, CircleCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CalmBreath } from '../../illustrations';
import { VoicePlayer, type Clip } from '../../components/VoicePlayer';
import { CommCards } from './CommCards';
import type { PublicTag } from '../../lib/backend/types';
import { chipLabel, asT } from '../../lib/police';
import { Logo } from '../../components/Logo';
import { LangSwitch } from '../../components/TopBar';

type Props = {
  tag: PublicTag;
  onBack: () => void;
  onPlayed: (c: Clip) => void;
  highlightVoice?: boolean;
};

/** "Тыныштандыру": a separate full screen with a clear back button. */
export function CalmScreen({ tag, onBack, onPlayed, highlightVoice }: Props) {
  const { t } = useTranslation();
  const tt = asT(t);
  const list = (xs: string[]) => xs.map((x) => chipLabel(tt, x).toLowerCase()).join(', ');
  return (
    <div className="relative min-h-dvh pb-40">
      <CalmBreath className="pointer-events-none fixed inset-0 -z-0 h-full w-full" />
      <header className="relative z-10 mx-auto flex h-16 max-w-xl items-center gap-2 px-4 pt-[var(--safe-top)]">
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 inline-flex min-h-12 items-center gap-1 rounded-full pl-2 pr-4 text-[17px] font-semibold text-primary-ink hover:bg-primary-soft"
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
          {t('common.back')}
        </button>
        <Logo variant="mark" size={26} className="ml-auto" />
        <LangSwitch compact />
      </header>
      <main id="main" className="relative z-10 mx-auto max-w-xl space-y-5 px-4">
        <h1 className="text-[30px]">{t('calm.title')}</h1>

        {/* survey: "what calms him" is what finders need most → child-specific first */}
        {(tag.calms.length > 0 || tag.fears.length > 0) && (
          <section className="space-y-2 rounded-[20px] bg-primary-soft p-5 text-[18px] leading-snug text-primary-ink" data-testid="calm-child">
            {tag.calms.length > 0 && <p>{t('calm.hintCalms', { list: list(tag.calms) })}</p>}
            {tag.fears.length > 0 && <p>{t('calm.hintFears', { list: list(tag.fears) })}</p>}
          </section>
        )}

        <section className="rounded-[20px] bg-surface/90 p-5 shadow-soft backdrop-blur">
          <h2 className="mb-3 text-[20px]">{t('calm.do')}</h2>
          <ul className="space-y-3">
            {['do1', 'do2', 'do3', 'do4'].map((k) => (
              <li key={k} className="flex gap-3 text-[18px] leading-snug">
                <CircleCheck className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
                {t(`calm.${k}`)}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[20px] bg-surface/90 p-5 shadow-soft backdrop-blur">
          <h2 className="mb-3 text-[20px]">{t('calm.dont')}</h2>
          <ul className="space-y-3">
            {['dont1', 'dont2', 'dont3'].map((k) => (
              <li key={k} className="flex gap-3 text-[18px] leading-snug">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary-ink text-surface">
                  <X className="size-4" strokeWidth={3} aria-hidden="true" />
                </span>
                {t(`calm.${k}`)}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[20px] bg-surface/90 p-5 shadow-soft backdrop-blur">
          <h2 className="mb-3 text-[20px]">{t('calm.voiceTitle')}</h2>
          <VoicePlayer clips={tag.voice_clips} onPlayed={onPlayed} highlight={highlightVoice} emptyText={t('calm.voiceEmpty')} />
        </section>

        <section className="rounded-[20px] bg-surface/90 p-5 shadow-soft backdrop-blur">
          <h2 className="mb-2 text-[20px]">{t('finder.cardsTitle')}</h2>
          <CommCards />
        </section>
      </main>
    </div>
  );
}
