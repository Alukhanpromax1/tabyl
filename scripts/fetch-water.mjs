/**
 * Builds src/data/shymkent-water.geojson — the offline fallback for the search map.
 * Queries Overpass (several mirrors, retries) for natural=water, waterway=*, leisure=swimming_pool,
 * amenity=fountain around the demo point and the city centre, and writes compact GeoJSON.
 *   node scripts/fetch-water.mjs
 *   node scripts/fetch-water.mjs --seed saved.json   (re-use saved raw Overpass responses: {part: response})
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// partial results are cached so a flaky mirror doesn't lose finished queries
const CACHE = 'node_modules/.cache/overpass';
mkdirSync(CACHE, { recursive: true });

const CENTRES = [
  { lat: 42.31955, lng: 69.59254, r: 2600 }, // demo last-seen point («Технологический» аялдамасы)
  { lat: 42.3417, lng: 69.5901, r: 3200 }, // map default centre
];
const MIRRORS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const PARTS = [
  (a) => `nwr["amenity"="fountain"]${a};out center tags;`,
  (a) => `nwr["leisure"="swimming_pool"]${a};out center tags;`,
  (a) => `nwr["natural"="water"]${a};out geom tags;`,
  (a) => `way["waterway"]${a};out geom tags;`,
];

function kindOf(t = {}) {
  if (t.amenity === 'fountain') return 'fountain';
  if (t.leisure === 'swimming_pool') return 'pool';
  if (['canal', 'ditch', 'drain'].includes(t.waterway)) return 'canal';
  if (t.waterway === 'river') return 'river';
  if (t.waterway === 'stream') return 'stream';
  if (['pond', 'lake', 'reservoir', 'basin'].includes(t.water)) return 'pond';
  if (t.water === 'river') return 'river';
  if (t.water === 'canal') return 'canal';
  return 'water';
}

async function query(q) {
  const file = `${CACHE}/${createHash('sha1').update(q).digest('hex')}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  for (let attempt = 0; attempt < 30; attempt++) {
    const url = MIRRORS[attempt % MIRRORS.length];
    try {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), 90_000);
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'tabyl-build-script/1.0' }, body: new URLSearchParams({ data: `[out:json][timeout:80];${q}` }), signal: ctrl.signal });
      clearTimeout(tm);
      const text = await res.text();
      if (text.startsWith('{')) {
        writeFileSync(file, text);
        return JSON.parse(text);
      }
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 6000));
  }
  throw new Error('Overpass unavailable: ' + q.slice(0, 60));
}

const byId = new Map();
let stamp = '';
const seedIdx = process.argv.indexOf('--seed');
if (seedIdx > 0) {
  const seed = JSON.parse(readFileSync(process.argv[seedIdx + 1], 'utf8'));
  for (const d of Object.values(seed)) {
    stamp = d.osm3s?.timestamp_osm_base ?? stamp;
    for (const e of d.elements) byId.set(`${e.type}/${e.id}`, e);
  }
}
for (const c of seedIdx > 0 ? [] : CENTRES) {
  const a = `(around:${c.r},${c.lat},${c.lng})`;
  for (const part of PARTS) {
    const d = await query(part(a));
    stamp = d.osm3s?.timestamp_osm_base ?? stamp;
    for (const e of d.elements) byId.set(`${e.type}/${e.id}`, e);
    console.error('ok', part(a).slice(0, 40), d.elements.length);
  }
}

const r5 = (x) => Math.round(x * 1e5) / 1e5;
const features = [];
for (const [id, e] of byId) {
  const t = e.tags ?? {};
  const props = { id, kind: kindOf(t), name: t['name:kk'] || t.name || t['name:ru'] || null };
  let geometry;
  if (e.type === 'node') geometry = { type: 'Point', coordinates: [r5(e.lon), r5(e.lat)] };
  else if (e.geometry?.length > 1) {
    let pts = e.geometry.map((g) => [r5(g.lon), r5(g.lat)]);
    if (pts.length > 40) {
      const step = pts.length / 40;
      pts = Array.from({ length: 40 }, (_, i) => pts[Math.floor(i * step)]).concat([pts[pts.length - 1]]);
    }
    geometry = { type: 'LineString', coordinates: pts };
  } else if (e.center) geometry = { type: 'Point', coordinates: [r5(e.center.lon), r5(e.center.lat)] };
  else if (e.members) {
    const pts = e.members.flatMap((m) => (m.geometry ?? []).map((g) => [r5(g.lon), r5(g.lat)])).slice(0, 60);
    if (pts.length) geometry = { type: 'LineString', coordinates: pts };
  }
  if (geometry) features.push({ type: 'Feature', properties: props, geometry });
}

const out = {
  type: 'FeatureCollection',
  generated: new Date().toISOString(),
  osm_base: stamp,
  attribution: '© OpenStreetMap contributors, ODbL',
  features,
};
writeFileSync('src/data/shymkent-water.geojson', JSON.stringify(out));
console.error('wrote', features.length, 'features, OSM base', stamp);
