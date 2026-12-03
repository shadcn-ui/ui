"use client"

import * as React from "react"

import { BASES } from "@/registry/config"
import {
  Picker,
  PickerContent,
  PickerGroup,
  PickerRadioGroup,
  PickerRadioItem,
  PickerTrigger,
} from "@/app/(app)/(create)/components/picker"
import { useDesignSystemSearchParams } from "@/app/(app)/(create)/lib/search-params"

export function BasePicker({
  isMobile,
  anchorRef,
}: {
  isMobile: boolean
  anchorRef: React.RefObject<HTMLDivElement | null>
}) {
  const [params, setParams] = useDesignSystemSearchParams()

  const currentBase = React.useMemo(
    () => BASES.find((base) => base.name === params.base),
    [params.base]
  )

  const handleValueChange = React.useCallback(
    (value: string) => {
      const newBase = BASES.find((base) => base.name === value)
      if (!newBase) {
        return
      }

      setParams({ base: newBase.name })
    },
    [setParams]
  )

  return (
    <div className="group/picker relative">
      <Picker>
        <PickerTrigger>
          <div className="flex flex-col justify-start text-left">
            <div className="text-xs text-muted-foreground">Base</div>
            <div className="text-sm font-medium text-foreground">
              {currentBase && hasWordmark(currentBase) ? (
                <BaseWordmark base={currentBase} />
              ) : (
                currentBase?.title
              )}
            </div>
          </div>
          {currentBase?.meta?.logo && !hasWordmark(currentBase) && (
            <div
              className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-foreground select-none md:right-2.5 *:[svg]:size-4 *:[svg]:text-foreground!"
              dangerouslySetInnerHTML={{
                __html: currentBase.meta.logo,
              }}
            />
          )}
        </PickerTrigger>
        <PickerContent
          anchor={isMobile ? anchorRef : undefined}
          side={isMobile ? "top" : "right"}
          align={isMobile ? "center" : "start"}
        >
          <PickerRadioGroup
            value={currentBase?.name}
            onValueChange={handleValueChange}
          >
            <PickerGroup>
              {BASES.map((base) => (
                <PickerRadioItem
                  key={base.name}
                  value={base.name}
                  closeOnClick={isMobile}
                >
                  {hasWordmark(base) ? (
                    <BaseWordmark base={base} />
                  ) : (
                    base.title
                  )}
                </PickerRadioItem>
              ))}
            </PickerGroup>
          </PickerRadioGroup>
        </PickerContent>
      </Picker>
    </div>
  )
}

// UI SDK's logo is a wordmark, so it stands in for the title.
function hasWordmark(base: (typeof BASES)[number]) {
  return base.name === "ui-sdk" && !!base.meta?.logo
}

// Sized to the cap height (0.7em) of the surrounding text so it scales with
// the label: text-sm on the trigger card, text-base in the touch menu. The
// important modifier beats the picker item's default svg size-4.
function BaseWordmark({ base }: { base: (typeof BASES)[number] }) {
  return (
    <span className="flex h-lh items-center">
      <span
        aria-hidden="true"
        className="flex items-center *:[svg]:h-[0.7em]! *:[svg]:w-auto!"
        dangerouslySetInnerHTML={{ __html: base.meta?.logo ?? "" }}
      />
      <span className="sr-only">{base.title}</span>
    </span>
  )
}
