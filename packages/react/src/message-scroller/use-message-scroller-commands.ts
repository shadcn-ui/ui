import * as React from "react"

import {
  getElementScrollTop,
  getElementTop,
  getElementViewportTop,
  getMaxScrollTop,
  getTailSpacerHeight,
} from "./geometry"
import {
  ANCHOR_FLOOR_ATTRIBUTE,
  AUTOSCROLLING_CLEAR_DELAY,
  SCROLL_POSITION_EPSILON,
} from "./types"
import type { MessageScrollerScrollOptions } from "./types"
import {
  markDefaultScrollPositionApplied,
  type MessageScrollerRefs,
} from "./use-message-scroller-refs"

// Imperative scroll primitives, split from the controller so the move mechanics
// live apart from the policy that decides when to run them. Each command resolves
// a target scrollTop and returns false when the viewport is not mounted yet.
function useMessageScrollerCommands({
  refs,
  commitScrollState,
  scheduleStateCommit,
  scheduleVisibilitySync,
}: {
  refs: MessageScrollerRefs
  commitScrollState: () => void
  scheduleStateCommit: () => void
  scheduleVisibilitySync: () => void
}) {
  const {
    streamingTurnRef,
    autoScrollRef,
    autoscrollingRef,
    autoscrollingTimeoutRef,
    contentRef,
    itemCountRef,
    messageElementsRef,
    modeRef,
    pendingScrollToMessageRef,
    prependRestoreRef,
    scrollMarginRef,
    scrollPreviousItemPeekRef,
    spacerGapRef,
    spacerHeightRef,
    spacerRef,
    viewportRef,
  } = refs

  const anchorFloorRef = React.useRef<{
    element: HTMLElement
    applied: string
    original: string
    minimum: string
    priority: string
  } | null>(null)

  const clearAnchorFloor = React.useCallback(() => {
    const floor = anchorFloorRef.current
    if (!floor) {
      return
    }
    if (
      floor.element.style.minHeight === floor.applied &&
      floor.element.style.getPropertyPriority("min-height") === floor.priority
    ) {
      floor.element.style.setProperty(
        "min-height",
        floor.original,
        floor.priority
      )
    }
    floor.element.removeAttribute(ANCHOR_FLOOR_ATTRIBUTE)
    anchorFloorRef.current = null
  }, [])

  const setAutoScrolling = React.useCallback(
    (autoscrolling: boolean) => {
      if (autoscrollingTimeoutRef.current !== null) {
        window.clearTimeout(autoscrollingTimeoutRef.current)
        autoscrollingTimeoutRef.current = null
      }

      if (autoscrollingRef.current !== autoscrolling) {
        autoscrollingRef.current = autoscrolling
        commitScrollState()
      }

      if (autoscrolling) {
        autoscrollingTimeoutRef.current = window.setTimeout(() => {
          autoscrollingTimeoutRef.current = null
          autoscrollingRef.current = false
          commitScrollState()
        }, AUTOSCROLLING_CLEAR_DELAY)
      }
    },
    [commitScrollState]
  )

  // Low-level spacer primitive. Unlike the scroll commands, this does not move
  // the viewport: it only writes the tail spacer's reserved height (hiding it
  // at zero). It lives on the commands surface rather than staying private to
  // the controller because the controller both reserves room for an anchored
  // turn (via reanchorToAnchoredMessage) and consumes it while draining a
  // released spacer (in drainReleasedSpacer), and both need the same write. It
  // is intentionally not a user-facing scroll command - treat it as an internal
  // handle the orchestrator threads through to keep spacer writes in one place.
  const setTailSpacerHeight = React.useCallback((height: number) => {
    const spacer = spacerRef.current

    if (!spacer) {
      return
    }

    const nextHeight = Math.max(0, Math.ceil(height))

    if (spacerHeightRef.current === nextHeight) {
      return
    }

    spacerHeightRef.current = nextHeight
    spacer.hidden = nextHeight === 0
    spacer.style.height = `${nextHeight}px`
    spacer.style.marginTop = nextHeight > 0 ? `${-spacerGapRef.current}px` : ""
  }, [])

  const releaseAnchorFloor = React.useCallback(() => {
    const content = contentRef.current
    const viewport = viewportRef.current
    if (!anchorFloorRef.current) {
      return
    }
    if (content && viewport && content === anchorFloorRef.current.element) {
      // Reserve the current scroll range with the normal spacer before removing
      // the floor. Shrinking first would clamp scrollTop under the reader.
      setTailSpacerHeight(
        getTailSpacerHeight({
          content,
          scrollTop: viewport.scrollTop,
          spacer: spacerRef.current,
          viewport,
        })
      )
    }
    clearAnchorFloor()
  }, [clearAnchorFloor, setTailSpacerHeight])

  const scrollToPosition = React.useCallback(
    (
      scrollTop: number,
      {
        behavior = "auto",
        autoscrolling = false,
      }: {
        behavior?: ScrollBehavior
        autoscrolling?: boolean
      } = {}
    ) => {
      const viewport = viewportRef.current

      if (!viewport) {
        return
      }

      const nextScrollTop = Math.max(0, scrollTop)

      if (
        Math.abs(viewport.scrollTop - nextScrollTop) <= SCROLL_POSITION_EPSILON
      ) {
        viewport.scrollTop = nextScrollTop
        commitScrollState()
        return
      }

      if (autoscrolling) {
        setAutoScrolling(true)
      }

      viewport.scrollTo({
        top: nextScrollTop,
        behavior,
      })
      scheduleStateCommit()
    },
    [commitScrollState, scheduleStateCommit, setAutoScrolling]
  )

  const scrollToStart = React.useCallback(
    ({ behavior = "auto" }: MessageScrollerScrollOptions = {}) => {
      if (!viewportRef.current) {
        return false
      }

      clearAnchorFloor()
      setTailSpacerHeight(0)
      streamingTurnRef.current = null
      modeRef.current = "free-scrolling"
      scrollToPosition(0, { behavior })
      scheduleVisibilitySync()

      return true
    },
    [
      clearAnchorFloor,
      scheduleVisibilitySync,
      scrollToPosition,
      setTailSpacerHeight,
    ]
  )

  const scrollToEnd = React.useCallback(
    ({ behavior = "auto" }: MessageScrollerScrollOptions = {}) => {
      const viewport = viewportRef.current

      if (!viewport) {
        return false
      }

      clearAnchorFloor()
      setTailSpacerHeight(0)
      streamingTurnRef.current = null
      modeRef.current = autoScrollRef.current
        ? "following-bottom"
        : "free-scrolling"
      scrollToPosition(getMaxScrollTop(viewport), {
        autoscrolling: true,
        behavior,
      })
      scheduleVisibilitySync()

      return true
    },
    [
      clearAnchorFloor,
      scheduleVisibilitySync,
      scrollToPosition,
      setTailSpacerHeight,
    ]
  )

  const scrollToElement = React.useCallback(
    (
      element: HTMLElement,
      {
        align = "start",
        behavior = "auto",
        scrollMargin = scrollMarginRef.current,
      }: MessageScrollerScrollOptions = {},
      {
        keepPreviousPeek = false,
      }: {
        keepPreviousPeek?: boolean
      } = {}
    ) => {
      const content = contentRef.current
      const viewport = viewportRef.current

      if (!content || !viewport || !content.contains(element)) {
        return false
      }

      const scrollTop = getElementScrollTop({
        align,
        element,
        scrollMargin: keepPreviousPeek
          ? scrollMargin + scrollPreviousItemPeekRef.current
          : scrollMargin,
        spacer: spacerRef.current,
        viewport,
      })

      const nextSpacerHeight = getTailSpacerHeight({
        content,
        scrollTop,
        spacer: spacerRef.current,
        viewport,
      })

      if (keepPreviousPeek) {
        const style = content.style
        const view = content.ownerDocument.defaultView
        const priority = style.getPropertyPriority("min-height")
        if (
          anchorFloorRef.current?.element !== content ||
          anchorFloorRef.current.applied !== style.minHeight ||
          anchorFloorRef.current.priority !== priority
        ) {
          clearAnchorFloor()
          anchorFloorRef.current = {
            element: content,
            applied: style.minHeight,
            original: style.minHeight,
            minimum:
              style.minHeight ||
              view?.getComputedStyle(content).minHeight ||
              "",
            priority,
          }
        }
        // The percentage tracks changes to the viewport height during layout,
        // before the deferred resize callback adjusts the numeric spacer.
        const inset = Math.max(0, scrollTop - getElementTop(content, viewport))
        const floor = `calc(100% + ${inset}px)`
        const current = anchorFloorRef.current
        const combinedFloor = `max(${current.minimum}, ${floor})`
        const minHeight =
          current.minimum && view?.CSS?.supports("min-height", combinedFloor)
            ? combinedFloor
            : floor
        style.setProperty("min-height", minHeight, current.priority)
        current.applied = style.minHeight
        content.toggleAttribute(ANCHOR_FLOOR_ATTRIBUTE, true)
      } else {
        clearAnchorFloor()
      }
      setTailSpacerHeight(nextSpacerHeight)
      // Seed the prepend anchor with the jump target so a prepend that lands
      // before this scroll settles still preserves the jumped-to row; once it
      // settles, syncAfterScroll's capturePrependAnchor re-captures it from the
      // first visible row.
      prependRestoreRef.current = {
        element,
        viewportTop: getElementViewportTop(element, viewport),
      }

      modeRef.current = keepPreviousPeek
        ? "anchored-to-message"
        : "settling-jump"
      streamingTurnRef.current = keepPreviousPeek ? element : null

      scrollToPosition(scrollTop, { behavior })
      scheduleVisibilitySync()

      return true
    },
    [
      clearAnchorFloor,
      scheduleVisibilitySync,
      scrollToPosition,
      setTailSpacerHeight,
    ]
  )

  const reanchorToAnchoredMessage = React.useCallback(() => {
    const element = streamingTurnRef.current

    if (
      !element ||
      !element.isConnected ||
      modeRef.current !== "anchored-to-message"
    ) {
      return false
    }

    // Re-run the placement so the tail spacer is recomputed for the new content
    // height and the turn is held at the reading line.
    return scrollToElement(
      element,
      { align: "start" },
      { keepPreviousPeek: true }
    )
  }, [scrollToElement])

  // The target row may not be mounted yet (e.g. an async-loaded transcript).
  // When it is missing the request is queued in pendingScrollToMessageRef and
  // flushed later — on registerMessage for that id, or on the next content
  // change. An explicit jump also marks the mount default as applied, so
  // defaultScrollPosition does not override it.
  const scrollToMessage = React.useCallback(
    (messageId: string, options?: MessageScrollerScrollOptions) => {
      const element = messageElementsRef.current.get(messageId)

      if (!element) {
        if (itemCountRef.current === 0) {
          pendingScrollToMessageRef.current = {
            messageId,
            options,
          }
          markDefaultScrollPositionApplied(refs)

          return true
        }

        return false
      }

      markDefaultScrollPositionApplied(refs)

      if (scrollToElement(element, options)) {
        pendingScrollToMessageRef.current = null
        return true
      }

      pendingScrollToMessageRef.current = {
        messageId,
        options,
      }

      return true
    },
    [scrollToElement]
  )

  const flushPendingScrollToMessage = React.useCallback(() => {
    const pending = pendingScrollToMessageRef.current

    if (!pending) {
      return false
    }

    const element = messageElementsRef.current.get(pending.messageId)

    if (!element) {
      return false
    }

    const handled = scrollToElement(element, pending.options)

    if (!handled) {
      return false
    }

    pendingScrollToMessageRef.current = null
    markDefaultScrollPositionApplied(refs)

    return true
  }, [scrollToElement])

  return {
    clearAnchorFloor,
    flushPendingScrollToMessage,
    reanchorToAnchoredMessage,
    releaseAnchorFloor,
    scrollToElement,
    scrollToEnd,
    scrollToMessage,
    scrollToStart,
    setTailSpacerHeight,
  }
}

export { useMessageScrollerCommands }
