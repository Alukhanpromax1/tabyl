import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Crosshair, ImageIcon, Loader2, MapPin, Shield, X } from 'lucide-react';
import type { Incident, LostForm as LostFormData } from '../../lib/backend/types';
import { LazyMap, type MapMarker } from '../../components/map';
import { Button } from '../../components/Button';
import { Chip, RemovableChip } from '../../components/Chip';
import { Field, TextArea } from '../../components/Field';
import { locate } from '../../lib/geo/locate';
import { useDemo } from '../../lib/demoSettings';
import { DEMO_IDS, DEMO_LAST_SEEN, MAP_DEFAULT_CENTER } from '../../data/demo';
import { compressImage, demoPhotoBlob } from '../../lib/image';
import type { LatLng } from '../../lib/geo';

const WHEN = [0, 10, 20, 30] as const;
const COLORS = ['blue', 'red', 'green', 'yellow', 'black', 'white', 'grey'] as const;
const TYPES = ['jacket', 'tshirt', 'pants', 'shoes', 'hat', 'backpack'] as const;

type Props = {
  incident: Incident;
  photoUrl: string | null;
  onSubmit: (f: LostFormData) => Promise<void>;
  onSkip?: () => void;
  editing?: boolean;
};

function Step({ n, title, children, aside }: { n: number; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="relative rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5">
      <header className="mb-3 flex items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-[15px] font-extrabold text-on-primary" aria-hidden="true">
          {n}
        </span>
        <h2 className="flex-1 text-[18px] leading-tight">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

function nearestWhen(incident: Incident): number {
  if (!incident.last_seen_at || !incident.lost_at) return 0;
  const m = (Date.parse(incident.lost_at) - Date.parse(incident.last_seen_at)) / 60000;
  return WHEN.reduce((best, w) => (Math.abs(w - m) < Math.abs(best - m) ? w : best), 0 as number);
}

/** Quick form (≤30 s): where, when, clothing, optional temporary photo. Everything is optional. */
export function LostForm({ incident, photoUrl, onSubmit, onSkip, editing }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ru' ? 'ru' : 'kk';
  const simulate = useDemo((s) => s.simulateParent);
  const [point, setPoint] = useState<LatLng | null>(
    incident.last_seen_lat != null ? { lat: incident.last_seen_lat, lng: incident.last_seen_lng! } : null,
  );
  const [pointSource, setPointSource] = useState<'map' | 'gps' | null>(point ? 'map' : null);
  const [place, setPlace] = useState(incident.last_seen_text);
  const [when, setWhen] = useState<number>(() => nearestWhen(incident));
  const [items, setItems] = useState<string[]>([]);
  const [color, setColor] = useState<string | null>(null);
  const [free, setFree] = useState(incident.clothing_today);
  const [photo, setPhoto] = useState<Blob | null | undefined>(undefined);
  // hackathon rule: no child photo without the legal representative's consent
  const [consent, setConsent] = useState(!!photoUrl);
  // the demo family is fictional: it gets an illustration, never a real photo
  const isDemo = incident.child_id === DEMO_IDS.child;
  const [preview, setPreview] = useState<string | null>(photoUrl);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (photo instanceof Blob) {
      const u = URL.createObjectURL(photo);
      setPreview(u);
      return () => URL.revokeObjectURL(u);
    }
    if (photo === null) setPreview(null);
  }, [photo]);

  const useMine = async () => {
    setLocating(true);
    try {
      if (simulate) {
        // demo: the parent "is" at the bus stop where the child was last seen
        setPoint({ lat: DEMO_LAST_SEEN.lat, lng: DEMO_LAST_SEEN.lng });
        if (!place) setPlace(DEMO_LAST_SEEN.text[lang]);
      } else {
        const fix = await locate();
        setPoint({ lat: fix.lat, lng: fix.lng });
      }
      setPointSource('gps');
    } catch {
      setPointSource(null);
      setGeoError(true);
    } finally {
      setLocating(false);
    }
  };
  const [geoError, setGeoError] = useState(false);

  const addType = (type: string) => {
    const item = color
      ? t('lost.clothingItem', { color: t(`lost.color_${color}`).toLocaleLowerCase(lang), colorCap: t(`lost.color_${color}`), type: t(`lost.type_${type}`) })
      : t(`lost.type_${type}`);
    const cap = item.charAt(0).toLocaleUpperCase(lang) + item.slice(1);
    setItems((xs) => (xs.includes(cap) ? xs : [...xs, cap]));
    setColor(null);
  };

  const clothing = useMemo(() => [...items, free.trim()].filter(Boolean).join(', '), [items, free]);

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    setPhoto(await compressImage(f));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit({
        last_seen_lat: point?.lat ?? null,
        last_seen_lng: point?.lng ?? null,
        last_seen_text: place.trim(),
        minutes_ago: when,
        clothing_today: clothing,
        // without consent nothing new is uploaded (an already-stored photo is left as it is)
        photo: consent ? photo : photo === null ? null : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const markers: MapMarker[] = point ? [{ id: 'ls', pos: point, kind: 'lastSeen', label: t('lost.lastSeenMarker') }] : [];

  return (
    <form onSubmit={submit} className="space-y-4" aria-labelledby="lost-form-title">
      <div className="flex items-end justify-between gap-3 px-1">
        <div>
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-muted">{t('lost.formStep')}</p>
          <h1 id="lost-form-title" className="mt-1 text-[26px] leading-tight">
            {t('lost.formTitle')}
          </h1>
          <p className="mt-1 text-[15px] text-muted">{t('lost.formSub')}</p>
        </div>
      </div>

      <Step n={1} title={t('lost.lastSeen')}>
        <LazyMap
          center={point ?? (simulate ? DEMO_LAST_SEEN : MAP_DEFAULT_CENTER)}
          zoom={16}
          markers={markers}
          onPick={(p) => {
            setPoint(p);
            setPointSource('map');
            setGeoError(false);
          }}
          className="h-56"
          label={t('lost.tapMap')}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="button" variant="soft" size="sm" block={false} onClick={useMine} loading={locating} icon={<Crosshair className="size-5" aria-hidden="true" />}>
            {t('lost.useMyLocation')}
          </Button>
          <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[14px] text-muted" role="status">
            {locating ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {t('lost.locating')}
              </>
            ) : geoError ? (
              t('lost.geoFail')
            ) : point ? (
              <>
                <MapPin className="size-4 shrink-0 text-alarm" aria-hidden="true" />
                {pointSource === 'gps' ? t('lost.pointMine') : t('lost.pointSet')}
              </>
            ) : (
              t('lost.tapMap')
            )}
          </p>
        </div>
        <Field className="mt-3" label={t('lost.placeLabel')} placeholder={t('lost.placePh')} value={place} onChange={(e) => setPlace(e.target.value)} maxLength={200} />
      </Step>

      <Step n={2} title={t('lost.when')}>
        <div role="radiogroup" aria-label={t('lost.when')} className="grid grid-cols-4 gap-1.5 rounded-[16px] bg-primary-soft p-1.5">
          {WHEN.map((w) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={when === w}
              onClick={() => setWhen(w)}
              className={`min-h-12 rounded-[12px] px-1 text-[15px] font-semibold leading-tight transition duration-200 ease-tabyl ${
                when === w ? 'bg-surface text-primary-ink shadow-soft' : 'text-primary-ink/75 hover:text-primary-ink'
              }`}
            >
              {w === 0 ? t('lost.whenNow') : t('lost.whenAgo', { n: w })}
            </button>
          ))}
        </div>
      </Step>

      <Step n={3} title={t('lost.clothing')}>
        <fieldset>
          <legend className="mb-2 text-[13px] font-bold uppercase tracking-[0.06em] text-muted">{t('lost.colorLegend')}</legend>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <Chip key={c} selected={color === c} onClick={() => setColor(color === c ? null : c)} className="!min-h-11 !px-3.5 !text-[15px]">
                {t(`lost.color_${c}`)}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-3">
          <legend className="mb-2 text-[13px] font-bold uppercase tracking-[0.06em] text-muted">{t('lost.typeLegend')}</legend>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((ty) => (
              <button
                key={ty}
                type="button"
                onClick={() => addType(ty)}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border-2 border-dashed border-primary/45 bg-surface px-3.5 text-[15px] font-medium text-primary-ink transition hover:border-primary hover:bg-primary-soft"
              >
                + {t(`lost.type_${ty}`)}
              </button>
            ))}
          </div>
        </fieldset>
        {items.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label={t('lost.clothing')}>
            {items.map((x) => (
              <li key={x}>
                <RemovableChip label={`${t('common.delete')}: ${x}`} onRemove={() => setItems((xs) => xs.filter((y) => y !== x))}>
                  {x}
                </RemovableChip>
              </li>
            ))}
          </ul>
        )}
        <TextArea className="mt-3" label={t('lost.clothingFree')} placeholder={t('lost.clothingPh')} value={free} onChange={(e) => setFree(e.target.value)} rows={2} maxLength={200} />
      </Step>

      <Step n={4} title={t('lost.photo')}>
        <p className="mb-3 flex items-start gap-2 rounded-[14px] bg-primary-soft px-3.5 py-3 text-[14.5px] leading-snug text-primary-ink">
          <Shield className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" />
          {t('lost.photoRule')}
        </p>
        <label className="mb-3 flex cursor-pointer items-start gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-3 text-[14.5px] leading-snug text-text">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
            data-testid="photo-consent"
          />
          <span>{t('lost.photoConsent')}</span>
        </label>
        {!isDemo && (
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
        )}
        {preview ? (
          <div className="flex items-center gap-3">
            <img src={preview} alt={t('lost.photoAdded')} className="size-24 rounded-[16px] object-cover shadow-soft" />
            <Button type="button" variant="outline" size="sm" block={false} onClick={() => setPhoto(null)} icon={<X className="size-4" aria-hidden="true" />}>
              {t('lost.photoRemove')}
            </Button>
          </div>
        ) : isDemo ? (
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              block={false}
              disabled={!consent}
              onClick={() => void demoPhotoBlob().then(setPhoto)}
              icon={<ImageIcon className="size-5" aria-hidden="true" />}
              data-testid="demo-photo"
            >
              {t('lost.photoDemo')}
            </Button>
            <p className="text-[13.5px] leading-snug text-muted">{t('lost.photoDemoNote')}</p>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            block={false}
            disabled={!consent}
            onClick={() => fileRef.current?.click()}
            icon={<Camera className="size-5" aria-hidden="true" />}
            data-testid="photo-add"
          >
            {t('lost.photoAdd')}
          </Button>
        )}
      </Step>

      <div className="sticky bottom-0 z-10 -mx-4 space-y-2 bg-gradient-to-t from-bg via-bg to-bg/0 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-6">
        <Button type="submit" size="xl" loading={busy} data-testid="lost-continue">
          {editing ? t('lost.saveForm') : t('lost.continue')}
        </Button>
        {onSkip && (
          <Button type="button" variant="ghost" size="sm" onClick={onSkip}>
            {t('lost.skipForm')}
          </Button>
        )}
      </div>
    </form>
  );
}
