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
      buttonFeedback: "soft-ripple",
      item: "preview-02",
      size: 100,
      custom: false,
    })

    expect(update.template).toBe("start")
    expect(update.buttonFeedback).toBe("soft-ripple")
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
      },
      { template: "vite", buttonFeedback: "ripple" }
    )

    expect(update.template).toBe("vite")
    expect(update.buttonFeedback).toBe("ripple")
  })
})
