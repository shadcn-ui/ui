"use client"

import * as React from "react"
import { cn } from "cn"
import { motion, useReducedMotion } from "motion/react"

import { CRANE_STEPS, CRANE_TRANSFORM } from "./crane.generated"

// Red-crowned crane (丹顶鹤), drawn with a two-colour brush: wobbling,
// blob-ended marker ribbons in ink, plus one second ink (cinnabar) slipped off
// its line like a misregistered print. The marks are generated at build time by
// scripts/build-taichi-crane.mts (see its header for the illustration spec);
// this component only maps the two inks and paper to the theme and paints the
// steps in order.
//
// ink → currentColor (theme foreground: ink on yang, ivory on yin)
// paper → var(--background) (fills, halos, highlight dashes)
// accent → var(--cinnabar) (the crown plate, and the seal below)

const FILL = {
  ink: "currentColor",
  paper: "var(--background)",
  accent: "var(--cinnabar)",
} as const

type Mark = (typeof CRANE_STEPS)[number][number]

function MarkShape({ mark }: { mark: Mark }) {
  const fill = FILL[mark.fill]
  if (mark.kind === "ellipse") {
    return (
      <ellipse
        cx={mark.cx}
        cy={mark.cy}
        rx={mark.rx}
        ry={mark.ry}
        fill={fill}
        transform={`rotate(${mark.rotate} ${mark.cx} ${mark.cy})`}
      />
    )
  }
  return (
    <path
      d={mark.d}
      fill={fill}
      {...("halo" in mark
        ? {
            stroke: fill,
            strokeWidth: mark.halo,
            strokeLinejoin: "round" as const,
          }
        : {})}
    />
  )
}

export function TaichiCrane({
  className,
  seal = true,
}: {
  className?: string
  seal?: boolean
}) {
  const reduceMotion = useReducedMotion()

  return (
    <svg
      viewBox="88 8 300 350"
      role="img"
      aria-label="A red-crowned crane standing on one leg"
      className={cn("text-foreground", className)}
    >
      <g transform={CRANE_TRANSFORM}>
        {CRANE_STEPS.map((marks, index) => (
          <motion.g
            key={index}
            initial={{ opacity: 0, filter: "blur(3px)" }}
            whileInView={{ opacity: 1, filter: "blur(0px)" }}
            viewport={{ once: true }}
            transition={{
              delay: reduceMotion ? 0 : 0.15 + index * 0.32,
              duration: reduceMotion ? 0 : 0.55,
              ease: "easeOut",
            }}
          >
            {marks.map((mark, i) => (
              <MarkShape key={i} mark={mark} />
            ))}
          </motion.g>
        ))}
      </g>

      {/* Artist's seal (鶴, crane), stamped last in the second ink. */}
      {seal ? (
        <motion.g
          initial={{ opacity: 0, scale: 1.3 }}
          whileInView={{ opacity: 0.92, scale: 1 }}
          viewport={{ once: true }}
          transition={{
            delay: reduceMotion ? 0 : 2.2,
            duration: reduceMotion ? 0 : 0.25,
          }}
          style={{ originX: "362px", originY: "318px" }}
        >
          <rect
            x={349}
            y={302}
            width={26}
            height={30}
            rx={3}
            fill="var(--cinnabar)"
          />
          <text
            x={362}
            y={324}
            textAnchor="middle"
            fontSize={18}
            fontFamily="var(--font-heading), serif"
            fill="var(--background)"
          >
            鶴
          </text>
        </motion.g>
      ) : null}
    </svg>
  )
}
