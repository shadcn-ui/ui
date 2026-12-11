# CircleCI design system: how this fork works

This repo is a fork of shadcn/ui that publishes a CircleCI-flavoured component
registry and docs site. This file covers what is CircleCI-specific and how to
keep it current. For everything else, see `README.md` and `CONTRIBUTING.md`.

## What makes up the CircleCI look

The look is built from four pieces. Each lives in a different place.

| Piece | Where | Source of truth |
| --- | --- | --- |
| **Theme** (colours, tokens) | `apps/v4/registry/themes.ts`, the `circleci` entry | Mapped by hand from `circleci/compass` `src/theme.css`, with semantic tokens resolved to literal OKLCH |
| **Base colour / chart colour** | `apps/v4/registry/base-colors.ts` | Same Compass tokens |
| **Style** (radii, borders, shadows, focus, per-component metrics) | `apps/v4/registry/styles/style-circleci.css` | **Generated.** Do not edit by hand |
| **CircleCI-only components** | `registry-circleci/items/` | Hand-written (alert, link, list-box, meter, date-field, and others) |

The pieces are combined into presets in `apps/v4/registry/config.ts`:
`aria-circleci`, `radix-circleci` and `base-circleci`. Each uses
`style: "circleci"`, `theme: "circleci"`, Lucide icons and Inter. The aria
base is the primary target.

## The style generator

`style-circleci.css` is **derived from** `style-vega.css`, not forked by hand.
It is vega with Compass metrics applied: pill buttons, 40px controls, 0.5rem
field radius, 0.75rem card radius, hairline borders instead of rings, flat
fields, soft all-round shadows on floating surfaces, and a 2px offset focus
outline.

### Why a generator

Upstream edits vega often. A hand-maintained fork of an ~1,800-line file of
Tailwind class strings would need re-merging on every upstream sync. The
generator keeps the whole CircleCI delta in one script
(`apps/v4/scripts/generate-circleci-style.ts`) that is re-run after each sync.

This is a choice for this fork, which has to track upstream while publishing its
own style. It is not the usual way to customise shadcn. A project that only
consumes shadcn would normally copy the components and edit them, or override
theme variables. If you only need different colours, fonts or radius, change the
theme and leave the style alone.

### Commands

Run from `apps/v4`:

```sh
pnpm style:circleci          # rewrite registry/styles/style-circleci.css
pnpm style:circleci --check  # exit 1 if the committed file is stale
```

`registry/circleci-style.test.ts` also fails when the committed CSS differs from
what `generate()` produces from the current `style-vega.css`.

### How it works

`generate(vega)` takes vega's CSS as a string and applies these rewrites in
order:

1. Rename `.style-vega` to `.style-circleci`.
2. Flatten: drop `shadow-xs` and `dark:bg-input/N` fills, and turn
   `shadow-md` and `shadow-lg` into one overlay shadow.
3. Swap `ring-foreground/10` / `ring-1` on surfaces for `border-border` /
   `border`.
4. `retoken()`: on `focus` / `active` variants, replace `ring-*` tokens with
   `outline-solid! outline-2 outline-offset-2 outline-ring`. It drops ring and
   invalid-ring tokens. It works per token because compound fields (input
   group, chips, OTP, calendar dropdown) put focus on a wrapper behind long
   variant prefixes.
5. `rounded-xl` and its sided forms become `rounded-[0.75rem]`.
6. `block(name, apply)` replaces the whole `@apply` body of a `.cn-*` class:
   the buttons (variants and sizes), `cn-input` and `cn-textarea`.
7. Targeted edits: modal scrim (no blur) and modal shadow, uppercase badge,
   20px checkbox with 18px check, inverse tooltip, select trigger, card-coloured
   switch thumb, flat slider thumb.

### Failure behaviour

- `mustReplace()` and `block()` **throw** when their target is gone, for example
  `style-vega.css no longer has a ".cn-badge" block`. Upstream drift in those
  spots fails loudly.
- Steps 2 to 4 use plain replaces and **do not throw** if they stop matching.
  Check the diff of `style-circleci.css` after a sync.
- The outline utilities carry `!` on purpose. The file is imported into
  `layer(base)`, so without it a component's own `outline-none` would win and
  the focus outline would not draw.

## Contributor workflows

**Syncing upstream (vega changed)**

1. Merge or sync upstream.
2. `pnpm style:circleci` from `apps/v4`.
3. If it throws, vega renamed or removed something the script rewrites. Update
   the script, not the CSS.
4. Review the diff of `style-circleci.css`, then commit the script change and
   the regenerated CSS together.

**Changing the CircleCI style**

Edit `generate-circleci-style.ts`, run `pnpm style:circleci`, and commit both
files. Never edit `style-circleci.css` directly: the next run overwrites it.

**Changing colours**

Edit the `circleci` entry in `apps/v4/registry/themes.ts` (and
`base-colors.ts` if needed) to match `circleci/compass` `src/theme.css`. No
regeneration is needed, because the style reads colours from CSS variables.

**Adding a CircleCI-only component**

Add it under `registry-circleci/items/` and list it in
`registry-circleci/registry.json`. The root `registry.json` includes that file.

## For consumers

Pick one of the CircleCI presets (`aria-circleci`, `radix-circleci` or
`base-circleci`) to get the style, theme and fonts together. The registry is
declared in the root `registry.json` (name `circleci`).

The consumer install command and registry URL are not documented here yet.
Please fill them in once the published registry location is settled.

## Related

- Compass (token source): `circleci/compass`, `src/theme.css`
- CI: `.github/workflows/circleci-registry.yml`
