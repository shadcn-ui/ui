"use client"

import * as React from "react"
import {
  CheckboxGroup as CheckboxGroupPrimitive,
  composeRenderProps,
  type CheckboxGroupProps as CheckboxGroupPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"

type CheckboxGroupProps = CheckboxGroupPrimitiveProps & {
  /** Lay the checkboxes out in a column (default) or a row. */
  orientation?: "horizontal" | "vertical"
}

// A grouping wrapper for the aria `checkbox`: react-aria-components shares
// selection state with every Checkbox rendered inside it through context, so
// this item needs no checkbox of its own. Compass lays groups out as a column
// that can flip to a row.
function CheckboxGroup({
  className,
  orientation = "vertical",
  ...props
}: CheckboxGroupProps) {
  return (
    <CheckboxGroupPrimitive
      data-slot="checkbox-group"
      data-orientation={orientation}
      className={composeRenderProps(className, (value) =>
        cn(
          "flex flex-col gap-2 data-[orientation=horizontal]:flex-row data-[orientation=horizontal]:items-center data-[orientation=horizontal]:gap-4",
          value
        )
      )}
      {...props}
    />
  )
}

export { CheckboxGroup }
export type { CheckboxGroupProps }
