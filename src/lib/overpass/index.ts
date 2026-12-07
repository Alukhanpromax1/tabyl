/**
 * Water bodies near the last-seen point (section 7.10):
 * natural=water, waterway=*, leisure=swimming_pool, amenity=fountain within 2.3 km.
 * Live Overpass query with mirrors + timeout → cached in localStorage → fallback to the
 * committed Shymkent GeoJSON when offline or all mirrors fail.
 */
import type { LatLng, WaterFeature, WaterKind } from '../geo';
import { WATER_RADIUS_M } from '../geo';

export const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

export type WaterSource = 'live' | 'cache' | 'static';

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: { lat: number; lon: number }[];
  members?: { geometry?: { lat: number; lon: number }[] }[];
  tags?: Record<string, string>;
}

export function kindOf(tags: Record<string, string> = {}): WaterKind {
  if (tags.amenity === 'fountain') return 'fountain';
  if (tags.leisure === 'swimming_pool') return 'pool';
  const ww = tags.waterway;
  if (ww === 'canal' || ww === 'ditch' || ww === 'drain') return 'canal';
  if (ww === 'river') return 'river';
  if (ww === 'stream') return 'stream';
  const w = tags.water;
  if (w === 'pond' || w === 'lake' || w === 'reservoir' || w === 'basin') return 'pond';
  if (w === 'river') return 'river';
  if (w === 'canal') return 'canal';
  return 'water';
}

/** Thin out long ways: keep at most ~40 vertices so ranking stays cheap. */
function thin<T>(pts: T[], max = 40): T[] {
  if (pts.length <= max) return pts;
  const step = pts.length / max;
  return Array.from({ length: max }, (_, i) => pts[Math.floor(i * step)]).concat([pts[pts.length - 1]]);
}

export function parseOverpass(elements: OverpassElement[]): WaterFeature[] {
  const out: WaterFeature[] = [];
  for (const e of elements) {
    const tags = e.tags ?? {};
    let pts: LatLng[] = [];
    if (e.type === 'node' && e.lat != null && e.lon != null) pts = [{ lat: e.lat, lng: e.lon }];
    else if (e.geometry?.length) pts = e.geometry.map((g) => ({ lat: g.lat, lng: g.lon }));
    else if (e.members?.length) pts = e.members.flatMap((m) => (m.geometry ?? []).map((g) => ({ lat: g.lat, lng: g.lon })));
    else if (e.center) pts = [{ lat: e.center.lat, lng: e.center.lon }];
    if (!pts.length) continue;
    out.push({
      id: `${e.type}/${e.id}`,
      kind: kindOf(tags),
      name: tags['name:kk'] || tags.name || tags['name:ru'] || null,
      points: thin(pts),
    });
  }
  return out;
}

export function buildQuery(c: LatLng, radius = WATER_RADIUS_M): string {
  const a = `(around:${radius},${c.lat.toFixed(5)},${c.lng.toFixed(5)})`;
  return `[out:json][timeout:20];(nwr["natural"="water"]${a};way["waterway"]${a};nwr["leisure"="swimming_pool"]${a};nwr["amenity"="fountain"]${a};);out geom 400;`;
}

const CACHE_PREFIX = 'tabyl:water:';
const cacheKey = (c: LatLng) => `${CACHE_PREFIX}${c.lat.toFixed(3)},${c.lng.toFixed(3)}`;

/** GeoJSON (Point / LineString / Polygon) → features, used for the committed offline fallback. */
export interface WaterGeoJSON {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    id?: string;
    properties: { id: string; kind: WaterKind; name: string | null };
    geometry:
      | { type: 'Point'; coordinates: [number, number] }
      | { type: 'LineString'; coordinates: [number, number][] }
      | { type: 'Polygon'; coordinates: [number, number][][] };
  }[];
}

export function fromGeoJSON(g: WaterGeoJSON): WaterFeature[] {
  return g.features.map((f) => {
    const coords =
      f.geometry.type === 'Point'
        ? [f.geometry.coordinates]
        : f.geometry.type === 'LineString'
          ? f.geometry.coordinates
          : f.geometry.coordinates[0];
    return {
      id: f.properties.id,
      kind: f.properties.kind,
      name: f.properties.name,
      points: coords.map(([lng, lat]) => ({ lat, lng })),
    };
  });
}

export interface FetchWaterOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  mirrors?: string[];
  loadStatic?: () => Promise<WaterFeature[]>;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
}

export async function fetchWater(
  c: LatLng,
  opts: FetchWaterOptions = {},
): Promise<{ features: WaterFeature[]; source: WaterSource }> {
  const storage = opts.storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : opts.storage;
  const key = cacheKey(c);
  try {
    const cached = storage?.getItem(key);
    if (cached) return { features: JSON.parse(cached) as WaterFeature[], source: 'cache' };
  } catch {
    /* ignore */
  }
  const f = opts.fetchImpl ?? fetch;
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (online) {
    for (const url of opts.mirrors ?? OVERPASS_MIRRORS) {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 7000);
      try {
        const res = await f(url, {
          method: 'POST',
          body: new URLSearchParams({ data: buildQuery(c) }),
          signal: ctrl.signal,
        });
        if (!res.ok) continue;
        const json = (await res.json()) as { elements?: OverpassElement[] };
        if (!Array.isArray(json.elements)) continue;
        const features = parseOverpass(json.elements);
        try {
          storage?.setItem(key, JSON.stringify(features));
        } catch {
          /* quota */
        }
        return { features, source: 'live' };
      } catch {
        /* try next mirror */
      } finally {
        clearTimeout(tm);
      }
    }
  }
  const load =
    opts.loadStatic ??
    (async () => {
      const mod = await import('../../data/shymkent-water.geojson?raw');
      return fromGeoJSON(JSON.parse(mod.default) as WaterGeoJSON);
    });
  return { features: await load(), source: 'static' };
}
