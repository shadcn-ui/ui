"use client"

import * as React from "react"
import { cn } from "cn"
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  UnderlineIcon,
  ZapIcon,
} from "lucide-react"

import { BrushCursor } from "@/components/brush-cursor"
import { useThunder } from "@/registry/bases/radix/hooks/use-thunder"
import { Button } from "@/styles/radix-taichi/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/styles/radix-taichi/ui/card"
import { Checkbox } from "@/styles/radix-taichi/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/styles/radix-taichi/ui/field"
import { Input } from "@/styles/radix-taichi/ui/input"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/styles/radix-taichi/ui/input-otp"
import { Label } from "@/styles/radix-taichi/ui/label"
import {
  RadioGroup,
  RadioGroupItem,
} from "@/styles/radix-taichi/ui/radio-group"
import { Slider } from "@/styles/radix-taichi/ui/slider"
import { Switch } from "@/styles/radix-taichi/ui/switch"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/radix-taichi/ui/tabs"
import { Toggle } from "@/styles/radix-taichi/ui/toggle"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/radix-taichi/ui/toggle-group"

const VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const

const SIZES = ["xs", "sm", "default", "lg"] as const

export function TaichiPlayground() {
  const [calm, setCalm] = React.useState(false)
  const [pointerLightning, setPointerLightning] = React.useState(true)
  const [brush, setBrush] = React.useState(true)

  useThunder({ enabled: pointerLightning && !calm })

  return (
    <div className="flex flex-col gap-4">
      <BrushCursor enabled={brush && !calm} />
      <div className="flex flex-col gap-4 rounded-xl bg-muted/60 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-8">
        <Field orientation="horizontal" className="w-auto">
          <Switch
            id="taichi-pointer"
            checked={pointerLightning}
            onCheckedChange={setPointerLightning}
          />
          <FieldContent>
            <FieldLabel htmlFor="taichi-pointer">Pointer lightning</FieldLabel>
            <FieldDescription>
              useThunder: the bolt lands under the pointer.
            </FieldDescription>
          </FieldContent>
        </Field>
        <Field orientation="horizontal" className="w-auto">
          <Switch
            id="taichi-brush"
            checked={brush}
            onCheckedChange={setBrush}
          />
          <FieldContent>
            <FieldLabel htmlFor="taichi-brush">Brush cursor</FieldLabel>
            <FieldDescription>
              Ink follows the pointer; hold the mouse for gold.
            </FieldDescription>
          </FieldContent>
        </Field>
        <Field orientation="horizontal" className="w-auto">
          <Switch id="taichi-calm" checked={calm} onCheckedChange={setCalm} />
          <FieldContent>
            <FieldLabel htmlFor="taichi-calm">Calm (reduced motion)</FieldLabel>
            <FieldDescription>
              Adds <code className="font-mono">taichi-calm</code>: same as
              prefers-reduced-motion.
            </FieldDescription>
          </FieldContent>
        </Field>
      </div>

      <div className={cn("grid gap-4 lg:grid-cols-2", calm && "taichi-calm")}>
        <Card>
          <CardHeader>
            <CardTitle>Strike · buttons</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {VARIANTS.map((variant) => (
                <Button key={variant} variant={variant}>
                  {variant === "default" ? (
                    <ZapIcon data-icon="inline-start" />
                  ) : null}
                  {variant}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {SIZES.map((size) => (
                <Button key={size} size={size} variant="outline">
                  {size}
                </Button>
              ))}
              <Button size="icon" aria-label="Thunder">
                <ZapIcon />
              </Button>
              <Button disabled>Disabled</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToggleGroup
                type="single"
                defaultValue="center"
                variant="outline"
              >
                <ToggleGroupItem value="left" aria-label="Align left">
                  <AlignLeftIcon />
                </ToggleGroupItem>
                <ToggleGroupItem value="center" aria-label="Align center">
                  <AlignCenterIcon />
                </ToggleGroupItem>
                <ToggleGroupItem value="right" aria-label="Align right">
                  <AlignRightIcon />
                </ToggleGroupItem>
              </ToggleGroup>
              <ToggleGroup type="multiple" defaultValue={["bold"]}>
                <ToggleGroupItem value="bold" aria-label="Bold">
                  <BoldIcon />
                </ToggleGroupItem>
                <ToggleGroupItem value="italic" aria-label="Italic">
                  <ItalicIcon />
                </ToggleGroupItem>
              </ToggleGroup>
              <Toggle aria-label="Underline" variant="outline">
                <UnderlineIcon />
              </Toggle>
            </div>
          </CardContent>
        </Card>

        <Card className="trigram-li">
          <CardHeader>
            <CardTitle>Turn · selection</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch id="taichi-switch" defaultChecked />
                <Label htmlFor="taichi-switch">Yin / yang</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="taichi-switch-sm" size="sm" />
                <Label htmlFor="taichi-switch-sm">Small</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="taichi-checkbox" defaultChecked />
                <Label htmlFor="taichi-checkbox">Balanced</Label>
              </div>
            </div>
            <RadioGroup defaultValue="heaven" className="flex flex-wrap gap-4">
              {["heaven", "earth", "thunder"].map((value) => (
                <div key={value} className="flex items-center gap-2">
                  <RadioGroupItem value={value} id={`taichi-radio-${value}`} />
                  <Label
                    htmlFor={`taichi-radio-${value}`}
                    className="capitalize"
                  >
                    {value}
                  </Label>
                </div>
              ))}
            </RadioGroup>
            <div className="flex flex-col gap-3">
              <Label>Qi flow</Label>
              <Slider defaultValue={[64]} max={100} step={1} />
            </div>
          </CardContent>
        </Card>

        <Card className="trigram-kan">
          <CardHeader>
            <CardTitle>Focus · inputs</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="taichi-input">Disciple name</FieldLabel>
              <Input
                id="taichi-input"
                placeholder="Tab here to see the flicker"
              />
            </Field>
            <Field data-invalid>
              <FieldLabel htmlFor="taichi-invalid">Seal</FieldLabel>
              <Input
                id="taichi-invalid"
                aria-invalid
                defaultValue="broken seal"
              />
              <FieldDescription>Invalid fields turn cinnabar.</FieldDescription>
            </Field>
            <InputOTP maxLength={6}>
              <InputOTPGroup>
                <InputOTPSlot index={0} />
                <InputOTPSlot index={1} />
                <InputOTPSlot index={2} />
              </InputOTPGroup>
              <InputOTPSeparator />
              <InputOTPGroup>
                <InputOTPSlot index={3} />
                <InputOTPSlot index={4} />
                <InputOTPSlot index={5} />
              </InputOTPGroup>
            </InputOTP>
          </CardContent>
        </Card>

        <Card className="trigram-zhen">
          <CardHeader>
            <CardTitle>Charge · tabs</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Tabs defaultValue="yang">
              <TabsList>
                <TabsTrigger value="yang">Yang</TabsTrigger>
                <TabsTrigger value="yin">Yin</TabsTrigger>
                <TabsTrigger value="wuji">Wuji</TabsTrigger>
              </TabsList>
              <TabsContent
                value="yang"
                className="pt-2 text-sm text-muted-foreground"
              >
                Light, motion, heaven. Active tabs charge with a thunder pulse.
              </TabsContent>
              <TabsContent
                value="yin"
                className="pt-2 text-sm text-muted-foreground"
              >
                Shade, stillness, earth. Each contains the seed of the other.
              </TabsContent>
              <TabsContent
                value="wuji"
                className="pt-2 text-sm text-muted-foreground"
              >
                The limitless, before yin and yang divide.
              </TabsContent>
            </Tabs>
            <Tabs defaultValue="water">
              <TabsList variant="line">
                <TabsTrigger value="water">☵ Water</TabsTrigger>
                <TabsTrigger value="fire">☲ Fire</TabsTrigger>
                <TabsTrigger value="thunder">☳ Thunder</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
