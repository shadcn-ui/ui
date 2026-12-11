"use client"

import * as React from "react"
import {
  composeRenderProps,
  Link as LinkPrimitive,
  type LinkProps as LinkPrimitiveProps,
} from "react-aria-components"

import { cn } from "@/lib/utils"

// A text link in the brand colour. For a link that looks like a button, use
// `LinkButton` from the button item. For client-side routing, wrap the app in
// react-aria-components' `RouterProvider`; every Link then navigates through
// your router.
function Link({ className, ...props }: LinkPrimitiveProps) {
  return (
    <LinkPrimitive
      data-slot="link"
      className={composeRenderProps(className, (value) =>
        cn(
          "w-fit cursor-pointer rounded-sm text-base font-medium text-primary no-underline",
          "data-hovered:text-primary/80 data-hovered:underline data-pressed:text-primary/70",
          "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid!",
          "data-disabled:cursor-not-allowed data-disabled:text-foreground data-disabled:no-underline",
          value
        )
      )}
      {...props}
    />
  )
}

export { Link }
