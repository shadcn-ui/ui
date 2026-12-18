import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const registryDir = dirname(fileURLToPath(import.meta.url))
const appDir = resolve(registryDir, "..")

// Vaul only starts a drag from its Handle component when `handleOnly` is
// set: the Content handlers return early, and the press/drag handlers live
// on Handle. A plain div styled as a handle can never drag the drawer, so
// every vaul-based drawer must render DrawerPrimitive.Handle.
describe("vaul drawer registry items", () => {
  const sourceFiles = [
    "registry/bases/radix/ui/drawer.tsx",
    "registry/new-york-v4/ui/drawer.tsx",
  ]

  it.each(sourceFiles)("%s renders the vaul Handle", (file) => {
    const source = readFileSync(resolve(appDir, file), "utf-8")

    expect(source).toContain("<DrawerPrimitive.Handle")
    expect(source).not.toMatch(/<div className="[^"]*drawer-handle/)
    expect(source).not.toMatch(/<div className="mx-auto mt-4/)
  })

  // Only the frozen legacy styles are checked here: they have no .tsx
  // source and are maintained by editing the published JSON directly in
  // git. All other styles are generated from the sources checked above.
  const publicFiles = [
    "public/r/styles/default/drawer.json",
    "public/r/styles/new-york/drawer.json",
  ]

  it.each(publicFiles)("%s publishes the vaul Handle", (file) => {
    const source = readFileSync(resolve(appDir, file), "utf-8")

    expect(source).toContain("<DrawerPrimitive.Handle")
    expect(source).not.toContain('<div className=\\"mx-auto mt-4')
  })
})
