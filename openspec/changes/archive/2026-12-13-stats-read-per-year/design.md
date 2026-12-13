# Design

## Data: per-year counts, all-mode only

```
StatsData
├── ...existing fields...
└── perYear: { year: number; read: number; abandoned: number }[]   (new)
    - populated ONLY when scope === 'all' (empty array for a single year)
    - one entry per <year>.md file, ascending by year
    - read / abandoned = terminated-book counts of THAT year file (READ / ABANDONED sections)
```

`LoadStats.statsFor('all')` already iterates the year files with their year number — the per-year tallies fall out of the existing loop (currently the loop only accumulates the aggregates).

## Layout of the section

```
+--------------------------------------------------------------+
|  Lus par an                        <- section title          |
|  │2│        │8│          │5│    <- count JUST ABOVE its bar, |
|  │1│        │0│          │1│       rotated -90°, one line   |
|  ┌─┐┌─┐     ┌─┐┌─┐      ┌─┐┌─┐                             |
|  │▓││█│     │▓││ │      │▓││█│   ▓ = blue  #4363d8 (READ)    |
|  └─┘└─┘     └─┘└─┘      └─┘└─┘   █ = red   #e6194b (ABAND)  |
|   2025       2026         2027    <- year centered per pair |
|  ● livres finis (bleu)   ● abandonnés (rouge)  <- legend    |
+--------------------------------------------------------------+
   ^ horizontal scroll-view: each year pair has a FIXED width
```

- One chart section, last in the list (after "Langue"), rendered only when `current().scope === 'all'`.
- Structure: `<scroll-view horizontal>` → per year a fixed-width group: a row of two bar COLUMNS tight together (`align-items: flex-end`; each column = a fixed-height count zone (44 px, bottom-justified so the label sits right on top of the bar) + the bar itself), then the year label centered under the pair.
- The count `<text>` carries `transform: [{ rotate: '-90deg' }]` and `numberOfLines = 1`, inside a count zone 40 px wide (centered over the 14 px bar) — the layout box does not rotate, only the render pivots; the single line keeps a multi-digit count (e.g. 16) from wrapping into stacked digits, and the 40 px width keeps numberOfLines=1 from ellipsizing it ("…").
- Bar width ~12–14 px (the 3-digit space is vertical now, bars can be slim); gap between year pairs larger than the gap inside a pair.
- Bar heights in points: a bar's height = `count / maxBarCount * 160` px (maxBarCount = the tallest bar's count across all years, 1 when all are 0 → no division by zero). Because each bar is its own bottom-aligned column, each count floats just above its own bar, whatever the height.

## Colors

Named constants derived from the palette so they track it if it is reordered:

```
export const READ_COLOR = COLOR_PALETTE[6];       // #4363d8, bottom-left of the picker
export const ABANDONED_COLOR = COLOR_PALETTE[0];  // #e6194b, first of the first row
```

## Refresh

`stats.ts` recomputes `statsFor(scope)` on every `PalDataStore` reload (reactive-refresh) — `perYear` refreshes with the rest, no extra wiring.

## Alternatives considered

- Stacked single bar per year (blue + red segments): rejected — the user wants one bar per status, two bars per year.
- Donut: rejected by the user, a bar chart shows the per-year comparison better.
- SVG rects like the donut: rejected — plain flexbox `<view>` bars are simpler (fixed px heights) and testable in Node; no viewBox pitfalls.
- A shared counts row above the bars: rejected — it aligns all counts at the top of the chart; each bar must be its own column so the count floats at the bar's top.
- Rotating the count +90°: tried first, the user asked for the other direction (-90°).
- Letting the count wrap in the narrow slot: produced stacked digits ("1" over "6"); fixed with numberOfLines = 1.
