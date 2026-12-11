"use client"

import * as React from "react"
import {
  composeRenderProps,
  TimeField as TimeFieldPrimitive,
  type TimeFieldProps as TimeFieldPrimitiveProps,
  type TimeValue,
} from "react-aria-components"

import { cn } from "@/lib/utils"

// Compass reuses the date field's segmented input for time. Render the same
// `DateInput` and `DateSegment` (from the `date-field` item) inside it:
//
//   <TimeField aria-label="Start time">
//     <DateInput>{(segment) => <DateSegment segment={segment} />}</DateInput>
//   </TimeField>
function TimeField<T extends TimeValue>({
  className,
  ...props
}: TimeFieldPrimitiveProps<T>) {
  return (
    <TimeFieldPrimitive
      data-slot="time-field"
      className={composeRenderProps(className, (value) =>
        cn("flex flex-col gap-2", value)
      )}
      {...props}
    />
  )
}

export { TimeField }
