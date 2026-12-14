# Tasks

## 1. Domain: per-month counts

- [x] 1.1 `load-stats.ts`: pure `monthsBetween(startISO, endISO)` (calendar months inclusive: 12 default, 6 for 2025-07..2025-12, 13 for 2025-02..2026-02) + French initials `J F M A M J J A S O N D`; `StatsData.perMonth: { year, month, label, read, abandoned }[]` populated ONLY for single-year scope (empty in all-mode), bucketing terminated books by `ended ?? started`, excluding undated or out-of-[startOfYear, endOfYear] books — Node tests (`load-stats.test.ts`): monthsBetween variants, bucketing, exclusions, all-mode empty

## 2. UI: "Par mois" section

- [x] 2.1 Generalize `bar-chart.component.ts`: input `groups: { key, label, read, abandoned }[]` + `hideZero` input (0 bar → no bar, no count, label stays); "Lus par an" usage maps `perYear` with `hideZero: false` (behavior unchanged)
- [x] 2.2 `stats.ts`: render the "Par mois" section (title, testID `stats-per-month-section`) as the LAST section when `scope !== 'all'`, passing `perMonth` mapped to groups with `hideZero: true`
- [x] 2.3 Tests: `stats.test.ts` updated for the generalized testIDs + new tests (section hidden in "Toutes", shown in year mode with month initials, zero bars hidden, bucketing end-to-end); `bar-chart.test.ts` unchanged helpers still pass

## 3. Verification

- [x] 3.1 `npm test`, `npm run typecheck`, `npm run lint` all green (refresh instant via `reactive-refresh`)

## Workflow follow-up

- After implementation: verify the change, then archive it (sync the delta into `openspec/specs/stats-view/spec.md`).
