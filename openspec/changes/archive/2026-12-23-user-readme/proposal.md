# Proposal

## Why

The current `README.md` is developer-only (stack, npm commands, CI releases). It should become a **user-facing presentation** of the app, bilingual (English first, then French, linked from under the `# Inku Kami` title), with screenshots of the main views (Home, Complete view, Stats, Settings) and a clean visual layout that also renders well in Komi Store (markdown tables render as grids there, as in inkappdev/ink-music's README; SVG and PNG render natively).

## What Changes

- `README.md` rewritten as a bilingual user presentation: badges (latest release version, MIT license, Android, translations %), a "how it works" SVG diagram, a short commercial intro, a Get started pointer to the GitHub releases, and one block per view (bold view title → alternating two-column table: screenshot pair light+dark in one cell, short commercial text in the other; image left for Home, right for Complete view, alternating) — in English with English screenshots, then the same in French with French screenshots. A small "Developers" link to `docs/` at the bottom.
- 16 screenshots captured on the Android emulator with the test repo (credentials from .env), stored in `assets/screenshots/{home,pal,stats,settings}-{en,fr}-{light,dark}.png`, language switched via the /settings language picker (no need to change the emulator's system language). Refreshing them later requires asking the user first (documented in `docs/codebase.md`).
- `assets/readme/how-it-works.svg`: hand-made, language-neutral SVG diagram (PAL files ↔ git repo ↔ devices), rendered inline via `<img>`.
- Badges: shields.io dynamic `github/v/release`, `github/license`, static Android badge, and a **dynamic translations badge** fed by `badges/translations.json` (raw.githubusercontent URL) — the JSON is written by `scripts/po-to-ts.mjs` on every `npm run i18n`, reports the per-locale completion percentage as-is (missing keys fall back at runtime; the badge NEVER fails CI — it only reports state), and is committed/pushed by a CI step that adds `[skip ci]` to its commit message so the push triggers no new workflow run (no CI loop).
- Dev-only README content is moved to the most relevant `docs/` pages: run commands (`npm start`, `npm run android`) → `docs/codebase.md` §6; the tag `v*` → CI → APK → GitHub release → Komi Store flow → `docs/archi.md` §6.
- `openspec/specs/i18n/spec.md` exclusion wording adjusted: `docs/` stays 100% English, the root `README.md` is bilingual EN/FR by explicit owner decision.

## Capabilities

### Added Capabilities

- `readme`: the user-facing bilingual README and its assets/badge conventions (delta in `specs/readme/spec.md`).

### Modified Capabilities

- `i18n`: the "docs stay English" exclusion is scoped to `docs/`; the README is bilingual (delta in `specs/i18n/spec.md`).

## Impact

- `README.md` (rewritten), `assets/screenshots/*.png` (16 new: 4 views × 2 languages × light/dark), `assets/readme/how-it-works.svg` (new), `badges/translations.json` (new, generated), `scripts/po-to-ts.mjs` (+ its test) extended to write the JSON, `docs/codebase.md` and `docs/archi.md` (moved content + screenshot refresh note). No app code; `npm test` / lint / typecheck stay green.
