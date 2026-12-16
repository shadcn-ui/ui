import * as React from "react"
import { cn } from "cn"

export function TaichiSection({
  id,
  trigram,
  title,
  description,
  className,
  children,
}: {
  id: string
  trigram: string
  title: string
  description: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("flex scroll-mt-24 flex-col gap-6", className)}
    >
      <header className="flex flex-col gap-1.5">
        <span className="font-heading text-sm tracking-widest text-gold">
          {trigram}
        </span>
        <h2
          id={`${id}-title`}
          className="font-heading text-2xl font-semibold tracking-tight"
        >
          {title}
        </h2>
        <p className="max-w-2xl text-pretty text-muted-foreground">
          {description}
        </p>
      </header>
      {children}
    </section>
  )
}
