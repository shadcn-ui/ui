import { buildRegistryTheme, DEFAULT_CONFIG, PRESETS } from "@/registry/config"

import { taichiSans, taichiSerif } from "../fonts"

const TAICHI_PRESET = PRESETS.find((preset) => preset.name === "radix-taichi")

function declarations(vars: Record<string, string> | undefined) {
  return Object.entries(vars ?? {})
    .map(([key, value]) => `--${key.replace(/^--/, "")}: ${value};`)
    .join(" ")
}

// Applies the taichi theme (from registry/themes.ts, the same source the CLI
// uses) to the whole document while this page is mounted, so portaled
// overlays (dialogs, sheets, toasts) get the tokens too. `.taichi-light` and
// `.dark` let a panel force yang or yin regardless of the site mode.
export function TaichiThemeVars() {
  if (!TAICHI_PRESET) {
    throw new Error('Preset "radix-taichi" not found in registry/config.ts')
  }

  const theme = buildRegistryTheme({ ...DEFAULT_CONFIG, ...TAICHI_PRESET })
  const fonts = `--font-sans: ${taichiSans.style.fontFamily}; --font-heading: ${taichiSerif.style.fontFamily};`

  const css = [
    `:root, .taichi-light { ${fonts} ${declarations(theme.cssVars?.light)} }`,
    `.dark { ${declarations(theme.cssVars?.dark)} }`,
  ].join("\n")

  return <style dangerouslySetInnerHTML={{ __html: css }} />
}

export function getTaichiTheme() {
  if (!TAICHI_PRESET) {
    throw new Error('Preset "radix-taichi" not found in registry/config.ts')
  }

  return buildRegistryTheme({ ...DEFAULT_CONFIG, ...TAICHI_PRESET })
}
