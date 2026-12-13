# Spec Delta

## Purpose

Re-implement the `/stats` donut on react-native-svg (real arcs) instead of rotated border-segment views — same visual contract, exact arcs, separators as dash gaps.

## MODIFIED Requirements

### Requirement: Donut sizing, hole, full slices and slice borders

The donut SHALL be drawn with react-native-svg (one `<circle>` per slice: `stroke` = slice color, `strokeWidth` = ring thickness, `strokeDasharray`/`strokeDashoffset` for the arc, rotated so 0° is at the top), as a ring of **80% of the screen width** in outer diameter with a center hole of about **20% of the screen width**, the slices TOGETHER FILLING THE WHOLE RING (360°). The donut SHALL carry a **2 px border around the outer ring** and a **2 px border around the center hole**, and each slice boundary SHALL show a **2 px separator** (the gap between dashes, revealing an underlay circle in the text color — no separate separator elements). All borders SHALL be the text color — black (`#101014`) in the light theme, white (`#ffffff`) in the dark theme.

#### Scenario: Sizes from the screen width

- **WHEN** the screen is 400 pt wide
- **THEN** the donut's outer diameter is 320 pt and the hole about 80 pt

#### Scenario: A slice of any angle covers exactly its sweep

- **WHEN** one type covers 50% of the scope
- **THEN** its slice covers exactly a 180° arc of the ring, bounded by 2 px separators on both sides
