import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { Calendar } from "../styles/ui-sdk-nova/ui/calendar"

const registryDir = dirname(fileURLToPath(import.meta.url))
const appDir = resolve(registryDir, "..")

function findFiles(dir: string, fileName: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)

    if (entry.isDirectory()) {
      return findFiles(path, fileName)
    }

    return entry.name === fileName ? [path] : []
  })
}

describe("calendar registry items", () => {
  const dayPickerSources = [
    ...findFiles(resolve(appDir, "registry/bases"), "calendar.tsx"),
    ...findFiles(resolve(appDir, "registry/new-york-v4"), "calendar.tsx"),
    ...findFiles(resolve(appDir, "styles"), "calendar.tsx"),
  ]
    .map((file) => [relative(appDir, file), readFileSync(file, "utf-8")])
    .filter(([, source]) => source.includes('from "react-day-picker"'))

  // Only the frozen legacy styles are checked here: they have no .tsx source
  // and are maintained by editing the published JSON directly in git. All
  // other styles are generated from the sources checked above.
  const publicFiles = [
    ...findFiles(resolve(appDir, "public/r/styles/default"), "calendar.json"),
    ...findFiles(resolve(appDir, "public/r/styles/new-york"), "calendar.json"),
  ]

  it.each(dayPickerSources)(
    "%s uses the react-day-picker v10 month_grid class key",
    (_, source) => {
      expect(source).not.toContain('table: "w-full border-collapse"')
      expect(source).toContain(
        'month_grid: cn("w-full border-collapse", defaultClassNames.month_grid)'
      )
    }
  )

  it.each(["label", "dropdown"] as const)(
    "keeps the UI SDK %s outside the calendar grid",
    (captionLayout) => {
      const html = renderToStaticMarkup(
        createElement(Calendar, {
          captionLayout,
          defaultValue: "2026-12-04",
          locale: "en",
          mode: "single",
        })
      )
      const [header, grid] = html.split("<table")

      expect(grid).toContain('role="grid"')
      expect(grid).toContain('aria-label="December 2026"')
      expect(grid).not.toMatch(/<(h2|select)\b/)

      if (captionLayout === "label") {
        expect(header).toMatch(/<h2[^>]*aria-live="polite"[^>]*>December 2026/)
      } else {
        expect(header).toContain('aria-label="Month"')
        expect(header).toContain('aria-label="Year"')
      }
    }
  )

  it.each(publicFiles.map((file) => [relative(appDir, file), file]))(
    "%s publishes the react-day-picker v10 month_grid class key",
    (_, file) => {
      const source = readFileSync(file, "utf-8")

      expect(source).not.toContain('table: \\"w-full border-collapse\\"')
      expect(source).toContain(
        'month_grid: cn(\\"w-full border-collapse\\", defaultClassNames.month_grid)'
      )
    }
  )
})
