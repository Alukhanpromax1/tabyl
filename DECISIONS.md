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
