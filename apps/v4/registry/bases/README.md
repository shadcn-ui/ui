# Registry bases (`base` and `radix`)

This folder holds **two parallel registries**:

- **`base/`** — Base UI–backed components and blocks  
- **`radix/`** — Radix-backed components and blocks  

## Keep them in sync

For any **shared** surface (same preview block, same card, same example intent), changes should be applied to **both** `base` and `radix` variants.

- Adjust only what must differ: imports (`.../base/ui/...` vs `.../radix/ui/...`) and primitive APIs.
- Avoid editing only one tree unless the work is intentionally scoped to a single base.

## UI SDK Popover text alignment

UI SDK Popover content stays in the trigger's DOM subtree even when shown in
the top layer. The registry wrapper defaults to `text-start` so the text follows
the writing direction rather than inheriting the surrounding alignment. To
override it, pass a text-alignment utility in `PopoverContent`'s `className`.
