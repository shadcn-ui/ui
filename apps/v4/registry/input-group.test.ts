import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const registryDir = dirname(fileURLToPath(import.meta.url))
const appDir = resolve(registryDir, "..")
const stylesDir = resolve(registryDir, "styles")

const styleFiles = readdirSync(stylesDir)
  .filter((name) => name.startsWith("style-") && name.endsWith(".css"))
  .sort()
  .map((name) => join(stylesDir, name))

function getInputGroupRule(css: string) {
  const match = css.match(/\.cn-input-group\s*\{([^}]*)\}/)
  return match?.[1] ?? ""
}

describe("ui-sdk input-group", () => {
  it("ignores clicks inside descendant [popover] popups in InputGroupAddon", () => {
    const file = resolve(registryDir, "bases/ui-sdk/ui/input-group.tsx")
    const source = readFileSync(file, "utf-8")

    expect(source).toContain('closest("[popover]")')
    expect(source).toContain("e.currentTarget.contains(popover)")
    expect(source).not.toContain('closest("button, [popover]")')
  })

  it.each(styleFiles.map((file) => [relative(appDir, file), file]))(
    "%s excludes [popover] descendants from .cn-input-group state selectors",
    (_, file) => {
      const css = readFileSync(file, "utf-8")
      const rule = getInputGroupRule(css)

      expect(rule).not.toBe("")
      expect(rule).not.toContain(
        "has-[[data-slot=input-group-control]:focus-visible]"
      )
      expect(rule).not.toContain("has-[[data-slot][aria-invalid=true]]")
      expect(rule).not.toMatch(/\bhas-disabled:/)

      expect(rule).toContain(
        "has-[>[data-slot=input-group-control]:focus-visible,>:not([popover])>[data-slot=input-group-control]:focus-visible]"
      )
      expect(rule).toContain(
        "has-[>[data-slot][aria-invalid=true],>:not([popover])>[data-slot][aria-invalid=true]]"
      )

      if (rule.includes(":disabled")) {
        expect(rule).toContain("has-[>:disabled,>:not([popover])>:disabled]")
      }
    }
  )
})
