# Tasks

## 1. /debug bottom padding

- [x] 1.1 `src/ui/debug/debug.ts`: import `SCROLL_END_PADDING` from `../layout.ts`, expose it as a protected field, bind `[contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }"` on the `<scroll-view class="body">`
- [x] 1.2 Verify: `npm test` (existing /debug tests still green), `npm run typecheck`, `npm run lint`

## Workflow follow-up

- After implementation: verify, then archive (delta syncs into `openspec/specs/debug-introspection/spec.md`).
