"use client"

import * as React from "react"
import { BaseRipple } from "@base-ripple/react"
import { Slot } from "radix-ui"

function ButtonRippleClient({
  asChild = false,
  soft = false,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean
  soft?: boolean
}) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <BaseRipple
      as={Comp}
      rippleOptions={soft ? { sizeOffset: 64 * 5 } : undefined}
      {...props}
    />
  )
}

export { ButtonRippleClient }
