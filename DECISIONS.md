# DECISIONS

Every assumption made while building Tabyl, so the team can review or reverse it.

## Stack & build

- **Versions.** Installed the current major versions available in December 2026 (Vite 8, TypeScript 6, Tailwind 4,
  framer-motion 15, react-router-dom 6, react-leaflet 4). React stays on 18 as the spec requires, which is why
  react-leaflet is pinned to v4 (v5 needs React 19).
- **Tailwind v4** with `@theme inline` mapping every utility colour to the CSS variables of section 4. Dark mode is a
  `.dark` class on `<html>` (saved choice → otherwise `prefers-color-scheme`).
- **`base: './'`** in Vite: all asset URLs are relative, so the same `dist/` works on GitHub Pages (`/tabyl/`) and on
  Vercel (`/`) with zero changes. HashRouter means no server rewrites.
- **`--on-primary / --on-alarm / --on-safe` tokens.** Text on filled buttons is white in light mode and `#0D1717`
  (the dark `--bg`) in dark mode, because white on the lighter dark-mode `#3FB5B0` / `#FF6B6B` / `#4ADE80` fails WCAG AA.
  No new hues were introduced.
- **Deploy workflow** runs on `main` and on `claude/**` branches so the working branch deploys before merge.

## Data layer (M2)

- **One `Backend` interface, two implementations.** UI code only calls `useBackend()`. Public pages (finder, helper)
  are authorised by unguessable tokens; the parent area by login. LocalBackend mirrors the planned RLS/RPC rules so
  both modes behave the same.
- **`responds_to_name` is `'yes' | 'no' | 'sometimes'`**, not a boolean: the wizard asks "Иә / Жоқ / Кейде" and
  collapsing "Кейде" into yes/no would lose useful information for the finder text.
- **Extra incident columns** (`finder_*`, `finder_contact_at`, `parent_replied_at`, `escalate102`,
  `voice_requested_at`, `lost_at`, `found_at`, `last_seen_at`, `summary`) were added to drive the state machine and
  the History summary.
- **Realtime = ping and refetch.** Every change publishes topic pings (`incident:<id>`, `child:<id>`,
  `tag:<token>`, `helper:<token>`); listeners refetch through the same authorised calls. Local mode uses
  BroadcastChannel (+ `storage` event fallback); Supabase mode uses Realtime broadcast + a 4 s poll as a safety net.
- **Messages are stored language-neutral** where possible (`qr:<key>` quick replies, `sys:<key>|{params}` system
  lines) so the parent and finder each read them in their own language.
- **A helper's "Таптым!" does not close the incident by itself.** It notifies the parent immediately with the
  helper's location; the parent confirms "Табылды". Reason: anyone holding a forwarded helper link could otherwise end
  the search and delete the photo. Finder/helper "found" is still modelled in the state machine for when the parent
  confirms.
- **The finder stops seeing the chat once the incident is closed**, and helper links return `{closed: true}` only.
- **Fixed demo tag token** `Tb7kQ2xV9pLw4rTz8bNc3a` (random, not derived from any name) so a QR printed for the jury
  keeps working after "Reset demo". Real tags use 22-char random base62 tokens.
- **Demo password** is `tabyl-demo-2026` (shown in the demo panel); it must be ≥ 8 chars like any password.
- **Demo notes for the finder are bilingual** (kk + ru on two lines) because a parent types one free-text note.
- **Section 9 was cut off in the PDF** after `future`. The partially visible last line looked like a `pilot` entry
  mentioning "30"; it was reconstructed as `pilot: { kk: 'Шымкентте 30 отбасымен пилот', … }`. Please confirm.

## Demo location (Overpass, 7 Dec 2026)

- Queried the Overpass API (mirror overpass.kumi.systems, OSM base 2026-07) for water around central Shymkent.
- **Default last-seen point:** «Технологический» bus stop on Тәуке хан даңғылы, **42.31955, 69.59254** — a public
  spot ~350 m from the **Қызғалдақ субұрқағы (Tulip fountain, OSM way 113660325)** at Тәуке хан / Республика
  avenues by Auezov University, and ~300 m from the fountains by ЦУМ. The Қошқар-ата river/canal is ~800 m south.
- Finder demo position: by the Tulip fountain (42.32042, 69.58925). Simulated parent position for the "350 м"
  distance: 42.32292, 69.59178. Map fallback centre: 42.3417, 69.5901 (from the brief).

## M5 — Lost mode and helper page

- **Water data.** At runtime the app tries live Overpass (two CORS-friendly mirrors), then a localStorage cache (24 h), then the committed `src/data/shymkent-water.geojson`.
  - The committed file was generated on 2026-12-07 from Overpass responses whose OSM base timestamp is **2026-07-28T02:16:18Z**.
  - It covers 36 features: fountains, pools, `natural=water` and `waterway=*` within ~3.2 km of central Shymkent.
  - Regenerate with `npm run water`; `node scripts/fetch-water.mjs --seed raw.json` rebuilds from saved responses.
- **Water ranking.** "Бірінші тексеру" goes to the nearest vertex within 2.3 km. Duplicate segments (one canal split into many ways) are merged within 250 m.
- **Sector order for helpers.** Sectors that contain water come first, nearest water first; the rest follow clockwise from north. The 6 sectors divide the 0.9 km ring.
- **"Қосымша тексеру".** Derived from the child's attraction chips: cars → roads and parking, elevators → malls, lights → shop windows, animals.
  - Shown as a checklist hint rather than map overlays, which avoids a second Overpass query during an emergency.
- **The quick form is optional** ("Кейін толтыру"). With no point set, the rings centre on the parent's position, or on the city centre if that is unknown.
- **Time in Lost mode.** The elapsed timer and the 5/15/30-minute prompts follow the demo speed (×1/×10/×60), like the finder countdown.
- **Helper "Таптым!".** It posts a system line plus the helper's location, but does not close the incident. Only the parent closes it with "Табылды", which then runs the cleanup.
  - In the demo (simulated positions) the helper's location is a point inside their own sector.
- **Colour.** "Таптым!" uses the primary colour, not green: the brief reserves green for "Қауіпсіз" and "Табылды" only.

## M7 — Public pages

- **"No diagnosis anywhere".** Nothing about the child (profile, finder, helper, 102 card, setup) ever names a diagnosis, and none of those screens asks for one.
  - The research numbers in `evidence.ts` are seeded verbatim from the brief and describe studied populations (e.g. "аутизмі бар балалардың шамамен жартысы…"). They appear only on the Landing stats and About/Evidence, attributed to their sources.
  - If the team wants zero mentions in the public UI, drop `wandering` from `landingStats()` and edit the labels in `evidence.ts`.
- **"тексерілуде" badges** show only in a dev build or while the presenter's demo panel is open, never to the public.
- **Survey results** are hidden while `evidence.survey.status === 'pending'`. The form link is always shown at the bottom of About.
- **Privacy page.** It renders a literal finder preview from the same i18n strings and demo child as the real `/t/` page, so it cannot drift from what finders see.
- **Onboarding** leads to registration. "Демо режимін ашу" on the landing page skips both onboarding and login.

## M8 — Demo / presenter mode

- **Every scenario step is idempotent and works on its own, in any order, with no typing.**
  - Step 5 ("no reply for 3 minutes") starts a fresh contact: step 4 already recorded a parent reply, and a reply stops the countdown by design. It escalates immediately so the 102 script shows without waiting.
  - Steps 6–7 fill the Lost form with the demo data and invite helpers in water-first sector order.
- **Steps go through the `Backend` interface**, with the same calls the UI makes. The scenario therefore works unchanged on SupabaseBackend.
- **Cross-tab handoff.** When the panel creates the finder's incident, it writes `tabyl:demo-finder:<token>` to localStorage. An open finder tab picks this up through the `storage` event and switches to the chat. This applies only to the demo tag.
- **Visibility.**
  - Toggle with the bottom-left button or the D key (also the Cyrillic В key, same physical key).
  - On the public `/t/` and `/h/` pages the panel is hidden unless `?demo=1` is set. There it never opens by itself, because the open/closed setting is shared across tabs; it opens only when toggled in that tab or when the panel navigated there.
- **Big QR** encodes the real finder URL of the demo tag at the current origin. Printed from the live site, it keeps working after "Reset demo" because the demo token is fixed.

## M9 — Supabase backend

- **Same interface, same rules.** `SupabaseBackend` implements `Backend` method for method. The state machine, cleanup and sector assignment are re-implemented in SQL functions that mirror `LocalBackend`, so the UI and the demo scenario are unchanged.
- **Writes only through functions.**
  - Tables have RLS, and `anon` has no table privileges.
  - Parents get `select` on their own rows. Every write is a `SECURITY DEFINER` function that checks `auth.uid()` ownership or a public token.
  - Errors are raised as plain words (`not_found`, `invalid_state`, `forbidden`) and mapped to `BackendError` codes.
- **One child per parent** (`children.parent_id` unique), as in the Local backend and the UI.
- **Partial unique indexes** enforce one active tag per child and one open incident per child.
- **Realtime** uses Supabase broadcast-from-database (`realtime.send`) as a "ping".
  - Clients refetch through the same `useLive` hook. Polling every 4 s stays as the fallback.
  - Channels are public, but their names contain unguessable tokens or UUIDs, and a ping carries no data.
- **Storage.** Buckets are URL-readable but not listable. Paths (`<child|incident uuid>/<uuid>`) are revealed only by token-gated functions.
  - **Why not private buckets with signed URLs:** a signed URL needs a `select` policy for the requester, and a `select` policy for anon would also let anon list every object.
  - Supabase blocks deleting storage objects from SQL, so the parent's client deletes them:
    - the old photo after `update_lost`
    - the photo on `mark_found`
    - every file on "delete all data"
  - **Upgrade path:** an Edge Function issuing signed URLs.
- **"Delete all data"** deletes the child and everything under it, plus files, but keeps the login, exactly like Local mode. Removing the account itself is one click in Supabase Auth.
- **Finder escalation** is accepted by the server only after ~3 minutes of no reply, so a finder cannot flag 102 early.
  - The finder's own 102 card still appears from its local countdown, which the demo speed accelerates.
  - The demo step 5 uses the parent's forced `escalate`.
- **Demo account.** The schema creates `demo@tabyl.kz` directly in `auth.users`, with a fallback to the dashboard if the Auth version rejects that. `reset_demo()` finds the account by e-mail and restores the fictional family with the fixed demo tag token.
- **Timestamps** from Postgres (`+00:00`, microseconds) are normalised to the same ISO strings LocalBackend writes, so sorting and formatting behave identically.

## M10 — Polish and tests

- **E2E.** "Two browser contexts" in the brief means two pages of one context. Local mode syncs through localStorage and BroadcastChannel, which do not cross contexts; on a real pitch these are two windows of one browser.
- **Layout.**
  - No horizontal overflow on any route at 360 px, in either language.
  - The finder pages also hold at 200% zoom (195 px).
  - At that extreme, a few parent pages still scroll sideways by a few pixels.
- **Lighthouse (mobile, gzip, local).**

  | Category | Score |
  |---|---|
  | Accessibility | 100 |
  | Best Practices | 100 |
  | Performance | 80–86 (target 90 not reached) |

  - What was done: Leaflet is split out of the initial load.
  - Main remaining cost: React + framer-motion on the critical path. A static first-paint shell or `LazyMotion` would be the next step.

## Pitch prep (Dec 2026) — Part 1: Supabase live

- **Project.** The access token may not list organizations or create projects (`Forbidden`), so the existing empty project `jsfwycvnwoysvaroxyzt` (ap-northeast-1, created the same day) is used instead of a new `tabyl` in eu-central-1. Moving region later means re-running `supabase/schema.sql` on a new project and changing `.env.production`.
- **Keys.** `.env.production` commits only the project URL and the legacy **anon** JWT (public by design; RLS + token-gated functions protect the data). The DB password, access token and service/secret keys are never in the repo.
- **Demo account** comes from the schema's DO block (no service key needed); `reset_demo()` reseeds it.
- **Auth.** `site_url` = https://tabyl-ten.vercel.app, redirect allow-list includes it and the GitHub Pages URL; e-mail auto-confirm is on so demo sign-up works instantly.
- **Local mode stays for tests.** Process env beats `.env.production` in Vite, so Playwright, `npm run screens` (builds its own `dist-screens`) and CI E2E pass empty `VITE_SUPABASE_*`.
- **Mode badge.** The presenter panel shows "Live (Supabase)" on green or "Local — другой телефон не увидит" on amber, as asked by the team (the one English word is deliberate: it is a presenter-only label).
- **Tools.** `npm run db:sql -- supabase/schema.sql` re-runs SQL on the live project; `npm run live:check` runs the two-phone check against it (RPC + parent/finder/chat/lost/found + `reset_demo()`).

## Pitch prep — Part 2: fixes from real phones

- **Presenter button** is hidden by default everywhere. It appears after `?demo=1` (before or inside the hash), the landing's «Демо режимін ашу», or the D key; the choice lives in `sessionStorage` (`tabyl:presenter`), so it is per tab and gone when the tab closes. On `#/t/…` and `#/h/…` it needs `?demo=1`. When shown it sits bottom-right, 44 px, 60 % opacity, above the bottom nav / sticky bars and the safe area. The panel itself now opens on the right too.
- **"›" side tab over the logo**: no such element exists in the app's DOM (checked on the deployed page). It is most likely the Vercel Toolbar, which Vercel shows only to signed-in project members; turn it off in Vercel → Project → Settings → General → Vercel Toolbar if it bothers the presenter.
- **Parent's note per language.** `notes_for_finder` → `notes_for_finder_kk` + `notes_for_finder_ru` (schema migration keeps an old note as the Kazakh one; LocalBackend migrates saved data the same way). The finder and profile show the reader's language and fall back to the other one. The wizard has two fields; the Russian one is optional.
- **102 place.** OSM Nominatim reverse geocoding, one request per point and language, 3 s timeout, cached in localStorage; no e-mail or custom header is sent (a browser cannot set User-Agent; the Referer identifies the app, as Nominatim's policy allows for web apps). Order: geocoded street/landmark → finder's typed landmark → coordinates. Coordinates are rounded half-up to 4 decimals (~10 m).
- **Chips.** "Анасының дауысы" removed (the old key still renders as "Ата-ана дауысы" for saved profiles). In Kazakh "Жарық" was both a fear and an attraction: now «Қатты жарық» / «Шамдар».
- **Photo consent.** The photo button is disabled until the legal-representative consent box is ticked; without consent nothing new is uploaded. The demo family (fictional) has no file input at all: it gets a canvas-drawn illustration (same shapes as ChildAvatar, no face, no words) that still goes through the real upload → delete-on-found path.

## Pitch prep — Part 3: survey, evidence, pilot

- **Survey shares** are stored as `{ x, of }` and always rendered as "X из Y" (ru) / "X / Y" (kk — avoids Kazakh case endings that change with the number). Base: 19 for Q2, 18 for Q3–Q6 (one parent stopped after Q2); the 5 other respondents count only in the total.
- **Q4 chart** = only Q4 (what the finder should know), labels in evidence.ts, numbers shown as text next to each bar; the bar is decorative (`aria-hidden`).
- **Research labels** say "людей с РАС / АСБ бар адамдар" for Koester's data (all ages). The map legend text now lives in `evidence.mapRings`, so no research term or number is in the i18n files (the i18n test still bans "аутизм/РАС/АСБ" there).
- **Pilot**: the «Асыл Мирас» line replaces the reconstructed "30 families" line; no family count anywhere.
- **Calm screen** order: child-specific calms/fears → do/don't → voice → cards. The finder's three main buttons are unchanged.
- **Tags**: every design except the new neutral one has three offline cues under the QR (icon + kk + ru; the round sticker shows kk only for space). The neutral design is deliberately only QR + pin + «Сканерлеңіз / Отсканируйте», for families who want nothing else on the clothes. The label grew to 5×3.8 cm to fit the cues.
- **Backup code (done, ~35 min)**: `tags.short_code`, 6 symbols from a 32-letter alphabet without 0/O/1/I (≈1 billion combinations), unique, regenerated on "new QR". `tag_by_code()` (anon) returns only the token of an active tag; the landing's «Ввести код» opens the finder page. The demo tag's code is fixed: `Q7K2XA`. Not rate-limited yet — acceptable for the pilot because the finder page shows only a first name and age; add a per-IP limit (Edge Function) before a wider launch.
- **Pitch script**: the proof block is generated by `npm run evidence:md` between markers, so the numbers in the docs still come from evidence.ts.

## Pitch prep — Part 4: visual polish

- **Landing**: hero heading clamp(30–40 px), line-height 1.1; illustration max 38vh on phones; on 375×667 the title, subtitle and «Демо режимін ашу» fit the first screen in both languages (the survey line moved just under the button to make that true in Russian). The hero grid column is `minmax(0,1fr)`, so the code field can no longer widen the page.
- **"First 60 minutes"**: mint card in light mode, dark surface card in dark mode, three stacked tiles; long values ("0,4 / 0,9 / 2,3 / 8,0 км") get a smaller size and never wrap.
- **ChildAvatar** redrawn as an illustration (jacket, collar tag, backpack strap, hair) — still no face and no words.
- **Finder home**: illustration ≤140 px (and ≤15dvh), so «Отбасына хабарлау» is fully visible on 375×667; the 102 button keeps its place in the list but is `sticky` to the bottom edge.
- **Dark mode**: the hold button uses the brand red #DC3C3D with white text instead of the bright dark-theme red. axe (color-contrast, labels, names) passes on every route in light and dark, kk and ru, after: 102 texts ≥19 px bold, a tinted "Қауіпсіз" chip in light mode (white on green was 3.5:1), inactive segment labels at 80 % ink.
- **Presenter toggle** steps aside (fades out, not clickable) whenever text, a field or a button is under it, and presenter mode adds a 140 px free strip at the bottom of every page, so it always has a clear spot when scrolled to the end.
- **Sweep**: every route at 375×667 and 390×844, light/dark, kk/ru: no horizontal overflow, no clipped or off-screen text. `docs/screens` regenerated.
