"use client"

import * as React from "react"
import { motion, MotionConfig } from "motion/react"

import { TaichiCrane } from "./crane-lazy"

// Trigram lines from top to bottom: 1 is a solid (yang) line, 0 a broken
// (yin) line. Earlier Heaven order, clockwise from the top.
const BAGUA = [
  { name: "Qián · Heaven", lines: [1, 1, 1] },
  { name: "Xùn · Wind", lines: [1, 1, 0] },
  { name: "Kǎn · Water", lines: [0, 1, 0] },
  { name: "Gèn · Mountain", lines: [1, 0, 0] },
  { name: "Kūn · Earth", lines: [0, 0, 0] },
  { name: "Zhèn · Thunder", lines: [0, 0, 1] },
  { name: "Lí · Fire", lines: [1, 0, 1] },
  { name: "Duì · Lake", lines: [0, 1, 1] },
] as const

const CENTER = 100
const LINE_WIDTH = 28
const LINE_HEIGHT = 3.5
const GAP = 4.5

function Trigram({ lines }: { lines: readonly number[] }) {
  const x = CENTER - LINE_WIDTH / 2
  const segment = (LINE_WIDTH - 6) / 2

  return (
    <>
      {lines.map((solid, index) => {
        const y = 12 + index * (LINE_HEIGHT + GAP)
        return solid ? (
          <rect
            key={index}
            x={x}
            y={y}
            width={LINE_WIDTH}
            height={LINE_HEIGHT}
            rx={0.6}
          />
        ) : (
          <React.Fragment key={index}>
            <rect x={x} y={y} width={segment} height={LINE_HEIGHT} rx={0.6} />
            <rect
              x={x + LINE_WIDTH - segment}
              y={y}
              width={segment}
              height={LINE_HEIGHT}
              rx={0.6}
            />
          </React.Fragment>
        )
      })}
    </>
  )
}

export function TaichiHero() {
  // Each click remounts the bolt (new id) at the pointer with a random pattern.
  const [strike, setStrike] = React.useState({ id: 0, x: 50, row: 0 })

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative mx-auto flex w-full max-w-md flex-col items-center gap-4 py-6">
        {/* A red-crowned crane keeps watch beside the taiji. */}
        <TaichiCrane className="pointer-events-none absolute bottom-12 -left-60 hidden w-56 lg:block" />
        <button
          type="button"
          aria-label="Summon thunder"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            // Keyboard clicks report 0,0: strike from the middle then.
            const x = event.detail
              ? ((event.clientX - rect.left) / rect.width) * 100
              : 50
            setStrike((value) => ({
              id: value.id + 1,
              x: Math.min(85, Math.max(15, Math.round(x))),
              row: Math.floor(Math.random() * 8),
            }))
          }}
          className="group relative aspect-square w-full max-w-[22rem] cursor-pointer rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <svg
            viewBox="0 0 200 200"
            className="size-full overflow-visible"
            role="img"
            aria-hidden="true"
          >
            {/* Bagua ring */}
            <g>
              {/* Slow counter-clockwise turn. */}
              <g
                className="animate-[taichi-spin_40s_linear_infinite_reverse] in-[.taichi-calm]:animate-none"
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              >
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={97}
                  fill="none"
                  stroke="var(--gold)"
                  strokeOpacity={0.5}
                  strokeWidth={0.75}
                />
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={64}
                  fill="none"
                  stroke="var(--gold)"
                  strokeOpacity={0.35}
                  strokeWidth={0.5}
                />
                {BAGUA.map((trigram, index) => (
                  <motion.g
                    key={trigram.name}
                    fill={index === 5 ? "var(--thunder)" : "var(--foreground)"}
                    transform={`rotate(${index * 45} ${CENTER} ${CENTER})`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: index === 5 ? 1 : 0.8 }}
                    transition={{ delay: 0.15 + index * 0.08, duration: 0.5 }}
                  >
                    <title>{trigram.name}</title>
                    <Trigram lines={trigram.lines} />
                  </motion.g>
                ))}
              </g>
            </g>

            {/* Taiji */}
            <g>
              <motion.g
                initial={{ rotate: -180, scale: 0.85 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 40,
                  damping: 14,
                  delay: 0.6,
                }}
                style={{ originX: "100px", originY: "100px" }}
              >
                {/* Steady linear spin. */}
                <g
                  className="motion-safe:animate-[taichi-spin_18s_linear_infinite]"
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "center",
                  }}
                >
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={56}
                    fill="var(--yang)"
                    stroke="var(--yin)"
                    strokeWidth={1}
                  />
                  <path
                    d="M100 44 a28 28 0 0 1 0 56 a28 28 0 0 0 0 56 a56 56 0 0 1 0 -112Z"
                    fill="var(--yin)"
                  />
                  <circle cx={CENTER} cy={72} r={7} fill="var(--yang)" />
                  <circle cx={CENTER} cy={128} r={7} fill="var(--yin)" />
                </g>
              </motion.g>
            </g>
          </svg>
          {/* Thunder strike: the brush-pen bolt, replayed on every click. */}
          {strike.id > 0 ? (
            <span
              key={strike.id}
              aria-hidden="true"
              className="bolt-strike z-10"
              style={
                {
                  "--thunder-x": `${strike.x}%`,
                  "--thunder-row": strike.row,
                  "--bolt-height": "85%",
                  "--bolt-color": "var(--thunder)",
                } as React.CSSProperties
              }
            />
          ) : null}
        </button>
        <p className="text-sm text-muted-foreground">
          Click the taiji to summon thunder ·{" "}
          <span className="text-thunder">☳ Zhèn</span>
        </p>
      </div>
    </MotionConfig>
  )
}
