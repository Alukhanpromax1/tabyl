import type { GeoFix } from '../backend/types';

export type LocateError = 'denied' | 'unavailable' | 'timeout' | 'unsupported';

/** One-shot GPS fix with a clear error. */
export function locate(timeoutMs = 12000): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject('unsupported' as LocateError);
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy_m: Number.isFinite(p.coords.accuracy) ? Math.round(p.coords.accuracy) : null,
        }),
      (e) => reject((e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable') as LocateError),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 },
    );
  });
}

/** Location only if the user already granted it — never prompts (used to enrich the scan log). */
export async function locateIfGranted(): Promise<GeoFix | null> {
  try {
    const st = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    if (st?.state !== 'granted') return null;
    return await locate(6000);
  } catch {
    return null;
  }
}
