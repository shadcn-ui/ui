"use client"

import * as React from "react"
import { Check } from "lucide-react"
import {
  composeRenderProps,
  Header as HeaderPrimitive,
  ListBoxItem as ListBoxItemPrimitive,
  ListBox as ListBoxPrimitive,
  ListBoxSection as ListBoxSectionPrimitive,
  type ListBoxItemProps as ListBoxItemPrimitiveProps,
  type ListBoxProps as ListBoxPrimitiveProps,
  type ListBoxSectionProps as ListBoxSectionPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"

// A bordered, scrollable list of selectable options. For a list that sits
// inside another surface (a popover, a search box), pass
// className="border-0 shadow-none p-0 min-w-0" to drop the container chrome.
function ListBox<T extends object>({
  className,
  ...props
}: ListBoxPrimitiveProps<T>) {
  return (
    <ListBoxPrimitive
      data-slot="list-box"
      className={composeRenderProps(className, (value) =>
        cn(
          "flex max-h-[inherit] min-w-60 flex-col gap-0.5 overflow-auto rounded-[0.75rem] border border-border bg-popover p-2 text-popover-foreground outline-none",
          "[&_a]:cursor-pointer",
          value
        )
      )}
      {...props}
    />
  )
}

type ListBoxItemProps = ListBoxItemPrimitiveProps & {
  variant?: "default" | "destructive"
}

// Single selection shows a check at the end; multiple selection shows a
// leading checkbox square.
function ListBoxItem({
  className,
  children,
  variant = "default",
  ...props
}: ListBoxItemProps) {
  return (
    <ListBoxItemPrimitive
      data-slot="list-box-item"
      data-variant={variant}
      className={composeRenderProps(className, (value) =>
        cn(
          "flex w-full cursor-default flex-row items-center justify-between gap-2 rounded-[0.5rem] bg-transparent p-3 text-base text-foreground no-underline outline-none",
          "data-focus-visible:bg-accent data-hovered:bg-accent",
          "data-selected:not-data-[selection-mode=multiple]:bg-accent",
          "data-[variant=destructive]:text-destructive data-[variant=destructive]:data-focus-visible:bg-destructive/10 data-[variant=destructive]:data-hovered:bg-destructive/10",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50 [&[href]]:cursor-pointer",
          value
        )
      )}
      {...props}
    >
      {composeRenderProps(
        children,
        (children, { isSelected, selectionMode }) => (
          <>
            {selectionMode === "multiple" && (
              <span
                aria-hidden
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-input",
                  isSelected &&
                    "border-primary bg-primary text-primary-foreground"
                )}
              >
                {isSelected && <Check className="size-4" />}
              </span>
            )}
            <div className="min-w-0 flex-1 truncate">{children}</div>
            {selectionMode === "single" && isSelected && (
              <Check aria-hidden className="ml-auto size-5 shrink-0" />
            )}
          </>
        )
      )}
    </ListBoxItemPrimitive>
  )
}

function ListBoxSection<T extends object>({
  className,
  ...props
}: ListBoxSectionPrimitiveProps<T>) {
  return (
    <ListBoxSectionPrimitive
      data-slot="list-box-section"
      className={cn("flex flex-col gap-0.5", className)}
      {...props}
    />
  )
}

function ListBoxHeader({
  className,
  ...props
}: React.ComponentProps<typeof HeaderPrimitive>) {
  return (
    <HeaderPrimitive
      data-slot="list-box-header"
      className={cn(
        "flex gap-2 rounded-[0.5rem] bg-secondary px-3 py-2 text-sm font-medium text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export { ListBox, ListBoxHeader, ListBoxItem, ListBoxSection }
export type { ListBoxItemProps }
