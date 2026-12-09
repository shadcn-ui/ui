import { afterEach, describe, expect, test, vi } from "vitest"

import { printJson, writeStdout } from "./print-json"

const originalWrite = process.stdout.write

afterEach(() => {
  process.stdout.write = originalWrite
  vi.restoreAllMocks()
})

describe("printJson", () => {
  test("writes the formatted payload and resolves once it is flushed", async () => {
    const writes: string[] = []
    let flushed = false

    process.stdout.write = ((chunk: string, callback?: () => void) => {
      writes.push(chunk)
      // Simulate a slow pipe: the chunk only reaches the OS after a tick.
      setTimeout(() => {
        flushed = true
        callback?.()
      }, 5)
      return true
    }) as typeof process.stdout.write

    await printJson({ items: [{ name: "button" }] })

    expect(flushed).toBe(true)
    expect(writes.join("")).toBe(
      `${JSON.stringify({ items: [{ name: "button" }] }, null, 2)}\n`
    )
  })

  test("rejects when the write fails", async () => {
    const error = new Error("EPIPE")

    process.stdout.write = ((
      _chunk: string,
      callback?: (e?: Error) => void
    ) => {
      callback?.(error)
      return true
    }) as typeof process.stdout.write

    await expect(writeStdout("payload")).rejects.toThrow("EPIPE")
  })
})
