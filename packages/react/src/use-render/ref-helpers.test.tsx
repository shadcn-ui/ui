// @vitest-environment jsdom

import * as React from "react"
import { describe, expect, it, vi } from "vitest"

import { attachRef, setRef } from "."

type Cleanup = () => void

describe("setRef", () => {
  it("returns the cleanup a callback ref returns", () => {
    const cleanup: Cleanup = vi.fn()
    const ref = vi.fn<() => Cleanup>(() => cleanup)
    const node = document.createElement("div")

    const teardown = setRef(ref, node)

    expect(ref).toHaveBeenCalledWith(node)
    expect(teardown).toBe(cleanup)
  })

  it("detaches a callback ref with null when it returns no cleanup", () => {
    const ref = vi.fn()
    const node = document.createElement("div")

    setRef(ref, node)?.()

    expect(ref.mock.calls).toEqual([[node], [null]])
  })

  it("sets and clears an object ref", () => {
    const objectRef = React.createRef<HTMLElement>()
    const node = document.createElement("div")

    setRef(objectRef, node)?.()

    expect(objectRef.current).toBeNull()
  })

  it("accepts an absent ref", () => {
    expect(setRef(undefined, null)).toBeUndefined()
  })
})

describe("attachRef", () => {
  it("clears internal state and runs the consumer cleanup on teardown", () => {
    const order: string[] = []
    const cleanup = () => {
      order.push("consumer")
    }
    const ref = () => cleanup
    const node = document.createElement("div")

    const teardown = attachRef(
      () => {
        order.push("internal")
      },
      ref,
      node
    )
    teardown()

    expect(order).toEqual(["internal", "consumer"])
  })

  it("clears internal state when the consumer ref returns nothing", () => {
    const clear = vi.fn()
    const ref = vi.fn()
    const node = document.createElement("div")

    attachRef(clear, ref, node)()

    expect(clear).toHaveBeenCalledTimes(1)
    expect(ref).toHaveBeenLastCalledWith(null)
  })

  it("clears internal state when there is no consumer ref", () => {
    const clear = vi.fn()

    attachRef(clear, undefined, document.createElement("div"))()

    expect(clear).toHaveBeenCalledTimes(1)
  })
})
