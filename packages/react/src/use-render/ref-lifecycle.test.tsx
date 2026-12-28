// @vitest-environment jsdom

// Regression tests for the ref lifecycle of the internal `useRender` layer that
// every `@shadcn/react` part uses:
//   - a consumer ref must keep its identity across renders (no detach/attach churn),
//   - the cleanup a React 19 callback ref returns must run on detach,
//   - the component's own detach work must run too, because React 19 calls the
//     teardown instead of calling the callback with null.

import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { composeRefs, mergeProps, useRender } from "."
import { MessageScroller, useMessageScroller } from "../message-scroller"
import { Questionnaire } from "../questionnaire"

type Cleanup = () => void
type Calls = Array<string | null>

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

// A cleanup-returning consumer ref that records every attach and detach.
function recordingRef(
  calls: Calls,
  cleanups: { count: number } = { count: 0 }
) {
  return (node: Element | null) => {
    calls.push(node ? node.tagName : null)

    if (!node) {
      return
    }

    return () => {
      cleanups.count += 1
    }
  }
}

function Scroller({
  itemRef,
  onApi,
  showItem = true,
  viewportRef,
}: {
  itemRef?: React.Ref<HTMLDivElement>
  onApi?: (api: ReturnType<typeof useMessageScroller>) => void
  showItem?: boolean
  viewportRef?: React.Ref<HTMLDivElement>
}) {
  return (
    <MessageScroller.Provider>
      {onApi ? <ScrollerApiCapture onApi={onApi} /> : null}
      <MessageScroller.Root>
        <MessageScroller.Viewport ref={viewportRef}>
          <MessageScroller.Content>
            {showItem ? (
              <MessageScroller.Item messageId="one" ref={itemRef}>
                One
              </MessageScroller.Item>
            ) : null}
          </MessageScroller.Content>
        </MessageScroller.Viewport>
      </MessageScroller.Root>
    </MessageScroller.Provider>
  )
}

function ScrollerApiCapture({
  onApi,
}: {
  onApi: (api: ReturnType<typeof useMessageScroller>) => void
}) {
  onApi(useMessageScroller())
  return null
}

// ---------------------------------------------------------------------------

describe("composeRefs", () => {
  it("returns undefined when it is given no refs", () => {
    expect(composeRefs()).toBeUndefined()
    expect(composeRefs(undefined, undefined)).toBeUndefined()
  })

  it("hands a single callback ref back unchanged", () => {
    const ref = () => {}

    expect(composeRefs(undefined, ref)).toBe(ref)
  })

  it("invokes every ref it is given", () => {
    const first = vi.fn()
    const second = vi.fn()
    const node = document.createElement("div")

    const composed = composeRefs(first, second) as (
      value: HTMLElement | null
    ) => void
    composed(node)

    expect(first).toHaveBeenCalledWith(node)
    expect(second).toHaveBeenCalledWith(node)
  })

  it("returns the same callback for the same refs", () => {
    const first = () => {}
    const second = () => {}

    expect(composeRefs(first, second)).toBe(composeRefs(first, second))
  })

  it("recomposes when one of the refs changes", () => {
    const first = () => {}
    const second = () => {}
    const replacement = () => {}

    expect(composeRefs(first, second)).not.toBe(composeRefs(first, replacement))
  })

  it("keeps identity when compositions sharing a ref alternate", () => {
    const a = () => {}
    const b = () => {}
    const c = () => {}

    const ab = composeRefs(a, b)
    composeRefs(a, c)
    const abAgain = composeRefs(a, b)

    expect(abAgain).toBe(ab)
  })

  it("keeps identity when alternating repeatedly", () => {
    const a = () => {}
    const b = () => {}
    const c = () => {}

    const firstAb = composeRefs(a, b)
    const firstAc = composeRefs(a, c)

    for (let i = 0; i < 5; i += 1) {
      expect(composeRefs(a, b)).toBe(firstAb)
      expect(composeRefs(a, c)).toBe(firstAc)
    }

    expect(firstAb).not.toBe(firstAc)
  })

  it("keeps identity for three refs while a sibling composition churns", () => {
    const a = () => {}
    const b = () => {}
    const c = () => {}
    const d = () => {}

    const abc = composeRefs(a, b, c)
    composeRefs(a, b, d)
    composeRefs(a, d, c)

    expect(composeRefs(a, b, c)).toBe(abc)
    expect(composeRefs(a, b, d)).not.toBe(abc)
    expect(composeRefs(a, c, b)).not.toBe(abc)
    expect(composeRefs(a, b)).not.toBe(abc)
  })

  it("keeps identity for object refs that share a leading ref", () => {
    const first = React.createRef<HTMLElement>()
    const second = React.createRef<HTMLElement>()
    const third = React.createRef<HTMLElement>()

    const a = composeRefs(first, second)
    composeRefs(first, third)

    expect(composeRefs(first, second)).toBe(a)
    expect(composeRefs(first, third)).not.toBe(a)
  })

  it("keeps identity when a ref list is a prefix of another", () => {
    const a = () => {}
    const b = () => {}
    const c = () => {}

    const lone = composeRefs(a)
    const pair = composeRefs(a, b)
    const triple = composeRefs(a, b, c)

    expect(composeRefs(a)).toBe(lone)
    expect(composeRefs(a, b)).toBe(pair)
    expect(composeRefs(a, b, c)).toBe(triple)
  })

  it("keeps identity for a lone object ref used before and after a pair", () => {
    const objectRef = React.createRef<HTMLElement>()
    const callback = () => {}

    const lone = composeRefs(objectRef)
    const pair = composeRefs(objectRef, callback)

    expect(composeRefs(objectRef)).toBe(lone)
    expect(composeRefs(objectRef, callback)).toBe(pair)
    expect(composeRefs(objectRef)).toBe(lone)
  })

  it("keeps identity when one ref is a callback and one an object", () => {
    const callback = () => {}
    const objectRef = React.createRef<HTMLElement>()
    const other = () => {}

    const composed = composeRefs(callback, objectRef)
    composeRefs(callback, other)

    expect(composeRefs(callback, objectRef)).toBe(composed)
  })
})

describe("mergeProps", () => {
  it("keeps the composed ref stable for stable inputs", () => {
    const first = () => {}
    const second = () => {}

    const a = mergeProps({ ref: first }, { ref: second })
    const b = mergeProps({ ref: first }, { ref: second })

    expect(a.ref).toBe(b.ref)
  })

  it("recomposes when a ref changes", () => {
    const first = () => {}
    const second = () => {}
    const replacement = () => {}

    const a = mergeProps({ ref: first }, { ref: second })
    const b = mergeProps({ ref: first }, { ref: replacement })

    expect(a.ref).not.toBe(b.ref)
  })
})

describe("useRender ref lifecycle", () => {
  function Probe({
    count,
    refCallback,
  }: {
    count: number
    refCallback: React.Ref<HTMLSpanElement>
  }) {
    return useRender({
      defaultTagName: "button",
      props: mergeProps<"button">({ "data-count": String(count) }),
      render: <span data-probe="" ref={refCallback} />,
    })
  }

  function BothRefs({
    count,
    internalRef,
    renderRef,
  }: {
    count: number
    internalRef: React.Ref<HTMLButtonElement>
    renderRef: React.Ref<HTMLSpanElement>
  }) {
    return useRender({
      defaultTagName: "button",
      props: { ref: internalRef },
      render: <span data-probe="" ref={renderRef} />,
    })
  }

  it("does not re-attach a stable ref when the component re-renders", () => {
    const calls: Calls = []
    const ref = recordingRef(calls)

    act(() => root.render(<Probe count={0} refCallback={ref} />))
    act(() => root.render(<Probe count={1} refCallback={ref} />))

    expect(calls).toEqual(["SPAN"])
  })

  it("runs the consumer cleanup when the element unmounts", () => {
    const cleanups = { count: 0 }
    const ref = recordingRef([], cleanups)

    act(() => root.render(<Probe count={0} refCallback={ref} />))
    act(() => root.unmount())

    expect(cleanups.count).toBe(1)
  })

  it("keeps both refs attached and stable across a re-render", () => {
    const internalCalls: Calls = []
    const renderCalls: Calls = []
    const internalRef = recordingRef(internalCalls)
    const renderRef = recordingRef(renderCalls)

    act(() =>
      root.render(
        <BothRefs count={0} internalRef={internalRef} renderRef={renderRef} />
      )
    )
    act(() =>
      root.render(
        <BothRefs count={1} internalRef={internalRef} renderRef={renderRef} />
      )
    )

    expect(internalCalls).toEqual(["SPAN"])
    expect(renderCalls).toEqual(["SPAN"])
  })

  it("runs both cleanups once when a rendered element is removed", () => {
    const first = vi.fn()
    const second = vi.fn()
    const internalRef = vi.fn(() => first)
    const renderRef = vi.fn(() => second)
    act(() =>
      root.render(
        <BothRefs count={0} internalRef={internalRef} renderRef={renderRef} />
      )
    )
    act(() => root.render(null))
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
    expect(internalRef).toHaveBeenCalledTimes(1)
    expect(renderRef).toHaveBeenCalledTimes(1)
  })

  it("clears object and legacy refs alongside a cleanup on replacement", () => {
    const cleanup = vi.fn()
    const legacy = vi.fn()
    const object = React.createRef<HTMLDivElement>()
    const ref = composeRefs<HTMLDivElement>(() => cleanup, legacy, object)
    act(() => root.render(<div ref={ref} />))
    const node = container.firstChild
    expect(object.current).toBe(node)
    act(() => root.render(<div />))
    expect(object.current).toBeNull()
    expect(legacy.mock.calls).toEqual([[node], [null]])
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it("still invokes inline refs that change identity between renders", () => {
    const first = vi.fn()
    const second = vi.fn()

    act(() => root.render(<Probe count={0} refCallback={first} />))
    act(() => root.render(<Probe count={1} refCallback={second} />))

    expect(first.mock.calls.map(([node]) => node?.tagName ?? null)).toEqual([
      "SPAN",
      null,
    ])
    expect(second.mock.calls.map(([node]) => node?.tagName ?? null)).toEqual([
      "SPAN",
    ])
  })

  it("keeps a real useRender part's ref attached across a parent re-render", () => {
    const calls: Calls = []
    const ref = recordingRef(calls)

    function Part({ version }: { version: number }) {
      return (
        <MessageScroller.Provider>
          <MessageScroller.Root data-version={version}>
            <MessageScroller.Viewport>
              <MessageScroller.Content>
                <MessageScroller.Button ref={ref} render={<a href="#" />}>
                  End
                </MessageScroller.Button>
              </MessageScroller.Content>
            </MessageScroller.Viewport>
          </MessageScroller.Root>
        </MessageScroller.Provider>
      )
    }

    act(() => root.render(<Part version={0} />))
    act(() => root.render(<Part version={1} />))
    act(() => root.render(<Part version={2} />))

    expect(calls).toEqual(["A"])
  })

  it("keeps two mounted parts stable while they share an object ref", () => {
    const objectRefSets: Array<Element | null> = []
    const objectRef: React.RefObject<HTMLButtonElement | null> = {
      get current() {
        return null
      },
      set current(value) {
        objectRefSets.push(value)
      },
    }
    const firstCalls: Calls = []
    const secondCalls: Calls = []
    const firstRef = recordingRef(firstCalls)
    const secondRef = recordingRef(secondCalls)

    function Pair({ version }: { version: number }) {
      return (
        <>
          <BothRefs
            count={version}
            internalRef={objectRef}
            renderRef={firstRef}
          />
          <BothRefs
            count={version}
            internalRef={objectRef}
            renderRef={secondRef}
          />
        </>
      )
    }

    act(() => root.render(<Pair version={0} />))
    expect(firstCalls).toEqual(["SPAN"])
    expect(secondCalls).toEqual(["SPAN"])
    const setsAfterMount = objectRefSets.length

    act(() => root.render(<Pair version={1} />))
    act(() => root.render(<Pair version={2} />))

    // Neither component re-attached its render ref, and the shared object ref
    // was not written again by the re-renders.
    expect(firstCalls).toEqual(["SPAN"])
    expect(secondCalls).toEqual(["SPAN"])
    expect(objectRefSets.length).toBe(setsAfterMount)
  })

  it("falls back to a null detach for refs that return nothing", () => {
    const ref = vi.fn()

    act(() => root.render(<Probe count={0} refCallback={ref} />))
    act(() => root.unmount())

    expect(ref.mock.calls.map(([node]) => node?.tagName ?? null)).toEqual([
      "SPAN",
      null,
    ])
  })
})

describe("primitive ref lifecycle", () => {
  it("runs a MessageScroller viewport ref cleanup on unmount", () => {
    const cleanups = { count: 0 }
    const ref = recordingRef([], cleanups)

    act(() => root.render(<Scroller viewportRef={ref} />))
    act(() => root.unmount())

    expect(cleanups.count).toBe(1)
  })

  it("detaches a legacy viewport ref with null on unmount", () => {
    const calls: Calls = []
    const ref = vi.fn((node: HTMLDivElement | null) => {
      calls.push(node ? node.tagName : null)
    })

    act(() => root.render(<Scroller viewportRef={ref} />))
    act(() => root.unmount())

    expect(calls).toEqual(["DIV", null])
  })

  it("clears an object viewport ref on unmount", () => {
    const ref = React.createRef<HTMLDivElement>()

    act(() => root.render(<Scroller viewportRef={ref} />))
    expect(ref.current).toBeInstanceOf(HTMLDivElement)

    act(() => root.unmount())
    expect(ref.current).toBeNull()
  })

  it("unregisters a removed item even when its ref returns a cleanup", () => {
    const cleanups = { count: 0 }
    const itemRef = recordingRef([], cleanups)
    let api: ReturnType<typeof useMessageScroller> | null = null
    const capture = (next: ReturnType<typeof useMessageScroller>) => {
      api = next
    }

    act(() => root.render(<Scroller itemRef={itemRef} onApi={capture} />))
    expect(api!.scrollToMessage("one")).toBe(true)

    act(() =>
      root.render(
        <Scroller itemRef={itemRef} onApi={capture} showItem={false} />
      )
    )

    expect(cleanups.count).toBe(1)
    expect(api!.scrollToMessage("one")).toBe(false)
  })

  it("re-registers an item that is removed and mounted again", () => {
    const calls: Calls = []
    const itemRef = recordingRef(calls)

    act(() => root.render(<Scroller itemRef={itemRef} showItem />))
    act(() => root.render(<Scroller itemRef={itemRef} showItem={false} />))
    act(() => root.render(<Scroller itemRef={itemRef} showItem />))

    expect(calls).toEqual(["DIV", "DIV"])
  })

  it("survives a StrictMode mount/detach/mount cycle", () => {
    const calls: Calls = []
    const cleanups = { count: 0 }
    const ref = recordingRef(calls, cleanups)

    act(() =>
      root.render(
        <React.StrictMode>
          <Scroller itemRef={ref} />
        </React.StrictMode>
      )
    )

    expect(calls.at(-1)).toBe("DIV")
    expect(cleanups.count).toBe(calls.length - 1)
  })

  it("runs a Questionnaire root ref cleanup on unmount", () => {
    const cleanups = { count: 0 }
    const ref = recordingRef([], cleanups)

    act(() =>
      root.render(
        <Questionnaire.Root items={[{ name: "input" }]} ref={ref}>
          <Questionnaire.Item name="input">
            <Questionnaire.Title>Result</Questionnaire.Title>
            <Questionnaire.Input aria-label="Result" />
          </Questionnaire.Item>
        </Questionnaire.Root>
      )
    )
    act(() => root.unmount())

    expect(cleanups.count).toBe(1)
  })

  it("runs Questionnaire item and input ref cleanups on unmount", () => {
    const itemCleanups = { count: 0 }
    const inputCleanups = { count: 0 }

    act(() =>
      root.render(
        <Questionnaire.Root items={[{ name: "input" }]}>
          <Questionnaire.Item name="input" ref={recordingRef([], itemCleanups)}>
            <Questionnaire.Title>Result</Questionnaire.Title>
            <Questionnaire.Input
              aria-label="Result"
              ref={recordingRef([], inputCleanups)}
            />
          </Questionnaire.Item>
        </Questionnaire.Root>
      )
    )
    act(() => root.unmount())

    expect(itemCleanups.count).toBe(1)
    expect(inputCleanups.count).toBe(1)
  })
})
