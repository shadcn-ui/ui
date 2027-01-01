// @vitest-environment jsdom

import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { MessageScroller as MessageScrollerPrimitive } from "."

const MessageScrollerProvider = MessageScrollerPrimitive.Provider
const MessageScroller = MessageScrollerPrimitive.Root
const MessageScrollerViewport = MessageScrollerPrimitive.Viewport
const MessageScrollerContent = MessageScrollerPrimitive.Content
const MessageScrollerItem = MessageScrollerPrimitive.Item

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function Harness({
  busy,
  live,
  messages,
}: {
  busy?: boolean | "true"
  live?: "off" | "polite"
  messages: string[]
}) {
  return (
    <MessageScrollerProvider>
      <MessageScroller>
        <MessageScrollerViewport data-testid="viewport">
          <MessageScrollerContent
            aria-busy={busy}
            aria-live={live}
            data-testid="content"
          >
            {messages.map((message) => (
              <MessageScrollerItem key={message} messageId={message}>
                {message}
              </MessageScrollerItem>
            ))}
          </MessageScrollerContent>
        </MessageScrollerViewport>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}

describe("MessageScroller announcements", () => {
  let container: HTMLDivElement
  let root: Root
  let originalResizeObserver: typeof ResizeObserver
  let originalScrollTo: typeof HTMLElement.prototype.scrollTo

  beforeEach(() => {
    ;(
      globalThis as typeof globalThis & {
        IS_REACT_ACT_ENVIRONMENT?: boolean
      }
    ).IS_REACT_ACT_ENVIRONMENT = true

    originalResizeObserver = window.ResizeObserver
    originalScrollTo = HTMLElement.prototype.scrollTo
    window.ResizeObserver =
      NoopResizeObserver as unknown as typeof ResizeObserver
    HTMLElement.prototype.scrollTo = () => {}

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    window.ResizeObserver = originalResizeObserver
    HTMLElement.prototype.scrollTo = originalScrollTo
    vi.useRealTimers()
  })

  it("turns off the transcript live region and announces new messages in a status region", async () => {
    act(() => root.render(<Harness messages={["message-1"]} />))

    const content = container.querySelector<HTMLElement>(
      "[data-testid=content]"
    )!
    const announcer = container.querySelector<HTMLElement>(
      "[data-message-scroller-announcer]"
    )!

    expect(content.getAttribute("role")).toBe("log")
    expect(content.getAttribute("aria-live")).toBe("off")
    expect(announcer.getAttribute("role")).toBe("status")
    expect(announcer.getAttribute("aria-live")).toBe("polite")
    expect(announcer.textContent).toBe("")

    await act(async () => {
      root.render(<Harness messages={["message-1", "message-2"]} />)
      await Promise.resolve()
    })
    expect(announcer.textContent).toBe("message-2")

    await act(async () => {
      root.render(
        <Harness messages={["message-1", "message-2", "message-3"]} />
      )
      await Promise.resolve()
    })
    expect(announcer.textContent).toBe("message-3")
  })

  it("allows the content live-region attributes to be overridden", () => {
    act(() =>
      root.render(
        <MessageScrollerProvider>
          <MessageScroller>
            <MessageScrollerViewport>
              <MessageScrollerContent
                aria-live="polite"
                data-testid="content"
                role="list"
              >
                <MessageScrollerItem messageId="message-1">
                  message-1
                </MessageScrollerItem>
              </MessageScrollerContent>
            </MessageScrollerViewport>
          </MessageScroller>
        </MessageScrollerProvider>
      )
    )

    const content = container.querySelector<HTMLElement>(
      "[data-testid=content]"
    )!
    expect(content.getAttribute("role")).toBe("list")
    expect(content.getAttribute("aria-live")).toBe("polite")
    expect(
      container.querySelector("[data-message-scroller-announcer]")
    ).toBeNull()
  })

  it("does not announce when aria-live is set to off", async () => {
    act(() => root.render(<Harness live="off" messages={["message-1"]} />))

    const content = container.querySelector<HTMLElement>(
      "[data-testid=content]"
    )!
    expect(content.getAttribute("aria-live")).toBe("off")
    expect(
      container.querySelector("[data-message-scroller-announcer]")
    ).toBeNull()

    await act(async () => {
      root.render(
        <Harness live="off" messages={["message-1", "message-2"]} />
      )
      await Promise.resolve()
    })
    expect(
      container.querySelector("[data-message-scroller-announcer]")
    ).toBeNull()
  })

  it("announces text added inside an existing message", async () => {
    act(() =>
      root.render(
        <MessageScrollerProvider>
          <MessageScroller>
            <MessageScrollerViewport>
              <MessageScrollerContent data-testid="content">
                <MessageScrollerItem messageId="message-1">
                  {"message-1"}
                </MessageScrollerItem>
              </MessageScrollerContent>
            </MessageScrollerViewport>
          </MessageScroller>
        </MessageScrollerProvider>
      )
    )

    await act(async () => {
      root.render(
        <MessageScrollerProvider>
          <MessageScroller>
            <MessageScrollerViewport>
              <MessageScrollerContent data-testid="content">
                <MessageScrollerItem messageId="message-1">
                  {"message-1 plus more"}
                </MessageScrollerItem>
              </MessageScrollerContent>
            </MessageScrollerViewport>
          </MessageScroller>
        </MessageScrollerProvider>
      )
      await Promise.resolve()
    })

    const announcer = container.querySelector<HTMLElement>(
      "[data-message-scroller-announcer]"
    )!
    expect(announcer.textContent).toBe("message-1 plus more")
  })

  it("defers announcements while the content is busy", async () => {
    act(() =>
      root.render(
        <Harness busy={true} messages={["message-1"]} />
      )
    )

    const content = container.querySelector<HTMLElement>(
      "[data-testid=content]"
    )!
    expect(content.getAttribute("aria-busy")).toBe("true")
    const announcer = container.querySelector<HTMLElement>(
      "[data-message-scroller-announcer]"
    )!
    expect(announcer.textContent).toBe("")

    await act(async () => {
      root.render(
        <Harness busy={true} messages={["message-1", "message-2"]} />
      )
      await Promise.resolve()
    })
    expect(announcer.textContent).toBe("")

    await act(async () => {
      root.render(<Harness messages={["message-1", "message-2"]} />)
      await Promise.resolve()
    })
    expect(content.getAttribute("aria-busy")).toBeNull()
    expect(announcer.textContent).toBe("message-2")
  })

  it("announces only the final snapshot of a streaming message", async () => {
    const render = (busy: boolean, text: string) => (
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent aria-busy={busy} data-testid="content">
              <MessageScrollerItem messageId="message-1">
                {text}
              </MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
        </MessageScroller>
      </MessageScrollerProvider>
    )

    act(() => root.render(render(true, "Hel")))

    await act(async () => {
      root.render(render(true, "Hello"))
      await Promise.resolve()
    })
    await act(async () => {
      root.render(render(true, "Hello world"))
      await Promise.resolve()
    })
    await act(async () => {
      root.render(render(false, "Hello world"))
      await Promise.resolve()
    })

    const announcer = container.querySelector<HTMLElement>(
      "[data-message-scroller-announcer]"
    )!
    expect(announcer.textContent).toBe("Hello world")
  })

  it("announces only the final snapshot when a busy formatted message updates several text nodes", async () => {
    const render = (busy: boolean, lead: string, tail: string) => (
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent aria-busy={busy} data-testid="content">
              <MessageScrollerItem messageId="message-1">
                <strong>{lead}</strong>
                <span>{tail}</span>
              </MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
        </MessageScroller>
      </MessageScrollerProvider>
    )

    act(() => root.render(render(true, "hel", " wor")))

    await act(async () => {
      root.render(render(true, "Hel", " world"))
      await Promise.resolve()
    })
    await act(async () => {
      root.render(render(true, "HEL", " world!"))
      await Promise.resolve()
    })
    await act(async () => {
      root.render(render(false, "HEL", " world!"))
      await Promise.resolve()
    })

    const announcer = container.querySelector<HTMLElement>(
      "[data-message-scroller-announcer]"
    )!
    expect(announcer.textContent).toBe("HEL world!")

  })

  it("does not announce a queued message removed before the busy state clears", async () => {
    act(() => root.render(<Harness busy={true} messages={["message-1"]} />))

    await act(async () => {
      root.render(
        <Harness busy={true} messages={["message-1", "message-2"]} />
      )
      await Promise.resolve()
    })
    await act(async () => {
      root.render(<Harness busy={true} messages={["message-1"]} />)
      await Promise.resolve()
    })
    await act(async () => {
      root.render(<Harness messages={["message-1"]} />)
      await Promise.resolve()
    })

    const announcer = container.querySelector<HTMLElement>(
      "[data-message-scroller-announcer]"
    )!
    expect(announcer.textContent).toBe("")
  })
})
