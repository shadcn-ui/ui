---
"@shadcn/registry": patch
---

Fix `toAliasedImport` corrupting `src-*` path segments (e.g. `@/components/src-utils/button` becoming `@/components-utils/button`) by only stripping a leading `src` segment for the cwd alias.
