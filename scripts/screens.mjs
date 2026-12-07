/**
 * Key screens for the README → docs/screens/*.png at 390×844 (Local mode, demo data).
 *
 *   npm run screens
 *
 * Builds a Local-mode copy into dist-screens (empty Supabase env overrides .env.production),
 * starts `vite preview`, drives the real app with Playwright (two pages of one context,
 * like two windows at the pitch), and writes one PNG per screen. Overpass is blocked so the
 * map uses the committed Shymkent water data — screenshots are reproducible offline.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

/** npx → vite: kill the whole process group so no preview server (and its Vite lock) is left behind */
const killTree = (p) => {
  try {
    process.kill(-p.pid, 'SIGTERM');
  } catch {
    /* already gone */
  }
};
const PORT = 4181;
const BASE = `http://localhost:${PORT}/`;
const OUT = resolve('docs/screens');
const TOKEN = 'Tb7kQ2xV9pLw4rTz8bNc3a';
const LAST_SEEN = { latitude: 42.31955, longitude: 69.59254, accuracy: 12 };
mkdirSync(OUT, { recursive: true });

const LOCAL_ENV = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' };
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--outDir', 'dist-screens', '--logLevel', 'warn'], { stdio: 'inherit', env: LOCAL_ENV });
  if (b.status) process.exit(b.status);
}
const server = spawn('npx', ['vite', 'preview', '--outDir', 'dist-screens', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', env: LOCAL_ENV, detached: true });
const stop = () => killTree(server);
process.on('exit', stop);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('vite preview did not start');
}

const browser = await chromium.launch();
const shots = [];

async function newContext({ dark = false, lang = 'kk' } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: lang === 'ru' ? 'ru-RU' : 'kk-KZ',
    colorScheme: dark ? 'dark' : 'light',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    geolocation: LAST_SEEN,
    permissions: ['geolocation'],
  });
  await ctx.route(/^https:\/\/overpass[^/]*\/api\/interpreter/, (r) => r.abort());
  await ctx.addInitScript(
    ([d, l]) => {
      if (!sessionStorage.getItem('tabyl:shots-init')) {
        sessionStorage.setItem('tabyl:shots-init', '1');
        localStorage.setItem('tabyl:theme', d ? 'dark' : 'light');
        localStorage.setItem('tabyl:lang', l);
        localStorage.setItem('tabyl:demo-settings', JSON.stringify({ speed: 60, panelOpen: false, newTab: false, simulateParent: true }));
      }
    },
    [dark, lang],
  );
  return ctx;
}

async function shot(page, name, { full = false, settle = 700 } = {}) {
  await page.waitForTimeout(settle);
  // the presenter toggle is not part of the product screens
  await page.addStyleTag({ content: '[data-testid="demo-toggle"]{display:none!important}' }).catch(() => undefined);
  const path = `${OUT}/${name}.png`;
  await page.screenshot({ path, fullPage: full });
  shots.push(name);
  console.log('  ✓', name);
}

async function demoLogin(page) {
  await page.goto(`${BASE}#/login`);
  await page.getByTestId('demo-login').click();
  await page.waitForURL(/#\/app$/);
  await page.getByTestId('child-name').waitFor();
}

async function holdLost(page) {
  const hold = page.getByRole('button', { name: /Жоғалды/ }).first();
  await hold.scrollIntoViewIfNeeded();
  const bb = await hold.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
  await page.getByTestId('confirm-lost').click();
  await page.waitForURL(/#\/app\/incident\//);
}

await waitForServer();
console.log('Screens →', OUT);

{
  // public pages
  const ctx = await newContext();
  const p = await ctx.newPage();
  await p.goto(BASE);
  await shot(p, '01-landing');
  await p.goto(`${BASE}#/onboarding`);
  await shot(p, '02-onboarding');
  await p.goto(`${BASE}#/privacy`);
  await shot(p, '14-privacy');
  await ctx.close();
}

{
  // finder ↔ parent
  const ctx = await newContext();
  const parent = await ctx.newPage();
  await demoLogin(parent);
  await shot(parent, '03-parent-home');
  const finder = await ctx.newPage();
  await finder.goto(`${BASE}#/t/${TOKEN}`);
  await finder.getByTestId('finder-hello').waitFor();
  await shot(finder, '04-finder');
  await finder.getByRole('button', { name: 'Тыныштандыру' }).last().click();
  await shot(finder, '05-finder-calm');
  await finder.goBack().catch(() => undefined);
  await finder.goto(`${BASE}#/t/${TOKEN}`);
  await finder.reload();
  await finder.getByTestId('notify').click();
  await finder.getByRole('button', { name: 'Орынды жіберу' }).click();
  await parent.getByTestId('incoming-alert').waitFor();
  await shot(parent, '06-parent-alert');
  // no reply → after 3:00 (×60 → 3 s) the finder gets the 102 card
  await finder.getByTestId('escalation').waitFor({ timeout: 15000 });
  await finder.getByTestId('escalation').scrollIntoViewIfNeeded();
  await shot(finder, '07-finder-102');
  await parent.getByTestId('incoming-alert').getByRole('button').first().click();
  await parent.waitForURL(/incident/);
  await parent.getByRole('button', { name: 'Мен келе жатырмын' }).click();
  await shot(parent, '08-parent-chat');
  await ctx.close();
}

{
  // lost mode → helper → found
  const ctx = await newContext();
  const parent = await ctx.newPage();
  await demoLogin(parent);
  await holdLost(parent);
  await parent.getByRole('button', { name: 'Менің орным' }).click();
  await parent.getByRole('radio', { name: '10 мин бұрын' }).click();
  await parent.getByRole('button', { name: 'Көк', exact: true }).click();
  await parent.getByRole('button', { name: '+ күртеше' }).click();
  await parent.getByRole('button', { name: 'Қызыл', exact: true }).click();
  await parent.getByRole('button', { name: '+ рюкзак' }).click();
  await shot(parent, '09-lost-form');
  await parent.getByTestId('lost-continue').click();
  await parent.getByTestId('lost-title').waitFor();
  await shot(parent, '10-lost-alarm', { settle: 1500 });
  await parent.locator('#s-map').scrollIntoViewIfNeeded();
  await parent.evaluate(() => window.scrollBy(0, -70));
  await shot(parent, '11-lost-map', { settle: 1800 });
  await parent.getByTestId('invite-helper').click();
  const link = await parent.getByTestId('copy-helper-link').first().getAttribute('data-link');
  const helper = await ctx.newPage();
  await helper.goto(link);
  await helper.getByTestId('helper-name').fill('Ерлан');
  await helper.getByTestId('helper-join').click();
  await helper.locator('.tabyl-sector').first().waitFor();
  await shot(helper, '12-helper', { settle: 1800 });
  await parent.getByTestId('found').click();
  await parent.getByTestId('confirm-found').click();
  await parent.getByTestId('found-summary').waitFor();
  await shot(parent, '13-found', { settle: 1200 });
  await ctx.close();
}

{
  // tag + setup + history
  const ctx = await newContext();
  const p = await ctx.newPage();
  await demoLogin(p);
  await p.goto(`${BASE}#/app/tag`);
  await p.getByTestId('tag-qr').waitFor();
  await shot(p, '15-tag', { settle: 1200 });
  await p.goto(`${BASE}#/app/history`);
  await shot(p, '16-history');
  await p.goto(`${BASE}#/setup`);
  await p.getByTestId('setup-next').click();
  await p.getByTestId('setup-next').click();
  await shot(p, '17-setup');
  await ctx.close();
}

{
  // dark mode + Russian
  const ctx = await newContext({ dark: true });
  const p = await ctx.newPage();
  await demoLogin(p);
  await shot(p, '18-dark-home');
  await ctx.close();
  const ru = await newContext({ lang: 'ru' });
  const parent = await ru.newPage();
  await demoLogin(parent);
  const f = await ru.newPage();
  await f.goto(`${BASE}#/t/${TOKEN}`);
  await f.getByRole('button', { name: 'Русский' }).first().click();
  await f.getByTestId('finder-hello').waitFor();
  await shot(f, '19-finder-ru');
  await ru.close();
}

await browser.close();
stop();
console.log(`${shots.length} screens written.`);
process.exit(0);
