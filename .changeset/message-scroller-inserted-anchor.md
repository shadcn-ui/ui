---
"@shadcn/react": patch
---

MessageScroller: find a new scroll anchor wherever it was inserted, not only past the previous item count, so a turn added above trailing rows (actions, a composer) anchors when it is sent
