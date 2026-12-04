---
"shadcn": patch
"@shadcn/registry": patch
---

Fix import rewriting for projects whose alias root isn't `src/` (e.g. `@/*` -> `resources/js/*`), and keep exact path matches over same-named files.
