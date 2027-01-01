import * as React from "react"

import { composeRefs, mergeProps, useRender } from "../use-render"
import { USER_SCROLL_KEYS } from "./types"
import type {
  MessageScrollerButtonProps,
  MessageScrollerContentProps,
  MessageScrollerContextValue,
  MessageScrollerItemProps,
  MessageScrollerProps,
  MessageScrollerProviderProps,
  MessageScrollerRegisterMessage,
  MessageScrollerViewportProps,
} from "./types"
import { useMessageScrollerController } from "./use-message-scroller-controller"
import { useLatest } from "./utils"

const VISUALLY_HIDDEN_STYLE: React.CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
}

const MessageScrollerContext =
  React.createContext<MessageScrollerContextValue | null>(null)
const MessageScrollerItemContext =
  React.createContext<MessageScrollerRegisterMessage | null>(null)

function useMessageScrollerContext() {
  const context = React.useContext(MessageScrollerContext)

  if (!context) {
    throw new Error("useMessageScroller must be used within a MessageScroller.")
  }

  return context
}

function useMessageScrollerItemContext() {
  const context = React.useContext(MessageScrollerItemContext)

  if (!context) {
    throw new Error(
      "MessageScrollerItem must be used within a MessageScroller."
    )
  }

  return context
}

function useMessageScroller() {
  const { scrollToEnd, scrollToMessage, scrollToStart } =
    useMessageScrollerContext()

  return React.useMemo(
    () => ({
      scrollToEnd,
      scrollToMessage,
      scrollToStart,
    }),
    [scrollToEnd, scrollToMessage, scrollToStart]
  )
}

function useMessageScrollerScrollable() {
  const { stateStore } = useMessageScrollerContext()

  return React.useSyncExternalStore(
    stateStore.subscribe,
    stateStore.getSnapshot,
    stateStore.getSnapshot
  )
}

function useMessageScrollerVisibility() {
  const { observeVisibility, unobserveVisibility, visibilityStore } =
    useMessageScrollerContext()
  const subscribe = React.useCallback(
    (listener: () => void) =>
      visibilityStore.subscribe(
        listener,
        observeVisibility,
        unobserveVisibility
      ),
    [observeVisibility, unobserveVisibility, visibilityStore]
  )

  return React.useSyncExternalStore(
    subscribe,
    visibilityStore.getSnapshot,
    visibilityStore.getSnapshot
  )
}

function MessageScrollerProvider({
  autoScroll = false,
  children,
  defaultScrollPosition = "end",
  scrollEdgeThreshold,
  scrollPreviousItemPeek,
  scrollMargin,
}: MessageScrollerProviderProps) {
  const { context, registerMessage } = useMessageScrollerController({
    autoScroll,
    defaultScrollPosition,
    scrollEdgeThreshold,
    scrollPreviousItemPeek,
    scrollMargin,
  })

  return (
    <MessageScrollerContext.Provider value={context}>
      <MessageScrollerItemContext.Provider value={registerMessage}>
        {children}
      </MessageScrollerItemContext.Provider>
    </MessageScrollerContext.Provider>
  )
}

function usePendingDefaultScroll() {
  const { pendingDefaultScrollStore } = useMessageScrollerContext()

  return React.useSyncExternalStore(
    pendingDefaultScrollStore.subscribe,
    pendingDefaultScrollStore.getSnapshot,
    pendingDefaultScrollStore.getSnapshot
  )
}

function MessageScroller({ children, ...props }: MessageScrollerProps) {
  const { setRootElement } = useMessageScrollerContext()
  const pendingDefaultScroll = usePendingDefaultScroll()

  return (
    <div
      ref={setRootElement}
      {...props}
      {...(pendingDefaultScroll ? { "data-pending-scroll": "" } : null)}
    >
      {children}
    </div>
  )
}

function MessageScrollerViewport({
  "aria-label": ariaLabel,
  children,
  onKeyDown,
  onScroll,
  onTouchMove,
  onWheel,
  preserveScrollOnPrepend = true,
  ref,
  role,
  tabIndex,
  ...props
}: MessageScrollerViewportProps) {
  const {
    handleResize,
    preserveScrollOnPrependRef,
    setViewportElement,
    syncAfterScroll,
    userScrollIntent,
    viewportRef,
  } = useMessageScrollerContext()
  const pendingDefaultScroll = usePendingDefaultScroll()

  preserveScrollOnPrependRef.current = preserveScrollOnPrepend

  const setViewportRef = React.useCallback(
    (element: HTMLDivElement | null) => {
      setViewportElement(element)
      composeRefs(ref)?.(element)
    },
    [ref, setViewportElement]
  )

  function handleScroll(event: React.UIEvent<HTMLDivElement>) {
    syncAfterScroll()
    onScroll?.(event)
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    userScrollIntent()
    onWheel?.(event)
  }

  function handleTouchMove(event: React.TouchEvent<HTMLDivElement>) {
    userScrollIntent()
    onTouchMove?.(event)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (USER_SCROLL_KEYS.has(event.key)) {
      userScrollIntent()
    }

    onKeyDown?.(event)
  }

  React.useEffect(() => {
    const viewport = viewportRef.current

    if (!viewport || typeof ResizeObserver === "undefined") {
      return
    }

    // Coalesce into rAF: handleResize mutates the spacer inside the observed
    // content, and resizing an observed element during delivery fires
    // "ResizeObserver loop completed with undelivered notifications".
    let frame = 0

    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(handleResize)
    })

    observer.observe(viewport)

    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [handleResize, viewportRef])

  return (
    <div
      ref={setViewportRef}
      role={role ?? "region"}
      aria-label={ariaLabel ?? "Messages"}
      tabIndex={tabIndex ?? 0}
      onKeyDown={handleKeyDown}
      onScroll={handleScroll}
      onTouchMove={handleTouchMove}
      onWheel={handleWheel}
      {...props}
      {...(pendingDefaultScroll ? { "data-pending-scroll": "" } : null)}
    >
      {children}
    </div>
  )
}

function MessageScrollerContent({
  "aria-busy": ariaBusy,
  "aria-live": ariaLive,
  "aria-relevant": ariaRelevant,
  children,
  ref,
  role,
  spacerClassName,
  ...props
}: MessageScrollerContentProps) {
  const {
    handleContentChange,
    handleResize,
    setContentElement,
    setSpacerElement,
  } = useMessageScrollerContext()
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const announcementIdRef = React.useRef(0)
  // Newest snapshot of each row's text, keyed by its DOM element.
  const pendingAnnouncementRef = React.useRef(new Map<Element, string>())
  const [announcement, setAnnouncement] = React.useState<{
    id: number
    text: string
  } | null>(null)

  // A caller that sets `aria-live` manages the live region itself.
  const hasCustomLiveRegion = ariaLive !== undefined
  const busy = ariaBusy === true || ariaBusy === "true"
  const busyRef = React.useRef(busy)
  busyRef.current = busy

  const setContentRef = React.useCallback(
    (element: HTMLDivElement | null) => {
      contentRef.current = element
      setContentElement(element)
      composeRefs(ref)?.(element)
    },
    [ref, setContentElement]
  )

  React.useLayoutEffect(() => {
    const content = contentRef.current

    if (!content) {
      return
    }

    handleContentChange()

    if (typeof MutationObserver === "undefined") {
      return
    }

    // A row is the element that carries a message id, or the direct child of
    // the content that holds the changed node.
    const getRowElement = (node: Node): Element | null => {
      const content = contentRef.current
      const element = node instanceof Element ? node : node.parentElement
      if (!content || !element || !content.contains(element)) {
        return null
      }
      const row = element.closest("[data-message-id]")
      if (row) {
        return row
      }
      let child: Element = element
      while (child.parentElement && child.parentElement !== content) {
        child = child.parentElement
      }
      return child.parentElement === content ? child : null
    }

    const observer = new MutationObserver((mutations) => {
      handleContentChange()

      if (hasCustomLiveRegion) {
        return
      }

      // Defer announcements while the transcript is marked busy (for example,
      // during streaming). The status region is outside the busy boundary, so
      // it must wait for the caller to clear `aria-busy` itself. Keep the
      // newest snapshot per row, so a formatted message that updates several
      // text nodes replaces its previous snapshot instead of repeating it.
      if (busyRef.current) {
        const pending = pendingAnnouncementRef.current
        for (const mutation of mutations) {
          const nodes =
            mutation.type === "characterData"
              ? [mutation.target]
              : Array.from(mutation.addedNodes)
          for (const node of nodes) {
            if (
              node instanceof HTMLElement &&
              node.hasAttribute("data-message-scroller-spacer")
            ) {
              continue
            }
            const row = getRowElement(node)
            const text = row?.textContent?.trim()
            if (row && text) {
              pending.set(row, text)
            }
          }
        }
        return
      }

      // VoiceOver stops announcing additions to a long `role="log"` region, so
      // the transcript is not a live region (see the `aria-live="off"` below).
      // Announce newly added rows and new text inside existing rows from a
      // dedicated status region instead.
      const addedText = mutations
        .flatMap((mutation) => {
          if (mutation.type === "characterData") {
            return [mutation.target.textContent?.trim() ?? ""]
          }

          return Array.from(mutation.addedNodes)
            .filter(
              (node): node is HTMLElement =>
                node instanceof HTMLElement &&
                !node.hasAttribute("data-message-scroller-spacer")
            )
            .map((node) => node.textContent?.trim() ?? "")
        })
        .filter(Boolean)
        .join(" ")

      if (!addedText) {
        return
      }

      announcementIdRef.current += 1
      setAnnouncement({ id: announcementIdRef.current, text: addedText })
    })

    observer.observe(content, {
      childList: true,
      characterData: true,
      subtree: true,
    })

    return () => observer.disconnect()
  }, [handleContentChange, hasCustomLiveRegion])

  React.useEffect(() => {
    if (busy || hasCustomLiveRegion || pendingAnnouncementRef.current.size === 0) {
      return
    }

    const pending = pendingAnnouncementRef.current
    // A queued message can be removed before the busy state clears. Drop
    // snapshots for rows that left the content so they are not announced.
    const text = Array.from(pending)
      .filter(([row]) => row.isConnected)
      .map(([, snapshot]) => snapshot)
      .join(" ")
    pending.clear()
    if (!text) {
      return
    }
    announcementIdRef.current += 1
    setAnnouncement({ id: announcementIdRef.current, text })
  }, [busy, hasCustomLiveRegion])

  React.useEffect(() => {
    const content = contentRef.current

    if (!content || typeof ResizeObserver === "undefined") {
      return
    }

    // Coalesce into rAF: handleResize mutates the spacer inside this observed
    // element, and resizing an observed element during delivery fires
    // "ResizeObserver loop completed with undelivered notifications".
    let frame = 0

    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(handleResize)
    })

    observer.observe(content)

    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [handleResize])

  return (
    <>
      <div
        ref={setContentRef}
        role={role ?? "log"}
        aria-relevant={ariaRelevant ?? "additions"}
        aria-busy={ariaBusy}
        aria-live={ariaLive ?? "off"}
        {...props}
      >
        {children}
        <div
          ref={setSpacerElement}
          aria-hidden="true"
          data-message-scroller-spacer=""
          hidden
          className={spacerClassName}
        />
      </div>
      {hasCustomLiveRegion ? null : (
        <div
          role="status"
          aria-live="polite"
          data-message-scroller-announcer=""
          style={VISUALLY_HIDDEN_STYLE}
        >
          {announcement ? (
            <React.Fragment key={announcement.id}>
              {announcement.text}
            </React.Fragment>
          ) : null}
        </div>
      )}
    </>
  )
}

function MessageScrollerItem({
  messageId,
  ref,
  scrollAnchor = false,
  ...props
}: MessageScrollerItemProps) {
  const registerMessage = useMessageScrollerItemContext()
  const elementRef = React.useRef<HTMLDivElement | null>(null)

  const setItemRef = React.useCallback(
    (element: HTMLDivElement | null) => {
      const previousElement = elementRef.current

      elementRef.current = element

      if (messageId) {
        registerMessage(messageId, element, previousElement)
      }

      composeRefs(ref)?.(element)
    },
    [messageId, ref, registerMessage]
  )

  return (
    <div
      ref={setItemRef}
      data-message-id={messageId}
      data-scroll-anchor={scrollAnchor ? "true" : "false"}
      {...props}
    />
  )
}

function MessageScrollerButton({
  behavior = "smooth",
  children,
  direction = "end",
  onClick,
  render,
  tabIndex,
  type = "button",
  ...props
}: MessageScrollerButtonProps) {
  const { scrollToEnd, scrollToStart, stateStore } = useMessageScrollerContext()
  const onClickRef = useLatest(onClick)
  const subscribe = React.useCallback(
    (listener: () => void) => stateStore.subscribe(listener),
    [stateStore]
  )
  const getSnapshot = React.useCallback(() => {
    const state = stateStore.getSnapshot()

    return direction === "start" ? state.start : state.end
  }, [direction, stateStore])
  const isActive = React.useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  )

  const handleClick = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!isActive) {
        return
      }

      onClickRef.current?.(event)

      if (!event.defaultPrevented) {
        event.currentTarget.blur()

        if (direction === "start") {
          scrollToStart({ behavior })
        } else {
          scrollToEnd({ behavior })
        }
      }
    },
    [behavior, direction, isActive, onClickRef, scrollToEnd, scrollToStart]
  )

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        type,
        inert: !isActive,
        tabIndex: isActive ? tabIndex : -1,
        children: children ?? <span>Scroll to {direction}</span>,
        onClick: handleClick,
      },
      props
    ),
    render,
    state: {
      active: isActive,
      direction,
    },
    stateAttributesMapping: {
      active: (value) => ({
        "data-active": value ? "true" : "false",
      }),
    },
  })
}

export {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
}
