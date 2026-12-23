# Proposal

## Why

On `/debug`, the scroll view has `padding: 24px` on all sides but no end-of-scroll bottom padding, so the last block (the raw `config.json`) scrolls under the fixed navigation bar and its last lines are hidden behind it. Every other scrollable screen (home, /pal, /stats, /search) reserves `SCROLL_END_PADDING` (76 pt) via `[contentContainerStyle]`.

## What Changes

- `src/ui/debug/debug.ts`: the `<scroll-view class="body">` gains `[contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }"` (imported from `../layout.ts`, exposed as a protected field like on the other screens). One-line layout fix, no behavior change.

## Capabilities

### Modified Capabilities

- `debug-introspection`: the /debug scroll view ends with the shared bottom padding so the last content (config.json) is never under the navigation bar (delta in `specs/debug-introspection/spec.md`).

## Impact

- `src/ui/debug/debug.ts` only. Verified with the existing /debug tests plus `npm run typecheck` / `npm run lint`.
