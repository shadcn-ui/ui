import { getShadcnRegistryIndex } from "@shadcn/registry/internal/registry/api"
import { describe, expect, it, vi } from "vitest"

import { docs, normalizeLinks, resolveDocsBase } from "./docs"

vi.mock("@shadcn/registry/internal/get-config", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@shadcn/registry/internal/get-config")
  >()),
  getConfig: vi.fn(async () => null),
}))

vi.mock("@shadcn/registry/internal/registry/api", () => ({
  getShadcnRegistryIndex: vi.fn(),
}))

vi.mock(
  "@shadcn/registry/internal/registry/constants",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@shadcn/registry/internal/registry/constants")
    >()),
    SHADCN_URL: "http://localhost:4000",
  })
)

describe("resolveDocsBase", () => {
  it("accepts aria explicitly", () => {
    expect(resolveDocsBase("aria", undefined)).toBe("aria")
    expect(docs.helpInformation()).toContain("base, radix, aria, or ui-sdk")
  })

  it("infers aria from the project style", () => {
    expect(resolveDocsBase(undefined, "aria-nova")).toBe("aria")
  })

  it("rejects unsupported bases", () => {
    expect(() => resolveDocsBase("unsupported", undefined)).toThrow(
      "Expected one of: radix, base, aria"
    )
  })
})

describe("normalizeLinks", () => {
  it("points ui.shadcn.com links at SHADCN_URL", () => {
    expect(
      normalizeLinks({
        doc: "https://ui.shadcn.com/docs/components/button",
        home: "https://ui.shadcn.com",
      })
    ).toEqual({
      doc: "http://localhost:4000/docs/components/button",
      home: "http://localhost:4000",
    })
  })

  it("leaves other hosts alone", () => {
    const links = {
      lookalike: "https://ui.shadcn.com.example.com/docs",
      other: "https://base-ui.com/react/components/button",
    }
    expect(normalizeLinks(links)).toEqual(links)
  })
})

it("keeps docs JSON parseable when a component has no documentation links", async () => {
  vi.mocked(getShadcnRegistryIndex).mockResolvedValue([
    { name: "example", type: "registry:ui" },
    {
      name: "button",
      type: "registry:ui",
      meta: { links: { radix: { docs: "https://example.com/button" } } },
    },
  ])
  const stdout = vi.spyOn(console, "log").mockImplementation(() => {})
  const stderr = vi.spyOn(console, "warn").mockImplementation(() => {})
  try {
    await docs.parseAsync(["example", "button", "--base", "radix", "--json"], {
      from: "user",
    })
    const output = stdout.mock.calls.map((args) => args.join(" ")).join("\n")
    expect(JSON.parse(output)).toEqual({
      base: "radix",
      results: [
        {
          component: "button",
          base: "radix",
          links: { docs: "https://example.com/button" },
        },
      ],
    })
    expect(stderr).toHaveBeenCalledWith(
      expect.stringContaining("No documentation links available")
    )
  } finally {
    stdout.mockRestore()
    stderr.mockRestore()
  }
})
