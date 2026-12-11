"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { useClipboard, VisuallyHidden } from "react-aria"
import { Input } from "react-aria-components"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

type SnippetProps = {
  /** Accessible name of the value, and the visible label when `showLabel`. */
  label: string
  showLabel?: boolean
  /** The text shown in the read-only field. */
  value: string
  /** What is copied, when it differs from the shown value. */
  copyValue?: string
  onCopy?: () => void
  isInvalid?: boolean
  buttonVariant?: "primary" | "secondary"
  className?: string
  /** Forwarded to the read-only input. */
  ref?: React.Ref<HTMLInputElement>
}

// A read-only, single-line value with a copy button that confirms for 2.5s.
// Composes the circleci aria `button`.
function Snippet({
  value,
  label,
  showLabel,
  copyValue,
  onCopy,
  isInvalid,
  buttonVariant = "secondary",
  className,
  ref,
}: SnippetProps) {
  const [isCopied, setIsCopied] = React.useState(false)
  const timeout = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timeout.current), [])

  const { clipboardProps } = useClipboard({
    getItems: () => [{ "text/plain": copyValue ?? value }],
  })

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue ?? value)
      setIsCopied(true)
      onCopy?.()
      clearTimeout(timeout.current)
      timeout.current = setTimeout(() => setIsCopied(false), 2500)
    } catch {
      setIsCopied(false)
    }
  }

  return (
    <div data-slot="snippet" className={cn("flex flex-col gap-2", className)}>
      {showLabel ? <span className="text-sm font-medium">{label}</span> : null}
      <div
        data-invalid={isInvalid || undefined}
        className="flex min-h-12 min-w-60 items-center justify-between gap-4 rounded-[0.5rem] border border-border bg-card px-3 py-2 data-[invalid]:border-destructive"
      >
        <Input
          ref={ref}
          aria-label={label}
          aria-invalid={isInvalid || undefined}
          readOnly
          value={value}
          // An input does not shrink below ~20 characters wide by default, so
          // min-w-0 keeps the button inside a narrow field.
          className="m-0 min-w-0 grow overflow-hidden rounded-sm border-none bg-card font-mono text-base text-ellipsis whitespace-nowrap text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid!"
          {...clipboardProps}
        />
        <Button
          variant={buttonVariant === "primary" ? "default" : "secondary"}
          onPress={copy}
          className="relative shrink-0"
        >
          {isCopied ? (
            <>
              <span className="invisible">Copy</span>
              <VisuallyHidden>Copied successfully</VisuallyHidden>
              <Check aria-hidden className="absolute size-5" />
            </>
          ) : (
            <>
              <span aria-hidden>Copy</span>
              <VisuallyHidden>Copy {label} to clipboard</VisuallyHidden>
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

export { Snippet }
export type { SnippetProps }
