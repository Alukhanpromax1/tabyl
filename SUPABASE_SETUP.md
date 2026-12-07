# Supabase — қосу / setup

Tabyl works fully without a server (**Local mode**: localStorage plus sync between tabs). To work across real phones, connect Supabase (**Live mode**). It takes about 10 minutes and the free plan is enough.

---

## Қазақша

1. **Жоба ашыңыз.** [supabase.com](https://supabase.com) → *New project*.
   - Аймақ ретінде Орталық Азияға ең жақынын таңдаңыз (мысалы, Frankfurt).
   - Дерекқор құпиясөзін сақтап қойыңыз.
2. **Схеманы орнатыңыз.** *SQL Editor* → *New query* бөліміне [`supabase/schema.sql`](supabase/schema.sql) файлын толық қойып, **Run** басыңыз.
   - Файлды қайта іске қосу қауіпсіз (идемпотентті).
   - Ол мыналарды жасайды: 8 кесте мен RLS, токен арқылы тексерілетін функциялар, `voice` және `temp-photos` бакеттері, сондай-ақ демо отбасы.
3. **Демо аккаунтты тексеріңіз.** *Authentication → Users* тізімінде `demo@tabyl.kz` болуы керек.
   - Егер жоқ болса (SQL нәтижесінде «Tabyl demo account not created» хабары шыққан болса), *Add user* басыңыз.
   - Email: `demo@tabyl.kz`, құпиясөз: `tabyl-demo-2026`, **Auto Confirm User** белгіленсін.
   - Содан кейін SQL Editor-да мынаны орындаңыз: `select public.reset_demo();`
4. **Realtime.** Қосымша баптау қажет емес. Функциялар `realtime.send` арқылы ашық broadcast арналарына «ping» жібереді.
   - Арна атауында болжап табу мүмкін емес токен бар.
   - Realtime өшірулі болса да, қосымша әр 4 секунд сайын жаңарады.
5. **Auth баптаулары.** *Authentication → URL Configuration*:
   - *Site URL* өрісіне сайттың мекенжайын жазыңыз, мысалы `https://<user>.github.io/tabyl/`.
   - Сол мекенжайды *Redirect URLs* тізіміне де қосыңыз.
   - Хакатон демосы үшін *Email → Confirm email* өшіруге болады. Онда тіркелу бірден кіргізеді.
6. **Кілттер.** *Project Settings → API* бөлімінен `Project URL` және `anon public` кілтін көшіріңіз.
   - Жергілікті жұмыс үшін `.env.local` файлына жазыңыз:
     ```
     VITE_SUPABASE_URL=https://xxxx.supabase.co
     VITE_SUPABASE_ANON_KEY=eyJ...
     ```
   - GitHub Pages үшін: *Settings → Secrets and variables → Actions* бөліміне осы екі атаумен secret қосыңыз.
7. **Тексеру.** `npm run dev` іске қосыңыз. Профиль → «Режим» жолында **Live (Supabase)** тұруы керек.
   - Демо панельді (D пернесі) ашып, 1–8 қадамдарды өтіңіз.
   - QR-ды екінші телефонмен сканерлеңіз.

**Қауіпсіздік қысқаша.**
- Кестелер anon рөліне жабық.
- Ата-ана тек өз жолдарын көреді (RLS).
- Табушы мен көмекші тек токенмен шақырылатын функциялар арқылы, тек өз экранына керек өрістерді алады.
- Бүгінгі фото «Табылды» басылғанда өшіріледі.

---

## English

1. **Create a project.** [supabase.com](https://supabase.com) → *New project*.
   - Pick the region closest to Central Asia (e.g. Frankfurt).
   - Keep the database password.
2. **Install the schema.** Open *SQL Editor* → *New query*, paste all of [`supabase/schema.sql`](supabase/schema.sql), then **Run**.
   - The file is idempotent, so you can run it again safely.
   - It creates:
     - 8 tables with RLS
     - the token-gated functions
     - the `voice` and `temp-photos` storage buckets
     - the demo family
3. **Check the demo account.** *Authentication → Users* should list `demo@tabyl.kz`.
   - If it is missing (the SQL output says "Tabyl demo account not created"), click *Add user* with email `demo@tabyl.kz`, password `tabyl-demo-2026`, and **Auto Confirm User** ticked.
   - Then run `select public.reset_demo();` in the SQL editor.
4. **Realtime.** Nothing to configure.
   - The functions call `realtime.send` and broadcast a `ping` on public channels named after unguessable tokens/ids.
   - If Realtime is off, the app still polls every 4 s.
5. **Auth settings.** In *Authentication → URL Configuration*:
   - Set *Site URL* to the deployed address, e.g. `https://<user>.github.io/tabyl/`.
   - Add the same address to *Redirect URLs*.
   - For a hackathon demo you may turn off *Email → Confirm email*, so sign-up logs in immediately.
6. **Keys.** Copy the `Project URL` and the `anon public` key from *Project Settings → API*.
   - **Local:** put them in `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - **GitHub Pages:** add two repository secrets with the same names (*Settings → Secrets and variables → Actions*). The workflow passes them to the build.
   - **Vercel:** add them as Environment Variables.
7. **Verify.**
   - Run `npm run dev`. Profile → "Режим" should read **Live (Supabase)**.
   - Open the demo panel (key D) and run steps 1–8.
   - Scan the QR with a second phone.

### Security model

| Who | How they are authorised | What they can reach |
|---|---|---|
| Parent | Supabase Auth session | `select` on their own rows through RLS (`children.parent_id = auth.uid()`); every write goes through a `SECURITY DEFINER` function that checks ownership |
| Finder | the 22-char tag token in the QR | `get_public_tag` returns only first name, age, speech, fears/calms/attractions, the parent's note and voice clips; plus their own thread (no helper messages; empty once closed) |
| Helper | the 22-char link token | their sector, today's clothing, the temporary photo and parent/system messages, only while the search is open |
| anon | nothing | no table at all (`revoke all`), no bucket listing |

- **Flood guards.** At most 30 scans per tag every 10 minutes, and at most 20 messages per minute from a finder or helper.
- **Early escalation.** A finder cannot raise the 102 flag before ~3 minutes have passed.

**Storage trade-off.** Buckets serve files by URL but cannot be listed. Paths are two random UUIDs, and only a token-gated function reveals them.
- Someone who already received a URL keeps it until the file is deleted.
- The temporary photo is deleted by the parent's app on "Табылды". `mark_found` returns its path.
- "Delete all data" removes every voice clip and photo.
- **Upgrade path:** an Edge Function that issues short signed URLs after checking the token.

**Production.** Remove the demo block at the end of `schema.sql` and drop `public.reset_demo()`, which lets anyone reset the demo family.

The schema revokes `EXECUTE` on every function in `public` from `anon`/`authenticated` before granting its own. Use a dedicated project.

### Verified

`schema.sql` was run twice on PostgreSQL 16 against stub `auth`/`storage`/`realtime` schemas, and a scenario script exercised all of the following:
- RLS isolation between two parents
- anon denied on tables and bucket listing
- finder → reply → escalate → lost → photo replace → 3 helpers (water-first sectors) → join/check/found → "Табылды" (summary written, helper page closed, finder thread emptied, old photo path returned)
- tag rotation (old token inactive)
- `reset_demo`
- realtime pings on 10 topics

`src/lib/backend/supabase.test.ts` checks that every RPC the client sends exists in `schema.sql`, with the same parameter names and the right role grants.

**Not verified here:** a live Supabase project (GoTrue, Storage API, Realtime). See the README's "verify manually" list.

## Live project (pitch)

- URL and anon key: `.env.production` (committed, public). Project ref `jsfwycvnwoysvaroxyzt`.
- Re-run the schema after every change: `SUPABASE_ACCESS_TOKEN=… npm run db:sql -- supabase/schema.sql`, then `echo "select public.reset_demo();" | npm run db:sql`.
- Two-phone check against the live project: `npm run live:check`.
- Revoke the personal access token after the hackathon (Account → Access Tokens).
