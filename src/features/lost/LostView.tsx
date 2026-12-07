import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, BellRing, Clock3, Hand, MapPin, Pencil, Shirt, X } from 'lucide-react';
import type { Incident, LostForm as LostFormData, Message } from '../../lib/backend/types';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import { useParent } from '../parent/ParentLayout';
import { FoundSheet } from '../parent/IncidentPage';
import { LostRadar } from '../../illustrations';
import { Chat } from '../../components/Chat';
import { Page } from '../../components/Page';
import type { MapMarker } from '../../components/map';
import { LostForm } from './LostForm';
import { PoliceCard } from './PoliceCard';
import { SearchSection } from './SearchSection';
import { HelpersSection } from './HelpersSection';
import { useWater } from '../../lib/overpass/useWater';
import { sectorPriority, type LatLng } from '../../lib/geo';
import { parentPosition, useDemo } from '../../lib/demoSettings';
import { useNow } from '../../lib/useNow';
import { duePrompt } from '../../lib/incident/escalation';
import { clock } from '../../lib/format';
import { PARENT_QUICK } from '../../lib/messages';
import { MAP_DEFAULT_CENTER } from '../../data/demo';
import { toast } from '../../components/Toast';

function fmtElapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : init;
    } catch {
      return init;
    }
  });
  const set = (x: T) => {
    setV(x);
    try {
      localStorage.setItem(key, JSON.stringify(x));
    } catch {
      /* ignore */
    }
  };
  return [v, set] as const;
}

const SECTIONS = [
  { id: 's-map', key: 'nav_map' },
  { id: 's-102', key: 'nav_102' },
  { id: 's-helpers', key: 'nav_helpers' },
  { id: 's-chat', key: 'nav_chat' },
] as const;

/** Lost mode: alarm colour in the header only; everything below is calm and structured. */
export default function LostView({ incident }: { incident: Incident }) {
  const { t } = useTranslation();
  const backend = useBackend();
  const { child } = useParent();
  const reduce = useReducedMotion();
  const speed = useDemo((s) => s.speed);
  const sim = useDemo((s) => s.simulateParent);
  const now = useNow(1000);

  const [formDone, setFormDone] = useStored<boolean>(
    `tabyl:lostform:${incident.id}`,
    incident.last_seen_lat != null || !!incident.clothing_today,
  );
  const [editing, setEditing] = useState(false);
  const [dismissed, setDismissed] = useStored<number[]>(`tabyl:prompts:${incident.id}`, []);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [foundOpen, setFoundOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<LatLng | null>(null);

  useEffect(() => {
    void parentPosition().then(setMe);
  }, [sim]);

  const msgs = useLive(() => backend.listMessages(incident.id), [`incident:${incident.id}`], [incident.id]);
  const helpers = useLive(() => backend.listHelpers(incident.id), [`incident:${incident.id}`], [incident.id]);
  const photo = useLive(() => backend.photoUrl(incident), [`incident:${incident.id}`], [incident.id, incident.temp_photo_path]);

  const hasPoint = incident.last_seen_lat != null && incident.last_seen_lng != null;
  const center: LatLng = hasPoint ? { lat: incident.last_seen_lat!, lng: incident.last_seen_lng! } : (me ?? MAP_DEFAULT_CENTER);
  const water = useWater(formDone && !editing ? center : null);
  const priority = useMemo(() => sectorPriority(water.water), [water.water]);

  const lostAt = Date.parse(incident.lost_at ?? incident.started_at);
  const elapsedMs = (now - lostAt) * speed;
  const prompt = duePrompt(new Date(lostAt).toISOString(), lostAt + elapsedMs, dismissed);

  const messages: Message[] = msgs.data ?? [];
  const helperFound = [...messages].reverse().find((m) => m.body.startsWith('sys:helper_found'));
  const helperFoundName = helperFound ? (JSON.parse(helperFound.body.split('|')[1] ?? '{}') as { name?: string }).name : undefined;

  const markers: MapMarker[] = useMemo(() => {
    const out: MapMarker[] = [];
    if (hasPoint) out.push({ id: 'ls', pos: center, kind: 'lastSeen', label: t('lost.lastSeenMarker') });
    if (incident.finder_lat != null)
      out.push({ id: 'f', pos: { lat: incident.finder_lat, lng: incident.finder_lng! }, kind: 'finder', label: t('incident.finderAt'), accuracyM: incident.finder_accuracy_m });
    const seen = new Set<string>();
    for (const m of [...messages].reverse()) {
      if (m.sender !== 'helper' || m.kind !== 'location' || !m.helper_id || seen.has(m.helper_id)) continue;
      seen.add(m.helper_id);
      try {
        const p = JSON.parse(m.body) as { lat: number; lng: number };
        const h = helpers.data?.find((x) => x.id === m.helper_id);
        out.push({ id: `h${m.helper_id}`, pos: p, kind: 'helper', label: h?.name || t('incident.sender_helper') });
      } catch {
        /* ignore */
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPoint, center.lat, center.lng, incident.finder_lat, incident.finder_lng, messages, helpers.data, t]);

  const submitForm = async (f: LostFormData) => {
    try {
      await backend.updateLost(incident.id, f);
      setFormDone(true);
      setEditing(false);
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      toast(t('common.error'), 'error');
    }
  };

  const markFound = async () => {
    setBusy(true);
    try {
      await backend.markFound(incident.id);
      setFoundOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const showForm = !formDone || editing;
  const promptText = prompt === 5 ? t('lost.prompt5') : prompt === 15 ? t('lost.prompt15') : prompt === 30 ? t('lost.prompt30') : '';

  return (
    <div className="min-h-dvh bg-bg">
      {/* ── Alarm header (the only place with the alarm colour) ── */}
      <header className="on-color relative overflow-hidden bg-alarm text-on-alarm">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_100%_0%,rgba(255,255,255,.22),transparent_60%)]" aria-hidden="true" />
        <LostRadar className="pointer-events-none absolute -right-10 -top-6 w-56 text-on-alarm opacity-70" animate={!reduce} />
        <div className="relative mx-auto max-w-2xl px-4 pb-5 pt-[max(env(safe-area-inset-top),12px)]">
          <div className="flex h-14 items-center">
            <Link to="/app" className="-ml-2 grid size-12 place-items-center rounded-full hover:bg-white/15" aria-label={t('common.back')}>
              <ArrowLeft className="size-6" aria-hidden="true" />
            </Link>
          </div>
          <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.12em] opacity-90">
            <span className="relative flex size-2.5" aria-hidden="true">
              {!reduce && <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />}
              <span className="relative inline-flex size-2.5 rounded-full bg-current" />
            </span>
            {t('lost.header')}
          </p>
          <h1 className="mt-1.5 text-[30px] leading-tight" data-testid="lost-title">
            {t('lost.searchingFor', { name: child.first_name, age: t('common.age', { count: child.age }) })}
          </h1>
          <div className="mt-3 flex items-end gap-3">
            <div role="timer" aria-label={t('lost.elapsedLabel')}>
              <p className="text-[12.5px] font-semibold opacity-85">{t('lost.elapsedLabel')}</p>
              <p className="font-mono text-[40px] font-bold leading-none tabular-nums tracking-tight" data-testid="lost-elapsed">
                {fmtElapsed(elapsedMs)}
              </p>
            </div>
            {speed > 1 && <span className="mb-1 rounded-full bg-white/20 px-2 py-0.5 text-[12px] font-bold">×{speed}</span>}
          </div>
        </div>
      </header>

      {showForm ? (
        <Page className="pb-6 pt-5">
          <LostForm
            incident={incident}
            photoUrl={photo.data ?? null}
            onSubmit={submitForm}
            editing={editing}
            onSkip={editing ? () => setEditing(false) : () => setFormDone(true)}
          />
        </Page>
      ) : (
        <>
          {/* section nav */}
          <nav aria-label={t('lost.nav_label')} className="sticky top-0 z-20 border-b border-line/70 bg-bg/90 backdrop-blur-md">
            <ul className="mx-auto flex max-w-2xl gap-1.5 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(s.id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
                    }}
                    className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border border-line bg-surface px-4 text-[14.5px] font-semibold text-primary-ink hover:border-primary"
                  >
                    {t(`lost.${s.key}`)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <Page className="space-y-4 pb-36 pt-4">
            <AnimatePresence initial={false}>
              {prompt && (
                <motion.div
                  key={prompt}
                  initial={reduce ? false : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  role="status"
                  className="flex items-start gap-3 rounded-[18px] border border-warm/60 bg-warm/15 p-3.5"
                  data-testid="lost-prompt"
                >
                  <BellRing className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted">{t('common.minutes', { count: prompt })}</p>
                    <p className="text-[16px] font-semibold leading-snug text-text">{promptText}</p>
                    {prompt === 5 && (
                      <a href="tel:102" className="mt-1.5 inline-block text-[15px] font-bold text-alarm underline underline-offset-4">
                        {t('lost.call102')}
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissed([...dismissed, prompt])}
                    className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-warm/25"
                    aria-label={t('lost.promptOk')}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {(helperFound || incident.finder_contact_at) && (
              <a
                href="#s-map"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('s-map')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
                }}
                className="flex items-center gap-3 rounded-[18px] bg-primary p-4 text-on-primary shadow-lift"
                data-testid="found-banner"
                aria-live="assertive"
              >
                <Hand className="size-6 shrink-0" aria-hidden="true" />
                <span className="text-[17px] font-bold leading-snug">
                  {helperFound ? t('lost.helperFoundBanner', { name: helperFoundName ?? '' }) : t('lost.finderBanner')}
                </span>
              </a>
            )}

            {/* Summary of the form */}
            <div className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5">
              <div className="flex gap-3.5">
                {photo.data && <img src={photo.data} alt="" className="size-20 shrink-0 rounded-[14px] object-cover" />}
                <dl className="min-w-0 flex-1 space-y-2 text-[15px]">
                  <div className="flex gap-2">
                    <dt className="sr-only">{t('lost.lastSeen')}</dt>
                    <MapPin className="mt-0.5 size-4.5 shrink-0 text-alarm" aria-hidden="true" />
                    <dd className="min-w-0 text-text">{incident.last_seen_text || (hasPoint ? t('lost.pointSet') : t('lost.policeUnknown'))}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="sr-only">{t('lost.when')}</dt>
                    <Clock3 className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden="true" />
                    <dd className="text-text">{incident.last_seen_at ? clock(incident.last_seen_at) : t('lost.policeUnknown')}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="sr-only">{t('lost.clothing')}</dt>
                    <Shirt className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden="true" />
                    <dd className="min-w-0 text-text">{incident.clothing_today || t('lost.policeUnknown')}</dd>
                  </div>
                </dl>
              </div>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[15px] font-semibold text-primary hover:bg-primary-soft"
              >
                <Pencil className="size-4" aria-hidden="true" />
                {t('lost.edit')}
              </button>
            </div>

            <SearchSection
              incidentId={incident.id}
              child={child}
              center={center}
              hasPoint={hasPoint}
              water={water.water}
              waterSource={water.source}
              waterLoading={water.loading}
              markers={markers}
              highlightSector={highlight}
            />

            <PoliceCard child={child} incident={incident} />

            <HelpersSection incidentId={incident.id} helpers={helpers.data ?? []} priority={priority} onHighlight={setHighlight} highlighted={highlight} />

            <section id="s-chat" className="scroll-mt-28">
              <Chat
                title={t('lost.chatTitle')}
                messages={messages}
                viewer="parent"
                quick={PARENT_QUICK}
                onSend={(b) => void backend.sendParentMessage(incident.id, b)}
              />
            </section>
          </Page>

          {/* sticky Found */}
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/92 backdrop-blur-md">
            <div className="mx-auto max-w-2xl px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
              <button
                type="button"
                onClick={() => setFoundOpen(true)}
                className="flex min-h-[64px] w-full items-center justify-center gap-2 rounded-[18px] bg-safe text-[20px] font-bold text-on-safe shadow-lift transition active:scale-[.98]"
                data-testid="found"
              >
                {t('lost.stickyFound')}
              </button>
            </div>
          </div>
          <FoundSheet open={foundOpen} onClose={() => setFoundOpen(false)} onConfirm={markFound} busy={busy} />
        </>
      )}
    </div>
  );
}
