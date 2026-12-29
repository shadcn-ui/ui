import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { Checkbox } from "./bases/base/ui/checkbox"
import { Label } from "./bases/base/ui/label"

function getClasses(markup: string, slot: string) {
  const tag = markup.match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))?.[0]
  return tag?.match(/\sclass="([^"]*)"/)?.[1].split(" ") ?? []
}

describe("Base UI Checkbox disabled styles", () => {
  const markup = renderToStaticMarkup(
    <>
      <Checkbox id="terms" disabled />
      <Label htmlFor="terms">Accept terms</Label>
    </>
  )

  it("styles the checkbox from data-disabled", () => {
    expect(markup).toMatch(/<span[^>]*data-disabled=""[^>]*role="checkbox"/)
    expect(getClasses(markup, "checkbox")).toEqual(
      expect.arrayContaining([
        "peer",
        "data-disabled:cursor-not-allowed",
        "data-disabled:opacity-50",
      ])
    )
  })

  it("styles a sibling label for data-disabled and native disabled peers", () => {
    expect(getClasses(markup, "label")).toEqual(
      expect.arrayContaining([
        "peer-disabled:cursor-not-allowed",
        "peer-data-disabled:cursor-not-allowed",
        "peer-data-disabled:opacity-50",
      ])
    )
  })
})
