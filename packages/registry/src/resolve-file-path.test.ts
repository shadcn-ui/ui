import { describe, expect, it } from "vitest"

import { Config } from "./get-config"
import { resolveFilePath } from "./resolve-file-path"

const config = {
  resolvedPaths: {
    cwd: "/foo/bar",
    components: "/foo/bar/components",
    ui: "/foo/bar/components/ui",
    lib: "/foo/bar/lib",
    hooks: "/foo/bar/hooks",
  },
} as Config

describe("resolveFilePath", () => {
  it("should reject a target that uses the project path alias instead of a placeholder", () => {
    expect(() =>
      resolveFilePath(
        {
          path: "hooks/use-demo.ts",
          type: "registry:hook",
          target: "@/hooks/use-demo.ts",
        },
        config,
        {
          isSrcDir: false,
        }
      )
    ).toThrow('Invalid target path "@/hooks/use-demo.ts".')
  })

  it("should still resolve the documented target placeholders", () => {
    expect(
      resolveFilePath(
        {
          path: "hooks/use-demo.ts",
          type: "registry:hook",
          target: "@hooks/use-demo.ts",
        },
        config,
        {
          isSrcDir: false,
        }
      )
    ).toBe("/foo/bar/hooks/use-demo.ts")
  })
})
