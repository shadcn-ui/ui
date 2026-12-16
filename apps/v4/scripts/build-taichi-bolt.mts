// Generates the Taichi lightning: a sprite of bolt patterns (with their
// particle bursts) and the strike schedule, written into
// registry/styles/taichi-effects.css.
//
// It follows the spec measured from the reference video
// (prompts/lightning-effect/prompt.md):
// - Shapes: the three strikes traced from the video (bar height H = 1, the bar
//   spanning y -0.5..0.5), plus their mirror images. No branching.
// - Brush-pen width: four stacked round-capped strokes, each wider one inset
//   further from both ends of every visible piece, so the head and tail come
//   to a sharp point (about 0.04H) and swell to about 0.3H in the middle. The
//   taper follows the visible piece, so the head stays sharp while drawing
//   in and short fragments thin to needles on their own.
// - Trim-path motion at 30 fps (one sprite cell per 33.3ms step): drawn in
//   from the origin (6 steps), held (2), erased from the origin until only a
//   fragment above and below the bar remain (5), then the fragments shrink
//   toward their far tips and thin out (9). 22 steps, about 0.73s.
// - Flicker: some strikes black out for a few steps.
// - Particles (not in the video): when the bolt crosses the bar, flat dots and
//   dashes of the same light burst out of the crossing point, and the
//   fragments shed a few embers. No glow, stepped like the bolt.
//
// Strikes land at static positions: a 16s schedule of eight strikes at
// irregular times and places, one per pattern. Each strike sets its position
// once and holds it (step-end), so the bolt never slides. Hosts offset the
// schedule with --taichi-bolt-phase so components don't strike in unison.
//
// Values are written after marker comments, keeping the CSS the single source:
//   /* taichi-bolt */ url("...")        the sprite (rows = patterns, cols = steps)
//   /* taichi-bolt-size */ W% H%        mask-size for that grid
//   /* taichi-bolt-aspect */ N          one cell's width / height
//   /* taichi-bolt-height */ N%         bolt height relative to the bar
//   /* taichi-bolt-x */ /* taichi-bolt-y */   anchor of the bar crossing in a cell
//   /* taichi-bolt-keyframes:start */ … /* taichi-bolt-keyframes:end */
//
// Run: bun run ./scripts/build-taichi-bolt.mts (part of `pnpm taichi:effects`).
import { promises as fs } from "fs"
import path from "path"
import { fileURLToPath } from "url"

type Point = [number, number]
type Span = [number, number]

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const CSS = path.join(ROOT, "registry/styles/taichi-effects.css")

// Traced from the video's fully drawn frames (2x px / 48, bar centre at 0).
const TRACES: Record<string, Point[]> = {
  // Strike 1: rises from the bar's top edge, waves right, peaks, then drops
  // through the bar and hooks right below it.
  mHook: [
    [0, -0.5],
    [0.31, -1.08],
    [0.83, -1.04],
    [1.81, -1.5],
    [1.94, -1.02],
    [2.44, -0.33],
    [1.73, 0.96],
    [2.08, 1.21],
    [2.56, 1.21],
  ],
  // Strike 2: a V below the bar, back up through it, hooking right above.
  vHook: [
    [0, 0.58],
    [0.85, 1.21],
    [1.58, 0.96],
    [2.1, 0.54],
    [2.27, -0.08],
    [1.89, -0.5],
    [2.52, -1.08],
    [3.39, -0.71],
  ],
  // Strike 3: a small arch above the bar that drops through it.
  archDrop: [
    [0, -0.5],
    [0.35, -0.81],
    [1.18, -0.75],
    [1.49, -0.5],
    [1.53, 0.13],
    [2.12, 0.71],
  ],
}
const flipY = (pts: Point[]): Point[] => pts.map(([x, y]) => [x, -y])
const flipX = (pts: Point[]): Point[] => pts.map(([x, y]) => [-x, y])

const PATTERNS: Array<{ name: string; main: Point[] }> = [
  { name: "m-hook", main: TRACES.mHook },
  { name: "v-hook", main: TRACES.vHook },
  { name: "arch-drop", main: TRACES.archDrop },
  { name: "m-hook, from below", main: flipY(TRACES.mHook) },
  { name: "v-hook, from above", main: flipY(TRACES.vHook) },
  { name: "arch-drop, from below", main: flipY(TRACES.archDrop) },
  { name: "m-hook, mirrored", main: flipX(TRACES.mHook) },
  { name: "v-hook, mirrored", main: flipX(TRACES.vHook) },
]

// Brush-pen taper: stroke width and how far (both in H) each stroke stops
// short of either end of a visible piece.
const LAYERS: Array<{ width: number; inset: number }> = [
  { width: 0.04, inset: 0 },
  { width: 0.11, inset: 0.12 },
  { width: 0.2, inset: 0.3 },
  { width: 0.3, inset: 0.52 },
]
const UNIT = 40 // sprite units per H
const STEP_MS = 1000 / 30
const DRAW = [0.12, 0.3, 0.5, 0.68, 0.85, 1]
const HOLD = 2
const ERASE = 5
const FRAGMENT = 9
const STEPS = DRAW.length + HOLD + ERASE + FRAGMENT

// Eight strikes over a 16s cycle: [start %, position %, pattern, hidden steps].
const CYCLE_S = 16
const STRIKES: Array<[number, number, number, number[]]> = [
  [2, 24, 0, []],
  [14, 71, 1, [11]],
  [27, 43, 2, [4, 5, 6, 10, 11]],
  [38, 86, 3, []],
  [51, 16, 4, [9]],
  [63, 57, 5, []],
  [76, 35, 6, [6, 7]],
  [88, 78, 7, []],
]

const r = (n: number) => Math.round(n * 10) / 10
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const segLengths = (pts: Point[]) =>
  pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))

// Seeded PRNG so the build is deterministic.
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Where the path first crosses the bar's centreline: its point and the
// fraction of the path's length at which it happens.
function crossing(pts: Point[]) {
  const segs = segLengths(pts)
  const total = segs.reduce((a, b) => a + b, 0)
  let walked = 0
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    if (y0 !== 0 && Math.sign(y0) !== Math.sign(y1)) {
      const t = y0 / (y0 - y1)
      return {
        point: [lerp(x0, x1, t), 0] as Point,
        at: (walked + segs[i - 1] * t) / total,
      }
    }
    walked += segs[i - 1]
  }
  throw new Error("Pattern never crosses the bar")
}

// A point at a fraction of the path's length.
function pointAt(pts: Point[], f: number): Point {
  const segs = segLengths(pts)
  let left = f * segs.reduce((a, b) => a + b, 0)
  for (let i = 0; i < segs.length; i++) {
    if (left <= segs[i] || i === segs.length - 1) {
      const t = segs[i] ? Math.min(1, left / segs[i]) : 0
      return [
        lerp(pts[i][0], pts[i + 1][0], t),
        lerp(pts[i][1], pts[i + 1][1], t),
      ]
    }
    left -= segs[i]
  }
  return pts[pts.length - 1]
}

// Visible spans of the path and the width factor at each step.
function timeline(cf: number) {
  const f1: Span = [cf * 0.35, cf * 0.7] // fragment on the origin's side
  const f2: Span = [lerp(cf, 1, 0.6), 1] // fragment at the far tip
  const frames: Array<{ spans: Span[]; width: number }> = []
  for (const e of DRAW) frames.push({ spans: [[0, e]], width: 1 })
  for (let i = 0; i < HOLD; i++) frames.push({ spans: [[0, 1]], width: 1 })
  frames.push({ spans: [[f1[0] * 0.45, 1]], width: 1 })
  frames.push({ spans: [[f1[0], 1]], width: 1 })
  frames.push({ spans: [f1, [lerp(f1[1], f2[0], 0.35), 1]], width: 1 })
  frames.push({ spans: [f1, [lerp(f1[1], f2[0], 0.7), 1]], width: 1 })
  frames.push({ spans: [f1, f2], width: 1 })
  for (let i = 1; i <= FRAGMENT; i++) {
    const u = i / (FRAGMENT + 1)
    const spans: Span[] = []
    // The origin-side fragment dies first, shrinking toward its far (origin) end.
    const u1 = Math.min(1, u * 1.8)
    if (u1 < 1) spans.push([f1[0], lerp(f1[1], f1[0], u1 * 0.85)])
    spans.push([lerp(f2[0], 1, u * 0.85), 1])
    frames.push({ spans, width: 1 - 0.6 * u })
  }
  if (frames.length !== STEPS) throw new Error("Timeline length mismatch")
  return { frames, f1, f2 }
}

type Particle = {
  step: number
  x: number
  y: number
  r: number
  dash?: [number, number]
}

// The burst out of the crossing point, the splash off the landing tip and
// the embers shed by the fragments.
function particles(
  seed: number,
  main: Point[],
  cross: Point,
  burstStep: number,
  f1: Span
): Particle[] {
  const rand = mulberry32(seed)
  const out: Particle[] = []
  const burst = (
    origin: Point,
    count: number,
    start0: number,
    reach: [number, number],
    away?: Point
  ) => {
    for (let i = 0; i < count; i++) {
      let vx: number
      let vy: number
      if (away) {
        // Splash away from the stroke, within a 150° fan.
        const base = Math.atan2(away[1], away[0])
        const a = base + (rand() - 0.5) * 2.6
        const speed = lerp(reach[0], reach[1], rand())
        vx = Math.cos(a) * speed
        vy = Math.sin(a) * speed
      } else {
        // Out of the bar on both sides, spreading along it.
        vx = (rand() < 0.5 ? -1 : 1) * lerp(reach[0], reach[1], rand())
        vy = (i % 2 ? 1 : -1) * lerp(0.35, 1.1, rand())
      }
      const life = 6 + Math.floor(rand() * 6)
      const start = start0 + Math.floor(rand() * 3)
      const r0 = lerp(0.075, 0.14, rand())
      const isDash = rand() < 0.45
      const len = Math.hypot(vx, vy) || 1
      // A splash leaves the tip from its second step, keeping the point clean.
      for (let t = away ? 1 : 0; t <= life; t++) {
        const u = t / life
        const ease = 1 - (1 - u) ** 2
        out.push({
          step: start + t,
          x: origin[0] + vx * ease,
          y: origin[1] + vy * ease,
          r: r0 * (1 - 0.6 * u),
          dash: isDash
            ? [
                (-vx / len) * 0.3 * (1 - 0.5 * u),
                (-vy / len) * 0.3 * (1 - 0.5 * u),
              ]
            : undefined,
        })
      }
    }
  }
  // The crack: a burst out of the bar where the bolt crosses it.
  burst(cross, 16, burstStep, [0.4, 1.6])
  // The impact: a splash off the far tip as the stroke lands.
  const tip = pointAt(main, 1)
  const before = pointAt(main, 0.96)
  burst(
    tip,
    7,
    DRAW.length - 1,
    [0.25, 0.6],
    [tip[0] - before[0], tip[1] - before[1]]
  )
  // Embers drift off the far tip of each fragment.
  const fragmentStart = DRAW.length + HOLD + ERASE
  const tips: Array<[Point, Point]> = [
    [pointAt(main, f1[0]), pointAt(main, f1[0] + 0.02)],
    [pointAt(main, 1), pointAt(main, 0.98)],
  ]
  for (const [end, inner] of tips) {
    const dx = end[0] - inner[0]
    const dy = end[1] - inner[1]
    const len = Math.hypot(dx, dy) || 1
    for (let k = 0; k < 3; k++) {
      const spread = (k - 1) * 0.6
      const ux = (dx / len) * Math.cos(spread) - (dy / len) * Math.sin(spread)
      const uy = (dx / len) * Math.sin(spread) + (dy / len) * Math.cos(spread)
      const start = fragmentStart + k * 2
      for (let t = 1; t <= 5; t++) {
        const u = t / 5
        out.push({
          step: start + t,
          x: end[0] + ux * 0.45 * u,
          y: end[1] + uy * 0.45 * u,
          r: 0.065 * (1 - 0.6 * u),
        })
      }
    }
  }
  return out.filter((p) => p.step < STEPS)
}

// A dasharray (with offset) that shows exactly the given spans of a path.
// The pattern opens with a real dash, offset to the first span's start, so no
// zero-length dash leaves a round-capped dot.
function dash(spans: Span[], length: number) {
  const parts: number[] = []
  const origin = spans[0][0]
  let cursor = origin
  for (const [i, [a, b]] of spans.entries()) {
    if (i > 0) parts.push(Math.round((a - cursor) * length))
    parts.push(Math.max(1, Math.round((b - a) * length)))
    cursor = b
  }
  parts.push(Math.round(length * 2 + 1))
  return { array: parts.join(" "), offset: Math.round(-origin * length) }
}

// Each visible piece, shortened by `inset` (a fraction of the path) at both
// ends; pieces too short for this stroke drop out.
function inset(spans: Span[], by: number): Span[] {
  return spans
    .map(([a, b]): Span => [a + by, b - by])
    .filter(([a, b]) => b - a > 0.004)
}

// Align every pattern so it crosses the bar at x = 0.
const aligned = PATTERNS.map((pattern, row) => {
  const c = crossing(pattern.main)
  const main = pattern.main.map(([x, y]): Point => [x - c.point[0], y])
  const { frames, f1 } = timeline(c.at)
  const burstStep = DRAW.findIndex((e) => e >= c.at)
  return {
    ...pattern,
    main,
    frames,
    sparks: particles(1811 + row * 97, main, [0, 0], burstStep, f1),
  }
})

// One box fits every pattern and particle, symmetric about the bar so the
// bar's centreline sits at the cell's middle.
const PAD = LAYERS[LAYERS.length - 1].width / 2 + 0.06
const xs = aligned.flatMap((p) => [
  ...p.main.map((q) => q[0]),
  ...p.sparks.map((s) => s.x),
])
const ys = aligned.flatMap((p) => [
  ...p.main.map((q) => q[1]),
  ...p.sparks.map((s) => s.y),
])
const halfH = Math.max(...ys.map(Math.abs)) + PAD
const BOX = {
  minX: Math.min(...xs) - PAD,
  maxX: Math.max(...xs) + PAD,
  minY: -halfH,
  maxY: halfH,
}
const cellW = (BOX.maxX - BOX.minX) * UNIT
const cellH = (BOX.maxY - BOX.minY) * UNIT
const X = (x: number) => r((x - BOX.minX) * UNIT)
const Y = (y: number) => r((y - BOX.minY) * UNIT)

let defs = ""
let cells = ""
aligned.forEach((pattern, row) => {
  defs += `<polyline id='p${row}' points='${pattern.main.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ")}'/>`
  const lengthH = segLengths(pattern.main).reduce((a, b) => a + b, 0)
  const length = lengthH * UNIT
  pattern.frames.forEach(({ spans, width }, col) => {
    let cell = ""
    for (const layer of LAYERS) {
      const visible = inset(spans, layer.inset / lengthH)
      if (!visible.length) continue
      const d = dash(visible, length)
      cell += `<use href='#p${row}' stroke-width='${Math.max(0.8, r(layer.width * width * UNIT))}' stroke-dasharray='${d.array}'${d.offset ? ` stroke-dashoffset='${d.offset}'` : ""}/>`
    }
    // Particles of the same width share one path: a dot is a zero-length,
    // round-capped subpath (M x y h0), a dash a short line.
    const byWidth = new Map<number, string>()
    for (const s of pattern.sparks.filter((p) => p.step === col)) {
      const w = Math.max(1, Math.round(s.r * 2 * UNIT * (s.dash ? 0.65 : 1)))
      const x = Math.round((s.x - BOX.minX) * UNIT)
      const y = Math.round((s.y - BOX.minY) * UNIT)
      const tail = s.dash
        ? `l${Math.round(s.dash[0] * UNIT)} ${Math.round(s.dash[1] * UNIT)}`
        : "h0"
      byWidth.set(w, `${byWidth.get(w) ?? ""}M${x} ${y}${tail}`)
    }
    for (const [w, d] of byWidth) cell += `<path stroke-width='${w}' d='${d}'/>`
    if (cell)
      cells += `<g transform='translate(${r(col * cellW)} ${r(row * cellH)})'>${cell}</g>`
  })
})
const svg =
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${r(cellW * STEPS)} ${r(cellH * PATTERNS.length)}' ` +
  `fill='none' stroke='black' stroke-linecap='round' stroke-linejoin='round'><defs>${defs}</defs>` +
  cells +
  `</svg>`
const uri = `url("data:image/svg+xml,${encodeURIComponent(svg)
  .replace(/%20/g, " ")
  .replace(/%2C/g, ",")
  .replace(/%3D/g, "=")
  .replace(/%2F/g, "/")
  .replace(/%3A/g, ":")}")`

// The strike schedule as step-end keyframes. Each strike sets
// --taichi-bolt-at (0..1 along the host) once and holds it; the utilities
// turn that into left/top, so hosts can remap it (e.g. into a progress fill).
function keyframes(name: string) {
  const step = (STEP_MS / 1000 / CYCLE_S) * 100
  const pct = (n: number) => `${Number(n.toFixed(3))}%`
  const at = (position: number) => Number((position / 100).toFixed(3))
  const pos = (frame: number, pattern: number) =>
    `${Number(((frame / (STEPS - 1)) * 100).toFixed(4))}% ${Number(((pattern / (PATTERNS.length - 1)) * 100).toFixed(4))}%`
  const lines = [
    `@keyframes ${name} {`,
    `  0% {`,
    `    opacity: 0;`,
    `    --taichi-bolt-at: ${at(STRIKES[0][1])};`,
    `  }`,
  ]
  for (const [start, position, pattern, hidden] of STRIKES) {
    for (let k = 0; k < STEPS; k++) {
      lines.push(
        `  ${pct(start + k * step)} {`,
        `    opacity: ${hidden.includes(k) ? 0 : 1};`,
        `    --taichi-bolt-at: ${at(position)};`,
        `    mask-position: ${pos(k, pattern)};`,
        `  }`
      )
    }
    lines.push(
      `  ${pct(start + STEPS * step)} {`,
      `    opacity: 0;`,
      `    --taichi-bolt-at: ${at(position)};`,
      `  }`
    )
  }
  lines.push(`  100% {`, `    opacity: 0;`, `  }`, `}`)
  return lines.join("\n")
}

const KEYFRAMES = [
  `/* ${STRIKES.length} strikes per ${CYCLE_S}s at static, irregular positions; each sets`,
  "   its position once and holds it (step-end), then steps through its",
  "   pattern at 30 fps. Hidden steps are the flicker. */",
  keyframes("taichi-bolt-strikes"),
].join("\n")

async function main() {
  // The schedule must not overlap itself.
  const span = ((STEPS * STEP_MS) / 1000 / CYCLE_S) * 100
  STRIKES.forEach(([start], i) => {
    const next = STRIKES[i + 1]?.[0] ?? 100 + STRIKES[0][0]
    if (start + span >= next)
      throw new Error(`Strike ${i} overlaps the next one`)
  })

  let css = await fs.readFile(CSS, "utf8")
  const sub = (pattern: RegExp, value: string, label: string) => {
    const count = css.match(pattern)?.length ?? 0
    if (count === 0) throw new Error(`No ${label} marker in taichi-effects.css`)
    css = css.replace(pattern, (_, marker: string) => `${marker} ${value}`)
    return count
  }
  // Every use must run the schedule over its full cycle.
  const durations = [...css.matchAll(/taichi-bolt-strikes ([\d.]+)s/g)].map(
    (m) => Number(m[1])
  )
  if (!durations.length || durations.some((d) => d !== CYCLE_S)) {
    throw new Error(
      `taichi-bolt-strikes must run for ${CYCLE_S}s (found ${durations.join(", ")}s)`
    )
  }
  const uses = sub(
    /(\/\* taichi-bolt \*\/) url\("[^"]*"\)/g,
    uri,
    "taichi-bolt"
  )
  if (uses !== 1)
    throw new Error(
      `The sprite should be defined once (--taichi-bolt-sprite), found ${uses}`
    )
  sub(
    /(\/\* taichi-bolt-size \*\/) [\d.]+% [\d.]+%/g,
    `${STEPS * 100}% ${PATTERNS.length * 100}%`,
    "size"
  )
  sub(
    /(\/\* taichi-bolt-aspect \*\/) [\d.]+/g,
    (cellW / cellH).toFixed(4),
    "aspect"
  )
  sub(
    /(\/\* taichi-bolt-height \*\/) [\d.]+%/g,
    `${Math.round((cellH / UNIT) * 100)}%`,
    "height"
  )
  sub(
    /(\/\* taichi-bolt-x \*\/) -?[\d.]+%/g,
    `-${((-BOX.minX / (BOX.maxX - BOX.minX)) * 100).toFixed(2)}%`,
    "x"
  )
  sub(/(\/\* taichi-bolt-y \*\/) -?[\d.]+%/g, `-50.00%`, "y")

  const start = "/* taichi-bolt-keyframes:start */"
  const end = "/* taichi-bolt-keyframes:end */"
  const a = css.indexOf(start)
  const b = css.indexOf(end)
  if (a === -1 || b === -1) throw new Error("No taichi-bolt-keyframes markers")
  css = css.slice(0, a + start.length) + "\n" + KEYFRAMES + "\n" + css.slice(b)

  await fs.writeFile(CSS, css, "utf8")
  console.log(
    `✓ ${PATTERNS.length} bolt patterns × ${STEPS} steps, ${STRIKES.length} strikes/${CYCLE_S}s, ` +
      `sprite ${(uri.length / 1024).toFixed(1)} KiB, cell ${(cellW / UNIT).toFixed(2)}H × ${(cellH / UNIT).toFixed(2)}H`
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
