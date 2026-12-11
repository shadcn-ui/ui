"use client"

import * as React from "react"
import {
  composeRenderProps,
  DateField as DateFieldPrimitive,
  DateInput as DateInputPrimitive,
  DateSegment as DateSegmentPrimitive,
  type DateFieldProps as DateFieldPrimitiveProps,
  type DateInputProps as DateInputPrimitiveProps,
  type DateSegmentProps as DateSegmentPrimitiveProps,
  type DateValue,
} from "react-aria-components"

import { cn } from "@/lib/utils"

function DateField<T extends DateValue>({
  className,
  ...props
}: DateFieldPrimitiveProps<T>) {
  return (
    <DateFieldPrimitive
      data-slot="date-field"
      className={composeRenderProps(className, (value) =>
        cn("flex flex-col gap-2", value)
      )}
      {...props}
    />
  )
}

// The bordered field shell shared with inputs in the circleci style: 0.5rem
// radius, card surface, a darker border on hover, outline focus ring.
function DateInput({ className, ...props }: DateInputPrimitiveProps) {
  return (
    <DateInputPrimitive
      data-slot="date-input"
      className={composeRenderProps(className, (value) =>
        cn(
          "box-border flex h-10 w-fit max-w-140 min-w-50 items-center rounded-[0.5rem] border border-border bg-card px-3 py-2 text-base text-foreground md:text-sm",
          "hover:border-[color-mix(in_oklch,var(--border),var(--foreground)_45%)]",
          "data-focus-within:outline-2 data-focus-within:outline-offset-2 data-focus-within:outline-ring data-focus-within:outline-solid!",
          "data-invalid:border-destructive data-disabled:cursor-not-allowed data-disabled:opacity-50",
          value
        )
      )}
      {...props}
    />
  )
}

function DateSegment({ className, ...props }: DateSegmentPrimitiveProps) {
  return (
    <DateSegmentPrimitive
      data-slot="date-segment"
      className={composeRenderProps(className, (value) =>
        cn(
          "text-foreground caret-transparent outline-none data-placeholder:text-muted-foreground",
          "data-focused:rounded-sm data-focused:bg-primary data-focused:text-primary-foreground",
          "p-0.5 text-end",
          value
        )
      )}
      {...props}
    />
  )
}

export { DateField, DateInput, DateSegment }
