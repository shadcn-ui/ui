import { decodePreset } from "shadcn/preset"
import { describe, expect, it } from "vitest"

import { DEFAULT_CONFIG } from "@/registry/config"

import { buildPresetUrlUpdate, DEFAULT_PRESET_CODE } from "./search-params"

describe("DEFAULT_PRESET_CODE", () => {
  it("decodes to the default config", () => {
    const decoded = decodePreset(DEFAULT_PRESET_CODE)

    expect(decoded?.style).toBe(DEFAULT_CONFIG.style)
    expect(decoded?.style).toBe("rhea")
    expect(decoded?.theme).toBe(DEFAULT_CONFIG.theme)
    expect(decoded?.font).toBe(DEFAULT_CONFIG.font)
  })
})

describe("buildPresetUrlUpdate", () => {
  it("encodes design system params into preset and clears individual keys", () => {
    const update = buildPresetUrlUpdate({
      ...DEFAULT_CONFIG,
      preset: "b0",
      template: "next",
      item: "preview-02",
      size: 100,
      custom: false,
      primary: null,
    })

    expect(update.preset).toBeTypeOf("string")
    expect(update.style).toBeNull()
    expect(update.theme).toBeNull()
    expect(update.baseColor).toBeNull()
  })

  it("preserves template when syncing preset from ?template=start", () => {
    const update = buildPresetUrlUpdate({
      ...DEFAULT_CONFIG,
      preset: "b0",
      template: "start",
      item: "preview-02",
      size: 100,
      custom: false,
      primary: null,
    })

    expect(update.template).toBe("start")
    expect(update.preset).toBeTypeOf("string")
  })

  it("applies non-design-system updates from resolvedUpdates", () => {
    const update = buildPresetUrlUpdate(
      {
        ...DEFAULT_CONFIG,
        preset: "b0",
        template: "next",
        item: "preview-02",
        size: 100,
        custom: false,
        primary: null,
      },
      { template: "vite" }
    )

    expect(update.template).toBe("vite")
  })

  it("keeps the custom primary when a design system param changes", () => {
    const update = buildPresetUrlUpdate(
      {
        ...DEFAULT_CONFIG,
        preset: "b0",
        template: "next",
        item: "preview-02",
        size: 100,
        custom: false,
        primary: "7c3aed",
      },
      { font: "geist" }
    )

    expect(update.primary).toBe("7c3aed")
  })
})
