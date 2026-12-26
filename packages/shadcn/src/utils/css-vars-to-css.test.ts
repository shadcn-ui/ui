import { describe, expect, it } from "vitest"

import { cssVarsToCss } from "./css-vars-to-css"

const cssVars = {
  theme: { radius: "0.625rem" },
  light: { primary: "oklch(0.5 0.2 260)" },
  dark: { primary: "oklch(0.7 0.2 260)" },
}

describe("cssVarsToCss", () => {
  it("writes a theme into an empty stylesheet for Tailwind v4 by default", async () => {
    const css = await cssVarsToCss(cssVars)

    expect(css).toContain("@custom-variant dark (&:is(.dark *));")
    expect(css).toMatch(/:root \{[^}]*--primary: oklch\(0.5 0.2 260\)/)
    expect(css).toMatch(/\.dark \{[^}]*--primary: oklch\(0.7 0.2 260\)/)
    expect(css).toMatch(
      /@theme inline \{[^}]*--color-primary: var\(--primary\)/
    )
  })

  it("writes into the given stylesheet, replacing variables it defines", async () => {
    const css = await cssVarsToCss(cssVars, {
      input: `@import "tailwindcss";\n\n:root {\n  --primary: red;\n}\n`,
    })

    expect(css.startsWith(`@import "tailwindcss";`)).toBe(true)
    expect(css).toContain("--primary: oklch(0.5 0.2 260)")
    expect(css).not.toContain("--primary: red")
  })

  it("keeps existing variables with overwriteCssVars: false", async () => {
    const css = await cssVarsToCss(
      { light: { primary: "oklch(0.5 0.2 260)", accent: "oklch(0.9 0 0)" } },
      {
        input: `@import "tailwindcss";\n\n:root {\n  --primary: red;\n}\n`,
        overwriteCssVars: false,
      }
    )

    expect(css).toContain("--primary: red")
    expect(css).toContain("--accent: oklch(0.9 0 0)")
  })

  it("returns the input unchanged when there are no variables", async () => {
    const input = `@import "tailwindcss";\n`
    expect(await cssVarsToCss({}, { input })).toBe(input)
    expect(await cssVarsToCss({ light: {} })).toBe("")
  })

  it("has no leading blank line for a whitespace-only input", async () => {
    expect(
      (await cssVarsToCss(cssVars, { input: "\n" })).startsWith(
        "@custom-variant"
      )
    ).toBe(true)
  })

  it("supports Tailwind v3", async () => {
    const css = await cssVarsToCss(cssVars, { tailwindVersion: "v3" })

    expect(css).toContain("@layer base")
    expect(css).not.toContain("@theme inline")
  })

  it("rejects cssVars that are not a registry item's cssVars", async () => {
    await expect(
      cssVarsToCss({ light: { primary: 1 } } as never)
    ).rejects.toThrow()
  })
})
