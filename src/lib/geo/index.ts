/**
 * Search geometry (pure, unit-tested).
 * Rings come from lost-person research: 25% / 50% / 75% of found children within 0.4 / 0.9 / 2.3 km
 * (values live in evidence.ts → `rings`).
 */
export interface LatLng {
  lat: number;
  lng: number;
}

const R = 6371008.8; // mean Earth radius, m
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in metres. */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b, degrees clockwise from north [0, 360). */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Point at `distance` metres and `bearing` degrees from origin. */
export function destination(o: LatLng, distance: number, bearing: number): LatLng {
  const d = distance / R;
  const br = toRad(bearing);
  const lat1 = toRad(o.lat);
  const lng1 = toRad(o.lng);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(br));
  const lng2 = lng1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: toDeg(lat2), lng: ((toDeg(lng2) + 540) % 360) - 180 };
}

export interface Ring {
  radiusM: number;
  percent: number;
}

export const RINGS: Ring[] = [
  { radiusM: 400, percent: 25 },
  { radiusM: 900, percent: 50 },
  { radiusM: 2300, percent: 75 },
];

export const SECTOR_COUNT = 6;
export const SECTOR_RADIUS_M = 900;
export const WATER_RADIUS_M = 2300;

/** Sector index (0-based) for a point: 6 equal 60° wedges, sector 0 starts at north, clockwise. */
export function sectorOf(center: LatLng, p: LatLng, count = SECTOR_COUNT): number {
  return Math.floor(bearingDeg(center, p) / (360 / count)) % count;
}

/** Polygon (wedge) for sector i of the 0.9 km ring. */
export function sectorPolygon(center: LatLng, i: number, radiusM = SECTOR_RADIUS_M, count = SECTOR_COUNT): LatLng[] {
  const span = 360 / count;
  const start = i * span;
  const pts: LatLng[] = [center];
  const steps = 12;
  for (let k = 0; k <= steps; k++) pts.push(destination(center, radiusM, start + (span * k) / steps));
  pts.push(center);
  return pts;
}

/** Centre-ish point of a sector, for labels. */
export function sectorLabelPoint(center: LatLng, i: number, radiusM = SECTOR_RADIUS_M, count = SECTOR_COUNT, at = 0.62): LatLng {
  const span = 360 / count;
  return destination(center, radiusM * at, i * span + span / 2);
}

export function inSector(center: LatLng, p: LatLng, i: number, radiusM = SECTOR_RADIUS_M, count = SECTOR_COUNT) {
  return distanceM(center, p) <= radiusM && sectorOf(center, p, count) === i;
}

// ── water ranking ─────────────────────────────────────────

export type WaterKind = 'fountain' | 'pool' | 'canal' | 'river' | 'pond' | 'stream' | 'water';

export interface WaterFeature {
  id: string;
  kind: WaterKind;
  name: string | null;
  /** representative points (node, or way vertices) */
  points: LatLng[];
}

export interface RankedWater {
  id: string;
  kind: WaterKind;
  name: string | null;
  /** nearest point of the feature to the last-seen point */
  nearest: LatLng;
  distanceM: number;
  sector: number | null;
  first: boolean;
}

/**
 * Rank water features by distance (nearest vertex) from the last-seen point, keep those within `radius`.
 * The nearest one is flagged `first` → "Бірінші тексеру". Duplicate nearby points of the same kind
 * (e.g. a canal split into many ways) are collapsed so the list stays useful.
 */
export function rankWater(center: LatLng, features: WaterFeature[], radius = WATER_RADIUS_M, limit = 8): RankedWater[] {
  const ranked: RankedWater[] = [];
  for (const f of features) {
    if (!f.points.length) continue;
    let best = f.points[0];
    let bestD = Infinity;
    for (const p of f.points) {
      const d = distanceM(center, p);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (bestD > radius) continue;
    ranked.push({
      id: f.id,
      kind: f.kind,
      name: f.name,
      nearest: best,
      distanceM: Math.round(bestD),
      sector: bestD <= SECTOR_RADIUS_M ? sectorOf(center, best) : null,
      first: false,
    });
  }
  ranked.sort((a, b) => a.distanceM - b.distanceM);
  const kept: RankedWater[] = [];
  for (const r of ranked) {
    const dup = kept.some(
      (k) => (k.name ?? k.kind) === (r.name ?? r.kind) && distanceM(k.nearest, r.nearest) < 250,
    );
    if (!dup) kept.push(r);
    if (kept.length >= limit) break;
  }
  if (kept.length) kept[0].first = true;
  return kept;
}

/**
 * Order in which sectors are handed to helpers: sectors that contain water first
 * (nearest water first), then the rest clockwise.
 */
export function sectorPriority(water: RankedWater[], count = SECTOR_COUNT): number[] {
  const withWater: number[] = [];
  for (const w of water) if (w.sector != null && !withWater.includes(w.sector)) withWater.push(w.sector);
  const rest = Array.from({ length: count }, (_, i) => i).filter((i) => !withWater.includes(i));
  return [...withWater, ...rest];
}

/** Next sector for a new helper: first unassigned sector in priority order, then round-robin. */
export function nextSector(assigned: number[], priority: number[]): number {
  for (const s of priority) if (!assigned.includes(s)) return s;
  return priority[assigned.length % priority.length];
}

export function formatDistance(m: number, lang: 'kk' | 'ru' = 'kk'): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} м`;
  const km = (m / 1000).toFixed(1);
  return `${lang === 'kk' || lang === 'ru' ? km.replace('.', ',') : km} км`;
}
