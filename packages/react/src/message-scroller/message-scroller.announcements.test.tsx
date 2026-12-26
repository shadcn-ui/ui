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

function Harness({ messages }: { messages: string[] }) {
  return (
    <MessageScrollerProvider>
      <MessageScroller>
        <MessageScrollerViewport data-testid="viewport">
          <MessageScrollerContent data-testid="content">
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
  })
})
