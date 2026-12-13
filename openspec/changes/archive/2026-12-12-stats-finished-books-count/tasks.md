# Tasks

## 1. Data

- [x] 1.1 `LoadStats`: `StatsData` gains `readCount`/`abandonedCount` (terminated scope, aggregated in all-mode) + Node tests (`load-stats.test.ts`)

## 2. The counts section on /stats

- [x] 2.1 `stats.ts`: first section above the donut — two `flex: 1` halves, 1–2 px vertical bar between them (`var(--color--border-strong)`), labels "livres finis"/"livres abandonnés" 13 px muted above, numbers ~40 px, finished bold / abandoned normal; divider above the section
- [x] 2.2 Component tests: section is first, labels + styles, bold vs normal, vertical bar, all-mode aggregation

## 3. Verification

- [x] 3.1 `npm test`, `npm run typecheck`, `npm run lint` all green

## Workflow follow-up

- After implementation: `openspec-verify-change stats-finished-books-count`, then archive.
