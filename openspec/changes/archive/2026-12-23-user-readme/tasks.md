# Tasks

## 1. Translations badge JSON

- [x] 1.1 `scripts/po-to-ts.mjs`: also write `badges/translations.json` — `{ "<locale>": <pct> }`, pct = share of fr's msgids present in that locale's .po (fr always 100); run on every `npm run i18n`
- [x] 1.2 Extend the po-to-ts test to assert the JSON content; `npm test` green. NO CI gate on missing keys (owner decision: badge reports state only)
- [x] 1.3 CI step (`.github/workflows/ci.yml`, on push to main): run `npm run i18n`; if `badges/translations.json` changed, commit and push it with `[skip ci]` in the commit message — the badge always reflects main's state, and the `[skip ci]` push triggers no new run (no CI loop)

## 2. Assets

- [x] 2.1 `assets/readme/how-it-works.svg`: hand-written language-neutral diagram (PAL files <-> git repo <-> devices)
- [x] 2.2 Capture 16 screenshots on the emulator with demo PAL data: `assets/screenshots/{home,pal,stats,settings}-{en,fr}-{light,dark}.png` (`adb exec-out screencap -p`), language switched via the /settings picker
- [x] 2.3 `docs/codebase.md`: document the screenshot refresh procedure + "ask the owner before regenerating"

## 3. README rewrite (bilingual, user-facing)

- [x] 3.1 Rewrite `README.md`: `# Inku Kami` + logo + EN/FR anchor links, badges (release version, license, android, translations en/fr via dynamic JSON badge, Komi Store), intro, how-it-works SVG, Get started (releases APK + Komi Store note), then per view (Home, Complete view, Stats, Settings) an alternating two-column table: bold title, image cell (light+dark pair at 48%) + short commercial text cell — English section with `-en` shots, French section with `-fr` shots, "Developers: see docs/" footer

## 4. Move dev content to docs/

- [x] 4.1 `docs/codebase.md` §6: add `npm start` / `npm run android` run instructions
- [x] 4.2 `docs/archi.md` §6: add the real release flow (tag `v*` → CI → APK → GitHub release → Komi Store indexing)

## 5. i18n spec wording

- [x] 5.1 Delta in `specs/i18n/spec.md`: exclusion scoped to `docs/` 100% English; root README bilingual EN/FR by owner decision (synced at archive)

## 6. Verify

- [x] 6.1 `npm test`, `npm run typecheck`, `npm run lint` green; README links/paths checked by hand

## Workflow follow-up

- After implementation: verify, then archive (new main spec `openspec/specs/readme/spec.md`, i18n exclusion updated).
