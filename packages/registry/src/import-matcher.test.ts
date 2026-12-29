import path from "path"
import { describe, expect, test } from "vitest"

import {
  applyWildcardTarget,
  getImportTargetEmitMode,
  getPatternWildcardValue,
  resolveImportEntryMatch,
  resolveLocalPathTarget,
} from "./import-matcher"

describe("resolveLocalPathTarget", () => {
  test("returns the local path from a plain string target", () => {
    expect(resolveLocalPathTarget("./src/components/*.tsx")).toBe(
      "./src/components/*.tsx"
    )
  })

  test("returns the first local path from an array of targets", () => {
    expect(
      resolveLocalPathTarget(["./src/components/*.tsx", "./fallback/*.tsx"])
    ).toBe("./src/components/*.tsx")
  })

  test("ignores targets that are not local paths", () => {
    expect(resolveLocalPathTarget("acme-ui")).toBeNull()
    expect(resolveLocalPathTarget({})).toBeNull()
    expect(resolveLocalPathTarget(null)).toBeNull()
    expect(resolveLocalPathTarget(undefined)).toBeNull()
  })

  test("prefers the runtime condition over a declaration-file condition", () => {
    // TypeScript requires the `types` condition to come first, so it is the
    // first string in the object even though it never describes the file the
    // CLI should install or resolve against.
    expect(
      resolveLocalPathTarget({
        types: "./src/lib/utils.d.ts",
        default: "./src/lib/utils.ts",
      })
    ).toBe("./src/lib/utils.ts")
  })

  test("prefers the ESM condition when types, import and require are listed", () => {
    expect(
      resolveLocalPathTarget({
        types: "./src/components/*.d.ts",
        import: "./src/components/*.js",
        require: "./src/components/*.cjs",
      })
    ).toBe("./src/components/*.js")
  })

  test("keeps the package order when a dev condition comes before import", () => {
    expect(
      resolveLocalPathTarget({
        development: "./src/components/button.tsx",
        import: "./dist/components/button.js",
      })
    ).toBe("./src/components/button.tsx")
  })

  test("resolves a nested condition object before falling back to default", () => {
    expect(
      resolveLocalPathTarget({
        types: "./src/lib/utils.d.ts",
        node: {
          types: "./src/lib/utils.d.ts",
          import: "./src/lib/utils.mjs",
        },
        default: "./src/lib/utils.js",
      })
    ).toBe("./src/lib/utils.mjs")
  })

  test("falls back to the types condition when it is the only local path", () => {
    expect(
      resolveLocalPathTarget({
        types: "./src/lib/utils.d.ts",
        acme: "acme-runtime",
      })
    ).toBe("./src/lib/utils.d.ts")
  })

  test("walks array branches that only contain condition objects", () => {
    expect(
      resolveLocalPathTarget([
        { types: "./src/a.d.ts", default: "./src/a.ts" },
        "./src/b.ts",
      ])
    ).toBe("./src/a.ts")
  })
})

describe("getImportTargetEmitMode", () => {
  test("strips the extension for a target without a wildcard", () => {
    expect(getImportTargetEmitMode("./src/lib/utils.ts")).toBe(
      "strip_extension"
    )
  })

  test("strips the extension for a wildcard target with a file suffix", () => {
    expect(getImportTargetEmitMode("./src/components/*.tsx")).toBe(
      "strip_extension"
    )
  })

  test("preserves the extension for a bare wildcard target", () => {
    expect(getImportTargetEmitMode("./src/components/*")).toBe(
      "preserve_extension"
    )
  })

  test("preserves the extension for a wildcard target with a directory suffix", () => {
    expect(getImportTargetEmitMode("./src/*/index.ts")).toBe(
      "preserve_extension"
    )
  })
})

describe("getPatternWildcardValue", () => {
  test("captures the wildcard segment", () => {
    expect(getPatternWildcardValue("#components/button", "#components/*")).toBe(
      "button"
    )
  })

  test("matches an exact pattern without a wildcard", () => {
    expect(getPatternWildcardValue("#utils", "#utils")).toBe("")
    expect(getPatternWildcardValue("#other", "#utils")).toBeNull()
  })

  test("allows the bare alias base when asked", () => {
    expect(
      getPatternWildcardValue("#components", "#components/*", {
        allowBareAliasBase: true,
      })
    ).toBe("")
    expect(getPatternWildcardValue("#components", "#components/*")).toBeNull()
  })

  test("honours a pattern suffix", () => {
    expect(getPatternWildcardValue("#a/b.ts", "#a/*.ts")).toBe("b")
    expect(getPatternWildcardValue("#a/b.js", "#a/*.ts")).toBeNull()
  })
})

describe("applyWildcardTarget", () => {
  test("substitutes the wildcard value", () => {
    expect(applyWildcardTarget("./src/components/*.tsx", "button")).toBe(
      "./src/components/button.tsx"
    )
  })

  test("drops the wildcard and its trailing slash for an empty value", () => {
    expect(applyWildcardTarget("./src/components/*", "")).toBe(
      "./src/components"
    )
  })

  test("returns a target without a wildcard unchanged", () => {
    expect(applyWildcardTarget("./src/lib/utils.ts", "button")).toBe(
      "./src/lib/utils.ts"
    )
  })
})

describe("resolveImportEntryMatch", () => {
  const rootDir = "/project"

  test("prefers an exact entry over a wildcard entry", () => {
    const match = resolveImportEntryMatch("#lib/utils", [
      {
        key: "#lib/*",
        aliasBase: "#lib",
        target: "./src/lib/*.ts",
        emitMode: "strip_extension",
        hasWildcard: true,
        rootDir,
      },
      {
        key: "#lib/utils",
        aliasBase: "#lib/utils",
        target: "./src/lib/utils.ts",
        emitMode: "strip_extension",
        hasWildcard: false,
        rootDir,
      },
    ])

    expect(match?.path).toBe(path.join(rootDir, "src/lib/utils.ts"))
    expect(match?.matchedAlias).toBe("#lib/utils")
  })

  test("matches the longest wildcard pattern", () => {
    const match = resolveImportEntryMatch("#components/ui/button", [
      {
        key: "#*",
        aliasBase: "#",
        target: "./src/*",
        emitMode: "preserve_extension",
        hasWildcard: true,
        rootDir,
      },
      {
        key: "#components/*",
        aliasBase: "#components",
        target: "./src/components/*.tsx",
        emitMode: "strip_extension",
        hasWildcard: true,
        rootDir,
      },
    ])

    expect(match?.path).toBe(path.join(rootDir, "src/components/ui/button.tsx"))
    expect(match?.matchedAlias).toBe("#components/*")
  })

  test("returns null when nothing matches", () => {
    expect(resolveImportEntryMatch("@acme/ui/components", [])).toBeNull()
  })
})
