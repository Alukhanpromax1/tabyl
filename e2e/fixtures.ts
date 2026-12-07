import { expect, type BrowserContext, type Page } from '@playwright/test';

export const DEMO_TOKEN = 'Tb7kQ2xV9pLw4rTz8bNc3a';
export const FINDER_PATH = `#/t/${DEMO_TOKEN}`;
export const LAST_SEEN = { latitude: 42.31955, longitude: 69.59254, accuracy: 12 };

/** A fountain ~180 m from the demo last-seen point, returned by every Overpass mirror. */
export const MOCK_FOUNTAIN = { lat: 42.3209, lng: 69.5938, name: 'Тест субұрқағы' };

export async function mockOverpass(ctx: BrowserContext) {
  // only the API mirrors — not the app's own overpass-*.js chunk
  await ctx.route(/^https:\/\/overpass[^/]*\/api\/interpreter/, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
      body: JSON.stringify({
        version: 0.6,
        elements: [{ type: 'node', id: 1, lat: MOCK_FOUNTAIN.lat, lon: MOCK_FOUNTAIN.lng, tags: { amenity: 'fountain', name: MOCK_FOUNTAIN.name } }],
      }),
    }),
  );
}

/** Demo settings shared by every page of the context (speed ×1/×10/×60). */
export async function demoSpeed(ctx: BrowserContext, speed: 1 | 10 | 60) {
  await ctx.addInitScript((s) => {
    const raw = localStorage.getItem('tabyl:demo-settings');
    const cur = raw ? JSON.parse(raw) : {};
    localStorage.setItem('tabyl:demo-settings', JSON.stringify({ ...cur, speed: s, simulateParent: true }));
  }, speed);
}

/** Demo login from the login screen → parent home. */
export async function demoLogin(page: Page) {
  await page.goto('#/login');
  await page.getByTestId('demo-login').click();
  await page.waitForURL(/#\/app$/);
  await expect(page.getByTestId('child-name')).toBeVisible();
}

/** Press and hold "Жоғалды!" for the required second, then confirm. */
export async function startLost(page: Page) {
  const hold = page.getByRole('button', { name: /Жоғалды/ }).first();
  await hold.scrollIntoViewIfNeeded();
  const bb = (await hold.boundingBox())!;
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
  await page.getByTestId('confirm-lost').click();
  await page.waitForURL(/#\/app\/incident\//);
}

/** Quick form: my location, 10 minutes ago, one clothing item, optional photo. */
export async function fillLostForm(page: Page, opts: { photo?: boolean } = {}) {
  await page.getByRole('button', { name: 'Менің орным' }).click();
  await page.getByRole('radio', { name: '10 мин бұрын' }).click();
  await page.getByRole('button', { name: 'Көк', exact: true }).click();
  await page.getByRole('button', { name: '+ күртеше' }).click();
  if (opts.photo) {
    // a tiny valid JPEG-compatible PNG is enough: the app re-encodes it
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGNgYGD4z8DAwMAAAA0IAQHnqjvNAAAAAElFTkSuQmCC',
      'base64',
    );
    await page.locator('input[type=file]').setInputFiles({ name: 'today.png', mimeType: 'image/png', buffer: png });
    await expect(page.locator('img[src^="blob:"]').first()).toBeVisible();
  }
  await page.getByTestId('lost-continue').click();
  await expect(page.getByTestId('lost-title')).toBeVisible();
}

/** Read the Local backend database (what is actually stored). */
export async function readDb(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('tabyl:db:v1') ?? '{}'));
}
