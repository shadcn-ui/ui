import os from "os"
import path from "path"
import fs from "fs-extra"
import { afterAll, describe, expect, test } from "vitest"

import {
  getPackageImportAliases,
  resolvePackageImport,
} from "./package-imports"
import { resolveWorkspacePackageExport } from "./workspace"

const tempDirs: string[] = []

function createTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shadcn-workspace-"))
  tempDirs.push(dir)
  return dir
}

function writeJson(filePath: string, value: unknown) {
  fs.ensureDirSync(path.dirname(filePath))
  fs.writeJsonSync(filePath, value, { spaces: 2 })
}

function createWorkspace(options: {
  exports?: Record<string, unknown>
  imports?: Record<string, unknown>
}) {
  const root = createTempDir()

  writeJson(path.join(root, "package.json"), {
    name: "acme",
    private: true,
    workspaces: ["apps/*", "packages/*"],
  })

  const uiPackageRoot = path.join(root, "packages", "ui")

  writeJson(path.join(uiPackageRoot, "package.json"), {
    name: "@acme/ui",
    version: "0.0.0",
    exports: options.exports,
  })

  const appRoot = path.join(root, "apps", "web")

  writeJson(path.join(appRoot, "package.json"), {
    name: "web",
    private: true,
    dependencies: { "@acme/ui": "workspace:*" },
    imports: options.imports,
  })

  return { root, uiPackageRoot, appRoot }
}

afterAll(() => {
  for (const dir of tempDirs) {
    fs.removeSync(dir)
  }
})

describe("resolveWorkspacePackageExport", () => {
  test("resolves a wildcard export to the runtime source, not the declarations", async () => {
    const { appRoot, uiPackageRoot } = createWorkspace({
      exports: {
        "./components/*": {
          types: "./src/components/*.d.ts",
          default: "./src/components/*.tsx",
        },
      },
    })

    const match = await resolveWorkspacePackageExport(
      "@acme/ui/components/button",
      appRoot
    )

    expect(match?.path).toBe(
      path.join(uiPackageRoot, "src", "components", "button.tsx")
    )
    expect(match?.matchedAlias).toBe("@acme/ui/components/*")
    expect(match?.emitMode).toBe("strip_extension")
  })

  test("resolves an exact export to the runtime source, not the declarations", async () => {
    const { appRoot, uiPackageRoot } = createWorkspace({
      exports: {
        "./lib/utils": {
          types: "./src/lib/utils.d.ts",
          default: "./src/lib/utils.ts",
        },
      },
    })

    const match = await resolveWorkspacePackageExport(
      "@acme/ui/lib/utils",
      appRoot
    )

    expect(match?.path).toBe(path.join(uiPackageRoot, "src", "lib", "utils.ts"))
    expect(match?.matchedAlias).toBe("@acme/ui/lib/utils")
  })

  test("prefers the longer export pattern when both match", async () => {
    const { appRoot, uiPackageRoot } = createWorkspace({
      exports: {
        "./*": "./src/*.ts",
        "./components/*": "./src/components/*.tsx",
      },
    })

    const match = await resolveWorkspacePackageExport(
      "@acme/ui/components/button",
      appRoot
    )

    expect(match?.path).toBe(
      path.join(uiPackageRoot, "src", "components", "button.tsx")
    )
    expect(match?.matchedAlias).toBe("@acme/ui/components/*")
  })

  test("returns null for a package that is not part of the workspace", async () => {
    const { appRoot } = createWorkspace({
      exports: { "./components/*": "./src/components/*.tsx" },
    })

    expect(
      await resolveWorkspacePackageExport("react-dom/client", appRoot)
    ).toBeNull()
  })
})

describe("resolvePackageImport", () => {
  test("resolves a wildcard package import to the runtime source", () => {
    const { appRoot } = createWorkspace({
      imports: {
        "#components/*": {
          types: "./src/components/*.d.ts",
          default: "./src/components/*.tsx",
        },
      },
    })

    const match = resolvePackageImport("#components/button", appRoot)

    expect(match?.path).toBe(
      path.join(appRoot, "src", "components", "button.tsx")
    )
    expect(match?.matchedAlias).toBe("#components/*")
  })

  test("resolves an exact package import to the runtime source", () => {
    const { appRoot } = createWorkspace({
      imports: {
        "#utils": {
          types: "./src/lib/utils.d.ts",
          default: "./src/lib/utils.ts",
        },
      },
    })

    const match = resolvePackageImport("#utils", appRoot)

    expect(match?.path).toBe(path.join(appRoot, "src", "lib", "utils.ts"))
    expect(match?.emitMode).toBe("strip_extension")
  })

  test("derives aliases from the configured package imports", () => {
    const { appRoot } = createWorkspace({
      imports: {
        "#components/ui/*": "./src/components/ui/*.tsx",
        "#components/*": "./src/components/*.tsx",
        "#lib/*": "./src/lib/*.ts",
        "#hooks/*": "./src/hooks/*.ts",
      },
    })

    const aliases = getPackageImportAliases(appRoot)

    expect(aliases.components).toBe("#components")
    expect(aliases.ui).toBe("#components/ui")
    expect(aliases.lib).toBe("#lib")
    expect(aliases.hooks).toBe("#hooks")
  })
})
