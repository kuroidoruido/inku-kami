# Proposal

## Why

/stats shows only the book-type distribution today. The PAL items carry three more distributable fields — `source`, `bought-state`, `language` — each with its own color group and implicit tag in Settings, so the user can see where their books come from, their purchase state and their language at a glance, on the same model as the type donut.

## What Changes

- Three new chart sections on /stats, stacked vertically in the scroll list under the type section, each on the exact model of the book-type section (divider, title, donut, legend): **Source**, **État d'achat**, **Langue**.
- Every chart section gets a **title** at its top naming the shown data — including the existing type section ("Type"). The first section (finished/abandoned counts) keeps no title. Titles reuse the Settings color-group labels: Type, Source, État d'achat, Langue.
- `LoadStats.statsFor` gains `sources`, `boughtStates`, `languages` in `StatsData`: one entry per value, alphabetical, color from `colors.source` / `colors.bought-state` / `colors.language` with the grey fallback.
- **implicitTags are taken into account**: a book's effective value is its explicit tag, else the group's implicit tag (`implicitTags.source` / `bought-state` / `language`); a book with neither is grouped under a grey "(sans source)" / "(sans état d'achat)" / "(sans langue)" slice, like "(sans type)".
- Scope unchanged: terminated books only (READ + ABANDONED), for the selected year or "Toutes". Instant refresh comes free from `reactive-refresh` (stats recompute on store reload).

## Capabilities

### Modified Capabilities

- `stats-view`: three new chart sections + section titles on all chart sections (delta in `specs/stats-view/spec.md`).

## Impact

- `src/domain/workflows/load-stats.ts` (+ tests): the three new distributions in `StatsData`.
- `src/ui/stats/stats.ts`: section titles; one donut+legend section per group, stacked in the existing scroll list.
- `src/ui/stats/stats.test.ts`: new sections rendered, titles, colors/implicitTags grouping.
- No new dependency; `DonutComponent` is reused as-is.
