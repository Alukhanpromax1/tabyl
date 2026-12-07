/**
 * Presenter scenario (section 8): every step works on its own, in any order, without typing.
 * Steps act through the same Backend interface as the UI — no shortcuts that real users could not take.
 */
import type { Backend } from '../../lib/backend/Backend';
import type { Incident } from '../../lib/backend/types';
import { DEMO_CLOTHING, DEMO_EMAIL, DEMO_FINDER_PLACE, DEMO_FINDER_POINT, DEMO_HELPER_NAMES, DEMO_IDS, DEMO_LAST_SEEN, DEMO_PASSWORD, DEMO_TOKEN } from '../../data/demo';
import { fetchWater } from '../../lib/overpass';
import { rankWater, sectorPriority } from '../../lib/geo';

export const DEMO_FINDER_HANDOFF = (token: string) => `tabyl:demo-finder:${token}`;
export const DEMO_HELPER_KEY = 'tabyl:demo-helper';

export interface ScenarioCtx {
  backend: Backend;
  lang: 'kk' | 'ru';
  /** navigate the presenter's current tab (parent role) */
  go: (path: string) => void;
  /** open a role screen (same tab or a new one, per the panel setting) */
  open: (path: string) => void;
}

export type StepId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const STEPS: StepId[] = [1, 2, 3, 4, 5, 6, 7, 8];

async function ensureDemoSession(b: Backend) {
  const s = await b.getSession();
  if (s?.email === DEMO_EMAIL) return;
  await b.signIn(DEMO_EMAIL, DEMO_PASSWORD).catch(async () => {
    await b.resetDemo();
  });
}

async function active(b: Backend): Promise<Incident | null> {
  return b.getActiveIncident(DEMO_IDS.child);
}

/** Lets an already-open finder tab pick up an incident the panel created (localStorage → storage event). */
function handoffFinder(incidentId: string, lang: 'kk' | 'ru') {
  localStorage.setItem(
    DEMO_FINDER_HANDOFF(DEMO_TOKEN),
    JSON.stringify({ incidentId, fix: DEMO_FINDER_POINT, place: DEMO_FINDER_PLACE[lang], at: Date.now() }),
  );
}

export function clearHandoffs() {
  localStorage.removeItem(DEMO_FINDER_HANDOFF(DEMO_TOKEN));
  localStorage.removeItem(DEMO_HELPER_KEY);
  sessionStorage.removeItem(`tabyl:finder:${DEMO_TOKEN}`);
  for (const k of Object.keys(localStorage)) if (k.startsWith('tabyl:lostform:') || k.startsWith('tabyl:prompts:') || k.startsWith('tabyl:checklist:')) localStorage.removeItem(k);
  sessionStorage.removeItem('tabyl:alerted');
}

async function notify(ctx: ScenarioCtx): Promise<Incident> {
  const { backend: b, lang } = ctx;
  const inc = await active(b);
  if (inc && inc.status !== 'finder_contact') await reset(ctx);
  const th = await b.finderNotify(DEMO_TOKEN, DEMO_FINDER_POINT, DEMO_FINDER_PLACE[lang]);
  handoffFinder(th.incident_id, lang);
  return (await b.getIncident(th.incident_id))!;
}

async function ensureLost(ctx: ScenarioCtx): Promise<Incident> {
  const b = ctx.backend;
  let inc = await active(b);
  if (!inc || inc.status !== 'lost') inc = await b.startLost(DEMO_IDS.child);
  if (inc.last_seen_lat == null) {
    inc = await b.updateLost(inc.id, {
      last_seen_lat: DEMO_LAST_SEEN.lat,
      last_seen_lng: DEMO_LAST_SEEN.lng,
      last_seen_text: DEMO_LAST_SEEN.text[ctx.lang],
      minutes_ago: 10,
      clothing_today: DEMO_CLOTHING[ctx.lang],
    });
  }
  localStorage.setItem(`tabyl:lostform:${inc.id}`, 'true');
  return inc;
}

export async function reset(ctx: ScenarioCtx) {
  clearHandoffs();
  await ctx.backend.resetDemo();
}

export async function runStep(id: StepId, ctx: ScenarioCtx): Promise<void> {
  const b = ctx.backend;
  await ensureDemoSession(b);
  switch (id) {
    case 1: {
      // a calm start: no open incident
      const inc = await active(b);
      if (inc) await reset(ctx);
      ctx.go('/app');
      return;
    }
    case 2: {
      await b.logScan(DEMO_TOKEN, DEMO_FINDER_POINT);
      ctx.go('/app');
      return;
    }
    case 3: {
      await notify(ctx);
      ctx.go('/app');
      return;
    }
    case 4: {
      let inc = await active(b);
      if (!inc || inc.status !== 'finder_contact') inc = await notify(ctx);
      await b.sendParentMessage(inc.id, 'qr:coming');
      await b.requestVoice(inc.id);
      const id2 = inc.id;
      // the finder taps the highlighted voice button a moment later
      setTimeout(() => void b.finderSend(DEMO_TOKEN, id2, 'voice', 'voice_played').catch(() => undefined), 1500);
      ctx.go(`/app/incident/${inc.id}`);
      return;
    }
    case 5: {
      // a fresh contact with no reply, fast-forwarded past 3:00 → the finder sees the 102 script
      await reset(ctx);
      const inc = await notify(ctx);
      await b.escalate(inc.id);
      ctx.open(`/t/${DEMO_TOKEN}?demo=1`);
      return;
    }
    case 6: {
      const inc = await ensureLost(ctx);
      ctx.go(`/app/incident/${inc.id}`);
      return;
    }
    case 7: {
      const inc = await ensureLost(ctx);
      const c = { lat: inc.last_seen_lat ?? DEMO_LAST_SEEN.lat, lng: inc.last_seen_lng ?? DEMO_LAST_SEEN.lng };
      const water = await fetchWater(c).then((r) => rankWater(c, r.features)).catch(() => []);
      const helpers = await b.listHelpers(inc.id);
      const name = DEMO_HELPER_NAMES[helpers.length % DEMO_HELPER_NAMES.length];
      const h = await b.inviteHelper(inc.id, sectorPriority(water));
      await b.helperJoin(h.link_token, name);
      localStorage.setItem(DEMO_HELPER_KEY, h.link_token);
      ctx.go(`/app/incident/${inc.id}`);
      return;
    }
    case 8: {
      const inc = await active(b);
      if (!inc) {
        ctx.go('/app');
        return;
      }
      await b.markFound(inc.id);
      ctx.go(`/app/incident/${inc.id}`);
      return;
    }
  }
}

/** Path for the role switcher. Helper needs a link: created on demand (steps 6 + 7). */
export async function rolePath(role: 'parent' | 'finder' | 'helper', ctx: ScenarioCtx): Promise<string> {
  if (role === 'parent') {
    await ensureDemoSession(ctx.backend);
    return '/app';
  }
  if (role === 'finder') return `/t/${DEMO_TOKEN}?demo=1`;
  let token = localStorage.getItem(DEMO_HELPER_KEY);
  const view = token ? await ctx.backend.getHelperView(token) : null;
  if (!token || !view || view.closed) {
    await ensureDemoSession(ctx.backend);
    await runStep(7, { ...ctx, go: () => undefined });
    token = localStorage.getItem(DEMO_HELPER_KEY);
  }
  return `/h/${token}?demo=1`;
}
