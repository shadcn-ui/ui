// Draws the Taichi red-crowned crane with the vendored two-colour brush engine
// (scripts/vendor/brush.mjs) and writes theme-aware path data to
// app/(app)/(styles)/taichi/components/crane.generated.ts.
//
// Illustration spec (illustration-style):
// - Subject: a red-crowned crane (丹顶鹤) at rest on one leg, profile, facing
//   left: ink painting rendered with a marker brush.
// - Line: every mark is a filled brush ribbon that wobbles ±34% and ends in
//   blobs (illustration-two-colour-brush); the nape → back → tail contour is
//   one continuous gesture (illustration-one-line); strokes break rather than
//   close perfectly, with a few ink flecks (illustration-ink-sketch).
// - Colour: two inks only. Ink = the theme foreground (ink on yang, ivory on
//   yin); the second ink = cinnabar, used for the crown plate and the seal and
//   slipped off its line like a misregistered print. Paper = the theme
//   background, also used for halos and highlight dashes.
// - Sizes: hero (~220px wide, with seal) and spot (~96px, no seal).
//
// Run: bun run ./scripts/build-taichi-crane.mts (part of `pnpm taichi:effects`).
import { promises as fs } from "fs"
import path from "path"
import { fileURLToPath } from "url"

import { formatWithOxfmt } from "./oxfmt"
import { createBrush } from "./vendor/brush.mjs"

type Point = [number, number]

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const TARGET = path.join(
  ROOT,
  "app/(app)/(styles)/taichi/components/crane.generated.ts"
)

const B = createBrush({ prefix: "tc-", seed: 23 })
const { INK, MINT, PAPER, OFF, stroke, loop, fillShape, halo, dot } = B
// The engine's second ink (mint) is mapped to cinnabar below.
const ACCENT = MINT

function scene() {
  const steps: string[][] = []
  const step = () => {
    const parts: string[] = []
    steps.push(parts)
    return (svg: string) => parts.push(svg)
  }

  // 1. Neck first (it sits behind the head): white neck with the black
  // throat running down its front from under the chin.
  let P = step()
  const neckFront: Point[] = [
    [103, 80],
    [108, 98],
    [93, 123],
    [96, 150],
    [102, 170],
    [113, 184],
    [122, 191],
  ]
  const neckBack: Point[] = [
    [123, 76],
    [127, 108],
    [113, 138],
    [117, 162],
    [133, 179],
    [152, 186],
  ]
  P(fillShape([...neckFront, ...[...neckBack].reverse()], PAPER))
  const throatBack: Point[] = [
    [109, 84],
    [114, 100],
    [100, 124],
    [103, 150],
    [109, 166],
    [120, 180],
    [131, 187],
  ]
  const throat: Point[] = [...neckFront, ...[...throatBack].reverse()]
  P(fillShape(throat, INK))
  P(loop(throat, { w: 3.2, start: 0.6 }))
  P(
    stroke(
      [
        [104, 108],
        [99, 120],
      ],
      { w: 2.2, fill: PAPER, v: 0.1 }
    )
  )

  // 2. Head and beak, painted over the neck.
  P = step()
  const beak: Point[] = [
    [100, 62],
    [80, 65],
    [56, 73],
    [28, 83],
    [54, 79.5],
    [77, 75.5],
    [100, 72],
  ]
  const head: Point[] = [
    [99, 62],
    [103, 54],
    [112, 50.5],
    [121, 53.5],
    [125, 60.5],
    [123, 69.5],
    [116, 75.5],
    [106, 76.5],
    [100, 71.5],
  ]
  P(halo(head, 3))
  P(fillShape(beak, OFF))
  P(loop(beak, { w: 2.8, start: 0.15 }))
  P(fillShape(head, PAPER))
  // Open at the front so the outline never crosses the beak base.
  P(loop(head, { w: 2.8, start: 0.08, part: 0.86 }))
  P(dot(107.5, 61.5, 2.5))
  P(dot(108.3, 60.7, 0.75, PAPER))

  // 3. Body, and the one-line gesture: nape → back → tail in one stroke.
  P = step()
  const body: Point[] = [
    [118, 190],
    [114, 214],
    [134, 240],
    [172, 249],
    [206, 252],
    [236, 244],
    [258, 230],
    [278, 212],
    [276, 199],
    [256, 189],
    [226, 178],
    [186, 176],
    [152, 186],
  ]
  P(fillShape(body, PAPER))
  P(
    stroke(
      [
        [123, 80],
        [127, 108],
        [113, 138],
        [117, 162],
        [133, 179],
        [152, 186],
        [186, 176],
        [226, 178],
        [256, 189],
        [276, 199],
        [282, 210],
      ],
      { w: 4.0, nsw: 3 }
    )
  )
  P(
    stroke(
      [
        [120, 190],
        [114, 214],
        [134, 240],
        [172, 249],
        [206, 252],
        [236, 244],
        [256, 232],
      ],
      { w: 4.0 }
    )
  )
  // Folded wing.
  P(
    stroke(
      [
        [156, 202],
        [186, 207],
        [214, 210],
        [240, 207],
      ],
      { w: 2.6 }
    )
  )
  P(
    stroke(
      [
        [172, 217],
        [198, 223],
        [224, 224],
      ],
      { w: 2.2 }
    )
  )

  // 4. Black tertial plumes: separate drooping feathers, each a fat tapered
  // ribbon curling at its tip, overlapping from one root on the rump.
  P = step()
  const feathers: Array<{ pts: Point[]; w: number }> = [
    {
      pts: [
        [236, 202],
        [262, 214],
        [280, 240],
        [283, 268],
        [281, 282],
        [272, 288],
      ],
      w: 9,
    },
    {
      pts: [
        [228, 210],
        [250, 228],
        [262, 254],
        [259, 282],
        [254, 293],
        [244, 294],
      ],
      w: 9.5,
    },
    {
      pts: [
        [246, 200],
        [276, 206],
        [298, 228],
        [304, 254],
        [301, 266],
        [293, 268],
      ],
      w: 8,
    },
    {
      pts: [
        [222, 218],
        [236, 240],
        [242, 262],
        [236, 282],
      ],
      w: 7,
    },
    {
      pts: [
        [254, 198],
        [282, 201],
        [304, 214],
        [316, 234],
      ],
      w: 5.5,
    },
    {
      pts: [
        [240, 206],
        [258, 224],
        [270, 250],
        [268, 276],
      ],
      w: 6.5,
    },
  ]
  for (const { pts, w } of feathers) {
    P(stroke(pts, { w, taper: 0.85, a: 0.5, b: 0.05 }))
  }
  // Ink flecks off the plume tips.
  P(dot(320, 248, 1.6))
  P(dot(298, 280, 1.3))
  P(dot(262, 304, 1.4))

  // 5. Standing leg with its ankle joint, toes, and a broken floor line.
  P = step()
  P(
    stroke(
      [
        [188, 251],
        [191, 280],
        [193, 303],
        [190, 332],
        [187, 360],
      ],
      { w: 3.0, v: 0.12, b: 0.1 }
    )
  )
  P(dot(193, 302, 2.9))
  P(
    stroke(
      [
        [162, 362],
        [176, 360],
        [187, 359.5],
        [200, 360],
        [212, 363],
      ],
      { w: 2.6, v: 0.15 }
    )
  )
  P(
    stroke(
      [
        [187, 360],
        [178, 366],
      ],
      { w: 2.2, v: 0.1 }
    )
  )
  P(
    stroke(
      [
        [128, 368],
        [170, 366],
        [206, 367],
      ],
      { w: 3.6, v: 0.15, taper0: 0.6, nobb: true }
    )
  )
  P(
    stroke(
      [
        [216, 367],
        [254, 368],
        [286, 371],
      ],
      { w: 3.2, v: 0.15, taper: 0.7, nobb: true }
    )
  )

  // 6. The cinnabar crown: a second-ink plate slipped up-left off its line.
  P = step()
  const crown: Point[] = [
    [105, 54],
    [110, 50],
    [118, 49.5],
    [122.5, 53.5],
    [115.5, 56.5],
    [109, 56.5],
  ]
  P(fillShape(crown, ACCENT, -2.5, -1.8))
  P(loop(crown, { w: 2.0, start: 0.2, part: 0.9 }))

  return steps
}

let steps: string[][] = []
const result = B.build(
  () => {
    steps = scene()
    return steps.flat().join("\n")
  },
  null,
  { fitW: 300, fitH: 320, cy: 180 }
)

// Theme mapping for the engine's fixed palette.
const COLOR: Record<string, string> = {
  [INK]: "ink",
  [PAPER]: "paper",
  [OFF]: "paper",
  [ACCENT]: "accent",
}

type Mark =
  | { kind: "path"; d: string; fill: string; halo?: number }
  | {
      kind: "ellipse"
      cx: number
      cy: number
      rx: number
      ry: number
      rotate: number
      fill: string
    }

function parse(svg: string): Mark[] {
  const marks: Mark[] = []
  const re = /<(path|ellipse)\s([^>]*?)\/>/g
  for (const [, tag, attrs] of svg.matchAll(re)) {
    const a = Object.fromEntries(
      [...attrs.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])
    )
    const fill = COLOR[a.fill]
    if (!fill) throw new Error(`Unmapped colour ${a.fill}`)
    if (tag === "path") {
      marks.push({
        kind: "path",
        d: a.d,
        fill,
        ...(a.stroke ? { halo: Number(a["stroke-width"]) } : {}),
      })
    } else {
      const rotate = Number(
        /rotate\(([-\d.]+)/.exec(a.transform ?? "")?.[1] ?? 0
      )
      marks.push({
        kind: "ellipse",
        cx: +a.cx,
        cy: +a.cy,
        rx: +a.rx,
        ry: +a.ry,
        rotate,
        fill,
      })
    }
  }
  return marks
}

async function main() {
  const transform =
    /<g transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)">/.exec(
      result.svg
    )
  if (!transform) throw new Error("No fit transform in build output")
  const [, tx, ty, scale] = transform

  const data = steps.map((parts) => parse(parts.join("\n")))
  const output = await formatWithOxfmt(
    [
      "// GENERATED by scripts/build-taichi-crane.mts. Do not edit by hand.",
      "",
      `export const CRANE_TRANSFORM = "translate(${tx} ${ty}) scale(${scale})"`,
      "",
      `export const CRANE_STEPS = ${JSON.stringify(data)} as const`,
      "",
    ].join("\n"),
    TARGET
  )
  await fs.writeFile(TARGET, output, "utf8")
  console.log(
    `✓ ${path.relative(ROOT, TARGET)} (${data.flat().length} marks, S=${Number(scale).toFixed(3)})`
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
