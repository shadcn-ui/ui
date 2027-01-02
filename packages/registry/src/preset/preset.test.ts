import { describe, expect, it } from "vitest"

import {
  decodePreset,
  DEFAULT_PRESET_CONFIG,
  encodePreset,
  fromBase62,
  generateRandomPreset,
  isPresetBase,
  isPresetCode,
  isValidPreset,
  parsePresetStyle,
  PRESET_BASE_COLORS,
  PRESET_BASES,
  PRESET_CHART_COLORS,
  PRESET_FONT_HEADINGS,
  PRESET_FONTS,
  PRESET_ICON_LIBRARIES,
  PRESET_MENU_ACCENTS,
  PRESET_MENU_COLORS,
  PRESET_RADII,
  PRESET_STYLES,
  PRESET_THEMES,
  toBase62,
  type PresetConfig,
} from "./preset"

describe("preset bases", () => {
  it("should include aria without changing preset code versions", () => {
    expect(PRESET_BASES).toEqual(["radix", "base", "aria", "ui-sdk"])
    expect(isPresetBase("aria")).toBe(true)
    expect(encodePreset({})[0]).toBe("b")
  })

  it("should include ui-sdk without changing preset code versions", () => {
    expect(isPresetBase("ui-sdk")).toBe(true)
    expect(encodePreset({})[0]).toBe("b")
  })

  it("parses prefixed and legacy preset styles", () => {
    expect(parsePresetStyle("aria-nova")).toEqual({
      base: "aria",
      style: "nova",
    })
    expect(parsePresetStyle("base-vega")).toEqual({
      base: "base",
      style: "vega",
    })
    expect(parsePresetStyle("ui-sdk-nova")).toEqual({
      base: "ui-sdk",
      style: "nova",
    })
    expect(parsePresetStyle("new-york")).toEqual({
      base: undefined,
      style: "new-york",
    })
    expect(parsePresetStyle(undefined)).toEqual({
      base: undefined,
      style: undefined,
    })
  })
})

describe("base62", () => {
  it("should round-trip numbers", () => {
    for (const n of [0, 1, 61, 62, 100, 1000, 8388607]) {
      expect(fromBase62(toBase62(n))).toBe(n)
    }
  })

  it("should encode 0 as '0'", () => {
    expect(toBase62(0)).toBe("0")
  })

  it("should return -1 for invalid base62 characters", () => {
    expect(fromBase62("!@#")).toBe(-1)
  })
})

describe("encodePreset / decodePreset", () => {
  it("should round-trip the default config", () => {
    const code = encodePreset(DEFAULT_PRESET_CONFIG)
    const decoded = decodePreset(code)
    expect(decoded).toEqual(DEFAULT_PRESET_CONFIG)
  })

  it("should round-trip a custom config", () => {
    const config: PresetConfig = {
      style: "lyra",
      baseColor: "zinc",
      theme: "blue",
      chartColor: "emerald",
      iconLibrary: "tabler",
      font: "jetbrains-mono",
      fontHeading: "playfair-display",
      radius: "large",
      menuAccent: "bold",
      menuColor: "inverted",
    }
    const code = encodePreset(config)
    const decoded = decodePreset(code)
    expect(decoded).toEqual(config)
  })

  it("should produce short codes (max 10 chars)", () => {
    const code = encodePreset(DEFAULT_PRESET_CONFIG)
    expect(code.length).toBeLessThanOrEqual(10)
  })

  it("should start with the version character", () => {
    const code = encodePreset(DEFAULT_PRESET_CONFIG)
    expect(code[0]).toBe("b")
  })

  it("should handle partial config by filling defaults", () => {
    const code = encodePreset({ style: "lyra" })
    const decoded = decodePreset(code)
    expect(decoded).not.toBeNull()
    expect(decoded!.style).toBe("lyra")
    expect(decoded!.theme).toBe(DEFAULT_PRESET_CONFIG.theme)
  })

  it("should round-trip all styles", () => {
    for (const style of PRESET_STYLES) {
      const code = encodePreset({ style })
      const decoded = decodePreset(code)
      expect(decoded).not.toBeNull()
      expect(decoded!.style).toBe(style)
    }
  })

  it("should round-trip all themes", () => {
    for (const theme of PRESET_THEMES) {
      const code = encodePreset({ theme })
      const decoded = decodePreset(code)
      expect(decoded!.theme).toBe(theme)
    }
  })

  it("should round-trip all fonts", () => {
    for (const font of PRESET_FONTS) {
      const code = encodePreset({ font })
      const decoded = decodePreset(code)
      expect(decoded!.font).toBe(font)
    }
  })

  it("should round-trip all font headings", () => {
    for (const fontHeading of PRESET_FONT_HEADINGS) {
      const code = encodePreset({ fontHeading })
      const decoded = decodePreset(code)
      expect(decoded!.fontHeading).toBe(fontHeading)
    }
  })

  it("should round-trip all icon libraries", () => {
    for (const iconLibrary of PRESET_ICON_LIBRARIES) {
      const code = encodePreset({ iconLibrary })
      const decoded = decodePreset(code)
      expect(decoded!.iconLibrary).toBe(iconLibrary)
    }
  })

  it("should round-trip all radii", () => {
    for (const radius of PRESET_RADII) {
      const code = encodePreset({ radius })
      const decoded = decodePreset(code)
      expect(decoded!.radius).toBe(radius)
    }
  })

  it("should round-trip all base colors", () => {
    for (const baseColor of PRESET_BASE_COLORS) {
      const code = encodePreset({ baseColor })
      const decoded = decodePreset(code)
      expect(decoded!.baseColor).toBe(baseColor)
    }
  })

  it("should round-trip all chart colors", () => {
    for (const chartColor of PRESET_CHART_COLORS) {
      const code = encodePreset({ chartColor })
      const decoded = decodePreset(code)
      expect(decoded!.chartColor).toBe(chartColor)
    }
  })

  it("should round-trip all menu accents and colors", () => {
    for (const menuAccent of PRESET_MENU_ACCENTS) {
      for (const menuColor of PRESET_MENU_COLORS) {
        const code = encodePreset({ menuAccent, menuColor })
        const decoded = decodePreset(code)
        expect(decoded!.menuAccent).toBe(menuAccent)
        expect(decoded!.menuColor).toBe(menuColor)
      }
    }
  })

  it("should round-trip default-translucent menu color", () => {
    const code = encodePreset({ menuColor: "default-translucent" })
    const decoded = decodePreset(code)
    expect(decoded!.menuColor).toBe("default-translucent")
  })
})

describe("decodePreset edge cases", () => {
  it("should return null for empty string", () => {
    expect(decodePreset("")).toBeNull()
  })

  it("should return null for single character", () => {
    expect(decodePreset("A")).toBeNull()
  })

  it("should return null for wrong version prefix", () => {
    expect(decodePreset("c123")).toBeNull()
  })

  it("should return null for invalid base62 characters", () => {
    expect(decodePreset("A!@#")).toBeNull()
  })
})

describe("v1/v2 backward compatibility", () => {
  it("should decode old 'a'-prefixed codes without chartColor", () => {
    const decoded = decodePreset("a0")
    expect(decoded).not.toBeNull()
    expect(decoded!.style).toBe("nova")
    expect(decoded!.theme).toBe("neutral")
    expect(decoded!.chartColor).toBeUndefined()
    expect(decoded!.fontHeading).toBe("inherit")
  })

  it("should decode new 'b'-prefixed codes with chartColor", () => {
    const code = encodePreset({ theme: "blue", chartColor: "emerald" })
    expect(code[0]).toBe("b")
    const decoded = decodePreset(code)
    expect(decoded).not.toBeNull()
    expect(decoded!.theme).toBe("blue")
    expect(decoded!.chartColor).toBe("emerald")
  })

  it("should decode old b-prefixed codes with fontHeading defaulting to inherit", () => {
    const decoded = decodePreset("b0")
    expect(decoded).not.toBeNull()
    expect(decoded!.fontHeading).toBe("inherit")
  })

  it("should encode always produces 'b'-prefixed codes", () => {
    const code = encodePreset({})
    expect(code[0]).toBe("b")
  })

  it("should accept both 'a' and 'b' in isPresetCode", () => {
    expect(isPresetCode("a0")).toBe(true)
    expect(isPresetCode("b0")).toBe(true)
    expect(isPresetCode("c0")).toBe(false)
  })
})

describe("v3 custom primary", () => {
  it("should keep producing the same 'b' code when no primary is set", () => {
    expect(encodePreset({})).toBe("b0")
    expect(encodePreset({ primary: undefined })).toBe("b0")
  })

  it("should produce a 'c' code when a primary is set", () => {
    const code = encodePreset({ theme: "blue", primary: "7c3aed" })
    expect(code[0]).toBe("c")
    expect(isPresetCode(code)).toBe(true)
  })

  it("should round-trip the primary with the other fields", () => {
    const config: PresetConfig = {
      style: "lyra",
      baseColor: "olive",
      theme: "olive",
      chartColor: "rose",
      iconLibrary: "phosphor",
      font: "geist",
      fontHeading: "lora",
      radius: "large",
      menuAccent: "bold",
      menuColor: "inverted",
      primary: "7c3aed",
    }
    expect(decodePreset(encodePreset(config))).toEqual(config)
  })

  it("should round-trip the lowest and highest hex values", () => {
    expect(decodePreset(encodePreset({ primary: "000000" }))!.primary).toBe(
      "000000"
    )
    expect(decodePreset(encodePreset({ primary: "ffffff" }))!.primary).toBe(
      "ffffff"
    )
  })

  it("should store the primary in lowercase", () => {
    expect(decodePreset(encodePreset({ primary: "7C3AED" }))!.primary).toBe(
      "7c3aed"
    )
  })

  it("should ignore a primary that is not a 6-digit hex", () => {
    expect(encodePreset({ primary: "#7c3aed" })).toBe("b0")
    expect(encodePreset({ primary: "fff" })).toBe("b0")
    expect(encodePreset({ primary: "gggggg" })).toBe("b0")
  })

  it("should stay within 15 characters for the largest config", () => {
    const config = Object.fromEntries(
      Object.entries({
        style: PRESET_STYLES,
        baseColor: PRESET_BASE_COLORS,
        theme: PRESET_THEMES,
        chartColor: PRESET_CHART_COLORS,
        iconLibrary: PRESET_ICON_LIBRARIES,
        font: PRESET_FONTS,
        fontHeading: PRESET_FONT_HEADINGS,
        radius: PRESET_RADII,
        menuAccent: PRESET_MENU_ACCENTS,
        menuColor: PRESET_MENU_COLORS,
      }).map(([key, values]) => [key, values[values.length - 1]])
    )
    const code = encodePreset({ ...config, primary: "ffffff" })
    expect(code.length).toBeLessThanOrEqual(15)
    expect(isPresetCode(code)).toBe(true)
  })

  it("should not return a primary for 'a' and 'b' codes", () => {
    expect(decodePreset("a0")!.primary).toBeUndefined()
    expect(decodePreset("b0")!.primary).toBeUndefined()
  })

  it("should reject 'c' codes that are too short to hold a hex", () => {
    expect(isPresetCode("c00000")).toBe(false)
    expect(decodePreset("c00000")).toBeNull()
  })

  it("should reject 'c' codes with a hex above ffffff", () => {
    expect(decodePreset("czzzzz0")).toBeNull()
    expect(isValidPreset("czzzzz0")).toBe(false)
  })

  it("should reject 'c' codes longer than 15 characters", () => {
    expect(isPresetCode("c00000123456789A")).toBe(false)
  })

  it("should keep the 10 character limit for 'a' and 'b' codes", () => {
    expect(isPresetCode("b123456789")).toBe(true)
    expect(isPresetCode("b123456789A")).toBe(false)
  })
})

describe("isPresetCode", () => {
  it("should return true for valid preset codes", () => {
    const code = encodePreset(DEFAULT_PRESET_CONFIG)
    expect(isPresetCode(code)).toBe(true)
  })

  it("should return false for empty string", () => {
    expect(isPresetCode("")).toBe(false)
  })

  it("should return false for URLs", () => {
    expect(isPresetCode("https://ui.shadcn.com/init?foo=bar")).toBe(false)
  })

  it("should return false for named presets", () => {
    expect(isPresetCode("radix-nova")).toBe(false)
  })

  it("should return false for strings that are too long", () => {
    expect(isPresetCode("A1234567890")).toBe(false)
  })

  it("should return false for invalid characters after version", () => {
    expect(isPresetCode("A!@#")).toBe(false)
  })
})

describe("isValidPreset", () => {
  it("should return true for encodable presets", () => {
    const code = encodePreset(DEFAULT_PRESET_CONFIG)
    expect(isValidPreset(code)).toBe(true)
  })

  it("should return false for invalid codes", () => {
    expect(isValidPreset("")).toBe(false)
    expect(isValidPreset("c123")).toBe(false)
  })
})

describe("generateRandomPreset", () => {
  it("should produce a valid preset code", () => {
    const code = generateRandomPreset()
    expect(isPresetCode(code)).toBe(true)
    expect(isValidPreset(code)).toBe(true)
  })

  it("should round-trip through decode", () => {
    const code = generateRandomPreset()
    const decoded = decodePreset(code)
    expect(decoded).not.toBeNull()
    const reEncoded = encodePreset(decoded!)
    expect(reEncoded).toBe(code)
  })
})
