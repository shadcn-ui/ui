import { afterEach, describe, expect, it, vi } from "vitest"

import { lowerEvents } from "./lower"
import { createTurnStream } from "./stream"
import { readStream } from "./test-utils"

describe("createTurnStream", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("plays chunks through the encoder in order", async () => {
    const steps = lowerEvents(
      [
        {
          kind: "text",
          id: "text-1",
          text: "Hi",
          options: { mode: "instant" },
        },
      ],
      { delayMs: 0 }
    )
    const chunks = await readStream(
      createTurnStream(steps, (chunk) => ({ encoded: chunk.type }))
    )

    expect(chunks).toEqual([
      { encoded: "start" },
      { encoded: "text-start" },
      { encoded: "text-delta" },
      { encoded: "text-end" },
      { encoded: "finish" },
    ])
  })

  it("skips chunks when the encoder returns null and expands arrays", async () => {
    const steps = lowerEvents(
      [
        {
          kind: "text",
          id: "text-1",
          text: "Hi",
          options: { mode: "instant" },
        },
      ],
      { delayMs: 0 }
    )
    const chunks = await readStream(
      createTurnStream(steps, (chunk) => {
        if (chunk.type === "finish") {
          return null
        }

        if (chunk.type === "text-delta") {
          return [chunk.type, chunk.type]
        }

        return chunk.type
      })
    )

    expect(chunks).toEqual([
      "start",
      "text-start",
      "text-delta",
      "text-delta",
      "text-end",
    ])
  })

  it("waits for sleep steps", async () => {
    const steps = lowerEvents(
      [
        { kind: "sleep", delayMs: 60, phase: "before-start" },
        {
          kind: "text",
          id: "text-1",
          text: "Hi",
          options: { mode: "instant" },
        },
      ],
      { delayMs: 0 }
    )
    const startedAt = Date.now()
    const chunks = await readStream(
      createTurnStream(steps, (chunk) => chunk.type)
    )

    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(40)
    expect(chunks[0]).toBe("start")
  })

  it("closes silently when aborted during before-start sleeps", async () => {
    const steps = lowerEvents(
      [{ kind: "sleep", delayMs: 500, phase: "before-start" }],
      {
        delayMs: 0,
      }
    )
    const controller = new AbortController()
    const startedAt = Date.now()
    const streamPromise = readStream(
      createTurnStream(steps, (chunk) => chunk.type, controller.signal)
    )

    setTimeout(() => controller.abort(), 10)

    expect(await streamPromise).toEqual([])
    expect(Date.now() - startedAt).toBeLessThan(250)
  })

  it("closes without chunks when the signal is already aborted", async () => {
    const steps = lowerEvents(
      [
        {
          kind: "text",
          id: "text-1",
          text: "Hi",
          options: { mode: "instant" },
        },
      ],
      { delayMs: 0 }
    )
    const controller = new AbortController()

    controller.abort()

    const chunks = await readStream(
      createTurnStream(steps, (chunk) => chunk.type, controller.signal)
    )

    expect(chunks).toEqual([])
  })

  it("clears the sleep timer when the consumer cancels the stream", async () => {
    vi.useFakeTimers()

    const encode = vi.fn((chunk: { type: string }) => chunk.type)
    const stream = createTurnStream(
      [
        { kind: "chunk", chunk: { type: "start" } },
        { kind: "sleep", delayMs: 30 },
        { kind: "chunk", chunk: { type: "text-start", id: "text-1" } },
        { kind: "chunk", chunk: { type: "text-end", id: "text-1" } },
        { kind: "close" },
      ],
      encode
    )
    const reader = stream.getReader()

    expect((await reader.read()).value).toBe("start")
    expect(vi.getTimerCount()).toBe(1)

    await reader.cancel()

    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(30)
    expect(encode).toHaveBeenCalledTimes(1)
    expect(await reader.read()).toEqual({ done: true, value: undefined })
  })

  it.each([
    { elapsed: 0, phase: "while sleeping" },
    { elapsed: 30, phase: "just after the timer fires" },
  ])("ignores abort after cancellation $phase", async ({ elapsed }) => {
    vi.useFakeTimers()

    const controller = new AbortController()
    const close = vi.spyOn(ReadableStreamDefaultController.prototype, "close")
    const encode = vi.fn((chunk: { type: string }) => chunk.type)
    const reader = createTurnStream(
      [
        { kind: "chunk", chunk: { type: "start" } },
        { kind: "sleep", delayMs: 30 },
        { kind: "close" },
      ],
      encode,
      controller.signal
    ).getReader()

    expect((await reader.read()).value).toBe("start")
    vi.advanceTimersByTime(elapsed)
    const cancellation = reader.cancel()
    controller.abort()
    await cancellation
    await vi.advanceTimersByTimeAsync(30)

    expect(encode).toHaveBeenCalledTimes(1)
    expect(close).not.toHaveBeenCalled()
    expect(await reader.read()).toEqual({ done: true, value: undefined })
  })

  it("emits an abort chunk when aborted mid-stream", async () => {
    vi.useFakeTimers()

    const steps = lowerEvents(
      [
        { kind: "sleep", delayMs: 500, phase: "after-start" },
        {
          kind: "text",
          id: "text-1",
          text: "Hi",
          options: { mode: "instant" },
        },
      ],
      { delayMs: 0 }
    )
    const controller = new AbortController()
    const streamPromise = readStream(
      createTurnStream(steps, (chunk) => chunk.type, controller.signal)
    )

    expect(vi.getTimerCount()).toBe(1)
    controller.abort()
    expect(vi.getTimerCount()).toBe(0)
    expect(await streamPromise).toEqual(["start", "abort"])
  })
})
