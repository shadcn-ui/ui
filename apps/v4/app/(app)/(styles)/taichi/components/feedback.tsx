"use client"

import * as React from "react"
import { CloudLightningIcon, TriangleAlertIcon } from "lucide-react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/styles/radix-taichi/ui/alert"
import { Badge } from "@/styles/radix-taichi/ui/badge"
import { Button } from "@/styles/radix-taichi/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/radix-taichi/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/styles/radix-taichi/ui/empty"
import { Progress } from "@/styles/radix-taichi/ui/progress"
import { Skeleton } from "@/styles/radix-taichi/ui/skeleton"
import { Spinner } from "@/styles/radix-taichi/ui/spinner"

import { TaichiCrane } from "./crane-lazy"

function useCyclingProgress() {
  const [value, setValue] = React.useState(18)

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setValue((current) => (current >= 100 ? 8 : Math.min(100, current + 9)))
    }, 900)
    return () => window.clearInterval(id)
  }, [])

  return value
}

export function TaichiFeedback() {
  const progress = useCyclingProgress()

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="trigram-kun">
        <CardHeader>
          <CardTitle>Spinner · progress</CardTitle>
          <CardDescription>
            The taiji turns in a steady, linear spin.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <Spinner className="size-4" />
            <Spinner className="size-6" />
            <Spinner className="size-10" />
            <Button disabled size="sm">
              <Spinner data-icon="inline-start" />
              Gathering qi
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-sm">
              <span>Current</span>
              <span className="text-muted-foreground tabular-nums">
                {progress}%
              </span>
            </div>
            <Progress value={progress} />
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex justify-between text-sm">
              <span>Charging qi</span>
              <span className="text-muted-foreground">reference scale</span>
            </div>
            {/* A chunky bar at the scale of the original lightning reference,
                so the sheen and bolt can be compared side by side. */}
            <Progress value={62} className="h-6" data-taichi-reference="" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Yang</Badge>
            <Badge variant="secondary">Yin</Badge>
            <Badge variant="outline">Gold seal</Badge>
            <Badge variant="destructive">Cinnabar</Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="trigram-gen">
        <CardHeader>
          <CardTitle>Skeleton · ink wash</CardTitle>
          <CardDescription>Loading states sweep like a brush.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-24 w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-16" />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <Alert>
          <CloudLightningIcon />
          <AlertTitle>Thunder approaches</AlertTitle>
          <AlertDescription>
            Alerts carry the ☳ seal and a gold-to-ink wash.
          </AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Qi blocked</AlertTitle>
          <AlertDescription>Destructive states use cinnabar.</AlertDescription>
        </Alert>
        <Empty className="border border-dashed border-gold/40">
          <EmptyHeader>
            <EmptyMedia>
              <TaichiCrane className="w-24" seal={false} />
            </EmptyMedia>
            <EmptyTitle>No scrolls yet</EmptyTitle>
            <EmptyDescription>
              The empty vessel is the useful one.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm" variant="outline">
              Write a scroll
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  )
}
