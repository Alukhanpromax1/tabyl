import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Droplets, Hand, Lock, Shirt, Volume2 } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import type { GeoFix, HelperView } from '../../lib/backend/types';
import i18n, { detectLang, savedLang } from '../../lib/i18n';
import { Page, PageSkeleton } from '../../components/Page';
import { TopBar } from '../../components/TopBar';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Chat } from '../../components/Chat';
import { VoicePlayer } from '../../components/VoicePlayer';
import { LazyMap, type MapMarker } from '../../components/map';
import { FoundCelebration, PatternBg } from '../../illustrations';
import { useWater } from '../../lib/overpass/useWater';
import { sectorLabelPoint, sectorPolygon, type LatLng } from '../../lib/geo';
import { locate } from '../../lib/geo/locate';
import { useDemo } from '../../lib/demoSettings';
import { chipLabel, asT } from '../../lib/police';
import { distLabel } from '../../lib/format';
import { toast } from '../../components/Toast';
import { waterName } from '../lost/SearchSection';

function Closed() {
  const { t } = useTranslation();
  return (
    <>
      <TopBar logo="full" />
      <Page className="pt-6 text-center">
        <FoundCelebration className="mx-auto w-64" />
        <h1 className="mt-4 text-[28px]" data-testid="helper-closed">
          {t('helper.closedTitle')}
        </h1>
        <p className="mx-auto mt-3 flex max-w-sm items-start justify-center gap-2 text-[16px] text-muted">
          <Lock className="mt-1 size-4 shrink-0" aria-hidden="true" />
          {t('helper.closedText')}
        </p>
      </Page>
    </>
  );
}

function Join({ onJoin }: { onJoin: (name: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="relative overflow-hidden rounded-[24px] border border-line/70 bg-surface p-5 shadow-lift"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        try {
          await onJoin(name.trim());
        } finally {
          setBusy(false);
        }
      }}
    >
      <PatternBg className="text-primary opacity-[.05]" />
      <h1 className="text-[26px]">{t('helper.joinTitle')}</h1>
      <p className="mt-1.5 text-[16px] text-muted">{t('helper.joinText')}</p>
      <Field className="mt-4" label={t('helper.nameLabel')} placeholder={t('helper.namePh')} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" required data-testid="helper-name" />
      <Button type="submit" size="xl" className="mt-4" loading={busy} disabled={!name.trim()} data-testid="helper-join">
        {t('helper.join')}
      </Button>
      <p className="mt-3 flex items-start gap-2 text-[13.5px] text-muted">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {t('helper.privacy')}
      </p>
    </form>
  );
}

function Active({ token, view }: { token: string; view: Required<Pick<HelperView, 'helper' | 'child'>> & HelperView }) {
  const { t } = useTranslation();
  const backend = useBackend();
  const sim = useDemo((s) => s.simulateParent);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState<'found' | 'checked' | null>(null);
  const { helper, child } = view;
  const center: LatLng | null = view.last_seen ? { lat: view.last_seen.lat, lng: view.last_seen.lng } : null;
  const water = useWater(center);
  const mine = water.water.filter((w) => w.sector === helper.sector_index);
  const tt = useMemo(() => asT(t), [t]);

  const markers: MapMarker[] = center ? [{ id: 'ls', pos: center, kind: 'lastSeen', label: t('lost.lastSeenMarker') }] : [];

  const found = async () => {
    setBusy('found');
    let fix: GeoFix | null;
    try {
      if (sim && center) {
        const p = sectorLabelPoint(center, helper.sector_index, 500);
        fix = { lat: p.lat, lng: p.lng, accuracy_m: 12 };
      } else fix = await locate(8000);
    } catch {
      fix = null;
    }
    try {
      await backend.helperFound(token, fix);
      setSent(true);
      toast(t('helper.foundSent'), 'success');
    } catch {
      toast(t('common.error'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const toggleChecked = async () => {
    setBusy('checked');
    try {
      await backend.helperSetStatus(token, helper.status === 'checked' ? 'searching' : 'checked');
    } finally {
      setBusy(null);
    }
  };

  const respond = child.responds_to_name === 'yes' ? 'i1_yes' : child.responds_to_name === 'sometimes' ? 'i1_sometimes' : 'i1';
  const speech = `${t(`lost.policeSpeech_${child.speaks}`)}, ${t(`lost.policeResp_${child.responds_to_name}`)}`;

  return (
    <div className="space-y-4">
      {/* hero */}
      <section className="on-color relative overflow-hidden rounded-[24px] bg-primary p-5 text-on-primary shadow-lift">
        <PatternBg className="text-on-primary opacity-[.10]" />
        <p className="text-[13px] font-bold uppercase tracking-[0.1em] opacity-85">{t('helper.joinedAs', { name: helper.name })}</p>
        <h1 className="mt-1.5 text-[26px] leading-tight" data-testid="helper-looking">
          {t('helper.lookingFor', { name: child.first_name, age: t('common.age', { count: child.age }) })}
        </h1>
        <div className="mt-4 flex items-center gap-3">
          <span className="grid size-14 place-items-center rounded-[16px] bg-warm text-[28px] font-extrabold text-[#1d2a2a]" aria-hidden="true">
            {helper.sector_index + 1}
          </span>
          <div>
            <p className="text-[18px] font-bold" data-testid="helper-sector">
              {t('helper.yourSector', { n: helper.sector_index + 1 })}
            </p>
            <p className="text-[14px] opacity-85">{t('helper.tagline')}</p>
          </div>
        </div>
      </section>

      {/* map: only this sector */}
      <section className="rounded-[22px] border border-line/70 bg-surface p-3 shadow-soft" aria-labelledby="h-sector">
        <h2 id="h-sector" className="px-1 pb-2 pt-1 text-[19px]">
          {t('helper.sectorMap')}
        </h2>
        {center ? (
          <LazyMap
            center={center}
            zoom={15}
            markers={markers}
            onlySector={helper.sector_index}
            sectorLabel={(i) => String(i + 1)}
            water={mine}
            waterLabel={(w) => `${waterName(t, w)} · ${distLabel(t, w.distanceM)}`}
            fit={sectorPolygon(center, helper.sector_index)}
            className="h-72"
            label={t('helper.sectorMap')}
          />
        ) : null}
        <p className="mt-2 px-1 text-[13.5px] text-muted">{t('helper.mapNote')}</p>
        <div className="mt-3 rounded-[14px] bg-bg/60 px-3.5 py-3" data-testid="helper-water">
          {mine.length ? (
            <p className="flex items-start gap-2 text-[15.5px] font-semibold text-text">
              <Droplets className="mt-0.5 size-5 shrink-0 text-water" aria-hidden="true" />
              {t('helper.waterInSector', { name: `${waterName(t, mine[0])} · ${distLabel(t, mine[0].distanceM)}` })}
            </p>
          ) : (
            <p className="text-[15px] text-muted">{water.loading ? t('lost.waterLoading') : t('helper.waterNone')}</p>
          )}
        </div>
      </section>

      {/* what to look for */}
      <section className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5">
        <div className="flex gap-4">
          {view.temp_photo_url && (
            <figure className="shrink-0">
              <img src={view.temp_photo_url} alt={child.first_name} className="size-28 rounded-[16px] object-cover" data-testid="helper-photo" />
              <figcaption className="mt-1 max-w-28 text-[11.5px] leading-tight text-muted">{t('helper.photoNote')}</figcaption>
            </figure>
          )}
          <dl className="min-w-0 flex-1 space-y-3 text-[15.5px]">
            {view.clothing_today && (
              <div>
                <dt className="flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted">
                  <Shirt className="size-3.5" aria-hidden="true" />
                  {t('lost.clothing')}
                </dt>
                <dd className="mt-0.5 font-semibold text-text">{view.clothing_today}</dd>
              </div>
            )}
            <div>
              <dt className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted">{t('helper.traits')}</dt>
              <dd className="mt-0.5 text-text">{speech}</dd>
            </div>
            {child.attractions.length > 0 && (
              <div>
                <dt className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted">{t('helper.attracts')}</dt>
                <dd className="mt-0.5 text-text">{child.attractions.map((a) => chipLabel(tt, a)).join(', ')}</dd>
              </div>
            )}
            {view.last_seen?.text && (
              <div>
                <dt className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted">{t('lost.lastSeen')}</dt>
                <dd className="mt-0.5 text-text">{view.last_seen.text}</dd>
              </div>
            )}
          </dl>
        </div>
      </section>

      {/* instructions */}
      <section className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5" aria-labelledby="h-instr">
        <h2 id="h-instr" className="mb-3 text-[19px]">
          {t('helper.instructions')}
        </h2>
        <ol className="space-y-3">
          {[respond, 'i2', 'i3'].map((k, i) => (
            <li key={k} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-[14px] font-extrabold text-primary-ink" aria-hidden="true">
                {i + 1}
              </span>
              <p className="text-[16px] leading-snug text-text">{t(`helper.${k}`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* voice */}
      {view.voice_clips && view.voice_clips.length > 0 && (
        <section className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5" aria-labelledby="h-voice">
          <h2 id="h-voice" className="mb-3 flex items-center gap-2 text-[19px]">
            <Volume2 className="size-5 text-primary" aria-hidden="true" />
            {t('helper.voiceTitle')}
          </h2>
          <VoicePlayer clips={view.voice_clips} size="lg" onPlayed={() => void backend.helperSend(token, t('incident.voicePlayedMsg'))} />
        </section>
      )}

      {/* actions */}
      <section className="grid gap-2.5">
        <Button size="xl" onClick={found} loading={busy === 'found'} icon={<Hand className="size-6" aria-hidden="true" />} data-testid="helper-found">
          {t('helper.foundIt')}
        </Button>
        <p className="-mt-1 text-center text-[13.5px] text-muted">{sent ? t('helper.foundSent') : t('helper.foundConfirm')}</p>
        <Button
          variant={helper.status === 'checked' ? 'soft' : 'outline'}
          onClick={toggleChecked}
          loading={busy === 'checked'}
          icon={<CheckCircle2 className="size-5" aria-hidden="true" />}
          aria-pressed={helper.status === 'checked'}
          data-testid="helper-checked"
        >
          {helper.status === 'checked' ? t('helper.checkedDone') : t('helper.checked')}
        </Button>
      </section>

      <Chat
        title={t('helper.chat')}
        messages={view.messages ?? []}
        viewer="helper"
        viewerHelperId={helper.id}
        onSend={(b) => void backend.helperSend(token, b)}
      />
    </div>
  );
}

/** Public helper page (#/h/:token): no login; only own sector; empty once the incident closes. */
export default function HelperPage() {
  const { helperToken = '' } = useParams();
  const { t } = useTranslation();
  const backend = useBackend();
  const q = useLive(() => backend.getHelperView(helperToken), [`helper:${helperToken}`], [helperToken], 15000);

  useEffect(() => {
    if (!savedLang()) void i18n.changeLanguage(detectLang());
  }, []);

  const v = q.data;
  if (q.loading && v === undefined) return <PageSkeleton />;
  if (!v)
    return (
      <>
        <TopBar logo="full" />
        <Page className="pt-10 text-center">
          <h1 className="text-[26px]">{t('helper.invalidTitle')}</h1>
          <p className="mt-2 text-muted">{t('helper.invalidText')}</p>
        </Page>
      </>
    );
  if (v.closed || !v.helper || !v.child) return <Closed />;

  const joined = !!v.helper.name;
  return (
    <>
      <TopBar logo="full" />
      <Page className="pb-12 pt-2">
        {joined ? (
          <Active token={helperToken} view={v as Required<Pick<HelperView, 'helper' | 'child'>> & HelperView} />
        ) : (
          <Join onJoin={(name) => backend.helperJoin(helperToken, name)} />
        )}
      </Page>
    </>
  );
}
