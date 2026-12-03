---
"@shadcn/react": patch
---

Fix `MessageScroller` scrolling the trigger out of view when a row is expanded while `autoScroll` is on. In-place growth above the live end now holds the reader's position instead of following to the end, and pressing or focusing a row pauses following for that row until a row is added or removed, the reader scrolls back to the bottom, or a scroll command runs. Streaming into the last row still follows.
