import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { RadioGroup, RadioGroupItem } from "./bases/base/ui/radio-group"

describe("Base UI RadioGroupItem disabled styles", () => {
  it.each([
    { groupDisabled: false, itemDisabled: true },
    { groupDisabled: true, itemDisabled: false },
  ])(
    "uses data-disabled when group disabled is $groupDisabled and item disabled is $itemDisabled",
    ({ groupDisabled, itemDisabled }) => {
      const markup = renderToStaticMarkup(
        <RadioGroup disabled={groupDisabled}>
          <RadioGroupItem disabled={itemDisabled} value="option" />
        </RadioGroup>
      )
      const radio =
        markup.match(/<[^>]*data-slot="radio-group-item"[^>]*>/)?.[0] ?? ""
      const classes = radio.match(/\sclass="([^"]*)"/)?.[1].split(" ")

      expect(radio).toContain('data-disabled=""')
      expect(classes).toEqual(
        expect.arrayContaining([
          "data-disabled:cursor-not-allowed",
          "data-disabled:opacity-50",
        ])
      )
    }
  )
})
