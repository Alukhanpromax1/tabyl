import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Car, CheckCircle2, Circle, Droplets, Lightbulb, MapPinned, Navigation, PawPrint, WifiOff } from 'lucide-react';
import type { Child } from '../../lib/backend/types';
import { LazyMap, type MapMarker } from '../../components/map';
import { RINGS, type LatLng, type RankedWater } from '../../lib/geo';
import type { WaterSource } from '../../lib/overpass';
import { distLabel } from '../../lib/format';
import { evidence, evidenceLabel } from '../../data/evidence';
import { Skeleton } from '../../components/Page';

const EXTRA: Record<string, { key: string; icon: typeof Car }[]> = {
  attr_cars: [
    { key: 'extra_roads', icon: Car },
    { key: 'extra_parking', icon: Car },
  ],
  attr_roads: [{ key: 'extra_roads', icon: Car }],
  attr_elevators: [{ key: 'extra_malls', icon: Building2 }],
  attr_lights: [{ key: 'extra_lights', icon: Lightbulb }],
  attr_animals: [{ key: 'extra_animals', icon: PawPrint }],
};
const CHECKS = ['check_water', 'check_yards', 'check_roads', 'check_shops'] as const;

function useChecklist(incidentId: string) {
  const key = `tabyl:checklist:${incidentId}`;
  const [done, setDone] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(done));
    } catch {
      /* ignore */
    }
  }, [key, done]);
  return [done, (k: string) => setDone((d) => (d.includes(k) ? d.filter((x) => x !== k) : [...d, k]))] as const;
}

function Legend() {
  const { t } = useTranslation();
  const item = 'inline-flex items-center gap-1.5';
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13.5px] font-medium text-muted">
      <li className={item}>
        <span className="size-3 rounded-full bg-alarm ring-2 ring-surface" aria-hidden="true" />
        {t('lost.legendLastSeen')}
      </li>
      <li className={item}>
        <span className="size-3 rounded-full bg-water ring-2 ring-surface" aria-hidden="true" />
        {t('lost.legendWater')}
      </li>
      <li className={item}>
        <span className="h-3 w-4 rounded-[3px] border border-primary-ink/60 bg-primary/10" aria-hidden="true" />
        {t('lost.legendSectors')}
      </li>
    </ul>
  );
}

export function waterName(t: (k: string) => string, w: RankedWater) {
  return w.name || t(`lost.water_${w.kind}`);
}

type Props = {
  incidentId: string;
  child: Child;
  center: LatLng;
  hasPoint: boolean;
  water: RankedWater[];
  waterSource: WaterSource | null;
  waterLoading: boolean;
  markers: MapMarker[];
  highlightSector?: number | null;
};

export function SearchSection({ incidentId, child, center, hasPoint, water, waterSource, waterLoading, markers, highlightSector = null }: Props) {
  const { t, i18n } = useTranslation();
  const [done, toggle] = useChecklist(incidentId);
  const extras = Array.from(
    new Map(child.attractions.flatMap((a) => EXTRA[a] ?? []).map((e) => [e.key, e])).values(),
  );
  const ringLabel = (r: { radiusM: number; percent: number }) =>
    t('lost.ring', { km: (r.radiusM / 1000).toFixed(1).replace('.', ','), pct: r.percent });

  return (
    <section id="s-map" aria-labelledby="h-map" className="scroll-mt-28 space-y-4">
      <div className="rounded-[22px] border border-line/70 bg-surface p-3 shadow-soft sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-3 px-1 pt-1">
          <h2 id="h-map" className="text-[19px]">
            {t('lost.mapTitle')}
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[12.5px] font-bold text-primary-ink">
            <MapPinned className="size-3.5" aria-hidden="true" />
            {RINGS.map((r) => (r.radiusM / 1000).toFixed(1).replace('.', ',')).join(' / ')} км
          </span>
        </div>
        <LazyMap
          center={center}
          zoom={14}
          markers={markers}
          rings
          ringLabels={ringLabel}
          sectors
          sectorLabel={(i) => String(i + 1)}
          highlightSector={highlightSector}
          water={water}
          waterLabel={(w) => `${w.first ? `${t('lost.firstCheck')} · ` : ''}${waterName(t, w)} · ${distLabel(t, w.distanceM)}`}
          className="h-[340px]"
          label={t('lost.mapTitle')}
        />
        <Legend />
        <p className="mt-2 text-[14px] leading-snug text-muted">{hasPoint ? evidenceLabel(evidence.mapRings, i18n.language) : t('lost.pointNone')}</p>
      </div>

      {/* Water first */}
      <div className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5" data-testid="water-list">
        <header className="mb-3 flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-water/12 text-water" aria-hidden="true">
            <Droplets className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[19px] leading-tight">{t('lost.waterTitle')}</h3>
            <p className="mt-0.5 text-[14.5px] leading-snug text-muted">{t('lost.waterWhy')}</p>
          </div>
        </header>
        {waterLoading ? (
          <div className="space-y-2" aria-label={t('lost.waterLoading')}>
            <Skeleton className="h-16 w-full rounded-[16px]" />
            <Skeleton className="h-14 w-full rounded-[16px]" />
          </div>
        ) : water.length === 0 ? (
          <p className="rounded-[14px] bg-primary-soft p-3.5 text-[15px] text-primary-ink">{t('lost.waterNone')}</p>
        ) : (
          <ol className="space-y-2">
            {water.slice(0, 5).map((w, idx) => (
              <li
                key={w.id}
                className={`flex items-center gap-3 rounded-[16px] border px-3.5 py-3 ${
                  w.first ? 'border-warm bg-warm/12' : 'border-line bg-bg/50'
                }`}
              >
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-extrabold ${
                    w.first ? 'bg-water text-white ring-[3px] ring-warm' : 'bg-water/15 text-water'
                  }`}
                  aria-hidden="true"
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  {w.first && (
                    <span className="mb-1 inline-block rounded-full bg-warm px-2 py-0.5 text-[11.5px] font-extrabold uppercase tracking-[0.05em] text-[#1d2a2a]" data-testid="first-check">
                      {t('lost.firstCheck')}
                    </span>
                  )}
                  <p className="truncate text-[16px] font-semibold text-text">{waterName(t, w)}</p>
                  <p className="text-[13.5px] text-muted">
                    {distLabel(t, w.distanceM)} · {w.sector != null ? t('lost.sector', { n: w.sector + 1 }) : t('lost.outside')}
                  </p>
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${w.nearest.lat.toFixed(6)},${w.nearest.lng.toFixed(6)}&travelmode=walking`}
                  target="_blank"
                  rel="noreferrer"
                  className="grid size-11 shrink-0 place-items-center rounded-full text-primary hover:bg-primary-soft"
                  aria-label={`${t('lost.route')}: ${waterName(t, w)}`}
                >
                  <Navigation className="size-5" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
        )}
        {waterSource === 'static' && (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
            <WifiOff className="size-3.5" aria-hidden="true" />
            {t('lost.waterCached')}
          </p>
        )}
        {(waterSource === 'live' || waterSource === 'cache') && <p className="mt-3 text-[12.5px] text-muted">© OpenStreetMap · {t('lost.waterLive')}</p>}

        {extras.length > 0 && (
          <div className="mt-4 border-t border-line/70 pt-4">
            <h4 className="mb-2 text-[13px] font-bold uppercase tracking-[0.06em] text-muted">{t('lost.extraCheck')}</h4>
            <ul className="space-y-1.5">
              {extras.map(({ key, icon: Icon }) => (
                <li key={key} className="flex items-center gap-2.5 text-[15.5px] text-text">
                  <Icon className="size-4.5 shrink-0 text-primary" aria-hidden="true" />
                  {t(`lost.${key}`)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Checklist */}
      <div className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="text-[19px]">{t('lost.checklist')}</h3>
          <span className="text-[13.5px] font-semibold text-muted" aria-live="polite">
            {t('lost.checklistDone', { n: done.length, total: CHECKS.length })}
          </span>
        </div>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-primary-soft" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-tabyl" style={{ width: `${(done.length / CHECKS.length) * 100}%` }} />
        </div>
        <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          {CHECKS.map((k) => {
            const on = done.includes(k);
            return (
              <li key={k}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(k)}
                  className={`flex min-h-13 w-full items-center gap-2.5 rounded-[14px] border-2 px-3.5 text-left text-[15.5px] font-semibold transition ${
                    on ? 'border-primary bg-primary-soft text-primary-ink' : 'border-line bg-surface text-text hover:border-primary/60'
                  }`}
                >
                  {on ? <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden="true" /> : <Circle className="size-5 shrink-0 text-muted" aria-hidden="true" />}
                  <span className={on ? 'line-through decoration-primary/40' : ''}>{t(`lost.${k}`)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
