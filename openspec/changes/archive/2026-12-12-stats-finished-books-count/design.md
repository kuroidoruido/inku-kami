# Design

## Context

`/stats` (archived change `2026-12-12-stats-view`) renders the year picker, the bounds line, then one section per chart with the shared `<app-divider>`, the first being the book-type donut. `LoadStats.statsFor` already iterates READ and ABANDONED items separately to build the per-type counts, so the two absolute counts are available almost for free. The authors line of the /pal complete view (`pal-sections.css` `.item-meta`) is the reference style for the small labels: 13 px, `var(--color--text-muted)`.

## Goals / Non-Goals

- **Goals**: a first `/stats` section with the finished (READ) and abandoned (ABANDONED) counts of the shown scope — two halves split by a thin vertical bar, small muted labels above, big numbers (bold finished only), NO chart.
- **Non-Goals**: any chart in this section; changes to the donut section; new native dependencies.

## Decisions

- **Data**: `StatsData` gains `readCount` and `abandonedCount`, counted in the same loop as the per-type counts (terminated scope), aggregated over all year files in 'all' mode. `LoadStats` change is additive; existing consumers unaffected.
- **Layout**: the counts section is the FIRST section of `/stats`, above the donut; `<app-divider>` above it (after the bounds line) and the existing divider before the donut section now separates the two sections. Row of two `flex: 1` halves; between them a vertical bar view of 1–2 px width, `background-color: var(--color--border-strong)`, stretched to the section height (`align-self: stretch` in a row).
- **Typography**: labels `font-size: 13px; color: var(--color--text-muted)` (the `.item-meta` style); numbers `font-size: 40px; color: var(--color--text)`, the finished one with `font-weight: 700`, the abandoned one normal. Labels centered above their number (each half is a column, `align-items: center`).
- **Tests**: Node tests for `readCount`/`abandonedCount` (per-year and all-mode); component tests for the section: order (first section), labels text/style, bold vs normal, bar presence, all-mode aggregation.

## Risks / Trade-offs

- None significant — additive section, plain views and text only.

## Migration Plan

None — additive UI; no data or format changes.

## Open Questions

- None.
