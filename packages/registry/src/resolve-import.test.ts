import path from "path"
import { resolvePackageImport } from "@/src/package-imports"
import { getFixturesDir } from "@/src/test-helpers"
import { loadConfig, type ConfigLoaderSuccessResult } from "tsconfig-paths"
import { describe, expect, it } from "vitest"

import {
  isLocalAliasImport,
  resolveImport,
  resolveImportWithMetadata,
} from "./resolve-import"

describe("resolveImport", () => {
  it("resolve import", async () => {
    expect(
      await resolveImport("@/foo/bar", {
        absoluteBaseUrl: "/Users/shadcn/Projects/foobar",
        paths: {
          "@/*": ["./src/*"],
          "~/components/*": ["./src/components/*"],
          "~/lib": ["./src/lib"],
        },
      })
    ).toEqual("/Users/shadcn/Projects/foobar/src/foo/bar")

    expect(
      await resolveImport("~/components/foo/bar/baz", {
        absoluteBaseUrl: "/Users/shadcn/Projects/foobar",
        paths: {
          "@/*": ["./src/*"],
          "~/components/*": ["./src/components/*"],
          "~/lib": ["./src/lib"],
        },
      })
    ).toEqual("/Users/shadcn/Projects/foobar/src/components/foo/bar/baz")

    expect(
      await resolveImport("components/foo/bar", {
        absoluteBaseUrl: "/Users/shadcn/Projects/foobar",
        paths: {
          "components/*": ["./src/app/components/*"],
          "ui/*": ["./src/ui/primities/*"],
          lib: ["./lib"],
        },
      })
    ).toEqual("/Users/shadcn/Projects/foobar/src/app/components/foo/bar")

    expect(
      await resolveImport("lib/utils", {
        absoluteBaseUrl: "/Users/shadcn/Projects/foobar",
        paths: {
          "components/*": ["./src/app/components/*"],
          "ui/*": ["./src/ui/primities/*"],
          lib: ["./lib"],
        },
      })
    ).toEqual("/Users/shadcn/Projects/foobar/lib/utils")
  })

  it("resolve import with base url", async () => {
    const cwd = getFixturesDir("with-base-url")
    const config = (await loadConfig(cwd)) as ConfigLoaderSuccessResult

    expect(await resolveImport("@/components/ui", config)).toEqual(
      path.resolve(cwd, "components/ui")
    )
    expect(await resolveImport("@/lib/utils", config)).toEqual(
      path.resolve(cwd, "lib/utils")
    )
    expect(await resolveImport("foo/bar", config)).toEqual(
      path.resolve(cwd, "foo/bar")
    )
  })

  it("resolve import without base url", async () => {
    const cwd = getFixturesDir("without-base-url")
    const config = (await loadConfig(cwd)) as ConfigLoaderSuccessResult

    expect(await resolveImport("~/components/ui", config)).toEqual(
      path.resolve(cwd, "components/ui")
    )
    expect(await resolveImport("~/lib/utils", config)).toEqual(
      path.resolve(cwd, "lib/utils")
    )
    expect(await resolveImport("foo/bar", config)).toEqual(
      path.resolve(cwd, "foo/bar")
    )
  })
})

describe("resolve package imports", () => {
  const cwd = getFixturesDir("with-package-imports")
  const config = {
    absoluteBaseUrl: cwd,
    paths: {},
    cwd,
  }

  it("resolves wildcard imports that preserve extensions", async () => {
    const result = await resolveImportWithMetadata(
      "#components/button.tsx",
      config
    )

    expect(result).toEqual({
      path: path.resolve(cwd, "src/components/button.tsx"),
      source: "package_imports",
      matchedAlias: "#components/*",
      matchedTarget: "./src/components/*",
      emitMode: "preserve_extension",
    })
  })

  it("resolves wildcard imports that strip extensions", async () => {
    const result = await resolveImportWithMetadata(
      "#components-ext/button",
      config
    )

    expect(result).toEqual({
      path: path.resolve(cwd, "src/components/button.tsx"),
      source: "package_imports",
      matchedAlias: "#components-ext/*",
      matchedTarget: "./src/components/*.tsx",
      emitMode: "strip_extension",
    })
  })

  it("resolves the root alias for wildcard package imports", async () => {
    expect(await resolveImport("#components", config)).toEqual(
      path.resolve(cwd, "src/components")
    )
  })

  it("resolves exact imports and prefers local conditional targets", async () => {
    expect(await resolveImport("#hooks", config)).toEqual(
      path.resolve(cwd, "src/hooks/index.ts")
    )

    expect(await resolveImport("#dep", config)).toEqual(
      path.resolve(cwd, "dep-polyfill.js")
    )
  })

  it("ignores package import targets outside the package", async () => {
    expect(resolvePackageImport("#outside/file", cwd)).toBeNull()
  })

  it("falls back to tsconfig paths when package imports do not match", async () => {
    expect(
      await resolveImportWithMetadata("#/components/ui", {
        absoluteBaseUrl: "/Users/shadcn/Projects/foobar",
        cwd,
        paths: {
          "#/*": ["./src/*"],
        },
      })
    ).toEqual({
      path: "/Users/shadcn/Projects/foobar/src/components/ui",
      source: "tsconfig_paths",
      matchedAlias: "#/*",
      matchedTarget: "./src/components/ui",
      emitMode: "strip_extension",
    })
  })

  it("resolves @/ via tsconfig paths and #/ via package imports in a mixed project", async () => {
    const tsconfigPath = await resolveImportWithMetadata(
      "@/components/button",
      {
        absoluteBaseUrl: cwd,
        cwd,
        paths: {
          "@/*": ["./src/*"],
        },
      }
    )
    expect(tsconfigPath?.source).toBe("tsconfig_paths")
    expect(tsconfigPath?.path).toBe(path.resolve(cwd, "src/components/button"))

    const packageImportPath = await resolveImportWithMetadata(
      "#components/button.tsx",
      {
        absoluteBaseUrl: cwd,
        cwd,
        paths: {
          "@/*": ["./src/*"],
        },
      }
    )
    expect(packageImportPath?.source).toBe("package_imports")
    expect(packageImportPath?.path).toBe(
      path.resolve(cwd, "src/components/button.tsx")
    )
  })
})

describe("resolve workspace package exports", () => {
  const root = getFixturesDir("frameworks", "vite-monorepo-imports")
  const cwd = path.resolve(root, "apps/web")
  const config = {
    absoluteBaseUrl: cwd,
    paths: {},
    cwd,
  }

  it("resolves workspace package wildcard exports for file imports", async () => {
    const result = await resolveImportWithMetadata(
      "@workspace/ui/components/button",
      config
    )

    expect(result).toEqual({
      path: path.resolve(root, "packages/ui/src/components/button.tsx"),
      source: "workspace_package_exports",
      matchedAlias: "@workspace/ui/components/*",
      matchedTarget: "./src/components/*.tsx",
      emitMode: "strip_extension",
    })
  })

  it("resolves bare alias roots from workspace package wildcard exports", async () => {
    expect(await resolveImport("@workspace/ui/components", config)).toEqual(
      path.resolve(root, "packages/ui/src/components")
    )

    expect(await resolveImport("@workspace/ui/lib/utils", config)).toEqual(
      path.resolve(root, "packages/ui/src/lib/utils.ts")
    )
  })

  it("does not treat workspace package exports as local alias imports", () => {
    expect(isLocalAliasImport("@workspace/ui/components/button", "#")).toBe(
      false
    )
  })
})

describe("resolve tsconfig wildcard directory roots", () => {
  const absoluteBaseUrl = path.resolve("test-project")

  it.each(["@/components", "@/components/"])(
    "resolves %s without a literal @ directory",
    async (alias) => {
      expect(
        await resolveImportWithMetadata(alias, {
          absoluteBaseUrl,
          paths: { "@/components/*": ["./components/*"] },
        })
      ).toEqual({
        path: path.resolve(absoluteBaseUrl, "components"),
        source: "tsconfig_paths",
        matchedAlias: "@/components/*",
        matchedTarget: "./components",
        emitMode: "strip_extension",
      })
    }
  )

  it("keeps a specific wildcard root ahead of the generic mapping", async () => {
    expect(
      await resolveImport("@/components", {
        absoluteBaseUrl,
        paths: {
          "@/*": ["./src/*"],
          "@/components/*": ["./components/*"],
        },
      })
    ).toBe(path.resolve(absoluteBaseUrl, "components"))
  })

  it("preserves an explicit root mapping", async () => {
    expect(
      await resolveImport("@/components", {
        absoluteBaseUrl,
        paths: {
          "@/components/*": ["./components/*"],
          "@/components": ["./custom/components"],
        },
      })
    ).toBe(path.resolve(absoluteBaseUrl, "custom/components"))
  })

  it("keeps descendants on their existing wildcard path", async () => {
    expect(
      await resolveImport("@/components/ui/button", {
        absoluteBaseUrl,
        paths: { "@/components/*": ["./components/*"] },
      })
    ).toBe(path.resolve(absoluteBaseUrl, "components/ui/button"))
  })

  it("does not treat an unrelated scoped package as an alias root", async () => {
    expect(
      await resolveImport("@other/components", {
        absoluteBaseUrl,
        paths: { "@/components/*": ["./components/*"] },
      })
    ).toBeNull()
  })
})
