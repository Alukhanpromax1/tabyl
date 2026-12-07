# Tabyl · Табыл

**Сөйлемейтін бала адасқанда — алғашқы 60 минутқа арналған QR-жүйе.**
*A QR-based system for the first 60 minutes after a non-speaking child gets lost.* Qoldau Hackathon, Shymkent.

**Live demo:** https://tabyl-ten.vercel.app (Live mode: Supabase) · mirror: https://alukhanpromax1.github.io/tabyl/
- Demo tag: `/#/t/Tb7kQ2xV9pLw4rTz8bNc3a`, backup code `Q7K2XA`.
- Click **«Демо режимін ашу»** on the landing page, then press **D** to open the presenter panel.

<p>
  <img src="docs/screens/04-finder.png" width="200" alt="Finder page">
  <img src="docs/screens/06-parent-alert.png" width="200" alt="Parent alert">
  <img src="docs/screens/07-finder-102.png" width="200" alt="102 script">
  <img src="docs/screens/11-lost-map.png" width="200" alt="Search map">
</p>

---

## Қазақша

**Мәселе.** Сөйлемейтін бала адасса, оны тапқан адам баланың атын да, ата-анасын да білмейді. Ал ата-ана баланың қайда екенін білмейді.

**Шешім.** Баланың киіміне QR-тег тағылады. Кез келген адам телефон камерасымен сканерлейді. Қосымша орнатудың, тіркелудің қажеті жоқ.

**Табушы не көреді:**
- баланың аты мен жасы;
- оны не тыныштандыратыны және неден қорқатыны;
- ата-ананың дауыс жазбасы;
- «Отбасына хабарлау» батырмасы.

**Ата-ана не алады:**
- бірден хабарлама, орын және чат;
- 3 минут жауап болмаса, табушыға 102-ге қоңырау шалу сценарийі көрсетіледі.

**«Жоғалды!» режимі:**
- 0,4 / 0,9 / 2,3 км іздеу сақиналары;
- алдымен тексерілетін су көздері (OSM);
- 6 секторлы көмекшілер;
- 102-ге дайын мәтін.

**Құпиялық.** Тегі, мекенжайы, мектебі, телефон нөмірі, диагнозы, тұрақты фотосы сақталмайды.
- QR-та тек кездейсоқ токен бар.
- «Табылды» басылғанда барлық сілтеме өшеді, уақытша фото жойылады.

**Іске қосу:**
```
npm ci
npm run dev
```
Supabase кілттерінсіз Local режимде толық жұмыс істейді: localStorage + бір браузердегі бірнеше бет. Supabase қосу: [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

**Демо (3 минут):** [docs/pitch-script.md](docs/pitch-script.md).
- Презентер панелі (D пернесі) 1–8 қадамды бір батырмамен көрсетеді.
- Уақыт жылдамдығын ×10 / ×60 етіп қоюға болады.
- Тегтің үлкен QR-ы экранда көрсетіледі.

## English

**What it is.** A mobile-first PWA in Kazakh and Russian.

**How it works:**
1. A parent creates a privacy-safe profile.
2. They print a QR tag.
3. A stranger who finds the child scans it, with no app and no login.

**What each person gets:**
- **Finder:** guidance on how to behave with a non-speaking child, the parent's recorded voice, and a one-tap "notify family".
- **Parent:** an alert, the finder's location and a live chat.
- **Automatic 102 script:** if the parent doesn't reply within 3 minutes, the finder sees a script for calling 102.

**Lost mode:**
- search rings at 0.4 / 0.9 / 2.3 km, from lost-person behaviour data;
- nearby water ranked "check first" (OSM Overpass, with an offline fallback);
- helper links, each limited to one map sector;
- a ready 102 text;
- a one-tap "Found", which revokes every link and deletes the temporary photo.

**Run:**
```
npm ci
npm run dev
```

**Test:**
```
npm test
npm run test:e2e
```
- `npm test` runs 50 unit tests.
- `npm run test:e2e` runs the Playwright acceptance tests (Local mode).

**Build:**
```
npm run build
```

**Screenshots** (builds its own Local-mode copy):
```
npm run screens
```

**Live check** (two browsers against the real Supabase project):
```
npm run live:check
```

**Backends.** Local mode (localStorage + BroadcastChannel) is the default. Supabase mode turns on when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set; see [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

### Architecture

```mermaid
flowchart LR
  QR[QR tag<br/>random token] -->|camera| F[Finder page /t/:token]
  F -->|Backend interface| B{{Backend}}
  P[Parent app /app] --> B
  H[Helper page /h/:link] --> B
  B --> L[LocalBackend<br/>localStorage + BroadcastChannel]
  B --> S[SupabaseBackend<br/>RLS + token-gated SQL functions<br/>Realtime broadcast pings]
  P --> M[Search map<br/>Leaflet + OSM]
  M --> O[Overpass water<br/>+ offline GeoJSON]
```

### Privacy

| Stored | Never stored |
|---|---|
| first name, age, speech, fears/calms/attractions, parent note, voice clips | surname, address, school, phone number, diagnosis, permanent photo |

- Public pages call only token-gated functions that return the fields that screen needs.
- The pilot uses fictional demo data only. No real children's data is used.

### Roadmap

Pilot with families and volunteers in Shymkent → signed-URL Edge Function for media → NFC tags → integration with city services. Full list in About → Evidence.

### Team

Qoldau Hackathon team, Shymkent. *(Add names here.)*

### Docs

- [DECISIONS.md](DECISIONS.md): every assumption.
- [SUPABASE_SETUP.md](SUPABASE_SETUP.md): Supabase setup.
- [CLAUDE.md](CLAUDE.md): project rules.
- [CREDITS.md](CREDITS.md): licences.
- [docs/pitch-script.md](docs/pitch-script.md): pitch script.
- [docs/evidence-summary.md](docs/evidence-summary.md): research numbers and survey results (`npm run evidence:md`).
- [docs/screens/](docs/screens/): screenshots.
