"use client"

import * as React from "react"
import * as NavigationMenuPrimitive from "@ui-sdk/react/navigation-menu"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

function NavigationMenu({
  align = "start",
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof NavigationMenuPrimitive.NavigationMenu>,
  "children"
> & {
  children?: React.ReactNode
} & Pick<
    React.ComponentProps<typeof NavigationMenuPrimitive.NavigationMenuViewport>,
    "align"
  >) {
  return (
    <NavigationMenuPrimitive.NavigationMenu
      className={cn(
        "cn-navigation-menu group/navigation-menu relative flex max-w-max flex-1 items-center justify-center",
        className
      )}
      {...props}
    >
      {children}
      <NavigationMenuPositioner align={align} />
    </NavigationMenuPrimitive.NavigationMenu>
  )
}

function NavigationMenuList({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.NavigationMenuList>) {
  return (
    <NavigationMenuPrimitive.NavigationMenuList
      className={cn(
        "cn-navigation-menu-list group flex flex-1 list-none items-center justify-center",
        className
      )}
      {...props}
    />
  )
}

function NavigationMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.NavigationMenuItem>) {
  return (
    <NavigationMenuPrimitive.NavigationMenuItem
      className={cn("cn-navigation-menu-item relative", className)}
      {...props}
    />
  )
}

const navigationMenuTriggerStyle = cva(
  "cn-navigation-menu-trigger group/navigation-menu-trigger inline-flex h-9 w-max items-center justify-center outline-none disabled:pointer-events-none"
)

function NavigationMenuTrigger({
  className,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof NavigationMenuPrimitive.NavigationMenuTrigger>,
  "children"
> & {
  children?: React.ReactNode
}) {
  return (
    <NavigationMenuPrimitive.NavigationMenuTrigger
      className={cn(navigationMenuTriggerStyle(), "group", className)}
      {...props}
    >
      {children}{" "}
      <IconPlaceholder
        lucide="ChevronDownIcon"
        tabler="IconChevronDown"
        hugeicons="ArrowDown01Icon"
        phosphor="CaretDownIcon"
        remixicon="RiArrowDownSLine"
        qingicon="QiChevronDown"
        className="cn-navigation-menu-trigger-icon"
        aria-hidden="true"
      />
    </NavigationMenuPrimitive.NavigationMenuTrigger>
  )
}

function NavigationMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.NavigationMenuContent>) {
  return (
    <NavigationMenuPrimitive.NavigationMenuContent
      className={cn(
        "cn-navigation-menu-content h-full w-auto **:data-[slot=navigation-menu-link]:focus:ring-0 **:data-[slot=navigation-menu-link]:focus:outline-none",
        className
      )}
      {...props}
    />
  )
}

// UI SDK renders every content into one viewport, which moves to the open
// trigger and takes the content's size.
function NavigationMenuPositioner({
  className,
  side = "bottom",
  sideOffset = 8,
  align = "start",
  alignOffset = 0,
  ...props
}: React.ComponentProps<
  typeof NavigationMenuPrimitive.NavigationMenuViewport
>) {
  return (
    <NavigationMenuPrimitive.NavigationMenuViewport
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        "cn-navigation-menu-popup relative h-(--viewport-height) w-(--viewport-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden transition-[opacity,transform,width,height,scale,translate] duration-[0.35s] ease-[cubic-bezier(0.22,1,0.36,1)]",
        className
      )}
      {...props}
    />
  )
}

function NavigationMenuLink({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.NavigationMenuLink>) {
  return (
    <NavigationMenuPrimitive.NavigationMenuLink
      className={cn("cn-navigation-menu-link", className)}
      {...props}
    />
  )
}

function NavigationMenuIndicator({
  className,
  ...props
}: React.ComponentProps<
  typeof NavigationMenuPrimitive.NavigationMenuIndicator
>) {
  return (
    <NavigationMenuPrimitive.NavigationMenuIndicator
      className={cn(
        "cn-navigation-menu-indicator top-full z-1 flex h-1.5 items-end justify-center overflow-hidden",
        className
      )}
      {...props}
    >
      <div className="cn-navigation-menu-indicator-arrow relative top-[60%] h-2 w-2 rotate-45" />
    </NavigationMenuPrimitive.NavigationMenuIndicator>
  )
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
  NavigationMenuPositioner,
}
