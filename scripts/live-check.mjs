/**
 * Live (Supabase) end-to-end check: two separate browsers (= two phones) against the real project.
 *
 *   node scripts/live-check.mjs            # builds with .env.production into dist-live, then runs
 *   node scripts/live-check.mjs --no-build # reuse dist-live
 *   LIVE_URL=https://tabyl-ten.vercel.app/ node scripts/live-check.mjs   # check a deployed site
 *
 * 1. RPC get_public_tag(demo token) → "Айсұлтан"
 * 2. parent (phone B) demo login → finder (phone A) opens /#/t/<token> → «Сообщить семье»
 *    → parent sees the alert within ~5 s → chat both ways → «Ребёнок пропал!» → «Найден»
 * 3. reset_demo()
 */
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

/** npx → vite: kill the whole process group so no preview server (and its Vite lock) is left behind */
const killTree = (p) => {
  try {
    process.kill(-p.pid, 'SIGTERM');
  } catch {
    /* already gone */
  }
};
const TOKEN = 'Tb7kQ2xV9pLw4rTz8bNc3a';
const env = Object.fromEntries(
  readFileSync('.env.production', 'utf8')
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const SB = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_ANON_KEY;
const rpc = async (fn, body = {}) => {
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${text}`);
  return text ? JSON.parse(text) : null;
};

const ok = (m) => console.log('  ✓', m);

// 1 — the public RPC
const tag = await rpc('get_public_tag', { p_token: TOKEN });
if (tag?.first_name !== 'Айсұлтан') throw new Error(`get_public_tag returned ${JSON.stringify(tag)}`);
ok(`get_public_tag → ${tag.first_name}, ${tag.age}`);

// 2 — two phones
let BASE = process.env.LIVE_URL;
let server;
if (!BASE) {
  const PORT = 4183;
  BASE = `http://localhost:${PORT}/`;
  if (!process.argv.includes('--no-build')) {
    const b = spawnSync('npx', ['vite', 'build', '--outDir', 'dist-live', '--logLevel', 'warn'], { stdio: 'inherit', env: { ...process.env, ...env } });
    if (b.status) process.exit(b.status);
  }
  server = spawn('npx', ['vite', 'preview', '--outDir', 'dist-live', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
  process.on('exit', () => killTree(server));
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(BASE)).ok) break;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

const browser = await chromium.launch();
const phone = async () => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'ru-RU',
    serviceWorkers: 'block',
    geolocation: { latitude: 42.31955, longitude: 69.59254, accuracy: 12 },
    permissions: ['geolocation'],
  });
  await ctx.addInitScript(() => {
    if (!sessionStorage.getItem('live-init')) {
      sessionStorage.setItem('live-init', '1');
      localStorage.setItem('tabyl:lang', 'ru');
    }
  });
  await ctx.route(/^https:\/\/overpass[^/]*\/api\/interpreter/, (r) => r.abort());
  return ctx.newPage();
};

try {
  const parent = await phone();
  const errors = [];
  parent.on('pageerror', (e) => errors.push(e.message));
  await parent.goto(`${BASE}#/login`);
  await parent.getByTestId('demo-login').click();
  await parent.waitForURL(/#\/app$/, { timeout: 20_000 });
  await parent.getByTestId('child-name').waitFor({ timeout: 15_000 });
  ok('parent (phone B) signed in as demo');

  const finder = await phone();
  await finder.goto(`${BASE}#/t/${TOKEN}`);
  await finder.getByTestId('finder-hello').waitFor({ timeout: 15_000 });
  if (!(await finder.getByTestId('finder-hello').innerText()).includes('Айсұлтан')) throw new Error('finder page has no name');
  ok('finder page opened on the second phone');

  const t0 = Date.now();
  await finder.getByTestId('notify').click();
  await finder.getByRole('button', { name: 'Отправить место' }).click();
  await parent.getByTestId('incoming-alert').waitFor({ timeout: 8_000 });
  ok(`parent got the alert in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

  await parent.getByTestId('incoming-alert').getByRole('button').first().click();
  await parent.waitForURL(/#\/app\/incident\//);
  await parent.getByRole('button', { name: 'Я уже иду' }).click();
  await finder.getByText('Я уже иду').first().waitFor({ timeout: 8_000 });
  ok('parent → finder message arrived');
  await finder.getByPlaceholder('Напишите сообщение').fill('Мы у фонтана');
  await finder.getByRole('button', { name: 'Отправить', exact: true }).click();
  await parent.getByText('Мы у фонтана').first().waitFor({ timeout: 8_000 });
  ok('finder → parent message arrived');

  // lost mode from home
  await parent.goto(`${BASE}#/app`);
  const hold = parent.getByRole('button', { name: /Ребёнок пропал/ }).first();
  await hold.scrollIntoViewIfNeeded();
  const bb = await hold.boundingBox();
  await parent.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await parent.mouse.down();
  await parent.waitForTimeout(1300);
  await parent.mouse.up();
  await parent.getByTestId('confirm-lost').click();
  await parent.waitForURL(/#\/app\/incident\//, { timeout: 15_000 });
  await parent.getByRole('button', { name: 'Моё местоположение' }).click().catch(() => undefined);
  await parent.getByTestId('lost-continue').click();
  await parent.getByTestId('lost-title').waitFor({ timeout: 15_000 });
  ok('«Ребёнок пропал!» started');

  await parent.getByTestId('found').first().click();
  await parent.getByTestId('confirm-found').click();
  await parent.getByTestId('found-summary').waitFor({ timeout: 15_000 });
  ok('«Найден» closed the incident');
  if (errors.length) console.log('  page errors:', errors);
} finally {
  await browser.close();
  await rpc('reset_demo');
  ok('reset_demo()');
  if (server) killTree(server);
}
console.log('Live check passed.');
process.exit(0);
