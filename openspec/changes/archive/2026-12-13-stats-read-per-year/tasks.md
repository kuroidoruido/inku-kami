# Tasks

## 1. Domain: per-year counts

- [x] 1.1 `load-stats.ts`: `StatsData.perYear: { year, read, abandoned }[]` — populated only when `scope === 'all'` (empty otherwise), one entry per `<year>.md` file ascending by year, from the existing per-file loop — Node tests (`load-stats.test.ts`): all-mode perYear values, ascending order, year with zero terminated books, single-year → empty

## 2. UI: the bar-chart section

- [x] 2.1 New bar-chart rendering in `src/ui/stats/` (component or inline in `stats.ts`): section titled "Lus par an" rendered ONLY when `current()?.scope === 'all'`, as the last chart section after "Langue"; horizontal `scroll-view`, fixed width per year pair; per year two tight bars (flex-end, height = count / maxBarCount × chart height, narrow ~12–14 px) with wider gap between pairs; year label centered under the pair; count above each bar rotated 90° (`[style]="{ transform: [{ rotate: '90deg' }] }"`) in a fixed-height zone sized for 3 digits; legend under the chart (blue dot "livres finis" / red dot "livres abandonnés")
- [x] 2.2 Colors: `READ_COLOR = COLOR_PALETTE[6]` (#4363d8) and `ABANDONED_COLOR = COLOR_PALETTE[0]` (#e6194b) referenced from `COLOR_PALETTE` in `src/domain/colors.ts` consumers (export from the stats UI or domain)
- [x] 2.3 `stats.test.ts`: section absent in single-year mode, present in all-mode with one pair per year, rotated labels, legend, colors; no division by zero when all counts are 0

## 3. Verification

- [x] 3.1 `npm test`, `npm run typecheck`, `npm run lint` all green (instant refresh of the new section comes from `reactive-refresh` — no extra work)

## Workflow follow-up

- After implementation: verify the change, then archive it (sync the delta into `openspec/specs/stats-view/spec.md`).
