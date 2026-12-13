# Design

## Context

The border-segment donut (archived `2026-12-12-stats-view`) approximates arcs with rotated full-circle views: ≤90° segment splitting, center-angle rotations, separate separator bars. It works but is complex and approximate. `react-native-svg` ships with Expo Go and draws real arcs.

## Goals / Non-Goals

- **Goals**: re-implement `app-donut` on react-native-svg — one `<circle>` per slice with a thick `stroke` + `strokeDasharray`/`strokeDashoffset`; the 2 px separators are the gaps between dashes showing an underlay circle in the text color; 2 px outer border circle; center hole disc. Same sizing (80%/20% of screen width), same palette colors, same theme-aware border colors.
- **Non-Goals**: legend/counts section changes; new chart types; any other screen.

## Decisions

- **Library**: `react-native-svg` alone (no chart lib). Installed with `npx expo install react-native-svg` (15.16.0, Expo SDK 58). Native module ships with Expo Go; no dev build needed.
- **ng-native integration**: raw `<svg>`/`<circle>`/`<g>` elements in the template (ng-native commits unknown registered names to their Fabric view) via `registerSvgViews()` in `src/ui/svg.ts`, called once in `main.ts`: `registerViewName('svg', { ios: 'RNSVGSvgView', android: 'RCTRNSVGSvgView' })` etc. + loading `RNSVGModule`. Note: Android's ViewManagerRegistry prefixes view-manager names with `RCT` — registering the bare `RNSVGSvgView` fails at runtime with "Can't find ViewManager 'RNSVGSvgView' not 'RCTRNSVGSvgView'"; the per-platform name map fixes it. No wrapper components: plain elements forward bound props directly (verified against the fake Fabric tree).
- **Geometry**: `<svg viewBox="0 0 100 100">` sized to the donut diameter (80% of `Screen.window().width`). Ring thickness = (80%−20%)/2 of width, in viewBox units. One `<circle>` per slice: `r` = mid-ring radius, `stroke` = slice color, `strokeWidth` = ring, `strokeDasharray` = "dash gap" (dash = arc length minus a 2 px-equivalent gap), `strokeDashoffset` = −start fraction of circumference, `transform="rotate(-90 50 50)"` so 0° is at the top. Underlay circle (full ring, text color) shows through the gaps = separators, no separate elements. Outer border = circle with 2 px stroke; hole = filled circle (bg color) with 2 px stroke.
- **Theme colors**: native SVG props take no CSS vars, so border/hole colors resolve `var(--color--text)` / `var(--color--bg)` per scheme via `ColorScheme.current()` (light `#101014`/`#f5f5f7`, dark `#ffffff`/`#101014` — the theme.css values).
- **Pure math stays in `donut.ts`**: `donutSlices` (angles) + `donutDashes` (dasharray/dashoffset per slice, with the separator gap). Node-tested.

## Risks / Trade-offs

- [Risk] RNSVG view managers must exist natively: they do in Expo Go; a standalone build needs the module linked (autolinking handles it once in package.json).
- [Risk] Color props are wrapped by the engine (processColor) — tests read `.payload`.

## Migration Plan

None — rendering-only swap inside `app-donut`; public inputs (`types`, `total`) unchanged.

## Open Questions

- None.
