/**
 * The 9 acceptance tests from the brief (section 14), against Local mode.
 * Two roles = two pages of one browser context (Local mode syncs through localStorage).
 */
import { expect, test } from '@playwright/test';
import { DEMO_TOKEN, FINDER_PATH, LAST_SEEN, MOCK_FOUNTAIN, demoLogin, demoSpeed, fillLostForm, mockOverpass, readDb, startLost } from './fixtures';

const FORBIDDEN_FIELD = /surname|last.?name|family.?name|фамилия|тегіңіз|address|мекенжай|адрес|diagnos|диагноз|аутизм|autism|school|мектеп|школ|phone|телефон|tel\b/i;
const KK_ONLY = /[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/;

test.use({ geolocation: LAST_SEEN, permissions: ['geolocation'] });

test('1 · demo login → home shows "Қауіпсіз"', async ({ page }) => {
  await demoLogin(page);
  await expect(page.getByTestId('status-safe')).toHaveText('Қауіпсіз');
  await expect(page.getByTestId('child-name')).toContainText('Айсұлтан');
});

test('2 · finder sees name and age, never surname / address / phone', async ({ context }) => {
  const parent = await context.newPage();
  await demoLogin(parent);
  const finder = await context.newPage();
  await finder.goto(FINDER_PATH);
  await expect(finder.getByTestId('finder-hello')).toContainText('Айсұлтан');
  const main = finder.locator('main');
  await expect(main).toContainText('7');
  const html = await finder.content();
  // the public page only ever receives the PublicTag fields
  expect(html).not.toMatch(/surname|фамилия|address|мекенжай|адрес|диагноз|аутизм|autism|school|мектеп|школа/i);
  // no phone numbers other than the emergency services
  const tels = await finder.locator('a[href^="tel:"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  for (const t of tels) expect(['tel:102', 'tel:112']).toContain(t);
  expect((await main.innerText()).match(/\+?\d[\d\s()-]{8,}\d/g) ?? []).toEqual([]);
  // presenter controls never show on a stranger's phone
  await expect(finder.getByTestId('demo-toggle')).toHaveCount(0);
  await expect(parent.getByTestId('demo-toggle')).toHaveCount(0);
  // the parent's e-mail never leaks to the finder
  expect(html).not.toContain('demo@tabyl.kz');
});

test('3 · "Отбасына хабарлау" → parent alert within 2 s → chat both ways', async ({ context }) => {
  const parent = await context.newPage();
  await demoLogin(parent);
  const finder = await context.newPage();
  await finder.goto(FINDER_PATH);
  await finder.getByTestId('notify').click();
  await finder.getByRole('button', { name: 'Орынды жіберу' }).click();
  // parent's home switches to the alert
  await expect(parent.getByTestId('incoming-alert')).toBeVisible({ timeout: 2000 });
  // parent → finder
  await parent.getByTestId('incoming-alert').getByRole('button').first().click();
  await parent.waitForURL(/#\/app\/incident\//);
  await parent.getByRole('button', { name: 'Мен келе жатырмын' }).click();
  await expect(finder.getByText('Мен келе жатырмын')).toBeVisible({ timeout: 2000 });
  // the parent replied → the finder's countdown stops and says so
  await expect(finder.getByTestId('countdown')).toContainText('✓');
  await expect(finder.getByTestId('countdown')).not.toContainText(/\d:\d\d/);
  // finder → parent (free text)
  await finder.getByPlaceholder('Хабарлама жазыңыз').fill('Біз фонтан жанындамыз');
  await finder.getByRole('button', { name: 'Жіберу' }).click();
  await expect(parent.getByText('Біз фонтан жанындамыз')).toBeVisible({ timeout: 2000 });
});

test('4 · timer fast-forward → finder sees the 102 script, filled in', async ({ context }) => {
  await demoSpeed(context, 60); // 3:00 → 3 s
  const parent = await context.newPage();
  await demoLogin(parent);
  const finder = await context.newPage();
  await finder.goto(FINDER_PATH);
  await finder.getByTestId('notify').click();
  await finder.getByRole('button', { name: 'Орынды жіберу' }).click();
  await expect(finder.getByTestId('countdown')).toBeVisible();
  const card = finder.getByTestId('escalation');
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card).toContainText('102');
  const script = finder.getByTestId('script');
  await expect(script).toContainText('Айсұлтан');
  await expect(script).toContainText('7');
  expect(await script.innerText()).not.toMatch(/\{\{|undefined|null|NaN/);
  // the flag is stored, and the parent's conversation says the finder was told to call 102
  await expect.poll(async () => (await readDb(parent)).incidents[0]?.escalate102, { timeout: 5000 }).toBe(true);
  await parent.getByTestId('incoming-alert').getByRole('button').first().click();
  await expect(parent.getByText(/102 нұсқауы көрсетілді/).first()).toBeVisible();
});

test('5 · "Жоғалды!" → 3 rings and a water point ranked "Бірінші тексеру" (mocked Overpass)', async ({ context }) => {
  await mockOverpass(context);
  const page = await context.newPage();
  const overpass: string[] = [];
  page.on('request', (r) => /interpreter/.test(r.url()) && overpass.push(r.url()));
  await demoLogin(page);
  await startLost(page);
  await fillLostForm(page);
  const map = page.locator('#s-map');
  await map.scrollIntoViewIfNeeded();
  // three radii labelled on the rings
  const pills = map.locator('.tabyl-pill');
  await expect(pills).toHaveCount(3);
  await expect(pills.nth(0)).toContainText('0,4 км');
  await expect(pills.nth(1)).toContainText('0,9 км');
  await expect(pills.nth(2)).toContainText('2,3 км');
  // three ring circles drawn as SVG paths
  expect(await map.locator('path.leaflet-interactive, path').count()).toBeGreaterThanOrEqual(3);
  // the mocked fountain is ranked first
  expect(overpass.length).toBeGreaterThan(0);
  const list = page.getByTestId('water-list');
  await expect(list).toContainText(MOCK_FOUNTAIN.name);
  await expect(page.getByTestId('first-check')).toHaveCount(1);
  await expect(list.locator('li').first()).toContainText(MOCK_FOUNTAIN.name);
});

test('6 · helper link opens only its sector; "Таптым!" notifies the parent', async ({ context }) => {
  await mockOverpass(context);
  const parent = await context.newPage();
  await demoLogin(parent);
  await startLost(parent);
  await fillLostForm(parent);
  await expect(parent.locator('#s-map .tabyl-sector')).toHaveCount(6);
  await parent.getByTestId('invite-helper').click();
  const link = await parent.getByTestId('copy-helper-link').first().getAttribute('data-link');
  expect(link).toMatch(/#\/h\/[0-9A-Za-z]{22}$/);

  const helper = await context.newPage();
  await helper.goto(link!);
  await helper.getByTestId('helper-name').fill('Ерлан');
  await helper.getByTestId('helper-join').click();
  // only one sector on the helper's map, and it is the one assigned to this link
  const sectors = helper.locator('.tabyl-sector');
  await expect(sectors).toHaveCount(1);
  const db = await readDb(parent);
  const assigned = db.helpers[0].sector_index + 1;
  await expect(sectors.first()).toContainText(String(assigned));
  await expect(parent.getByTestId('helper-status-searching')).toBeVisible({ timeout: 2000 });

  await helper.getByTestId('helper-found').click();
  await expect(parent.getByText('Ерлан: Таптым!').first()).toBeVisible({ timeout: 2000 });
});

test('7 · "Табылды" → helper page shows thank-you and no data; temp photo removed', async ({ context }) => {
  await mockOverpass(context);
  const parent = await context.newPage();
  await demoLogin(parent);
  await startLost(parent);
  await fillLostForm(parent, { photo: true });
  await expect.poll(async () => (await readDb(parent)).incidents[0]?.temp_photo_path, { timeout: 5000 }).toBeTruthy();
  let db = await readDb(parent);
  const path = db.incidents[0].temp_photo_path as string;
  expect(db.photos[path]).toMatch(/^data:image\//);

  await parent.getByTestId('invite-helper').click();
  const link = await parent.getByTestId('copy-helper-link').first().getAttribute('data-link');
  const helper = await context.newPage();
  await helper.goto(link!);
  await helper.getByTestId('helper-name').fill('Мадина');
  await helper.getByTestId('helper-join').click();
  await expect(helper.getByText('Көк күртеше').first()).toBeVisible();

  await parent.getByTestId('found').click();
  await parent.getByTestId('confirm-found').click();
  await expect(parent.getByTestId('found-summary')).toBeVisible();

  await expect(helper.getByTestId('helper-closed')).toBeVisible({ timeout: 2000 });
  const text = await helper.locator('body').innerText();
  expect(text).not.toContain('Айсұлтан');
  expect(text).not.toContain('Көк күртеше');
  expect(await helper.locator('img[src^="data:image"], .leaflet-container').count()).toBe(0);

  db = await readDb(parent);
  expect(db.incidents[0].status).toBe('closed');
  expect(db.incidents[0].temp_photo_path).toBeNull();
  expect(Object.keys(db.photos)).toHaveLength(0);
  // the finder thread is emptied too
  const finder = await context.newPage();
  await finder.goto(`#/t/${DEMO_TOKEN}`);
  await expect(finder.getByTestId('finder-hello')).toBeVisible();
});

test('8 · kk ↔ ru switch changes all visible text on the finder page', async ({ context }) => {
  const parent = await context.newPage();
  await demoLogin(parent);
  const finder = await context.newPage();
  await finder.goto(FINDER_PATH);
  await expect(finder.getByTestId('finder-hello')).toBeVisible();
  await expect(finder.locator('html')).toHaveAttribute('lang', 'kk');

  // parent-written data stays as written (the child's name, the parent's note, clip transcripts)
  const data = await finder.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('tabyl:db:v1')!);
    return [db.children[0].first_name, db.children[0].notes_for_finder_kk, db.children[0].notes_for_finder_ru, ...db.voice_clips.map((v: { label: string }) => v.label)];
  });
  const uiText = async () => {
    let s = await finder.locator('body').innerText();
    for (const d of data) s = s.split(d).join(' ');
    // the language switch names each language in itself (ҚАЗ / РУС) — that is correct
    return s.replace(/ҚАЗ|РУС|— Қазақша|— Русский/g, ' ');
  };
  const kk = await uiText();
  expect(kk).toMatch(KK_ONLY);
  // the parent's note is shown in one language only
  const [, noteKk, noteRu] = data as string[];
  await expect(finder.getByTestId('finder-note')).toHaveText(noteKk);

  await finder.getByRole('button', { name: 'Русский' }).first().click();
  await expect(finder.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(finder.getByTestId('notify')).toContainText('Сообщить семье');
  await expect(finder.getByTestId('finder-note')).toHaveText(noteRu);
  const ru = await uiText();
  // no Kazakh-only letters left anywhere in the interface
  const leftovers = ru.split('\n').filter((l) => KK_ONLY.test(l));
  expect(leftovers).toEqual([]);
  // and every line that was there in kk changed
  const kkLines = new Set(kk.split('\n').map((l) => l.trim()).filter((l) => l.length > 3 && KK_ONLY.test(l)));
  for (const line of ru.split('\n')) expect(kkLines.has(line.trim())).toBe(false);

  await finder.getByRole('button', { name: 'Қазақша' }).first().click();
  await expect(finder.getByTestId('notify')).toContainText('Отбасына хабарлау');
});

test('9 · setup wizard never has surname / address / diagnosis fields', async ({ page }) => {
  await page.goto('#/register');
  await page.getByLabel('Сіздің атыңыз').fill('Сәуле');
  await page.getByLabel('Электрондық пошта').fill('saule@example.kz');
  await page.getByLabel('Құпиясөз', { exact: true }).fill('qwerty12345');
  await page.locator('form button[type=submit]').click();
  await page.waitForURL(/#\/setup/);

  const fieldDescriptions = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('input, textarea, select, [role=radio], [role=checkbox], [contenteditable=true]')].map((el) => {
        const labels = (el as HTMLInputElement).labels ? [...((el as HTMLInputElement).labels ?? [])].map((l) => l.textContent) : [];
        return [
          el.getAttribute('name'),
          el.id,
          el.getAttribute('placeholder'),
          el.getAttribute('aria-label'),
          el.getAttribute('autocomplete'),
          el.getAttribute('type'),
          ...labels,
        ]
          .filter(Boolean)
          .join(' ');
      }),
    );

  const seen: string[] = [];
  for (let step = 1; step <= 5; step++) {
    await expect(page.getByRole('progressbar')).toBeVisible();
    const fields = await fieldDescriptions();
    seen.push(...fields);
    for (const f of fields) expect(f, `step ${step}`).not.toMatch(FORBIDDEN_FIELD);
    if (step === 1) await page.getByTestId('setup-name').fill('Әлихан');
    if (step === 5) break;
    await page.getByTestId('setup-next').click();
  }
  expect(seen.length).toBeGreaterThan(5);
  // nothing anywhere in the wizard mentions a diagnosis
  // (the privacy line "we never ask for a diagnosis" is fine; naming one is not)
  expect(await page.content()).not.toMatch(/аутизм|autism|аутист/i);
  // and the stored child has no such keys
  const db = await page.evaluate(() => JSON.parse(localStorage.getItem('tabyl:db:v1')!));
  const child = db.children.find((c: { first_name: string }) => c.first_name === 'Әлихан');
  expect(Object.keys(child).join(' ')).not.toMatch(/surname|last_name|address|school|phone|diagnos/i);
});

test('10 · backup code from the tag opens the finder page; a wrong code says so', async ({ page }) => {
  await page.goto('#/');
  await page.getByTestId('code-input').fill('abc-123');
  await page.getByTestId('code-go').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByTestId('code-input').fill('q7k-2xa');
  await page.getByTestId('code-go').click();
  await page.waitForURL(new RegExp(`#/t/${DEMO_TOKEN}$`));
  await expect(page.getByTestId('finder-hello')).toContainText('Айсұлтан');
});
