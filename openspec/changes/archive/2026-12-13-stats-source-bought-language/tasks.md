# Tasks

## 1. Domain: the three distributions

- [x] 1.1 `load-stats.ts`: generic per-group counting — `sources`, `boughtStates`, `languages` in `StatsData` ({ label, count, color }, alphabetical, `colors.<group>` + GREY fallback); effective value = explicit tag ?? `implicitTags.<key>`; neither → grey `NO_SOURCE` / `NO_BOUGHT_STATE` / `NO_LANGUAGE` — Node tests (explicit, implicit, neither, alphabetical, colors, all-mode)

## 2. UI: sections + titles

- [x] 2.1 `stats.ts`: chart sections rendered from the groups list (type, source, bought-state, language), stacked in the scroll list with dividers; each chart section shows its title ("Type", "Source", "État d'achat", "Langue"); counts section stays titleless
- [x] 2.2 `stats.test.ts`: titles present on chart sections and absent on the counts section; the three new sections render with donut + legend; implicitTags grouping; colors from settings

## 2b. Shared bottom space

- [x] 2.3 `src/ui/layout.ts` `SCROLL_END_PADDING` (76 = 24 gap + ~52 pt navbar) used by home, /pal and /stats scroll views; spec requirement added to the delta

## 3. Verification

- [x] 3.1 `npm test`, `npm run typecheck`, `npm run lint` all green (instant refresh of the new sections comes from `reactive-refresh` — no extra work)

## Workflow follow-up

- After implementation: `openspec-verify-change stats-source-bought-language`, then archive (sync the delta into `openspec/specs/stats-view/spec.md`).
