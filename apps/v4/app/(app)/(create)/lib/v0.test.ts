import { rawConfigSchema } from "shadcn/schema"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { DEFAULT_CONFIG } from "@/registry/config"
import { buildV0Payload } from "@/app/(app)/(create)/lib/v0"

vi.mock("shadcn/schema", async () => {
  return await vi.importActual("shadcn/schema")
})

vi.mock("shadcn/utils", async () => {
  const actual = (await vi.importActual("shadcn/utils")) as {
    transformFont: unknown
  }

  return {
    transformFont: actual.transformFont,
    transformIcons: async ({ sourceFile }: { sourceFile: unknown }) =>
      sourceFile,
    transformMenu: async ({ sourceFile }: { sourceFile: unknown }) =>
      sourceFile,
    transformRender: async ({ sourceFile }: { sourceFile: unknown }) =>
      sourceFile,
  }
})

vi.mock("@/registry/bases/__index__", () => ({
  Index: {
    base: {
      button: {
        name: "button",
        type: "registry:ui",
      },
      "button-ripple": {
        name: "button-ripple",
        type: "registry:ui",
      },
      "button-soft-ripple": {
        name: "button-soft-ripple",
        type: "registry:ui",
      },
      card: {
        name: "card",
        type: "registry:ui",
      },
    },
    radix: {
      button: {
        name: "button",
        type: "registry:ui",
      },
      "button-ripple": {
        name: "button-ripple",
        type: "registry:ui",
      },
      "button-soft-ripple": {
        name: "button-soft-ripple",
        type: "registry:ui",
      },
      card: {
        name: "card",
        type: "registry:ui",
      },
    },
  },
}))

vi.mock("@/app/(app)/(create)/lib/api", () => ({
  getItemsForBase: vi.fn(async () => [{ name: "button", type: "registry:ui" }]),
}))

describe("buildV0Payload", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = "http://example.test"

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        const name = url.split("/").pop()?.replace(".json", "") ?? "component"
        const files =
          name === "button-ripple" || name === "button-soft-ripple"
            ? [
                {
                  path: `registry/new-york-v4/ui/${name}.tsx`,
                  type: "registry:ui",
                  target: "@ui/button.tsx",
                  content: `export function Button() { return <button data-feedback="${name}" /> }`,
                },
                {
                  path: "registry/new-york-v4/ui/button-ripple-client.tsx",
                  type: "registry:ui",
                  target: "@ui/button-ripple-client.tsx",
                  content:
                    "export function ButtonRippleClient() { return null }",
                },
              ]
            : [
                {
                  path: `registry/base-nova/ui/${name}.tsx`,
                  type: "registry:ui",
                  content: `import * as React from "react"\n\nexport function Component() {\n  return <div className="cn-font-heading text-xl" />\n}\n`,
                },
              ]

        return new Response(
          JSON.stringify({
            name,
            type: "registry:ui",
            dependencies:
              name === "button-ripple" || name === "button-soft-ripple"
                ? ["@base-ripple/react"]
                : undefined,
            css:
              name === "button-ripple" || name === "button-soft-ripple"
                ? { '@import "@base-ripple/react/styles.css"': {} }
                : undefined,
            files,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
            },
          }
        )
      })
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.NEXT_PUBLIC_APP_URL
  })

  it("rewrites cn-font-heading to font-heading when heading inherits the body font", async () => {
    const payload = await buildV0Payload({
      ...DEFAULT_CONFIG,
      item: undefined,
      fontHeading: "inherit",
    })

    const cardFile = payload.files?.find(
      (file) => file.target === "components/ui/card.tsx"
    )

    expect(cardFile?.content).toContain("font-heading")
    expect(cardFile?.content).not.toContain("cn-font-heading")
  })

  it("rewrites cn-font-heading to font-heading when a distinct heading font is selected", async () => {
    const payload = await buildV0Payload({
      ...DEFAULT_CONFIG,
      item: undefined,
      fontHeading: "playfair-display",
    })

    const cardFile = payload.files?.find(
      (file) => file.target === "components/ui/card.tsx"
    )

    expect(cardFile?.content).toContain("font-heading")
    expect(cardFile?.content).not.toContain("cn-font-heading")
  })

  it("rejects an item that is not in the base's allowed set", async () => {
    await expect(
      buildV0Payload({
        ...DEFAULT_CONFIG,
        item: "../../evil",
      })
    ).rejects.toThrow(/Unknown item/)
  })

  it("does not reject a valid item as unknown", async () => {
    await expect(
      buildV0Payload({
        ...DEFAULT_CONFIG,
        item: "button",
      })
    ).resolves.toBeDefined()
  })

  it.each([
    ["ripple", "button-ripple"],
    ["soft-ripple", "button-soft-ripple"],
  ] as const)(
    "exports the %s button feedback implementation",
    async (feedback, itemName) => {
      const payload = await buildV0Payload({
        ...DEFAULT_CONFIG,
        item: undefined,
        buttonFeedback: feedback,
      })
      const buttonFiles = payload.files?.filter(
        (file) => file.target === "components/ui/button.tsx"
      )
      const rippleClientFile = payload.files?.find(
        (file) => file.target === "components/ui/button-ripple-client.tsx"
      )
      const globalsCss = payload.files?.find(
        (file) => file.target === "app/globals.css"
      )
      const componentsJson = payload.files?.find(
        (file) => file.target === "components.json"
      )

      expect(buttonFiles).toHaveLength(1)
      expect(buttonFiles?.[0]?.content).toContain(itemName)
      expect(rippleClientFile).toBeDefined()
      expect(globalsCss?.content).toContain(
        '@import "@base-ripple/react/styles.css";'
      )
      expect(payload.dependencies).toContain("@base-ripple/react")
      expect(
        rawConfigSchema.parse(JSON.parse(componentsJson?.content ?? "{}"))
          .buttonFeedback
      ).toBe(feedback)
    }
  )
})
