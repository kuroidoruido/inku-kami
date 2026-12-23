# Design

## Current state

`/debug` (`src/ui/debug/debug.ts`) renders `<safe-area-view class="screen" [edges]="{ bottom: 'off' }">` with a `<scroll-view class="body">` styled `flex: 1; padding: 24px;`. The bottom safe-area edge is off because the fixed navigation bar sits below, but nothing reserves the bar's height at the end of the scroll content — the last lines (the raw config.json) slide under the bar.

Every other scrollable screen (home, /pal, /stats, /search) binds `[contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }"` with `SCROLL_END_PADDING = 76` from `src/ui/layout.ts` (content gap + ~52 pt bar).

## Change

Apply the same pattern to /debug:

```html
<scroll-view class="body" [contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }">
```

with `import { SCROLL_END_PADDING } from '../layout.ts';` and `protected readonly SCROLL_END_PADDING = SCROLL_END_PADDING;` in the component, exactly as home/stats/search do.

## Alternatives considered

- `padding-bottom` on `.body` CSS: does not work — padding on the ScrollView itself is outside the content container and does not extend the scrollable area; the content container style is the established mechanism. Rejected.
- Enabling the bottom safe-area edge on the `safe-area-view`: would double-count with the navigation bar (the bar already applies `paddingBottom: insets.bottom`). Rejected.
