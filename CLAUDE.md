# Tabyl — project rules

- **No diagnosis anywhere.** Never show or ask for "autism"/"аутизм" or any diagnosis about the child. The research labels in `src/data/evidence.ts` are the only place it appears; see DECISIONS M7.
- **No personal data:**
  - no surname, address, school, phone number or permanent photo on any screen or in storage;
  - no real children's data or real people's names;
  - no phone numbers except 102 and 112.
- **All statistics come from `src/data/evidence.ts`.** Never hard-code a number in the UI or the docs.
- **Language.** Kazakh is the default and Russian is second; there is no English in the UI. Add every key to both `src/i18n/kk.json` and `ru.json`.
- **Colour.** Use the core palette only. Red means alarm and green means safe/found; neither is ever decorative.
- **Images:**
  - no words inside images;
  - no fake or placeholder QR codes;
  - no photos or AI-generated raster images.
- **No AI features.** No Telegram bot, chatbot or "AI".
- **UI reaches data only through `useBackend()`** (the `Backend` interface). Keep LocalBackend and `supabase/schema.sql` semantically identical. `src/lib/backend/supabase.test.ts` checks the RPC contract.
- **Demo length.** The demo must stay under 3 minutes; every presenter-panel step works on its own.
- **Before committing,** run:
  ```
  npm run lint && npm test && npm run test:e2e && npm run build
  ```
- **Record assumptions** in DECISIONS.md.
