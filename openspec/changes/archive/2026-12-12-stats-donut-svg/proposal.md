# Proposal

## Why

The donut built from rotated border-segment views needs ≤90° segment splitting, center-angle rotations and separate separator bars to look right — complex, and still approximate. `react-native-svg` (part of the Expo SDK, works in Expo Go) draws real arcs: one `<circle>` with a thick `stroke` and a `strokeDasharray` per slice is an exact donut slice, with clean radial edges for free.

## What Changes

- `app-donut` is re-implemented on `react-native-svg`: an `<svg>` view with one `<circle>` per slice — `stroke` = slice color, `strokeWidth` = ring thickness, `strokeDasharray` = slice arc length, `strokeDashoffset` = slice start — over a background circle in the separator color (the 2 px separators become the gaps/underlay), plus the 2 px outer border and the center hole. Sizing unchanged: outer diameter 80% of screen width, hole ~20%.
- `react-native-svg` is added (`npx expo install`) and its native view names registered with ng-native's `registerViewName` in the composition root, like the router does for react-native-screens.
- The pure helpers (`donutSlices`) stay: they now compute, per slice, the `dashLength`/`dashOffset` (fractions of the circumference) instead of segment rotations. Node tests updated.
- The slice separators are no longer separate bar views: each slice's leading edge is the visible boundary (2 px gap showing the underlay circle in `var(--color--text)`).

## Capabilities

### Modified Capabilities

- `stats-view`: the donut rendering only — same requirements (80%/20% sizing, 2 px borders in `var(--color--text)`, full ring, palette colors, legend) with an exact SVG-based implementation.

## Impact

- `package.json`: + `react-native-svg` (Expo SDK version).
- `src/main.ts` (or a small `src/ui/svg.ts`): `registerViewName` for the RNSVG view names used (`svg`, `circle`, `g`).
- `src/ui/stats/donut.ts`: slices → dash fractions; `src/ui/stats/donut.component.ts`: svg template; tests updated; existing suites stay green.
