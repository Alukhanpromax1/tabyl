/**
 * Reverse geocoding for the 102 script: street / landmark instead of raw coordinates.
 * One OSM Nominatim request per point and language, 3 s timeout, cached in localStorage.
 * Browsers send the page as Referer (Nominatim's policy for web apps); no personal data is sent —
 * only the point the finder already shares with the family.
 */
import { useEffect, useState } from 'react';
import type { T } from '../police';

export interface NominatimPlace {
  name?: string;
  category?: string;
  type?: string;
  address?: Record<string, string>;
}

const CACHE = 'tabyl:geocode:v1';
const ENDPOINT = 'https://nominatim.openstreetmap.org/reverse';

/** «Тәуке хан даңғылы, «Технологический» аялдамасы маңында» — pure, testable. */
export function formatPlace(t: T, p: NominatimPlace | null): string {
  if (!p?.address) return '';
  const a = p.address;
  const road = [a.road ?? a.pedestrian ?? a.footway ?? '', a.house_number ?? ''].filter(Boolean).join(' ');
  const name = (p.name ?? '').trim();
  let landmark = '';
  if (name && name !== road && name !== a.road) {
    landmark = p.type === 'bus_stop' || p.type === 'platform' ? t('geo.nearStop', { name }) : t('geo.near', { name });
  }
  const area = !road && !landmark ? (a.neighbourhood ?? a.suburb ?? a.quarter ?? '') : '';
  return [road, landmark, area].filter(Boolean).join(', ');
}

const key = (lat: number, lng: number, lang: string) => `${lang}:${lat.toFixed(4)},${lng.toFixed(4)}`;

function readCache(): Record<string, NominatimPlace | null> {
  try {
    return JSON.parse(localStorage.getItem(CACHE) ?? '{}') as Record<string, NominatimPlace | null>;
  } catch {
    return {};
  }
}

const inflight = new Map<string, Promise<NominatimPlace | null>>();

export async function reverseGeocode(lat: number, lng: number, lang: string, fetchImpl: typeof fetch = fetch): Promise<NominatimPlace | null> {
  const k = key(lat, lng, lang);
  const cached = readCache();
  if (k in cached) return cached[k];
  if (inflight.has(k)) return inflight.get(k)!;
  const run = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      const url = `${ENDPOINT}?format=jsonv2&zoom=18&addressdetails=1&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&accept-language=${lang === 'ru' ? 'ru' : 'kk,ru'}`;
      const r = await fetchImpl(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
      if (!r.ok) return null;
      const d = (await r.json()) as NominatimPlace;
      const place: NominatimPlace = { name: d.name, category: d.category, type: d.type, address: d.address };
      try {
        localStorage.setItem(CACHE, JSON.stringify({ ...readCache(), [k]: place }));
      } catch {
        /* storage full: no cache */
      }
      return place;
    } catch {
      return null; // offline, timeout, blocked: the caller falls back
    } finally {
      clearTimeout(timer);
      inflight.delete(k);
    }
  })();
  inflight.set(k, run);
  return run;
}

/** The place name for a point (empty until known, or when geocoding fails). */
export function usePlaceName(t: T, lat: number | null | undefined, lng: number | null | undefined, lang: string): string {
  const [place, setPlace] = useState<NominatimPlace | null>(null);
  useEffect(() => {
    let alive = true;
    setPlace(null);
    if (lat == null || lng == null) return;
    void reverseGeocode(lat, lng, lang).then((p) => alive && setPlace(p));
    return () => {
      alive = false;
    };
  }, [lat, lng, lang]);
  return formatPlace(t, place);
}
