// @vitest-environment jsdom

import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  ToggleGroup as BaseToggleGroup,
  ToggleGroupItem as BaseToggleGroupItem,
} from "@/registry/bases/base/ui/toggle-group"
import {
  ToggleGroup as RadixToggleGroup,
  ToggleGroupItem as RadixToggleGroupItem,
} from "@/registry/bases/radix/ui/toggle-group"

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean
    }
  ).IS_REACT_ACT_ENVIRONMENT = true

  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
  container.remove()
})

async function pressKey(target: HTMLElement, key: string) {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      })
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function getButtons() {
  return Array.from(container.querySelectorAll("button"))
}

describe("Base UI ToggleGroup orientation", () => {
  it("supports ArrowUp and ArrowDown navigation when orientation is vertical", async () => {
    await act(async () => {
      root.render(
        <BaseToggleGroup orientation="vertical">
          <BaseToggleGroupItem value="a">A</BaseToggleGroupItem>
          <BaseToggleGroupItem value="b">B</BaseToggleGroupItem>
        </BaseToggleGroup>
      )
    })

    const group = container.querySelector('[data-slot="toggle-group"]')
    const [buttonA, buttonB] = getButtons()

    expect(group?.getAttribute("data-orientation")).toBe("vertical")

    await act(async () => {
      buttonA.focus()
    })
    expect(document.activeElement).toBe(buttonA)

    await pressKey(buttonA, "ArrowRight")
    expect(document.activeElement).toBe(buttonA)

    await pressKey(buttonA, "ArrowDown")
    expect(document.activeElement).toBe(buttonB)

    await pressKey(buttonB, "ArrowUp")
    expect(document.activeElement).toBe(buttonA)
  })

  it("supports ArrowLeft and ArrowRight navigation by default (horizontal)", async () => {
    await act(async () => {
      root.render(
        <BaseToggleGroup>
          <BaseToggleGroupItem value="a">A</BaseToggleGroupItem>
          <BaseToggleGroupItem value="b">B</BaseToggleGroupItem>
        </BaseToggleGroup>
      )
    })

    const group = container.querySelector('[data-slot="toggle-group"]')
    const [buttonA, buttonB] = getButtons()

    expect(group?.getAttribute("data-orientation")).toBe("horizontal")

    await act(async () => {
      buttonA.focus()
    })

    await pressKey(buttonA, "ArrowDown")
    expect(document.activeElement).toBe(buttonA)

    await pressKey(buttonA, "ArrowRight")
    expect(document.activeElement).toBe(buttonB)

    await pressKey(buttonB, "ArrowLeft")
    expect(document.activeElement).toBe(buttonA)
  })
})

describe("Radix ToggleGroup orientation", () => {
  it("supports ArrowUp and ArrowDown navigation when orientation is vertical", async () => {
    await act(async () => {
      root.render(
        <RadixToggleGroup type="single" orientation="vertical">
          <RadixToggleGroupItem value="a">A</RadixToggleGroupItem>
          <RadixToggleGroupItem value="b">B</RadixToggleGroupItem>
        </RadixToggleGroup>
      )
    })

    const group = container.querySelector('[data-slot="toggle-group"]')
    const [buttonA, buttonB] = getButtons()

    expect(group?.getAttribute("data-orientation")).toBe("vertical")

    await act(async () => {
      buttonA.focus()
    })

    await pressKey(buttonA, "ArrowRight")
    expect(document.activeElement).toBe(buttonA)

    await pressKey(buttonA, "ArrowDown")
    expect(document.activeElement).toBe(buttonB)

    await pressKey(buttonB, "ArrowUp")
    expect(document.activeElement).toBe(buttonA)
  })

  it("supports ArrowLeft and ArrowRight navigation by default (horizontal)", async () => {
    await act(async () => {
      root.render(
        <RadixToggleGroup type="single">
          <RadixToggleGroupItem value="a">A</RadixToggleGroupItem>
          <RadixToggleGroupItem value="b">B</RadixToggleGroupItem>
        </RadixToggleGroup>
      )
    })

    const group = container.querySelector('[data-slot="toggle-group"]')
    const [buttonA, buttonB] = getButtons()

    expect(group?.getAttribute("data-orientation")).toBe("horizontal")

    await act(async () => {
      buttonA.focus()
    })

    await pressKey(buttonA, "ArrowDown")
    expect(document.activeElement).toBe(buttonA)

    await pressKey(buttonA, "ArrowRight")
    expect(document.activeElement).toBe(buttonB)

    await pressKey(buttonB, "ArrowLeft")
    expect(document.activeElement).toBe(buttonA)
  })
})
