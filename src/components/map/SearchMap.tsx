import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { Circle, MapContainer, Marker, Polygon, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { RINGS, destination, sectorLabelPoint, sectorPolygon, type LatLng, type RankedWater } from '../../lib/geo';

export type MarkerKind = 'finder' | 'lastSeen' | 'parent' | 'helper' | 'water' | 'waterFirst';

export interface MapMarker {
  id: string;
  pos: LatLng;
  kind: MarkerKind;
  label?: string;
  accuracyM?: number | null;
}

export interface SearchMapProps {
  center: LatLng;
  zoom?: number;
  markers?: MapMarker[];
  rings?: boolean;
  ringLabels?: (r: { radiusM: number; percent: number }) => string;
  sectors?: boolean;
  /** show only this sector (helper page) */
  onlySector?: number | null;
  highlightSector?: number | null;
  sectorLabel?: (i: number) => string;
  water?: RankedWater[];
  waterLabel?: (w: RankedWater) => string;
  onPick?: (p: LatLng) => void;
  fit?: LatLng[];
  className?: string;
  label: string;
}

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || undefined;

function pinIcon(fill: string, size = 40, inner = '#fff') {
  const h = size;
  const w = (size * 200) / 210;
  return L.divIcon({
    className: 'tabyl-pin',
    iconSize: [w, h],
    iconAnchor: [w / 2, h - 2],
    tooltipAnchor: [0, -h + 6],
    html: `<svg viewBox="0 0 200 210" width="${w}" height="${h}" style="filter:drop-shadow(0 3px 4px rgba(11,63,63,.3))"><path d="M100 198C100 198 28 132 28 90a72 72 0 0 1 144 0c0 42-72 108-72 108Z" fill="${fill}" stroke="#fff" stroke-width="8"/><path d="M100 54 137 85v34H63V85Z" fill="${inner}" stroke="${inner}" stroke-width="9" stroke-linejoin="round"/><rect x="91" y="97" width="18" height="22" rx="4" fill="${fill}"/></svg>`,
  });
}

function dotIcon(fill: string, size = 18, ring = '#fff', text = '') {
  return L.divIcon({
    className: 'tabyl-dot',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${fill};border:3px solid ${ring};box-shadow:0 2px 6px rgba(11,63,63,.3);display:grid;place-items:center;color:#fff;font:800 11px Inter,sans-serif">${text}</div>`,
  });
}

/** Sector badge: compact number/label in a soft card. */
function labelIcon(text: string, color: string, active = false) {
  return L.divIcon({
    className: 'tabyl-label',
    iconSize: [0, 0],
    html: `<span class="tabyl-sector${active ? ' is-active' : ''}" style="color:${color}">${text}</span>`,
  });
}

/** Ring label: a solid pill sitting on the ring line (north edge). */
function pillIcon(text: string, color: string) {
  return L.divIcon({
    className: 'tabyl-label',
    iconSize: [0, 0],
    html: `<span class="tabyl-pill" style="border-color:${color}">${text}</span>`,
  });
}

function Picker({ onPick }: { onPick?: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function Fit({ points }: { points?: LatLng[] }) {
  const map = useMap();
  const key = points?.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(';');
  useEffect(() => {
    if (!points || points.length < 2) return;
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function Invalidate() {
  const map = useMap();
  useEffect(() => {
    // the container animates in (page transition / sheet): re-measure so all tiles load
    const ids = [60, 260, 600].map((ms) => setTimeout(() => map.invalidateSize(), ms));
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.invalidateSize()) : null;
    ro?.observe(map.getContainer());
    return () => {
      ids.forEach(clearTimeout);
      ro?.disconnect();
    };
  }, [map]);
  return null;
}

function Recenter({ center, zoom }: { center: LatLng; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([center.lat, center.lng], zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng]);
  return null;
}

export default function SearchMap({
  center,
  zoom = 15,
  markers = [],
  rings,
  ringLabels,
  sectors,
  onlySector = null,
  highlightSector = null,
  sectorLabel,
  water = [],
  waterLabel,
  onPick,
  fit,
  className = 'h-72',
  label,
}: SearchMapProps) {
  const c = useMemo(
    () => ({
      primary: css('--primary') ?? '#0E6E6E',
      ink: css('--primary-ink') ?? '#0B3F3F',
      water: css('--water') ?? '#2D8CD6',
      warm: css('--warm') ?? '#F2B544',
      alarm: css('--alarm') ?? '#DC3C3D',
      surface: css('--surface') ?? '#FFFFFF',
    }),
    [],
  );

  const sectorIdx = onlySector != null ? [onlySector] : sectors ? [0, 1, 2, 3, 4, 5] : [];

  return (
    <div className={`relative overflow-hidden rounded-[20px] border border-line shadow-soft ${className}`} role="region" aria-label={label}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        className="h-full w-full"
        scrollWheelZoom={false}
        attributionControl
        zoomControl
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <Invalidate />
        <Recenter center={center} zoom={zoom} />
        <Fit points={fit} />
        <Picker onPick={onPick} />

        {rings &&
          [...RINGS].reverse().map((r, i) => (
            <Circle
              key={r.radiusM}
              center={[center.lat, center.lng]}
              radius={r.radiusM}
              interactive={false}
              pathOptions={{
                color: c.primary,
                weight: i === 0 ? 1.5 : 2,
                opacity: 0.75,
                dashArray: i === 0 ? '6 8' : undefined,
                fillColor: c.primary,
                fillOpacity: 0.045,
              }}
            />
          ))}
        {rings &&
          ringLabels &&
          RINGS.map((r) => {
            const p = destination(center, r.radiusM, 0);
            return (
              <Marker
                key={`rl${r.radiusM}`}
                position={[p.lat, p.lng]}
                icon={pillIcon(ringLabels(r), c.primary)}
                interactive={false}
                keyboard={false}
                zIndexOffset={-100}
              />
            );
          })}

        {sectorIdx.map((i) => (
          <Polygon
            key={i}
            positions={sectorPolygon(center, i).map((p) => [p.lat, p.lng] as [number, number])}
            pathOptions={{
              color: c.ink,
              weight: highlightSector === i || onlySector === i ? 3 : 1,
              opacity: 0.6,
              fillColor: highlightSector === i || onlySector === i ? c.warm : c.primary,
              fillOpacity: highlightSector === i || onlySector === i ? 0.22 : 0.02,
            }}
          />
        ))}
        {sectorLabel &&
          sectorIdx.map((i) => {
            const p = sectorLabelPoint(center, i, undefined, undefined, 0.84);
            return <Marker key={`l${i}`} position={[p.lat, p.lng]} icon={labelIcon(sectorLabel(i), c.ink, highlightSector === i || onlySector === i)} interactive={false} keyboard={false} />;
          })}

        {water.map((w) => (
          <Marker
            key={w.id}
            position={[w.nearest.lat, w.nearest.lng]}
            icon={dotIcon(c.water, w.first ? 26 : 18, w.first ? c.warm : '#fff', w.first ? '1' : '')}
            zIndexOffset={w.first ? 500 : 100}
          >
            {waterLabel && <Tooltip direction="top">{waterLabel(w)}</Tooltip>}
          </Marker>
        ))}

        {markers.map((m) => (
          <span key={m.id}>
            {m.accuracyM != null && m.accuracyM > 0 && (
              <Circle center={[m.pos.lat, m.pos.lng]} radius={m.accuracyM} pathOptions={{ color: c.primary, weight: 1, fillOpacity: 0.12 }} />
            )}
            <Marker
              position={[m.pos.lat, m.pos.lng]}
              icon={
                m.kind === 'finder'
                  ? pinIcon(c.primary, 44)
                  : m.kind === 'lastSeen'
                    ? pinIcon(c.alarm, 44)
                    : m.kind === 'parent'
                      ? dotIcon(c.ink, 20)
                      : m.kind === 'helper'
                        ? dotIcon(c.warm, 20)
                        : dotIcon(c.water, 18)
              }
              zIndexOffset={m.kind === 'finder' || m.kind === 'lastSeen' ? 1000 : 200}
              keyboard={false}
            >
              {m.label && <Tooltip direction="top">{m.label}</Tooltip>}
            </Marker>
          </span>
        ))}
      </MapContainer>
    </div>
  );
}
