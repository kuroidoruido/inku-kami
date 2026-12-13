# Tasks

## 1. Route, navbar, data

- [x] 1.1 Add `/stats` route in `src/ui/routes.ts` with years + current-year stats resolvers
- [x] 1.2 Add the Stats `NavItem` (glyph `◔`) between Home and Réglages in `src/ui/app.ts`
- [x] 1.3 New `LoadStats` use case (`src/domain/workflows/load-stats.ts`): `statsFor(year | 'all')` — per-type counts over one year file or all `<year>.md` files, bounds (min start / max end in all-mode), colors from `LoadHome.colors()`; Node tests for aggregation and bounds

## 2. Donut component

- [x] 2.1 Pure `donutSlices(counts, colors, size)` helper (slice angles, colors, grey fallback, 1 px border shade) + Node tests (`src/ui/stats/donut.test.ts`)
- [x] 2.2 `app-donut` component: ring of rotated border-segment views + center hole disc, outer diameter 80% of screen width, hole 20% of screen width

## 3. The /stats screen

- [x] 3.1 Screen layout: right-aligned year dropdown (same modal as /pal) + "Toutes" entry; bounds line `dd/MM/yyyy` (min/max in all-mode)
- [x] 3.2 Type section: divider, donut, legend under the chart (dot + name + `(pct% / count)`)
- [x] 3.3 Year switching reloads stats; "Toutes" aggregates all years

## 4. Tests and verification

- [x] 4.1 Component tests: navbar order, picker with "Toutes", bounds line, donut section + legend format, all-mode aggregation
- [x] 4.2 `npm test`, `npm run typecheck`, `npm run lint` all green; `openspec validate stats-view --strict`

## 5. Rework (terminated-only scope, full-ring donut, glyph size, legend wording)

- [x] 5.1 `LoadStats` counts only READ + ABANDONED items (terminated books); update `load-stats.test.ts` (scope scenario: 2 READ + 1 ABANDONED + 3 READING + 4 TO_READ → total 3)
- [x] 5.2 Donut fills the whole ring: pure `donutSegments(slices)` splitting each slice into ≤90° border-segments + Node tests; `app-donut` renders one segment view per segment (a 50% slice covers 180°)
- [x] 5.3 Navbar: optional `glyphSize` on `NavItem` (default 22px); Stats `◔` at ~28px so it matches `⚙`'s visual size; component test
- [x] 5.4 Legend wording `(pct% / count livres)` with singular "livre" when count = 1; update `stats.test.ts` legend assertions
- [x] 5.5 `npm test`, `npm run typecheck`, `npm run lint` all green

## 6. Rework 2 (navbar alignment, per-file default bounds in "Toutes")

- [x] 6.1 Navbar icons aligned: fixed `line-height` (28px) on `.glyph` so glyphs of different font-size occupy the same box; test
- [x] 6.2 All-mode bounds: each file without `startOfYear` counts as `<year>-01-01`, without `endOfYear` as `<year>-12-31`, THEN min start / max end (`load-stats.ts` + tests, incl. the 2025/2027 defaults scenario)
- [x] 6.3 `npm test`, `npm run typecheck`, `npm run lint` all green

## Workflow follow-up

- After implementation: `openspec-verify-change stats-view`, then archive.
