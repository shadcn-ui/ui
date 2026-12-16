"use client"

import * as React from "react"
import { cn } from "cn"
import {
  ChevronsUpDownIcon,
  CloudLightningIcon,
  CopyIcon,
  SearchIcon,
  SendIcon,
} from "lucide-react"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/styles/radix-taichi/ui/accordion"
import { AspectRatio } from "@/styles/radix-taichi/ui/aspect-ratio"
import { Button } from "@/styles/radix-taichi/ui/button"
import { ButtonGroup } from "@/styles/radix-taichi/ui/button-group"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/styles/radix-taichi/ui/carousel"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/styles/radix-taichi/ui/collapsible"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/styles/radix-taichi/ui/combobox"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/styles/radix-taichi/ui/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/styles/radix-taichi/ui/item"
import { Kbd, KbdGroup } from "@/styles/radix-taichi/ui/kbd"
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from "@/styles/radix-taichi/ui/menubar"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/styles/radix-taichi/ui/native-select"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/styles/radix-taichi/ui/navigation-menu"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/styles/radix-taichi/ui/resizable"
import { ScrollArea } from "@/styles/radix-taichi/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/radix-taichi/ui/select"
import { Separator } from "@/styles/radix-taichi/ui/separator"
import { Textarea } from "@/styles/radix-taichi/ui/textarea"

const TRIGRAMS = [
  ["☰", "Qián", "Heaven"],
  ["☱", "Duì", "Lake"],
  ["☲", "Lí", "Fire"],
  ["☳", "Zhèn", "Thunder"],
  ["☴", "Xùn", "Wind"],
  ["☵", "Kǎn", "Water"],
  ["☶", "Gèn", "Mountain"],
  ["☷", "Kūn", "Earth"],
] as const

const FORMS = [
  "Commencement",
  "Grasp the bird's tail",
  "Single whip",
  "Lift hands",
  "White crane spreads wings",
  "Brush knee",
  "Play the lute",
  "Cloud hands",
]

function Tile({
  title,
  className,
  children,
}: {
  title: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10",
        className
      )}
    >
      <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </div>
  )
}

export function TaichiGallery() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <Tile title="Accordion">
        <Accordion type="single" collapsible defaultValue="yin">
          <AccordionItem value="yin">
            <AccordionTrigger>What is yin?</AccordionTrigger>
            <AccordionContent>Receptive, still, dark, earth.</AccordionContent>
          </AccordionItem>
          <AccordionItem value="yang">
            <AccordionTrigger>What is yang?</AccordionTrigger>
            <AccordionContent>Active, moving, bright, heaven.</AccordionContent>
          </AccordionItem>
        </Accordion>
      </Tile>

      <Tile title="Select · Combobox · Native select">
        <Select defaultValue="thunder">
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Choose a trigram" />
          </SelectTrigger>
          <SelectContent>
            {TRIGRAMS.map(([symbol, , english]) => (
              <SelectItem key={english} value={english.toLowerCase()}>
                {symbol} {english}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Combobox items={FORMS}>
          <ComboboxInput placeholder="Search forms…" />
          <ComboboxContent>
            <ComboboxEmpty>No form found.</ComboboxEmpty>
            <ComboboxList>
              {(item: string) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <NativeSelect defaultValue="wudang" className="w-full">
          <NativeSelectOption value="chen">Chen style</NativeSelectOption>
          <NativeSelectOption value="yang">Yang style</NativeSelectOption>
          <NativeSelectOption value="wudang">Wudang style</NativeSelectOption>
        </NativeSelect>
      </Tile>

      <Tile title="Textarea · Input group · Button group">
        <Textarea placeholder="Write the first line of your scroll…" />
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput placeholder="Search the classics" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Send">
              <SendIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <Button variant="outline">Yin</Button>
          <Button variant="outline">Yang</Button>
          <Button variant="outline" size="icon" aria-label="Copy">
            <CopyIcon />
          </Button>
        </ButtonGroup>
      </Tile>

      <Tile title="Menubar · Navigation menu">
        <Menubar>
          <MenubarMenu>
            <MenubarTrigger>Forms</MenubarTrigger>
            <MenubarContent>
              <MenubarItem>
                Commencement <MenubarShortcut>⌘1</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                Single whip <MenubarShortcut>⌘2</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem>Closing</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Breath</MenubarTrigger>
            <MenubarContent>
              <MenubarItem>Inhale</MenubarItem>
              <MenubarItem>Exhale</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
        <NavigationMenu>
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Classics</NavigationMenuTrigger>
              <NavigationMenuContent>
                <ul className="grid w-56 gap-1 p-1">
                  {["I Ching", "Tao Te Ching", "Taiji Classics"].map((book) => (
                    <li key={book}>
                      <NavigationMenuLink href="#gallery">
                        {book}
                      </NavigationMenuLink>
                    </li>
                  ))}
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink href="#gallery">Lineage</NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </Tile>

      <Tile title="Item · Kbd · Separator">
        <Item variant="outline">
          <ItemMedia variant="icon">
            <CloudLightningIcon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Zhèn · Thunder</ItemTitle>
            <ItemDescription>The arousing, the first motion.</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button size="sm" variant="outline">
              Study
            </Button>
          </ItemActions>
        </Item>
        <Separator />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          Summon thunder
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>☳</Kbd>
          </KbdGroup>
        </div>
      </Tile>

      <Tile title="Collapsible · Scroll area">
        <Collapsible className="flex flex-col gap-2">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="justify-between">
              The eight trigrams
              <ChevronsUpDownIcon />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="text-sm text-muted-foreground">
            Pairs of opposites arranged around the taiji.
          </CollapsibleContent>
        </Collapsible>
        <ScrollArea className="h-32 rounded-lg border">
          <div className="flex flex-col p-3 text-sm">
            {TRIGRAMS.map(([symbol, pinyin, english], index) => (
              <React.Fragment key={english}>
                {index > 0 ? <Separator className="my-2" /> : null}
                <span>
                  <span className="text-gold">{symbol}</span> {pinyin} ·{" "}
                  {english}
                </span>
              </React.Fragment>
            ))}
          </div>
        </ScrollArea>
      </Tile>

      <Tile
        title="Carousel · Aspect ratio"
        className="sm:col-span-2 xl:col-span-1"
      >
        <Carousel className="mx-10">
          <CarouselContent>
            {TRIGRAMS.map(([symbol, pinyin, english]) => (
              <CarouselItem key={english}>
                <AspectRatio
                  ratio={16 / 9}
                  className="flex flex-col items-center justify-center gap-1 rounded-lg bg-muted"
                >
                  <span className="font-heading text-4xl text-gold">
                    {symbol}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {pinyin} · {english}
                  </span>
                </AspectRatio>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious />
          <CarouselNext />
        </Carousel>
      </Tile>

      <Tile title="Resizable" className="sm:col-span-2">
        <ResizablePanelGroup
          orientation="horizontal"
          className="min-h-36 rounded-lg border"
        >
          <ResizablePanel defaultSize="50%">
            <div className="flex h-full items-center justify-center bg-yin font-heading text-yang">
              陰 Yin
            </div>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize="50%">
            <div className="flex h-full items-center justify-center bg-yang font-heading text-yin">
              陽 Yang
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Tile>
    </div>
  )
}
