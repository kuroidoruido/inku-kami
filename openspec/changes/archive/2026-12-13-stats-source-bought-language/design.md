# Design

## Decision: one generic group-distribution, four instances

The three new sections are the same shape as the type donut: divider → title → donut → legend. Rather than three copies, `LoadStats` computes a generic per-group distribution and the screen renders one section per group:

```
StatsData
├── types:        GroupCount[]   (existing — colors.type)
├── sources:      GroupCount[]   (new — colors.source)
├── boughtStates: GroupCount[]   (new — colors.bought-state)
└── languages:    GroupCount[]   (new — colors.language)

GroupCount = { label, count, color }   // alphabetical, color = colors.<group>[label] ?? GREY
```

Effective value per book: `item.<field> ?? implicitTags.<key>`; neither → the grey "(sans …)" label (`NO_SOURCE` / `NO_BOUGHT_STATE` / `NO_LANGUAGE`, mirroring the existing `NO_TYPE`).

## Section titles

Each chart section (type, source, bought-state, language) starts with a title — the Settings color-group label ("Type", "Source", "État d'achat", "Langue"). The counts section (finished/abandoned) has no title. Sections stay stacked vertically in the existing scroll list, separated by the shared divider.

## Scope and refresh

- Scope: terminated books only (READ + ABANDONED), selected year or "Toutes" — same as the type donut.
- Refresh: `stats.ts` already recomputes `statsFor(scope)` on every `PalDataStore` reload (reactive-refresh), so the new sections refresh instantly too; config writes (colors/implicitTags) notify the same store.

## Alternatives considered

- One combined "metadata" donut: rejected — mixing unrelated dimensions in one ring is meaningless; the user asked for one section per field.
- Applying implicitTags at parse time (pal.ts): rejected — parsing stays pure; the implicit fallback is a stats-display rule, applied in `LoadStats`.
