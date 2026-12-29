---
"@shadcn/react": patch
---

Keep a MessageScroller opened at the end without `autoScroll` (`defaultScrollPosition="end"`, or `"last-anchor"` falling back to the end) pinned while its existing rows finish growing. The hold ends once the reader scrolls, presses or focuses inside the viewport, a row is added or removed, or the view is scrolled to the start or to a message.
