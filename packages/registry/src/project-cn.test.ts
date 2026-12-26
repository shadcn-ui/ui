import os from "os"
import path from "path"
import type { Config } from "@/src/get-config"
import fs from "fs-extra"
import { afterEach, describe, expect, it } from "vitest"

import { definesOwnCn, hasProjectCn, isUtilsFile } from "./project-cn"

describe("definesOwnCn", () => {
  it.each([
    [
      "an extendTailwindMerge cn",
      `import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

const twMerge = extendTailwindMerge({})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}`,
    ],
    [
      "a createTailwindMerge cn",
      `import { createTailwindMerge, getDefaultConfig } from "tailwind-merge"
const merge = createTailwindMerge(getDefaultConfig)
export const cn = (...inputs: string[]) => merge(inputs.join(" "))`,
    ],
    [
      "a cn built with cn/config",
      `import { createCn } from "cn/config"
const cn = createCn({})
export { cn }`,
    ],
  ])("is true for %s", (_, code) => {
    expect(definesOwnCn(code)).toBe(true)
  })

  it.each([
    ["the default re-export", `export { cn } from "cn"`],
    ["a star re-export", `export * from "cn"`],
    [
      "an imported and re-exported cn",
      `import { cn } from "cn"\nexport { cn }`,
    ],
    ["a file without cn", `export function other() {}`],
    [
      "the stock twMerge(clsx()) helper",
      `import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}`,
    ],
  ])("is false for %s", (_, code) => {
    expect(definesOwnCn(code)).toBe(false)
  })
})

describe("hasProjectCn", () => {
  const dirs: string[] = []
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((dir) => fs.remove(dir)))
  })

  async function project(utils: string | null) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "project-cn-"))
    dirs.push(dir)
    if (utils !== null) {
      await fs.outputFile(path.join(dir, "lib/utils.ts"), utils)
    }
    return {
      aliases: { utils: "@/lib/utils" },
      resolvedPaths: { utils: path.join(dir, "lib/utils") },
    } as unknown as Config
  }

  it("reads the utils file behind the resolved alias", async () => {
    expect(
      await hasProjectCn(
        await project(
          `import { extendTailwindMerge } from "tailwind-merge"\nconst m = extendTailwindMerge({})\nexport const cn = (...a: string[]) => m(a.join(" "))`
        )
      )
    ).toBe(true)
    expect(await hasProjectCn(await project(`export { cn } from "cn"`))).toBe(
      false
    )
  })

  it("is false without a utils file or alias", async () => {
    expect(await hasProjectCn(await project(null))).toBe(false)
    expect(
      await hasProjectCn({
        aliases: {},
        resolvedPaths: {},
      } as unknown as Config)
    ).toBe(false)
  })
})

describe("isUtilsFile", () => {
  const config = {
    resolvedPaths: { utils: "/app/lib/utils" },
  } as unknown as Config

  it("matches the utils module whatever its extension", () => {
    expect(isUtilsFile("/app/lib/utils.ts", config)).toBe(true)
    expect(isUtilsFile("/app/lib/utils.tsx", config)).toBe(true)
    expect(isUtilsFile("/app/lib/utils/index.ts", config)).toBe(true)
    expect(isUtilsFile("/app/components/ui/button.tsx", config)).toBe(false)
  })
})
