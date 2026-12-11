"use client"

import * as React from "react"
import {
  Label as LabelPrimitive,
  Meter as MeterPrimitive,
  type LabelProps,
  type MeterProps as MeterPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"

function Meter({
  className,
  children,
  ...props
}: Omit<MeterPrimitiveProps, "children" | "className"> & {
  children?: React.ReactNode
  className?: string
}) {
  return (
    <MeterPrimitive
      data-slot="meter"
      className={cn("cn-circleci-meter flex flex-wrap gap-3", className)}
      {...props}
    >
      {({ percentage, valueText }) => (
        <>
          {children}
          <span
            data-slot="meter-track"
            className="relative flex h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <span
              data-slot="meter-fill"
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${percentage}%` }}
            />
          </span>
          <span className="sr-only">{valueText}</span>
        </>
      )}
    </MeterPrimitive>
  )
}

function MeterLabel({ className, ...props }: LabelProps) {
  return (
    <LabelPrimitive
      data-slot="meter-label"
      className={cn("text-sm font-medium", className)}
      {...props}
    />
  )
}

export { Meter, MeterLabel }
