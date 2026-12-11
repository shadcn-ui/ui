"use client"

import * as React from "react"
import {
  composeRenderProps,
  TagGroup as TagGroupPrimitive,
  TagList as TagListPrimitive,
  Tag as TagPrimitive,
  type TagGroupProps as TagGroupPrimitiveProps,
  type TagListProps as TagListPrimitiveProps,
  type TagProps as TagPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"

function TagGroup({
  className,
  ...props
}: Omit<TagGroupPrimitiveProps, "className"> & { className?: string }) {
  return (
    <TagGroupPrimitive
      data-slot="tag-group"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function TagList<T extends object>({
  className,
  ...props
}: TagListPrimitiveProps<T>) {
  return (
    <TagListPrimitive
      data-slot="tag-list"
      className={composeRenderProps(className, (value) =>
        cn("flex flex-row flex-wrap gap-2", value)
      )}
      {...props}
    />
  )
}

// A pill with a neutral outline that thickens when selected. The selected
// state swaps border-1 for border-2 and takes the extra pixel out of the
// padding (px-4 to px-[15px]) so selecting does not widen the tag.
function Tag({ className, ...props }: TagPrimitiveProps) {
  return (
    <TagPrimitive
      data-slot="tag"
      className={composeRenderProps(className, (value) =>
        cn(
          "box-border inline-flex h-10 w-fit shrink-0 cursor-default items-center justify-center gap-2 rounded-full border border-border bg-transparent px-4 py-2 text-sm font-normal text-foreground",
          "data-hovered:bg-accent data-hovered:not-data-selected:border-[color-mix(in_oklch,var(--border),var(--foreground)_45%)]",
          "data-pressed:bg-accent",
          "data-selected:border-2 data-selected:border-foreground data-selected:px-[15px] data-selected:font-medium",
          "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid!",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50",
          value
        )
      )}
      {...props}
    />
  )
}

export { TagGroup, TagList, Tag }
