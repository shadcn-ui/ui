// @vitest-environment jsdom
import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeAll, describe, expect, it } from "vitest"

import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/registry/bases/ui-sdk/ui/sheet"

let root: Root | undefined

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  HTMLElement.prototype.showPopover = function () {}
  HTMLElement.prototype.hidePopover = function () {}
  Element.prototype.getAnimations = () => []
})

afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.innerHTML = ""
})

async function renderSheet(
  modal?: React.ComponentProps<typeof Sheet>["modal"]
) {
  const container = document.body.appendChild(document.createElement("div"))
  root = createRoot(container)
  await act(async () =>
    root!.render(
      <Sheet modal={modal} defaultOpen>
        <SheetContent showCloseButton={false}>
          <SheetTitle>Comments</SheetTitle>
        </SheetContent>
      </Sheet>
    )
  )
  return container
}

describe("ui-sdk sheet", () => {
  it("renders an overlay when modal", async () => {
    const container = await renderSheet()

    expect(container.querySelector(".cn-sheet-overlay")).not.toBeNull()
  })

  it.each([false, "trap-focus"] as const)(
    "renders no overlay when modal is %s",
    async (modal) => {
      const container = await renderSheet(modal)

      expect(container.querySelector("[role=dialog]")).not.toBeNull()
      expect(container.querySelector(".cn-sheet-overlay")).toBeNull()
    }
  )
})
