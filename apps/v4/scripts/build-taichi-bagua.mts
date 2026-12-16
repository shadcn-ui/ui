// Generates the bagua aura for yin-yang discs: a ring of the eight trigrams
// and a field of qi particles, written into registry/styles/taichi-effects.css.
//
// Units: the disc radius is 1.
// - Ring (--taichi-bagua-ring): the eight trigrams in the Earlier Heaven
//   (Fu Xi) order, clockwise from Qian at the top, each with its bottom line
//   innermost, plus a dotted orbit just outside the disc. The ::before box is
//   twice the disc (viewBox -2..2) and turns with CSS, so `taichi-calm` can
//   stop it.
// - Qi (--taichi-bagua-qi): small trigrams, dots and streaks that rise off
//   the ring, spiral outward and fade. Each particle runs its own SMIL timeline
//   inside the mask image (one data URI, no extra DOM). The ::after box is 2.6×
//   the disc (viewBox -2.6..2.6). Timelines start negative, so the field is
//   already full on first paint. A mask doesn't change hit testing, so the box
//   can double as a hit area.
//
// Values are written after marker comments, keeping the CSS the single source:
//   /* taichi-bagua-ring */ url("...")
//   /* taichi-bagua-qi */ url("...")
//
// Run: bun run ./scripts/build-taichi-bagua.mts (part of `pnpm taichi:effects`).
import { promises as fs } from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CSS = path.join(__dirname, "../registry/styles/taichi-effects.css")

// Clockwise from the top: qian, xun, kan, gen, kun, zhen, li, dui.
// Lines are listed bottom → top (1 = yang, 0 = yin).
const TRIGRAMS = ["111", "011", "010", "001", "000", "100", "101", "110"]

const RING = { radius: 1.58, width: 0.7, bar: 0.15, gap: 0.11, yinGap: 0.2 }
const ORBIT = { radius: 1.16, width: 0.05, dash: "0.18 0.2" }
const QI = { count: 18, dur: 2.4, from: [1.75, 1.95], to: [2.35, 2.58] }

const f = (x: number) => {
  const s = x.toFixed(3).replace(/\.?0+$/, "")
  return s === "-0" || s === "" ? "0" : s
}

// Deterministic PRNG (mulberry32), so builds are reproducible.
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A trigram centred on (0,0), bottom line at +y (toward the disc). */
function glyph(
  lines: string,
  width: number,
  bar: number,
  gap: number,
  yinGap: number
) {
  const total = 3 * bar + 2 * gap
  let d = ""
  ;[...lines].forEach((line, i) => {
    const y = total / 2 - bar - i * (bar + gap)
    if (line === "1") {
      d += `M${f(-width / 2)} ${f(y)}h${f(width)}v${f(bar)}h${f(-width)}z`
    } else {
      const half = (width - yinGap) / 2
      d += `M${f(-width / 2)} ${f(y)}h${f(half)}v${f(bar)}h${f(-half)}z`
      d += `M${f(yinGap / 2)} ${f(y)}h${f(half)}v${f(bar)}h${f(-half)}z`
    }
  })
  return d
}

function ring() {
  const trigrams = TRIGRAMS.map(
    (lines, i) =>
      `<path transform='rotate(${i * 45}) translate(0 ${f(-RING.radius)})' d='${glyph(lines, RING.width, RING.bar, RING.gap, RING.yinGap)}'/>`
  ).join("")
  const orbit = `<circle r='${ORBIT.radius}' fill='none' stroke='black' stroke-width='${ORBIT.width}' stroke-dasharray='${ORBIT.dash}'/>`
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-2 -2 4 4'>${trigrams}${orbit}</svg>`
}

function qi() {
  const rand = rng(8)
  const between = ([a, b]: number[]) => a + rand() * (b - a)
  let parts = ""
  for (let i = 0; i < QI.count; i++) {
    const angle = (i * 360) / QI.count + (rand() - 0.5) * 16
    const swirl = 18 + rand() * 22
    const r0 = between(QI.from)
    const r1 = between(QI.to)
    const dur = QI.dur * (0.85 + rand() * 0.3)
    // Scatter the phases so the field never pulses in unison.
    const begin = -(((i * 7) % QI.count) * QI.dur) / QI.count
    let shape: string
    if (i % 3 === 0) {
      shape = `<path d='${glyph(TRIGRAMS[i % 8], 0.42, 0.09, 0.07, 0.12)}'/>`
    } else if (i % 3 === 1) {
      shape = `<circle r='${f(0.07 + rand() * 0.05)}'/>`
    } else {
      shape = `<rect x='-0.035' y='-0.04' width='0.07' height='${f(0.18 + rand() * 0.12)}' rx='0.035'/>`
    }
    const timing = `dur='${f(dur)}s' begin='${f(begin)}s' repeatCount='indefinite'`
    parts +=
      `<g><animateTransform attributeName='transform' type='rotate' from='${f(angle)}' to='${f(angle + swirl)}' ${timing}/>` +
      `<g opacity='0'><animateTransform attributeName='transform' type='translate' from='0 ${f(-r0)}' to='0 ${f(-r1)}' ${timing}/>` +
      `<animate attributeName='opacity' values='0;1;.8;0' keyTimes='0;.2;.6;1' ${timing}/>` +
      `${shape}</g></g>`
  }
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-2.6 -2.6 5.2 5.2'>${parts}</svg>`
}

const uri = (svg: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg)
    .replace(/%20/g, " ")
    .replace(/%2C/g, ",")
    .replace(/%3D/g, "=")
    .replace(/%2F/g, "/")
    .replace(/%3A/g, ":")
    .replace(/%3B/g, ";")}")`

async function main() {
  let css = await fs.readFile(CSS, "utf8")
  const sub = (marker: string, value: string) => {
    const pattern = new RegExp(`(/\\* ${marker} \\*/) url\\("[^"]*"\\)`, "g")
    const count = css.match(pattern)?.length ?? 0
    if (count !== 1)
      throw new Error(
        `Expected one ${marker} marker in taichi-effects.css, found ${count}`
      )
    css = css.replace(pattern, (_, m: string) => `${m} ${value}`)
  }
  const ringUri = uri(ring())
  const qiUri = uri(qi())
  sub("taichi-bagua-ring", ringUri)
  sub("taichi-bagua-qi", qiUri)
  await fs.writeFile(CSS, css, "utf8")
  console.log(
    `✓ bagua ring ${(ringUri.length / 1024).toFixed(1)} KiB, ${QI.count} qi particles ${(qiUri.length / 1024).toFixed(1)} KiB`
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
