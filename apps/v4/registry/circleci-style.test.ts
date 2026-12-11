import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { generate, HEADER_TEXT } from "../scripts/generate-circleci-style"

const stylesDir = resolve(dirname(fileURLToPath(import.meta.url)), "styles")

describe("circleci style", () => {
  // style-circleci.css is derived from style-vega.css. When upstream changes
  // vega, this fails until `pnpm style:circleci` is run and the result committed.
  it("is up to date with style-vega.css", () => {
    const vega = readFileSync(resolve(stylesDir, "style-vega.css"), "utf-8")
    const committed = readFileSync(
      resolve(stylesDir, "style-circleci.css"),
      "utf-8"
    )

    expect(committed).toBe(HEADER_TEXT + generate(vega))
  })
})
