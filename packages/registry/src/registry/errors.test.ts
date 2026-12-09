import { REGISTRY_URL } from "@/src/registry/constants"
import { RegistryNotFoundError } from "@/src/registry/errors"
import { describe, expect, it } from "vitest"

const itemUrl = (path: string) =>
  new URL(path, REGISTRY_URL.replace(/\/?$/, "/")).toString()

describe("RegistryNotFoundError", () => {
  it("keeps the generic suggestion for current styles", () => {
    const error = new RegistryNotFoundError(
      itemUrl("styles/new-york-v4/native-select.json")
    )

    expect(error.suggestion).toBe(
      "Check if the item name is correct and the registry URL is accessible."
    )
  })

  it("explains that the default style is deprecated", () => {
    const error = new RegistryNotFoundError(
      itemUrl("styles/default/native-select.json")
    )

    expect(error.suggestion).toContain(
      'If "native-select" is a newer component, it is not published for the deprecated "default" style.'
    )
    expect(error.suggestion).toContain("/docs/components-json#style")
  })

  it("explains that new-york for Tailwind v3 is no longer updated", () => {
    const error = new RegistryNotFoundError(
      itemUrl("styles/new-york/combobox.json")
    )

    expect(error.suggestion).toContain(
      'If "combobox" is a newer component, it is only published for Tailwind v4.'
    )
    expect(error.suggestion).toContain('"tailwind.config" is set')
    expect(error.suggestion).toContain("/docs/tailwind-v4")
  })

  it("keeps the generic suggestion for other registries", () => {
    const error = new RegistryNotFoundError(
      "https://example.com/r/styles/default/native-select.json"
    )

    expect(error.suggestion).toBe(
      "Check if the item name is correct and the registry URL is accessible."
    )
  })

  it("matches the registry URL by origin and path", () => {
    const registryUrl = new URL(REGISTRY_URL)
    const error = new RegistryNotFoundError(
      `${registryUrl.protocol}//${registryUrl.host.toUpperCase()}${registryUrl.pathname.replace(/\/$/, "")}/styles/default/native-select.json`
    )

    expect(error.suggestion).toContain('"default" style')
  })

  it("prints the decoded item name", () => {
    const error = new RegistryNotFoundError(
      itemUrl("styles/default/my%20comp.json")
    )

    expect(error.suggestion).toContain('If "my comp" is a newer component')
  })
})
