import { createConfig } from "@shadcn/registry/internal/get-config"
import { registryItemCssVarsSchema } from "@shadcn/registry/internal/registry/schema"
import { transformCssVars } from "@shadcn/registry/internal/updaters/update-css-vars"
import { z } from "zod"

export type CssVarsToCssOptions = {
  // The stylesheet to write into. Defaults to an empty one.
  input?: string
  tailwindVersion?: "v3" | "v4"
  // Replace variables the input already defines. On by default, as `add`
  // does for registry:theme and registry:style items.
  overwriteCssVars?: boolean
}

// Returns the CSS that `shadcn add` writes for a registry item's cssVars:
// the theme variables in :root and .dark and, for Tailwind v4, the
// `@theme inline` mappings and the dark custom variant.
export async function cssVarsToCss(
  cssVars: z.input<typeof registryItemCssVarsSchema>,
  options: CssVarsToCssOptions = {}
) {
  const input = options.input ?? ""
  const parsed = registryItemCssVarsSchema.parse(cssVars)

  // Like `add`, nothing is written when there are no variables.
  if (!Object.values(parsed).some((vars) => Object.keys(vars ?? {}).length)) {
    return input
  }

  const css = await transformCssVars(input, parsed, createConfig(), {
    tailwindVersion: options.tailwindVersion ?? "v4",
    overwriteCssVars: options.overwriteCssVars ?? true,
  })

  // Written into an empty stylesheet, the output starts with a blank line.
  return input.trim() ? css : css.trimStart()
}
