# Design

## README structure (one file, bilingual)

```markdown
# Inku Kami            <img src="assets/icon.png" align="right" width="72">

[English](#english) · [Français](#français)

![release](https://img.shields.io/github/v/release/kuroidoruido/inku-kami)
![license](https://img.shields.io/github/license/kuroidoruido/inku-kami)
![android](https://img.shields.io/badge/Android-Expo-3DDC84?logo=android)
![translations en](https://img.shields.io/badge/dynamic/json?url=https://raw.githubusercontent.com/kuroidoruido/inku-kami/main/badges/translations.json&query=$.en&label=en)
![translations fr](...query=$.fr&label=fr...)

<a id="english"></a>

## English

Short commercial intro (PAL backed by a synced git repo = your second brain, multi-device),
how-it-works SVG, "Get started" (download the APK from GitHub releases, first launch → pick your repo),
then per view (alternating 2-column table, image cell holding light+dark):

#### Home

![Home EN](assets/screenshots/home-en.png)
2-3 lines of commercial text.

#### Complete view

![PAL EN](assets/screenshots/pal-en.png)
...

#### Stats

...

#### Settings

...

<a id="francais"></a>

## Français

Idem en français, screenshots FR (assets/screenshots/*-fr.png).

---

_Developers: see [docs/](docs/)._
```

- Anchors are explicit (`<a id>`) so the language links are robust (GitHub slugger would strip the cedilla).
- View blocks use ALTERNATING two-column markdown tables (image cell left for Home, right for Complete view, alternating), each image cell holding the light+dark pair side by side at 48% (capped size). Markdown tables render as grids both on GitHub and in Komi Store (verified on inkappdev/ink-music's README, whose table renders correctly there).
- The how-it-works SVG (`assets/readme/how-it-works.svg`) is hand-written, language-neutral (file names + "git repo" + device icons), so ONE file serves both language sections. Komi Store renders SVG natively.

## Screenshots

- Captured on the Android emulator (Expo Go + Metro) connected to the test repo (credentials from .env).
- Language switched with the /settings language picker (persisted in the demo repo's config.json) — no need to change the emulator system language: 4 shots in EN light, night mode on → 4 EN dark, language → FR (dark) → 4 FR dark, night off → 4 FR light.
- Command per shot: `adb exec-out screencap -p > assets/screenshots/<view>-<lang>.png`.
- Files: `assets/screenshots/{home,pal,stats,settings}-{en,fr}-{light,dark}.png`.
- Refresh policy (documented in `docs/codebase.md`): screenshots are indicative, not pixel-perfect; **ask the owner before regenerating them**.

## Translations badge

- `scripts/po-to-ts.mjs` already parses every `locales/*.po`; extend it to also write `badges/translations.json`:
  `{"fr": 100, "en": 97, ...}` = percentage of fr's msgids present in each locale (fr is the key source of truth, always 100).
- The file is committed; regenerated on every `npm run i18n`.
- README badge: shields.io `badge/dynamic/json` with `url=https://raw.githubusercontent.com/kuroidoruido/inku-kami/main/badges/translations.json&query=$.<lang>`.
- **No CI failure on missing keys**: the runtime falls back (active locale → fr → raw key), so the badge only REPORTS the translation state. (Owner decision: no gate.)
- **No CI loop**: a CI step runs `npm run i18n` on main and, when `badges/translations.json` changed, commits and pushes it with `[skip ci]` in the commit message (honored by GitHub Actions) — so the badge push triggers no new workflow run and regenerate → commit → CI cannot loop.
- Test: extend the existing po-to-ts test to assert the JSON content for a fixture.

## Dev content moved out of the README

- `docs/codebase.md` §6 (Tests → rename/extend to "Running & checks"): add `npm start` (Metro; `a` for the Android emulator, or scan the QR in Expo Go) and `npm run android`.
- `docs/archi.md` §6 (Release pipeline): add the real flow — push a tag `v*` → CI runs tests, builds the release APK (`android/gradlew assembleRelease`), attaches it to the GitHub release; releases with an APK are indexed by Komi Store automatically.
- README keeps only a one-line "Developers: see docs/" pointer.

## Alternatives considered

- Markdown tables for the alternating image/text layout: chosen — they render as grids both on GitHub and in Komi Store (verified on inkappdev/ink-music's README, which renders correctly there); SVG and PNG render natively.
- ASCII diagram: rejected by owner (not user-friendly). SVG chosen; Komi Store renders SVG natively (per its own changelog).
- CI gate failing on missing translation keys: rejected by owner (runtime fallback makes it harmless); the badge reports state only.
- Per-language SVGs: unnecessary, labels are language-neutral.
