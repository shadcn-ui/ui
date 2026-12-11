"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"
import {
  Button as ButtonPrimitive,
  composeRenderProps,
  DateInput as DateInputPrimitive,
  DatePicker as DatePickerPrimitive,
  DateRangePicker as DateRangePickerPrimitive,
  Dialog as DialogPrimitive,
  Group as GroupPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  type DateInputProps,
  type DatePickerProps as DatePickerPrimitiveProps,
  type DateRangePickerProps as DateRangePickerPrimitiveProps,
  type DateValue,
  type GroupProps as GroupPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"
import { Calendar, RangeCalendar } from "@/components/ui/calendar"
import { DateSegment } from "@/components/ui/date-field"
import { Popover } from "@/components/ui/popover"

function DatePicker<T extends DateValue>({
  className,
  ...props
}: DatePickerPrimitiveProps<T>) {
  return (
    <DatePickerPrimitive
      data-slot="date-picker"
      className={composeRenderProps(className, (value) =>
        cn("flex flex-col gap-2", value)
      )}
      {...props}
    />
  )
}

function DateRangePicker<T extends DateValue>({
  className,
  ...props
}: DateRangePickerPrimitiveProps<T>) {
  return (
    <DateRangePickerPrimitive
      data-slot="date-range-picker"
      className={composeRenderProps(className, (value) =>
        cn("flex flex-col gap-2", value)
      )}
      {...props}
    />
  )
}

// The bordered field shell shared with inputs in the circleci style: the typed
// segments on the left, the calendar trigger on the right.
function DatePickerGroup({ className, ...props }: GroupPrimitiveProps) {
  return (
    <GroupPrimitive
      data-slot="date-picker-group"
      className={composeRenderProps(className, (value) =>
        cn(
          "box-border flex h-10 w-fit max-w-140 min-w-50 items-center justify-between gap-1 rounded-[0.5rem] border border-border bg-card py-2 pr-1.5 pl-3 text-base text-foreground md:text-sm",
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

// Typed date segments. Pass `slot="start"` / `slot="end"` inside a
// DateRangePicker.
function DatePickerInput({
  className,
  ...props
}: Omit<DateInputProps, "children">) {
  return (
    <DateInputPrimitive
      data-slot="date-picker-input"
      className={composeRenderProps(className, (value) =>
        cn("flex flex-1 outline-none", value)
      )}
      {...props}
    >
      {(segment) => <DateSegment segment={segment} />}
    </DateInputPrimitive>
  )
}

// Opens the calendar popover when pressed (react-aria wires it to the picker).
function DatePickerTrigger({ className, ...props }: ButtonPrimitiveProps) {
  return (
    <ButtonPrimitive
      data-slot="date-picker-trigger"
      className={composeRenderProps(className, (value) =>
        cn(
          "flex size-7 shrink-0 cursor-default items-center justify-center rounded-full bg-transparent hover:bg-accent data-pressed:bg-accent",
          "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid!",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50",
          value
        )
      )}
      {...props}
    >
      {props.children ?? <CalendarIcon aria-hidden className="size-4" />}
    </ButtonPrimitive>
  )
}

function DatePickerContent({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Calendar>, "className"> & {
  className?: string
}) {
  return (
    <Popover className="w-auto p-0" placement="bottom start">
      <DialogPrimitive className={cn("outline-none", className)}>
        <Calendar {...props} />
      </DialogPrimitive>
    </Popover>
  )
}

function DateRangePickerContent({
  className,
  ...props
}: Omit<React.ComponentProps<typeof RangeCalendar>, "className"> & {
  className?: string
}) {
  return (
    <Popover className="w-auto p-0" placement="bottom start">
      <DialogPrimitive className={cn("outline-none", className)}>
        <RangeCalendar {...props} />
      </DialogPrimitive>
    </Popover>
  )
}

export {
  DatePicker,
  DatePickerContent,
  DatePickerGroup,
  DatePickerInput,
  DatePickerTrigger,
  DateRangePicker,
  DateRangePickerContent,
}
