// Preset encoding/decoding utilities.
// Bit-packs design system params into a single integer,
// then encodes as base62 with a version prefix character.
// Browser-safe: no Node.js dependencies.
//
// Rules for backward compat:
//   1. Never reorder existing value arrays — only append.
//   2. New fields must have their default at index 0.
//   3. Only append new fields to the end of PRESET_FIELDS.
//   4. Stay under 53 bits total (JS safe integer limit).

// Value arrays — order matters for backward compat. Never reorder, only append.
export const PRESET_BASES = ["radix", "base", "aria", "ui-sdk"] as const

export type PresetBase = (typeof PRESET_BASES)[number]

export function isPresetBase(value: unknown): value is PresetBase {
  return PRESET_BASES.includes(value as PresetBase)
}

export function parsePresetStyle(style: string | undefined) {
  const base = style
    ? PRESET_BASES.find((base) => style.startsWith(`${base}-`))
    : undefined

  return {
    base,
    style: base ? style?.slice(base.length + 1) : style,
  }
}

export const PRESET_STYLES = [
  "nova",
  "vega",
  "maia",
  "lyra",
  "mira",
  "luma",
  "sera",
  "rhea",
] as const

export const PRESET_BASE_COLORS = [
  "neutral",
  "stone",
  "zinc",
  "gray",
  "mauve",
  "olive",
  "mist",
  "taupe",
] as const

export const PRESET_THEMES = [
  "neutral",
  "stone",
  "zinc",
  "gray",
  "amber",
  "blue",
  "cyan",
  "emerald",
  "fuchsia",
  "green",
  "indigo",
  "lime",
  "orange",
  "pink",
  "purple",
  "red",
  "rose",
  "sky",
  "teal",
  "violet",
  "yellow",
  "mauve",
  "olive",
  "mist",
  "taupe",
] as const

export const PRESET_CHART_COLORS = PRESET_THEMES

// Before v2, base-color themes had colored chart palettes
// borrowed from these colored themes. Used by consumers to
// restore the original chart colors when decoding v1 presets.
export const V1_CHART_COLOR_MAP: Record<string, string> = {
  neutral: "blue",
  stone: "lime",
  zinc: "amber",
  mauve: "emerald",
  olive: "violet",
  mist: "rose",
  taupe: "cyan",
}

export const PRESET_ICON_LIBRARIES = [
  "lucide",
  "hugeicons",
  "tabler",
  "phosphor",
  "remixicon",
] as const

export const PRESET_FONTS = [
  "inter",
  "noto-sans",
  "nunito-sans",
  "figtree",
  "roboto",
  "raleway",
  "dm-sans",
  "public-sans",
  "outfit",
  "jetbrains-mono",
  "geist",
  "geist-mono",
  "lora",
  "merriweather",
  "playfair-display",
  "noto-serif",
  "roboto-slab",
  "oxanium",
  "manrope",
  "space-grotesk",
  "montserrat",
  "ibm-plex-sans",
  "source-sans-3",
  "instrument-sans",
  "eb-garamond",
  "instrument-serif",
] as const
export const PRESET_FONT_HEADINGS = ["inherit", ...PRESET_FONTS] as const

export const PRESET_RADII = [
  "default",
  "none",
  "small",
  "medium",
  "large",
] as const

export const PRESET_MENU_ACCENTS = ["subtle", "bold"] as const
export const PRESET_MENU_COLORS = [
  "default",
  "inverted",
  "default-translucent",
  "inverted-translucent",
] as const

// V1 fields (version "a"): 40 bits. No chartColor.
const PRESET_FIELDS_V1 = [
  { key: "menuColor", values: PRESET_MENU_COLORS, bits: 3 },
  { key: "menuAccent", values: PRESET_MENU_ACCENTS, bits: 3 },
  { key: "radius", values: PRESET_RADII, bits: 4 },
  { key: "font", values: PRESET_FONTS, bits: 6 },
  { key: "iconLibrary", values: PRESET_ICON_LIBRARIES, bits: 6 },
  { key: "theme", values: PRESET_THEMES, bits: 6 },
  { key: "baseColor", values: PRESET_BASE_COLORS, bits: 6 },
  { key: "style", values: PRESET_STYLES, bits: 6 },
] as const

// V2 fields (version "b"): 51 bits. Adds chartColor and fontHeading.
const PRESET_FIELDS_V2 = [
  ...PRESET_FIELDS_V1,
  { key: "chartColor", values: PRESET_CHART_COLORS, bits: 6 },
  { key: "fontHeading", values: PRESET_FONT_HEADINGS, bits: 5 },
] as const

export type PresetConfig = {
  style: (typeof PRESET_STYLES)[number]
  baseColor: (typeof PRESET_BASE_COLORS)[number]
  theme: (typeof PRESET_THEMES)[number]
  chartColor?: (typeof PRESET_CHART_COLORS)[number]
  iconLibrary: (typeof PRESET_ICON_LIBRARIES)[number]
  font: (typeof PRESET_FONTS)[number]
  fontHeading: (typeof PRESET_FONT_HEADINGS)[number]
  radius: (typeof PRESET_RADII)[number]
  menuAccent: (typeof PRESET_MENU_ACCENTS)[number]
  menuColor: (typeof PRESET_MENU_COLORS)[number]
  primary?: string
}

export const DEFAULT_PRESET_CONFIG: PresetConfig = Object.fromEntries(
  PRESET_FIELDS_V2.map((f) => [f.key, f.values[0]])
) as PresetConfig

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

// Version prefixes — "a" = v1 (no chartColor), "b" = v2 (with chartColor),
// "c" = v2 fields plus a custom primary hex. "c" is only used when a primary is set.
const CURRENT_VERSION = "b"
const PRIMARY_VERSION = "c"
const VALID_VERSIONS = ["a", "b", "c"] as const

// The primary hex is a fixed-width base62 block right after the version char.
const PRIMARY_LENGTH = 5
const MAX_PRIMARY = 0xffffff
const MAX_CODE_LENGTH = 10
const MAX_PRIMARY_CODE_LENGTH = 1 + PRIMARY_LENGTH + 9
const HEX_PATTERN = /^[0-9a-f]{6}$/

export function toBase62(num: number) {
  if (num === 0) return "0"
  let result = ""
  let n = num
  while (n > 0) {
    result = BASE62[n % 62] + result
    n = Math.floor(n / 62)
  }
  return result
}

export function fromBase62(str: string) {
  let result = 0
  for (let i = 0; i < str.length; i++) {
    const idx = BASE62.indexOf(str[i])
    if (idx === -1) return -1
    result = result * 62 + idx
  }
  return result
}

// Produces v2 ("b") codes, or "c" codes when a valid primary hex is set.
export function encodePreset(config: Partial<PresetConfig>) {
  const merged = { ...DEFAULT_PRESET_CONFIG, ...config }

  // Uses multiplication instead of bitwise ops (JS bitwise truncates to 32 bits).
  let bits = 0
  let offset = 0
  for (const field of PRESET_FIELDS_V2) {
    const idx = (field.values as readonly string[]).indexOf(
      merged[field.key as keyof PresetConfig] as string
    )
    bits += (idx === -1 ? 0 : idx) * 2 ** offset
    offset += field.bits
  }

  const primary = config.primary?.toLowerCase()
  if (primary && HEX_PATTERN.test(primary)) {
    return (
      PRIMARY_VERSION +
      toBase62(parseInt(primary, 16)).padStart(PRIMARY_LENGTH, "0") +
      toBase62(bits)
    )
  }

  return CURRENT_VERSION + toBase62(bits)
}

// "a"-prefixed codes use v1 fields (no chartColor).
// "b"-prefixed codes use v2 fields (with chartColor).
// "c"-prefixed codes use v2 fields after a fixed-width primary hex.
export function decodePreset(code: string): PresetConfig | null {
  if (!code || code.length < 2) {
    return null
  }

  const version = code[0]
  if (!VALID_VERSIONS.includes(version as (typeof VALID_VERSIONS)[number])) {
    return null
  }

  const fields = version === "a" ? PRESET_FIELDS_V1 : PRESET_FIELDS_V2

  let primary: string | undefined
  let body = code.slice(1)
  if (version === PRIMARY_VERSION) {
    if (body.length <= PRIMARY_LENGTH) return null
    const hex = fromBase62(body.slice(0, PRIMARY_LENGTH))
    if (hex < 0 || hex > MAX_PRIMARY) return null
    primary = hex.toString(16).padStart(6, "0")
    body = body.slice(PRIMARY_LENGTH)
  }

  const bits = fromBase62(body)
  if (bits < 0) return null

  const result = {} as Record<string, string>
  let offset = 0
  for (const field of fields) {
    const idx = Math.floor(bits / 2 ** offset) % 2 ** field.bits
    result[field.key] =
      idx < field.values.length ? field.values[idx] : field.values[0]
    offset += field.bits
  }

  if (version === "a") {
    result.fontHeading = "inherit"
  }

  if (primary) {
    result.primary = primary
  }

  return result as PresetConfig
}

// Check if a string looks like a preset code (version char + base62).
export function isPresetCode(value: string) {
  if (!value || value.length < 2) {
    return false
  }

  if (!VALID_VERSIONS.includes(value[0] as (typeof VALID_VERSIONS)[number])) {
    return false
  }

  const [min, max] =
    value[0] === PRIMARY_VERSION
      ? [PRIMARY_LENGTH + 2, MAX_PRIMARY_CODE_LENGTH]
      : [2, MAX_CODE_LENGTH]
  if (value.length < min || value.length > max) {
    return false
  }

  for (let i = 1; i < value.length; i++) {
    if (BASE62.indexOf(value[i]) === -1) {
      return false
    }
  }

  return true
}

export function isValidPreset(code: string) {
  return decodePreset(code) !== null
}

export function generateRandomConfig(): PresetConfig {
  const pick = <T>(arr: readonly T[]) =>
    arr[Math.floor(Math.random() * arr.length)]

  return Object.fromEntries(
    PRESET_FIELDS_V2.map((f) => [f.key, pick(f.values)])
  ) as PresetConfig
}

export function generateRandomPreset() {
  return encodePreset(generateRandomConfig())
}
