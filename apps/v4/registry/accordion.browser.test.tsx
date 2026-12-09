import { userEvent } from "@vitest/browser/context"
import { flushSync } from "react-dom"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, expect, test, vi } from "vitest"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./bases/ui-sdk/ui/accordion"

import "./accordion.browser.css"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}))

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(() => {
  root?.unmount()
  container?.remove()
})

test.each(["keyboard", "switch"])(
  "keeps the closing panel at zero height after the exit animation (%s)",
  async (action) => {
    container = document.createElement("div")
    container.className = "style-nova"
    document.body.append(container)
    const accordion = createRoot(container)
    root = accordion
    flushSync(() => {
      accordion.render(
        <Accordion defaultValue={["first"]}>
          <AccordionItem value="first">
            <AccordionTrigger>First item</AccordionTrigger>
            <AccordionContent id="first-panel">
              <p>Collapsible content</p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="second">
            <AccordionTrigger>Second item</AccordionTrigger>
            <AccordionContent>Other content</AccordionContent>
          </AccordionItem>
        </Accordion>
      )
    })

    const panel = container.querySelector<HTMLElement>("#first-panel")!
    const [first, second] = container.querySelectorAll("button")
    expect(first.getAttribute("aria-expanded")).toBe("true")
    await expect
      .poll(() => panel.getBoundingClientRect().height)
      .toBeGreaterThan(0)

    let heightAfterAnimation: number | undefined
    // UI SDK keeps the panel mounted for another frame after the CSS animation
    // stops applying its final keyframe.
    panel.addEventListener("animationend", (event) => {
      if (event.target === panel && event.animationName === "accordion-up") {
        heightAfterAnimation = panel.getBoundingClientRect().height
      }
    })

    if (action === "keyboard") {
      first.focus()
      await userEvent.keyboard("{Enter}")
    } else {
      await userEvent.click(second)
    }

    await expect.poll(() => heightAfterAnimation).toBeDefined()
    expect(heightAfterAnimation).toBe(0)
    await expect.poll(() => panel.isConnected).toBe(false)
    expect(first.getAttribute("aria-expanded")).toBe("false")
    expect(second.getAttribute("aria-expanded")).toBe(
      String(action === "switch")
    )
  }
)
