"use client"

import * as React from "react"
import {
  CloudLightningIcon,
  CompassIcon,
  MoonIcon,
  MountainIcon,
  SunIcon,
  WavesIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/styles/radix-taichi/ui/alert-dialog"
import { Button } from "@/styles/radix-taichi/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/styles/radix-taichi/ui/command"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/styles/radix-taichi/ui/context-menu"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/styles/radix-taichi/ui/dialog"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/styles/radix-taichi/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/styles/radix-taichi/ui/dropdown-menu"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/styles/radix-taichi/ui/hover-card"
import { Input } from "@/styles/radix-taichi/ui/input"
import { Label } from "@/styles/radix-taichi/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/radix-taichi/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/styles/radix-taichi/ui/sheet"
import { Toaster } from "@/styles/radix-taichi/ui/sonner"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/radix-taichi/ui/tooltip"

const ELEMENTS = [
  { label: "Heaven", icon: SunIcon, shortcut: "☰" },
  { label: "Earth", icon: MountainIcon, shortcut: "☷" },
  { label: "Water", icon: WavesIcon, shortcut: "☵" },
  { label: "Thunder", icon: CloudLightningIcon, shortcut: "☳" },
  { label: "Moon", icon: MoonIcon, shortcut: "☾" },
] as const

export function TaichiOverlays() {
  const [commandOpen, setCommandOpen] = React.useState(false)

  return (
    <div className="flex flex-col gap-4">
      <Toaster id="taichi" position="bottom-right" />
      <div className="flex flex-wrap gap-2 rounded-xl bg-muted/60 p-4">
        <Dialog>
          <DialogTrigger asChild>
            <Button>Dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Enter the dojo</DialogTitle>
              <DialogDescription>
                Content bleeds in like ink while lightning runs around the
                frame.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="taichi-dialog-name">Name</Label>
              <Input id="taichi-dialog-name" defaultValue="Zhang Sanfeng" />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button>Bow in</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive">Alert dialog</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Break the seal?</AlertDialogTitle>
              <AlertDialogDescription>
                What is broken returns to wuji. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep</AlertDialogCancel>
              <AlertDialogAction variant="destructive">Break</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline">Sheet</Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>The eight trigrams</SheetTitle>
              <SheetDescription>
                Heaven, lake, fire, thunder, wind, water, mountain, earth.
              </SheetDescription>
            </SheetHeader>
            <SheetFooter>
              <Button>Study</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="outline">Drawer</Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Push hands</DrawerTitle>
              <DrawerDescription>
                Yield, then return the force.
              </DrawerDescription>
            </DrawerHeader>
            <DrawerFooter>
              <DrawerClose asChild>
                <Button variant="outline">Close</Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="secondary">Popover</Button>
          </PopoverTrigger>
          <PopoverContent className="text-sm">
            Each form flows into the next, like ink on wet paper.
          </PopoverContent>
        </Popover>

        <HoverCard>
          <HoverCardTrigger asChild>
            <Button variant="ghost">Hover card</Button>
          </HoverCardTrigger>
          <HoverCardContent className="flex flex-col gap-1 text-sm">
            <span className="font-heading font-semibold">☳ Zhèn</span>
            <span className="text-muted-foreground">
              Thunder: the arousing. Movement that begins from stillness.
            </span>
          </HoverCardContent>
        </HoverCard>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">Dropdown</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-48">
            <DropdownMenuLabel>Elements</DropdownMenuLabel>
            <DropdownMenuGroup>
              {ELEMENTS.slice(0, 4).map((element) => (
                <DropdownMenuItem key={element.label}>
                  <element.icon />
                  {element.label}
                  <DropdownMenuShortcut>
                    {element.shortcut}
                  </DropdownMenuShortcut>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">Scatter</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Compass">
              <CompassIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Luopan · the geomancer&apos;s compass</TooltipContent>
        </Tooltip>

        <Button variant="secondary" onClick={() => setCommandOpen(true)}>
          Command
        </Button>
        <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
          <Command>
            <CommandInput placeholder="Search the bagua…" />
            <CommandList>
              <CommandEmpty>Nothing under heaven.</CommandEmpty>
              <CommandGroup heading="Elements">
                {ELEMENTS.map((element) => (
                  <CommandItem key={element.label}>
                    <element.icon />
                    {element.label}
                    <CommandShortcut>{element.shortcut}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </CommandDialog>

        <Button
          variant="outline"
          onClick={() =>
            toast("Thunder rolls", {
              description: "☳ The arousing: shock brings success.",
              toasterId: "taichi",
              action: { label: "Bow", onClick: () => undefined },
            })
          }
        >
          Toast
        </Button>
      </div>

      <ContextMenu>
        <ContextMenuTrigger className="flex h-28 items-center justify-center rounded-xl border border-dashed border-gold/50 text-sm text-muted-foreground">
          Right-click for the context menu
        </ContextMenuTrigger>
        <ContextMenuContent className="w-48">
          <ContextMenuItem>
            Gather qi <ContextMenuShortcut>⌘G</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem>
            Release <ContextMenuShortcut>⌘R</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem variant="destructive">Scatter</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  )
}
