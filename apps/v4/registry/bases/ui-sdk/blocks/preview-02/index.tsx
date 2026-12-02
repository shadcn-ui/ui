"use client"

import { Button } from "@/registry/bases/ui-sdk/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/registry/bases/ui-sdk/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/registry/bases/ui-sdk/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/ui-sdk/ui/select"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/ui-sdk/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/ui-sdk/ui/tooltip"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const timezones = [
  { label: "Pacific Time", value: "pst" },
  { label: "Eastern Time", value: "est" },
  { label: "Central European Time", value: "cet" },
  { label: "Japan Standard Time", value: "jst" },
]

function Panel({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl bg-card p-6 text-card-foreground ring-1 ring-foreground/10">
      <div className="flex flex-col gap-1">
        <div className="font-heading text-base font-medium">{title}</div>
        <div className="text-sm text-muted-foreground">{description}</div>
      </div>
      {children}
    </div>
  )
}

export default function Preview02Example() {
  return (
    <div className="min-h-svh bg-muted p-6 md:p-10 dark:bg-background">
      <div
        className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2"
        data-slot="capture-target"
      >
        <Panel
          title="Project"
          description="Switch between the views of your project."
        >
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="text-muted-foreground">
              You have 12 active projects and 3 pending tasks.
            </TabsContent>
            <TabsContent value="activity" className="text-muted-foreground">
              Page views are up 25% compared to last month.
            </TabsContent>
            <TabsContent value="settings" className="text-muted-foreground">
              Configure notifications, security, and themes.
            </TabsContent>
          </Tabs>
          <Tabs defaultValue="all">
            <TabsList variant="line">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="open">Open</TabsTrigger>
              <TabsTrigger value="closed">Closed</TabsTrigger>
            </TabsList>
          </Tabs>
        </Panel>
        <Panel title="Actions" description="Buttons, a menu and tooltips.">
          <div className="flex flex-wrap items-center gap-2">
            <Button>Publish</Button>
            <Button variant="outline">Preview</Button>
            <Button variant="secondary">Duplicate</Button>
            <Button variant="ghost">Archive</Button>
            <Button variant="destructive">Delete</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" />}>
                Account
                <IconPlaceholder
                  lucide="ChevronDownIcon"
                  tabler="IconChevronDown"
                  hugeicons="ArrowDownIcon"
                  phosphor="CaretDownIcon"
                  remixicon="RiArrowDownSLine"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuItem>
                    Profile
                    <DropdownMenuShortcut>⇧⌘P</DropdownMenuShortcut>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    Billing
                    <DropdownMenuShortcut>⌘B</DropdownMenuShortcut>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive">
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Tooltip>
              <TooltipTrigger
                render={<Button variant="outline" size="icon" />}
                aria-label="Bookmark"
              >
                <IconPlaceholder
                  lucide="BookmarkIcon"
                  tabler="IconBookmark"
                  hugeicons="BookmarkIcon"
                  phosphor="BookmarkIcon"
                  remixicon="RiBookmarkLine"
                />
              </TooltipTrigger>
              <TooltipContent>Add to library</TooltipContent>
            </Tooltip>
          </div>
        </Panel>
        <Panel
          title="Preferences"
          description="Choose how dates and times are shown."
        >
          <Select items={timezones} placeholder="Select a timezone">
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {timezones.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Panel>
        <Panel title="Invite" description="Invite a teammate to this project.">
          <Dialog>
            <DialogTrigger
              render={<Button variant="outline" className="w-fit" />}
            >
              Invite teammate
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite teammate</DialogTitle>
                <DialogDescription>
                  Pick a timezone for the invite. The list opens above the
                  dialog.
                </DialogDescription>
              </DialogHeader>
              <Select items={timezones} placeholder="Select a timezone">
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {timezones.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>
                  Cancel
                </DialogClose>
                <Button>Send invite</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Panel>
      </div>
    </div>
  )
}
