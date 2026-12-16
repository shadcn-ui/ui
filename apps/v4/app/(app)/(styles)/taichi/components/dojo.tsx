"use client"

import * as React from "react"
import {
  CalendarDaysIcon,
  CloudLightningIcon,
  FlameIcon,
  HouseIcon,
  ScrollTextIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"

import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
} from "@/styles/radix-taichi/ui/avatar"
import { Badge } from "@/styles/radix-taichi/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/styles/radix-taichi/ui/breadcrumb"
import { Button } from "@/styles/radix-taichi/ui/button"
import { Calendar } from "@/styles/radix-taichi/ui/calendar"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/styles/radix-taichi/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/styles/radix-taichi/ui/chart"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/styles/radix-taichi/ui/pagination"
import { Separator } from "@/styles/radix-taichi/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/styles/radix-taichi/ui/sidebar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/styles/radix-taichi/ui/table"

const NAV = [
  { label: "Courtyard", icon: HouseIcon, active: true },
  { label: "Disciples", icon: UsersIcon, badge: "24" },
  { label: "Scrolls", icon: ScrollTextIcon },
  { label: "Training", icon: CalendarDaysIcon },
  { label: "Settings", icon: SettingsIcon },
] as const

const PRACTICE = [
  { day: "Mon", yang: 42, yin: 28 },
  { day: "Tue", yang: 36, yin: 34 },
  { day: "Wed", yang: 51, yin: 22 },
  { day: "Thu", yang: 30, yin: 40 },
  { day: "Fri", yang: 47, yin: 31 },
  { day: "Sat", yang: 60, yin: 45 },
  { day: "Sun", yang: 25, yin: 50 },
]

const CHART_CONFIG = {
  yang: { label: "Yang forms", color: "var(--chart-1)" },
  yin: { label: "Yin forms", color: "var(--chart-3)" },
} satisfies ChartConfig

const DISCIPLES = [
  { name: "Mei Lin", form: "Single whip", streak: 42, status: "Master" },
  { name: "Wei Chen", form: "Cloud hands", streak: 18, status: "Adept" },
  {
    name: "An Nguyen",
    form: "Grasp the bird's tail",
    streak: 9,
    status: "Novice",
  },
  {
    name: "Hao Zhang",
    form: "Repulse the monkey",
    streak: 27,
    status: "Adept",
  },
] as const

export function TaichiDojo() {
  const [date, setDate] = React.useState<Date | undefined>(new Date())

  return (
    <SidebarProvider className="min-h-0 overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <Sidebar collapsible="none" className="hidden border-r md:flex">
        <SidebarHeader className="flex-row items-center gap-2 px-4 py-3">
          <span className="size-6 yin-yang-disc shadow-[0_0_0_1px_var(--gold)]" />
          <span className="font-heading font-semibold">Wudang Dojo</span>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Practice</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV.map((item) => (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton isActive={"active" in item}>
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {"badge" in item ? (
                      <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                    ) : null}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>

      <main className="flex min-w-0 flex-1 flex-col gap-4 bg-background p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#dojo">Dojo</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Courtyard</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex items-center gap-3">
            <AvatarGroup>
              {["ML", "WC", "AN"].map((initials) => (
                <Avatar key={initials} size="sm">
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
              ))}
            </AvatarGroup>
            <Button size="sm">
              <CloudLightningIcon data-icon="inline-start" />
              New session
            </Button>
          </div>
        </div>
        <Separator />

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Qi today",
              value: "1,284",
              note: "+12% vs. yesterday",
              trigram: "trigram-qian",
            },
            {
              title: "Forms practiced",
              value: "108",
              note: "The full set, twice",
              trigram: "trigram-li",
            },
            {
              title: "Streak",
              value: "42 days",
              note: "Unbroken since autumn",
              trigram: "trigram-zhen",
            },
          ].map((stat) => (
            <Card key={stat.title} size="sm" className={stat.trigram}>
              <CardHeader>
                <CardDescription>{stat.title}</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {stat.value}
                </CardTitle>
                <CardAction>
                  <FlameIcon className="size-4 text-cinnabar" />
                </CardAction>
              </CardHeader>
              <CardFooter className="text-xs text-muted-foreground">
                {stat.note}
              </CardFooter>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[1fr_auto]">
          <Card>
            <CardHeader>
              <CardTitle>Balance this week</CardTitle>
              <CardDescription>Yang forms against yin forms.</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={CHART_CONFIG} className="h-56 w-full">
                <BarChart data={PRACTICE} accessibilityLayer>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="yang" fill="var(--color-yang)" radius={4} />
                  <Bar dataKey="yin" fill="var(--color-yin)" radius={4} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
          <Card className="trigram-kan">
            <CardContent>
              <Calendar
                mode="single"
                selected={date}
                onSelect={setDate}
                className="mx-auto"
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Disciples</CardTitle>
            <CardAction>
              <Badge variant="outline">4 present</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Current form</TableHead>
                  <TableHead className="text-right">Streak</TableHead>
                  <TableHead className="text-right">Rank</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {DISCIPLES.map((disciple) => (
                  <TableRow key={disciple.name}>
                    <TableCell className="font-medium">
                      {disciple.name}
                    </TableCell>
                    <TableCell>{disciple.form}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {disciple.streak}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          disciple.status === "Master" ? "default" : "secondary"
                        }
                      >
                        {disciple.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter>
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious href="#dojo" />
                </PaginationItem>
                <PaginationItem>
                  <PaginationLink href="#dojo" isActive>
                    1
                  </PaginationLink>
                </PaginationItem>
                <PaginationItem>
                  <PaginationLink href="#dojo">2</PaginationLink>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext href="#dojo" />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </CardFooter>
        </Card>
      </main>
    </SidebarProvider>
  )
}
