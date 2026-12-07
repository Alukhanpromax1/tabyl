import { create } from 'zustand';
import { DEMO_PARENT_POINT } from '../data/demo';
import type { LatLng } from './geo';

/** Presenter settings, per device (localStorage) and synced across tabs via the storage event. */
type Speed = 1 | 10 | 60;
interface DemoSettings {
  speed: Speed;
  panelOpen: boolean;
  newTab: boolean;
  /** use the simulated parent position for distances (demo) */
  simulateParent: boolean;
  set: (p: Partial<Omit<DemoSettings, 'set'>>) => void;
}
const KEY = 'tabyl:demo-settings';

function load(): Partial<DemoSettings> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<DemoSettings>;
  } catch {
    return {};
  }
}

export const useDemo = create<DemoSettings>((set, get) => ({
  speed: 1,
  panelOpen: false,
  newTab: false,
  simulateParent: true,
  ...load(),
  set: (p) => {
    set(p);
    const { speed, panelOpen, newTab, simulateParent } = { ...get(), ...p };
    try {
      localStorage.setItem(KEY, JSON.stringify({ speed, panelOpen, newTab, simulateParent }));
    } catch {
      /* ignore */
    }
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) useDemo.setState(load());
  });
}

/**
 * Presenter controls are hidden by default (they covered text on real phones).
 * Shown after ?demo=1, the landing's «Демо режимін ашу», or the D key — remembered per tab (sessionStorage).
 */
const PRESENTER_KEY = 'tabyl:presenter';
export const usePresenter = create<{ on: boolean; enable: () => void }>((set) => ({
  on: typeof window !== 'undefined' && sessionStorage.getItem(PRESENTER_KEY) === '1',
  enable: () => {
    try {
      sessionStorage.setItem(PRESENTER_KEY, '1');
    } catch {
      /* ignore */
    }
    set({ on: true });
  },
}));

/** ?demo=1 either before the hash (…/?demo=1#/t/…) or inside it (#/t/…?demo=1) */
export function hasDemoParam(routerSearch = ''): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1' || new URLSearchParams(routerSearch).get('demo') === '1';
}

let lastReal: LatLng | null = null;
/** Parent position for "Сізден 350 м": simulated in the demo, otherwise real GPS if already permitted. */
export async function parentPosition(): Promise<LatLng | null> {
  if (useDemo.getState().simulateParent) return DEMO_PARENT_POINT;
  if (lastReal) return lastReal;
  try {
    const st = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    if (st?.state !== 'granted') return null;
    return await new Promise((res) =>
      navigator.geolocation.getCurrentPosition(
        (p) => res((lastReal = { lat: p.coords.latitude, lng: p.coords.longitude })),
        () => res(null),
        { timeout: 6000, maximumAge: 60000 },
      ),
    );
  } catch {
    return null;
  }
}
