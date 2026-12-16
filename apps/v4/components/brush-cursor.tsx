"use client"

import * as React from "react"
import type { ShaderMaterial, Texture, WebGLRenderer } from "three"

// A calligraphy-brush cursor trail built on fancy-cursor (a three.js port of
// legendary-cursor). The trail's alpha is procedural bristle noise; its color
// comes from three textures. We paint those textures from the live theme
// tokens, so the brush writes in ink on yang (light) and in ivory on yin
// (dark), and turns gold while the mouse is held. Nothing loads from the
// network.
//
// fancy-cursor never cancels its animation frame and only removes its canvas
// on destroy(), so we keep one instance per page load and pause/resume it.

type FancyCursorInstance = {
  animate: () => void
  onMouseMove: (event: MouseEvent) => void
  renderer: WebGLRenderer
  lineMaterial?: ShaderMaterial
  sparkleMaterial?: ShaderMaterial
}

let instance: FancyCursorInstance | null = null
let originalAnimate: (() => void) | null = null
let generation = 0
let running = false

const TEXTURE_WIDTH = 512
const TEXTURE_HEIGHT = 288 // 16:9, matches the shader's aspect correction.

function token(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(`--${name}`)
    .trim()
  return value || fallback
}

// Deterministic so a theme toggle repaints the same wash.
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state - 1) / 2147483646
  }
}

function paintWash(base: string, washes: string[], seed: number) {
  const canvas = document.createElement("canvas")
  canvas.width = TEXTURE_WIDTH
  canvas.height = TEXTURE_HEIGHT
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    return canvas
  }

  ctx.fillStyle = base
  ctx.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT)

  // Soft blooms of a second tone give the stroke an ink-wash variation.
  const random = seeded(seed)
  for (let i = 0; i < 22; i++) {
    const x = random() * TEXTURE_WIDTH
    const y = random() * TEXTURE_HEIGHT
    const radius = 30 + random() * 110
    ctx.globalAlpha = 0.06 + random() * 0.16
    ctx.fillStyle = washes[i % washes.length]
    ctx.beginPath()
    ctx.ellipse(
      x,
      y,
      radius,
      radius * (0.4 + random() * 0.5),
      random() * Math.PI,
      0,
      Math.PI * 2
    )
    ctx.fill()
  }
  ctx.globalAlpha = 1
  return canvas
}

function paintSparkle() {
  const size = 64
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    return canvas
  }

  // An ink droplet with a few splatter specks; only alpha is used.
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 22)
  gradient.addColorStop(0, "rgba(255,255,255,1)")
  gradient.addColorStop(0.6, "rgba(255,255,255,0.7)")
  gradient.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  const random = seeded(7)
  ctx.fillStyle = "rgba(255,255,255,0.9)"
  for (let i = 0; i < 6; i++) {
    const angle = random() * Math.PI * 2
    const distance = 18 + random() * 10
    ctx.beginPath()
    ctx.arc(
      32 + Math.cos(angle) * distance,
      32 + Math.sin(angle) * distance,
      1 + random() * 2,
      0,
      Math.PI * 2
    )
    ctx.fill()
  }
  return canvas
}

function paintThemeCanvases() {
  const ink = token("foreground", "#1c1917")
  const paper = token("background", "#faf6ee")
  const muted = token("muted-foreground", "#78716c")
  const gold = token("gold", "#c99a2e")
  const cinnabar = token("cinnabar", "#c2410c")

  return {
    ink: paintWash(ink, [paper, muted], 11),
    gold: paintWash(gold, ["#ffffff", cinnabar, gold], 23),
    sparkle: paintSparkle(),
  }
}

async function retheme() {
  if (!instance?.lineMaterial || !instance.sparkleMaterial) {
    return
  }

  const { CanvasTexture, ClampToEdgeWrapping, LinearFilter } =
    await import("three")
  const canvases = paintThemeCanvases()
  const toTexture = (canvas: HTMLCanvasElement): Texture => {
    const texture = new CanvasTexture(canvas)
    texture.generateMipmaps = false
    texture.wrapS = texture.wrapT = ClampToEdgeWrapping
    texture.minFilter = LinearFilter
    return texture
  }

  const ink = toTexture(canvases.ink)
  const gold = toTexture(canvases.gold)
  for (const material of [instance.lineMaterial, instance.sparkleMaterial]) {
    material.uniforms.uTexture1.value?.dispose?.()
    material.uniforms.uTexture2.value?.dispose?.()
    material.uniforms.uTexture1.value = ink
    material.uniforms.uTexture2.value = gold
  }
}

// Each start gets a generation; stale animation frames see a newer
// generation and stop, so pause/resume never leaves two loops running.
function startLoop() {
  if (!instance || !originalAnimate) {
    return
  }
  const current = ++generation
  const original = originalAnimate
  instance.animate = () => {
    if (current === generation) {
      original()
    }
  }
}

function resume() {
  if (!instance || running) {
    return
  }
  running = true
  startLoop()
  window.addEventListener("mousemove", instance.onMouseMove)
  instance.renderer.domElement.style.display = ""
  if (instance.lineMaterial) {
    instance.animate()
  }
}

function pause() {
  if (!instance || !running) {
    return
  }
  running = false
  generation++
  window.removeEventListener("mousemove", instance.onMouseMove)
  instance.renderer.domElement.style.display = "none"
}

export function BrushCursor({ enabled = true }: { enabled?: boolean }) {
  React.useEffect(() => {
    if (
      !enabled ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !window.matchMedia("(pointer: fine)").matches
    ) {
      return
    }

    let cancelled = false
    const observer = new MutationObserver(() => {
      void retheme()
    })

    void (async () => {
      // fancy-cursor 0.1.7 ships only TypeScript sources (no dist/), so we
      // import the source entry; next.config transpiles the package.
      const { default: FancyCursor } = await import("fancy-cursor/src/index")
      if (cancelled) {
        return
      }

      if (!instance) {
        const canvases = paintThemeCanvases()
        instance = new FancyCursor({
          lineSize: 0.1,
          lineExpFactor: 0.55,
          opacityDecrement: 0.62,
          sparklesCount: 36,
          maxOpacity: 0.9,
          texture1: canvases.ink.toDataURL(),
          texture2: canvases.gold.toDataURL(),
          texture3: canvases.sparkle.toDataURL(),
        }) as unknown as FancyCursorInstance
        instance.renderer.domElement.setAttribute("aria-hidden", "true")
        instance.renderer.domElement.dataset.slot = "brush-cursor"
        originalAnimate = instance.animate
        running = true
        startLoop()
      } else {
        resume()
        await retheme()
      }

      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      })
    })()

    return () => {
      cancelled = true
      observer.disconnect()
      pause()
    }
  }, [enabled])

  return null
}
