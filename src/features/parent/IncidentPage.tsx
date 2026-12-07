import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Navigation, Volume2 } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import type { Incident } from '../../lib/backend/types';
import { useParent } from './ParentLayout';
import { TopBar } from '../../components/TopBar';
import { Page, PageSkeleton } from '../../components/Page';
import { Button } from '../../components/Button';
import { Chat } from '../../components/Chat';
import { LazyMap, type MapMarker } from '../../components/map';
import { Sheet } from '../../components/Sheet';
import { PARENT_QUICK } from '../../lib/messages';
import { distanceM, type LatLng } from '../../lib/geo';
import { distLabel } from '../../lib/format';
import { parentPosition, useDemo } from '../../lib/demoSettings';
import { FoundCelebration } from '../../illustrations';
import { toast } from '../../components/Toast';

const LostView = lazy(() => import('../lost/LostView'));

export function routeLinks(p: LatLng) {
  const ll = `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
  return [
    { name: '2GIS', href: `https://2gis.kz/shymkent/geo/${p.lng.toFixed(6)}%2C${p.lat.toFixed(6)}` },
    { name: 'Google Maps', href: `https://www.google.com/maps/dir/?api=1&destination=${ll}` },
    { name: 'OpenStreetMap', href: `https://www.openstreetmap.org/directions?route=%3B${ll}#map=17/${p.lat.toFixed(5)}/${p.lng.toFixed(5)}` },
  ];
}

export function FoundSheet({ open, onClose, onConfirm, busy }: { open: boolean; onClose: () => void; onConfirm: () => void; busy: boolean }) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('lost.foundTitle')} tone="safe">
      <FoundCelebration className="mx-auto mb-3 w-40" animate={false} />
      <p className="mb-5 text-[17px]">{t('lost.foundText')}</p>
      <Button variant="safe" size="xl" onClick={onConfirm} loading={busy} data-autofocus data-testid="confirm-found">
        {t('lost.foundBtn')}
      </Button>
    </Sheet>
  );
}

export function ClosedSummary({ incident }: { incident: Incident }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const s = incident.summary;
  return (
    <Page className="pt-4 text-center">
      <FoundCelebration className="mx-auto w-64" />
      <h1 className="mt-4 text-[30px]" data-testid="found-summary">
        {t('lost.summaryTitle')}
      </h1>
      {s && <p className="mt-2 text-[17px] text-text">{t('lost.summaryText', { min: s.duration_min, scans: s.scans, helpers: s.helpers })}</p>}
      <p className="mx-auto mt-4 flex max-w-sm items-start justify-center gap-2 rounded-[16px] bg-primary-soft p-4 text-left text-[15px] text-primary-ink">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        {t('lost.summaryCleanup')}
      </p>
      <Button className="mt-8" onClick={() => nav('/app')}>
        {t('lost.backHome')}
      </Button>
    </Page>
  );
}

function FinderContactView({ incident }: { incident: Incident }) {
  const { t } = useTranslation();
  const backend = useBackend();
  const [me, setMe] = useState<LatLng | null>(null);
  const [route, setRoute] = useState(false);
  const [found, setFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const sim = useDemo((s) => s.simulateParent);
  useEffect(() => {
    void parentPosition().then(setMe);
  }, [sim]);

  const msgs = useLive(() => backend.listMessages(incident.id), [`incident:${incident.id}`], [incident.id]);
  const finder = incident.finder_lat != null ? { lat: incident.finder_lat, lng: incident.finder_lng! } : null;
  const markers: MapMarker[] = [];
  if (finder) markers.push({ id: 'f', pos: finder, kind: 'finder', label: t('incident.finderAt'), accuracyM: incident.finder_accuracy_m });
  if (me) markers.push({ id: 'p', pos: me, kind: 'parent', label: t('incident.you') });

  const requestVoice = async () => {
    await backend.requestVoice(incident.id);
    toast(t('incident.voiceRequested'), 'success');
  };

  const markFound = async () => {
    setBusy(true);
    try {
      await backend.markFound(incident.id);
      setFound(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page className="space-y-4 pb-10 pt-1">
      <div>
        <h1 className="text-[26px]">{t('incident.contactTitle')}</h1>
        <p className="mt-1 text-[16px] text-muted">
          {finder && me ? t('incident.distance', { dist: distLabel(t, distanceM(me, finder)) }) : null}
          {finder && incident.finder_accuracy_m ? ` · ${t('incident.accuracy', { m: incident.finder_accuracy_m })}` : null}
          {!finder && incident.finder_place_text ? t('incident.place', { text: incident.finder_place_text }) : null}
        </p>
      </div>
      {incident.escalate102 && !incident.parent_replied_at && (
        <p className="rounded-[14px] border border-alarm/40 bg-alarm/5 px-4 py-3 text-[15px] font-semibold text-alarm">{t('incident.escalated')}</p>
      )}
      {finder ? (
        <LazyMap center={finder} zoom={16} markers={markers} fit={me ? [finder, me] : undefined} className="h-64" label={t('incident.finderAt')} />
      ) : (
        <p className="rounded-[16px] bg-primary-soft p-4 text-primary-ink">{t('incident.noLocation')}</p>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="soft" className="!text-[15px]" onClick={() => setRoute(true)} disabled={!finder} icon={<Navigation className="size-5" aria-hidden="true" />}>
          {t('incident.route')}
        </Button>
        <Button variant="soft" className="!text-[15px]" onClick={requestVoice} icon={<Volume2 className="size-5" aria-hidden="true" />} data-testid="request-voice">
          {t('incident.requestVoice')}
        </Button>
      </div>
      <Chat
        title={t('finder.chatTitle')}
        messages={msgs.data ?? []}
        viewer="parent"
        quick={PARENT_QUICK}
        onSend={(b) => void backend.sendParentMessage(incident.id, b)}
      />
      <Button variant="safe" size="xl" onClick={() => setFound(true)} data-testid="found">
        {t('incident.found')}
      </Button>

      <Sheet open={route} onClose={() => setRoute(false)} title={t('incident.route')}>
        <ul className="space-y-2.5">
          {finder &&
            routeLinks(finder).map((l) => (
              <li key={l.name}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-14 items-center justify-between rounded-[16px] border-2 border-line bg-surface px-4 text-[17px] font-semibold text-primary-ink hover:border-primary"
                >
                  {l.name}
                  <Navigation className="size-5 text-primary" aria-hidden="true" />
                </a>
              </li>
            ))}
        </ul>
      </Sheet>
      <FoundSheet open={found} onClose={() => setFound(false)} onConfirm={markFound} busy={busy} />
    </Page>
  );
}

export default function IncidentPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const backend = useBackend();
  const { child } = useParent();
  const q = useLive(() => backend.getIncident(id), [`incident:${id}`], [id]);
  const inc = q.data;

  if (q.loading && inc === undefined) return <PageSkeleton />;
  if (!inc || inc.child_id !== child.id)
    return (
      <>
        <TopBar back="/app" />
        <Page className="pt-8 text-center">
          <h1 className="text-[24px]">{t('incident.notFound')}</h1>
        </Page>
      </>
    );

  if (inc.status === 'lost')
    return (
      <Suspense fallback={<PageSkeleton />}>
        <LostView incident={inc} />
      </Suspense>
    );

  return (
    <>
      <TopBar back="/app" />
      {inc.status === 'finder_contact' ? <FinderContactView incident={inc} /> : <ClosedSummary incident={inc} />}
    </>
  );
}
