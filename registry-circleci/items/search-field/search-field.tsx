"use client"

import * as React from "react"
import { Search, X } from "lucide-react"
import {
  Button as ButtonPrimitive,
  composeRenderProps,
  Group as GroupPrimitive,
  Input as InputPrimitive,
  SearchField as SearchFieldPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  type GroupProps as GroupPrimitiveProps,
  type InputProps as InputPrimitiveProps,
  type SearchFieldProps as SearchFieldPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"

function SearchField({ className, ...props }: SearchFieldPrimitiveProps) {
  return (
    <SearchFieldPrimitive
      data-slot="search-field"
      className={composeRenderProps(className, (value) =>
        cn("group/search flex flex-col gap-2", value)
      )}
      {...props}
    />
  )
}

// A pill-shaped field shell (Compass uses a fully rounded group for search)
// with a leading search icon. Put `SearchInput` and `SearchClearButton` in it.
function SearchGroup({ className, children, ...props }: GroupPrimitiveProps) {
  return (
    <GroupPrimitive
      data-slot="search-group"
      className={composeRenderProps(className, (value) =>
        cn(
          "box-border flex h-10 w-full min-w-50 items-center gap-2 rounded-full border border-border bg-card pr-1 pl-4 text-base text-foreground md:text-sm",
          "hover:border-[color-mix(in_oklch,var(--border),var(--foreground)_45%)]",
          "data-focus-within:outline-2 data-focus-within:outline-offset-2 data-focus-within:outline-ring data-focus-within:outline-solid!",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50",
          value
        )
      )}
      {...props}
    >
      {composeRenderProps(children, (children) => (
        <>
          <Search
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
          {children}
        </>
      ))}
    </GroupPrimitive>
  )
}

function SearchInput({ className, ...props }: InputPrimitiveProps) {
  return (
    <InputPrimitive
      data-slot="search-input"
      className={composeRenderProps(className, (value) =>
        cn(
          "min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden",
          value
        )
      )}
      {...props}
    />
  )
}

// Inside a SearchField this button clears the field on press, and is hidden
// while the field is empty.
function SearchClearButton({ className, ...props }: ButtonPrimitiveProps) {
  return (
    <ButtonPrimitive
      data-slot="search-clear-button"
      aria-label="Clear search"
      className={composeRenderProps(className, (value) =>
        cn(
          "flex size-8 shrink-0 cursor-default items-center justify-center rounded-full bg-transparent group-data-empty/search:hidden hover:bg-accent data-pressed:bg-accent",
          "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid!",
          value
        )
      )}
      {...props}
    >
      {props.children ?? <X aria-hidden className="size-4" />}
    </ButtonPrimitive>
  )
}

export { SearchField, SearchGroup, SearchInput, SearchClearButton }
