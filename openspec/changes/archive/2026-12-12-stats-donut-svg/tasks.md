# Tasks

## 1. Dependency + registration

- [x] 1.1 `npx expo install react-native-svg`; `src/ui/svg.ts` with `registerSvgViews()` (registerViewName svg/circle/g + RNSVGModule load), called in `src/main.ts`

## 2. SVG donut

- [x] 2.1 `donut.ts`: `donutSlices` (angles) + `donutDashes` (dasharray/dashoffset + 2px gap) — Node tests
- [x] 2.2 `donut.component.ts` rewritten on `<svg>`/`<circle>`: underlay circle (separators), one circle per slice, 2px outer border, hole disc; theme colors via `ColorScheme.current()`
- [x] 2.3 Component tests: slice circles (dasharray/dashoffset, 0° at the top baked into the offset), underlay, outer border, hole; light/dark border colors

## 3. Verification

- [x] 3.1 `npm test`, `npm run typecheck`, `npm run lint` all green

## Workflow follow-up

- After implementation: `openspec-verify-change stats-donut-svg`, then archive.
