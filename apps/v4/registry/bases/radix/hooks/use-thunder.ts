import * as React from "react"

// 22 frames at 30fps, the length of the bolt animation.
const STRIKE_DURATION = 740
const BOLT_PATTERNS = 8

const PRESSABLE_SELECTOR = [
  "button",
  "a[href]",
  "[role=button]",
  "[role=tab]",
  "[role=switch]",
  "[role=menuitem]",
  "[data-slot=toggle]",
].join(",")

/**
 * Makes the taichi style's lightning start where the pointer goes down.
 *
 * Without this hook, `thunder-press` strikes from the center on `:active`.
 * With it, the pressed control gets `data-thunder`, `--thunder-x` and a
 * random `--thunder-row` (one of the bolt patterns) for one strike, so the
 * bolt lands under the pointer and finishes its animation even on a quick
 * tap.
 *
 * Uses one delegated listener for the whole document. Like the rest of the
 * taichi lightning it plays regardless of `prefers-reduced-motion`; it does
 * nothing inside an element with `taichi-calm`.
 */
export function useThunder({ enabled = true }: { enabled?: boolean } = {}) {
  React.useEffect(() => {
    if (!enabled) {
      return
    }

    const timers = new Map<HTMLElement, number>()

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0) {
        return
      }

      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(PRESSABLE_SELECTOR)
          : null

      if (
        !target ||
        target.matches(":disabled, [aria-disabled=true]") ||
        target.closest(".taichi-calm") ||
        !(
          target.classList.contains("thunder-press") ||
          target.closest(".style-taichi")
        )
      ) {
        return
      }

      const rect = target.getBoundingClientRect()
      const x =
        rect.width > 0 ? ((event.clientX - rect.left) / rect.width) * 100 : 50
      target.style.setProperty("--thunder-x", `${Math.round(x)}%`)
      target.style.setProperty(
        "--thunder-row",
        String(Math.floor(Math.random() * BOLT_PATTERNS))
      )

      // Restart the strike if the control is pressed again mid-animation.
      target.removeAttribute("data-thunder")
      void target.offsetWidth
      target.setAttribute("data-thunder", "")

      window.clearTimeout(timers.get(target))
      timers.set(
        target,
        window.setTimeout(() => {
          target.removeAttribute("data-thunder")
          target.style.removeProperty("--thunder-x")
          target.style.removeProperty("--thunder-row")
          timers.delete(target)
        }, STRIKE_DURATION)
      )
    }

    document.addEventListener("pointerdown", onPointerDown, { passive: true })

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      timers.forEach((timer, element) => {
        window.clearTimeout(timer)
        element.removeAttribute("data-thunder")
        element.style.removeProperty("--thunder-x")
        element.style.removeProperty("--thunder-row")
      })
      timers.clear()
    }
  }, [enabled])
}
