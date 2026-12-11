"use client"

import * as React from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import {
  Button as ButtonPrimitive,
  composeRenderProps,
  Group as GroupPrimitive,
  Input as InputPrimitive,
  NumberField as NumberFieldPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  type GroupProps as GroupPrimitiveProps,
  type InputProps as InputPrimitiveProps,
  type NumberFieldProps as NumberFieldPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"

function NumberField({ className, ...props }: NumberFieldPrimitiveProps) {
  return (
    <NumberFieldPrimitive
      data-slot="number-field"
      className={composeRenderProps(className, (value) =>
        cn("flex flex-col gap-2", value)
      )}
      {...props}
    />
  )
}

// The bordered field shell shared with inputs in the circleci style, laid out
// as the value on the left and the stepper column flush against the right edge.
function NumberFieldGroup({ className, ...props }: GroupPrimitiveProps) {
  return (
    <GroupPrimitive
      data-slot="number-field-group"
      className={composeRenderProps(className, (value) =>
        cn(
          "box-border flex h-10 max-w-140 min-w-50 items-center justify-between gap-1 overflow-hidden rounded-[0.5rem] border border-border bg-card pl-3 text-base text-foreground md:text-sm",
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

function NumberFieldInput({ className, ...props }: InputPrimitiveProps) {
  return (
    <InputPrimitive
      data-slot="number-field-input"
      className={composeRenderProps(className, (value) =>
        cn(
          "w-full min-w-0 flex-1 bg-transparent py-2 tabular-nums outline-none placeholder:text-muted-foreground",
          value
        )
      )}
      {...props}
    />
  )
}

function NumberFieldSteppers({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="number-field-steppers"
      className={cn(
        "flex h-full w-6 flex-col border-l border-border",
        className
      )}
      {...props}
    />
  )
}

function NumberFieldStepper({
  className,
  slot,
  children,
  ...props
}: ButtonPrimitiveProps & { slot: "increment" | "decrement" }) {
  return (
    <ButtonPrimitive
      data-slot="number-field-stepper"
      slot={slot}
      className={composeRenderProps(className, (value) =>
        cn(
          "flex min-h-0 w-full flex-1 cursor-default items-center justify-center rounded-none bg-transparent hover:bg-accent data-pressed:bg-accent",
          "first-of-type:border-b first-of-type:border-border",
          "data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid!",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50",
          value
        )
      )}
      {...props}
    >
      {children ??
        (slot === "increment" ? (
          <ChevronUp aria-hidden className="size-4" />
        ) : (
          <ChevronDown aria-hidden className="size-4" />
        ))}
    </ButtonPrimitive>
  )
}

export {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
  NumberFieldSteppers,
  NumberFieldStepper,
}
