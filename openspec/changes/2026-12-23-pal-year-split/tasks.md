# Tasks

- [x] 1.1 Openspec artifacts: `.openspec.yaml`, `proposal.md`, `design.md`, `tasks.md`, `specs/pal-year/spec.md` (delta: internal split, same testIDs, tests unmodified)
- [x] 1.2 `src/ui/pal-year/year-picker-menu.ts`: `<app-year-picker-menu>` with the dropdown modal fragment + `.menu-card` CSS verbatim (inputs `years`/`currentYear`/`open` model, output `yearSelected`)
- [x] 1.3 `src/ui/pal-year/section-block.ts`: `<app-section-block>` with the section fragment + `.insert-line` CSS verbatim, exported `PalSection` (inputs `section`/`collapsed`/`insertIndex` + row wiring, outputs `toggle`/`layout`/`rowLayout`/`actions`)
- [x] 1.4 `src/ui/pal-year/pal-year.ts`: render the two sub-components; keep shell, bounds, scroll orchestration and all drag & drop logic; move CSS/imports accordingly
- [x] 1.5 Run `npm test` (all pass, tests unmodified), `npm run typecheck` (0 errors), `npm run lint` (clean)
- [x] 1.6 Commit on `change/2026-12-23-pal-year-split`
