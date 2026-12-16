"use client"

import { cn } from "cn"
import { toast } from "sonner"

type Vars = Record<string, string>

const GROUPS = [
  {
    title: "Taichi",
    tokens: ["yin", "yang", "cinnabar", "gold", "thunder", "thunder-glow"],
  },
  {
    title: "Surfaces",
    tokens: ["background", "card", "popover", "muted", "secondary", "accent"],
  },
  {
    title: "Ink",
    tokens: [
      "foreground",
      "muted-foreground",
      "primary",
      "primary-foreground",
      "accent-foreground",
      "destructive",
    ],
  },
  {
    title: "Lines & charts",
    tokens: [
      "border",
      "input",
      "ring",
      "chart-1",
      "chart-2",
      "chart-3",
      "chart-4",
      "chart-5",
    ],
  },
] as const

const RADII = [
  ["sm", "rounded-sm"],
  ["md", "rounded-md"],
  ["lg", "rounded-lg"],
  ["xl", "rounded-xl"],
  ["2xl", "rounded-2xl"],
  ["4xl", "rounded-4xl"],
] as const

function Swatch({ name, value }: { name: string; value?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(`--${name}: ${value};`)
        toast(`Copied --${name}`, { description: value, toasterId: "taichi" })
      }}
      className="group/swatch flex min-w-0 flex-col gap-1.5 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span
        className="aspect-[4/3] w-full rounded-md ring-1 ring-foreground/10 transition-transform group-hover/swatch:-translate-y-0.5 group-active/swatch:scale-95"
        style={{ background: `var(--${name})` }}
      />
      <span className="truncate font-mono text-[0.7rem] font-medium">
        --{name}
      </span>
      <span className="truncate font-mono text-[0.65rem] text-muted-foreground">
        {value?.replace("oklch", "")}
      </span>
    </button>
  )
}

function TokenPanel({ mode, vars }: { mode: "light" | "dark"; vars: Vars }) {
  return (
    <div
      className={cn(
        mode === "light" ? "taichi-light" : "dark",
        "flex flex-col gap-6 rounded-xl bg-background p-5 text-foreground ring-1 ring-foreground/10 sm:p-6"
      )}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-heading text-xl font-semibold">
          {mode === "light" ? "陽 Yang" : "陰 Yin"}
        </h3>
        <span className="text-sm text-muted-foreground">
          {mode === "light" ? "Light · rice paper & ink" : "Dark · ink & ivory"}
        </span>
      </div>
      {GROUPS.map((group) => (
        <div key={group.title} className="flex flex-col gap-3">
          <h4 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            {group.title}
          </h4>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
            {group.tokens.map((token) => (
              <Swatch key={token} name={token} value={vars[token]} />
            ))}
          </div>
        </div>
      ))}
      <div className="flex flex-col gap-3">
        <h4 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
          Radius & type
        </h4>
        <div className="flex flex-wrap items-end gap-3">
          {RADII.map(([size, className]) => (
            <div key={size} className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "size-10 border-2 border-foreground/70 bg-muted",
                  className
                )}
              />
              <span className="font-mono text-[0.65rem] text-muted-foreground">
                {size}
              </span>
            </div>
          ))}
        </div>
        <p className="font-heading text-3xl font-semibold tracking-tight">
          太極 Supreme ultimate
        </p>
        <p className="text-sm text-muted-foreground">
          Noto Serif headings over Inter body text. Stillness gives rise to
          motion; motion returns to stillness.
        </p>
      </div>
    </div>
  )
}

export function TaichiTokens({ light, dark }: { light: Vars; dark: Vars }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TokenPanel mode="light" vars={light} />
      <TokenPanel mode="dark" vars={dark} />
    </div>
  )
}
