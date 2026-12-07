import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BellRing, CheckCircle2, HeartHandshake, MessageCircle, Phone, RefreshCw, ShieldCheck, TriangleAlert, Volume2, WifiOff } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import type { FinderThread, GeoFix, PublicTag } from '../../lib/backend/types';
import { detectLang, savedLang } from '../../lib/i18n';
import i18n from '../../lib/i18n';
import { locateIfGranted } from '../../lib/geo/locate';
import { Button, LinkButton } from '../../components/Button';
import { Page, PageSkeleton } from '../../components/Page';
import { TopBar } from '../../components/TopBar';
import { FinderWelcome, FoundCelebration, PatternBg } from '../../illustrations';
import { Chat } from '../../components/Chat';
import { VoicePlayer, type Clip } from '../../components/VoicePlayer';
import { FINDER_QUICK } from '../../lib/messages';
import { registerSender, sendOrQueue, useOutbox } from '../../lib/outbox';
import { escalationState, formatClock } from '../../lib/incident/escalation';
import { useDemo } from '../../lib/demoSettings';
import { useNow } from '../../lib/useNow';
import { asT, finderScript } from '../../lib/police';
import { toast } from '../../components/Toast';
import { NotifySheet } from './NotifySheet';
import { StickyBar } from './StickyBar';
import { noteFor } from '../../lib/notes';
import { usePlaceName } from '../../lib/geo/reverse';
import { CalmScreen } from './CalmScreen';
import { EscalationCard } from './EscalationCard';

type View = 'home' | 'calm' | 'chat';

type FinderSession = { incidentId: string; fix: GeoFix | null; place: string };
/** Demo only: the presenter panel can hand an incident to an open finder tab (see features/demo/scenario.ts). */
const handoffKey = (token: string) => `tabyl:demo-finder:${token}`;
const parse = (raw: string | null) => {
  try {
    return JSON.parse(raw ?? 'null') as FinderSession | null;
  } catch {
    return null;
  }
};
const store = {
  get: (token: string) => parse(sessionStorage.getItem(`tabyl:finder:${token}`)) ?? parse(localStorage.getItem(handoffKey(token))),
  set: (token: string, v: { incidentId: string; fix: GeoFix | null; place: string }) =>
    sessionStorage.setItem(`tabyl:finder:${token}`, JSON.stringify(v)),
  clear: (token: string) => sessionStorage.removeItem(`tabyl:finder:${token}`),
};

export default function FinderPage() {
  const { token = '' } = useParams();
  const { t } = useTranslation();
  const backend = useBackend();
  const [session, setSession] = useState(() => store.get(token));
  const [view, setView] = useState<View>(session ? 'chat' : 'home');
  const [sheet, setSheet] = useState(false);
  const speed = useDemo((s) => s.speed);
  const escalatedRef = useRef(false);

  // demo handoff from the presenter panel (another tab): pick up / drop the incident live
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== handoffKey(token)) return;
      const next = parse(e.newValue);
      if (next) {
        store.set(token, next);
        setSession(next);
        setView('chat');
      } else {
        store.clear(token);
        setSession(null);
        setView('home');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [token]);

  // Kazakh is default; on the finder page we follow the browser language unless the user chose one.
  useEffect(() => {
    if (!savedLang()) void i18n.changeLanguage(detectLang());
  }, []);

  const tagQ = useLive<PublicTag | null>(() => backend.getPublicTag(token), [`tag:${token}`], [token]);
  const tag = tagQ.data;

  const incidentId = session?.incidentId;
  const placeName = usePlaceName(asT(t), session?.fix?.lat, session?.fix?.lng, i18n.language);
  const threadQ = useLive<FinderThread | null>(
    () => (incidentId ? backend.getFinderThread(token, incidentId) : Promise.resolve(null)),
    [incidentId && `incident:${incidentId}`, `tag:${token}`],
    [incidentId, token],
  );
  const thread = threadQ.data ?? null;

  // the incident this tab remembers no longer exists (e.g. demo reset) → start over.
  // Re-checked with a fresh fetch: right after a session switch useLive may still hold the previous null.
  useEffect(() => {
    if (!incidentId || threadQ.data !== null || threadQ.loading) return;
    let alive = true;
    void backend.getFinderThread(token, incidentId).then((th) => {
      if (!alive || th) return;
      store.clear(token);
      if (parse(localStorage.getItem(handoffKey(token)))?.incidentId === incidentId) localStorage.removeItem(handoffKey(token));
      setSession(null);
      setView('home');
    });
    return () => {
      alive = false;
    };
  }, [incidentId, threadQ.data, threadQ.loading, token, backend]);

  // Every scan is logged (once per visit). Location only if already permitted — we never prompt here.
  useEffect(() => {
    if (!tag?.active) return;
    const key = `tabyl:scanned:${token}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    void locateIfGranted().then((fix) => backend.logScan(token, fix).catch(() => undefined));
  }, [tag?.active, token, backend]);

  // offline outbox for chat messages
  const scope = incidentId ? `finder:${token}:${incidentId}` : '';
  useEffect(() => {
    if (!scope || !incidentId) return;
    return registerSender(scope, (item) => backend.finderSend(token, incidentId, item.body, item.kind));
  }, [scope, incidentId, token, backend]);
  const outboxItems = useOutbox((s) => s.items);
  const pending = useMemo(() => outboxItems.filter((i) => i.scope === scope), [outboxItems, scope]);

  const notify = useCallback(
    async (fix: GeoFix | null, placeText: string) => {
      const th = await backend.finderNotify(token, fix, placeText);
      const next = { incidentId: th.incident_id, fix: fix ?? session?.fix ?? null, place: placeText || session?.place || '' };
      store.set(token, next);
      setSession(next);
      setSheet(false);
      setView('chat');
      navigator.vibrate?.(40);
      toast(t('finder.sent'), 'success');
    },
    [backend, token, session, t],
  );

  const send = (body: string, kind: 'text' | 'voice_played' = 'text') => {
    if (!incidentId) return;
    void sendOrQueue(scope, body, kind, (item) => backend.finderSend(token, incidentId, item.body, item.kind));
  };

  const onPlayed = (c: Clip) => {
    void c;
    if (incidentId && thread && thread.status !== 'closed') send('voice', 'voice_played');
  };

  // escalation countdown (3:00 without a parent reply → 102 script)
  const now = useNow(1000, !!thread && thread.status !== 'closed');
  const esc = thread ? escalationState(thread, now, speed) : null;
  useEffect(() => {
    if (esc?.escalated && thread && !thread.escalate102 && !escalatedRef.current && incidentId) {
      escalatedRef.current = true;
      void backend.finderEscalate(token, incidentId).catch(() => undefined);
    }
  }, [esc?.escalated, thread, incidentId, backend, token]);

  const voiceRequested = useMemo(() => {
    if (!thread?.voice_requested_at) return false;
    return !thread.messages.some((m) => m.kind === 'voice_played' && m.created_at > thread.voice_requested_at!);
  }, [thread]);

  if (tagQ.loading && !tag) return <PageSkeleton />;

  // no connection on the first load: never say "inactive" — keep 102 one tap away and retry
  if (!tag && tagQ.error) {
    return (
      <div className="finder-scope min-h-dvh">
        <TopBar logoTo={`/t/${token}`} />
        <Page className="space-y-5 pt-6">
          <div className="rounded-[20px] bg-surface p-6 text-center shadow-soft" role="alert" data-testid="finder-offline">
            <WifiOff className="mx-auto mb-3 size-10 text-primary" aria-hidden="true" />
            <h1 className="text-[24px]">{t('finder.netTitle')}</h1>
            <p className="mt-2 text-muted">{t('finder.netText')}</p>
            <Button variant="outline" className="mt-5" onClick={() => void tagQ.reload()} icon={<RefreshCw className="size-5" aria-hidden="true" />}>
              {t('common.retry')}
            </Button>
          </div>
          <LinkButton href="tel:102" variant="alarmOutline" size="xl" icon={<Phone className="size-6" aria-hidden="true" />}>
            {t('finder.call102')}
          </LinkButton>
          <LinkButton href="tel:112" variant="outline" size="md">
            {t('finder.unified')}
          </LinkButton>
        </Page>
      </div>
    );
  }

  // unknown or revoked tag
  if (!tag || !tag.active) {
    return (
      <div className="finder-scope min-h-dvh">
        <TopBar logoTo={`/t/${token}`} />
        <Page className="space-y-5 pt-6">
          <div className="rounded-[20px] bg-surface p-6 text-center shadow-soft">
            <TriangleAlert className="mx-auto mb-3 size-10 text-muted" aria-hidden="true" />
            <h1 className="text-[24px]">{t('finder.inactiveTitle')}</h1>
            <p className="mt-2 text-muted">{t('finder.inactiveText')}</p>
          </div>
          <LinkButton href="tel:102" variant="alarmOutline" size="xl" icon={<Phone className="size-6" aria-hidden="true" />}>
            {t('finder.call102')}
          </LinkButton>
          <LinkButton href="tel:112" variant="outline" size="md">
            {t('finder.unified')}
          </LinkButton>
        </Page>
      </div>
    );
  }

  // incident closed → thank-you, no data
  if (thread?.status === 'closed') {
    return (
      <div className="finder-scope min-h-dvh">
        <TopBar logoTo={`/t/${token}`} />
        <Page className="pt-6 text-center">
          <FoundCelebration className="mx-auto w-64" />
          <h1 className="mt-4 text-[28px]">{t('finder.closedTitle')}</h1>
          <p className="mt-2 text-muted">{t('finder.closedText')}</p>
          <Button
            variant="soft"
            className="mt-8"
            onClick={() => {
              store.clear(token);
              setSession(null);
              setView('home');
            }}
          >
            {t('finder.closedAgain')}
          </Button>
        </Page>
      </div>
    );
  }

  const notified = !!incidentId;

  if (view === 'calm') {
    return (
      <div className="finder-scope">
        <CalmScreen tag={tag} onBack={() => setView(notified ? 'chat' : 'home')} onPlayed={onPlayed} highlightVoice={voiceRequested} />
        <StickyBar onNotify={notified ? undefined : () => setSheet(true)} />
        <NotifySheet open={sheet} onClose={() => setSheet(false)} onSend={notify} />
      </div>
    );
  }

  const ageText = t('common.ageAt', { count: tag.age });
  const explain = t(`finder.explain_${tag.speaks}_${tag.responds_to_name === 'yes' ? 'yes' : 'no'}`);

  if (view === 'chat' && notified) {
    const script = finderScript(asT(t), {
      first_name: tag.first_name,
      age: tag.age,
      speaks: tag.speaks,
      // geocoded street/landmark → the finder's typed landmark → coordinates only
      place_text: placeName || session?.place || '',
      lat: session?.fix?.lat ?? null,
      lng: session?.fix?.lng ?? null,
    });
    return (
      <div className="finder-scope min-h-dvh pb-36">
        <TopBar logoTo={`/t/${token}`} />
        <Page className="space-y-4 pt-2">
          <div className="flex items-center gap-3 rounded-[20px] bg-primary-soft p-4" role="status">
            <CheckCircle2 className="size-8 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-[19px] font-bold text-primary-ink">{t('finder.sent')}</p>
              <p className="text-[16px] text-primary-ink/80">
                {tag.first_name}, {ageText}
              </p>
            </div>
          </div>

          {esc && !esc.escalated && (
            <p aria-live="polite" className="flex items-center justify-between rounded-[16px] border border-line bg-surface px-4 py-3 text-[17px] font-semibold" data-testid="countdown">
              {esc.replied ? (
                <span className="text-primary-ink">{t('finder.parentReplied')} ✓</span>
              ) : (
                <>
                  <span className="text-muted">{t('finder.countdown', { time: '' }).replace(/:\s*$/, '')}</span>
                  <span className="tabular text-[22px] text-primary-ink">{formatClock(esc.remainingMs ?? 0)}</span>
                </>
              )}
            </p>
          )}

          {esc?.escalated && !esc.replied && <EscalationCard script={script} />}

          {voiceRequested && (
            <section className="rounded-[20px] border-2 border-warm bg-surface p-5 shadow-soft" role="alert">
              <h2 className="mb-3 flex items-center gap-2 text-[20px]">
                <Volume2 className="size-6 text-primary" aria-hidden="true" />
                {t('finder.voiceRequest')}
              </h2>
              <VoicePlayer clips={tag.voice_clips} onPlayed={onPlayed} highlight emptyText={t('calm.voiceEmpty')} />
            </section>
          )}

          <Chat
            title={t('finder.chatTitle')}
            messages={thread?.messages ?? []}
            pending={pending}
            viewer="finder"
            quick={FINDER_QUICK}
            onSend={(b) => send(b)}
          />

          <div className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2">
            <Button variant="soft" onClick={() => setView('calm')} icon={<HeartHandshake className="size-5" aria-hidden="true" />}>
              {t('finder.calm')}
            </Button>
            <Button variant="outline" onClick={() => setSheet(true)} icon={<BellRing className="size-5" aria-hidden="true" />}>
              {t('finder.notify')}
            </Button>
          </div>
        </Page>
        <StickyBar />
        <NotifySheet open={sheet} onClose={() => setSheet(false)} onSend={notify} />
      </div>
    );
  }

  // home: welcome card + three huge buttons
  return (
    <div className="finder-scope relative min-h-dvh pb-8">
      <TopBar logoTo={`/t/${token}`} />
      <Page className="space-y-4 pt-1">
        <section className="relative overflow-hidden rounded-[24px] bg-surface px-5 pb-4 pt-3 shadow-soft">
          <PatternBg />
          <FinderWelcome className="relative mx-auto mb-1 h-[min(140px,15dvh)] w-[210px] max-w-full" />
          <h1 className="relative text-[clamp(22px,6.4vw,26px)] leading-tight" data-testid="finder-hello">
            {t('finder.hello', { name: tag.first_name, age: ageText })}
          </h1>
          <p className="relative mt-2 text-[17.5px] leading-snug text-text">{explain}</p>
          {noteFor(tag, i18n.language) && (
            <div className="relative mt-3 rounded-[16px] bg-primary-soft px-4 py-3">
              <p className="text-[14px] font-bold text-primary-ink">{t('finder.noteLabel')}</p>
              <p className="mt-0.5 whitespace-pre-line text-[16.5px] leading-snug text-primary-ink" data-testid="finder-note">
                {noteFor(tag, i18n.language)}
              </p>
            </div>
          )}
        </section>

        <div className="space-y-3">
          <Button size="xl" onClick={() => setSheet(true)} icon={<BellRing className="size-7" aria-hidden="true" />} data-testid="notify">
            {t('finder.notify')}
          </Button>
          <Button size="xl" variant="soft" onClick={() => setView('calm')} icon={<HeartHandshake className="size-7" aria-hidden="true" />}>
            {t('finder.calm')}
          </Button>
          {/* stays in its place in the list, but sticks to the bottom edge while scrolled below it */}
          <div className="sticky bottom-[calc(var(--safe-bottom)+10px)] z-10 rounded-[var(--radius-btn)] bg-bg">
            <LinkButton href="tel:102" variant="alarmOutline" size="xl" icon={<Phone className="size-7" aria-hidden="true" />} data-testid="home-102">
              {t('finder.call102')}
            </LinkButton>
          </div>
          <a href="tel:112" className="block min-h-12 py-2 text-center text-[16px] font-semibold text-muted underline-offset-4 hover:underline">
            {t('finder.unified')}
          </a>
        </div>

        {notified && (
          <Button variant="ghost" onClick={() => setView('chat')} icon={<MessageCircle className="size-5" aria-hidden="true" />}>
            {t('finder.openChat')}
          </Button>
        )}
        <p className="flex items-center justify-center gap-2 text-center text-[15px] text-muted">
          <ShieldCheck className="size-4" aria-hidden="true" />
          {t('finder.privacyLine')}
        </p>
      </Page>
      <NotifySheet open={sheet} onClose={() => setSheet(false)} onSend={notify} />
    </div>
  );
}
