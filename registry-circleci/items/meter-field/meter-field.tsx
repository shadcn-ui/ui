"use client"

import { Meter, MeterLabel } from "@/components/ui/meter"

function MeterField({
  label,
  ...props
}: { label: string } & Omit<React.ComponentProps<typeof Meter>, "children">) {
  return (
    <Meter {...props}>
      <MeterLabel>{label}</MeterLabel>
    </Meter>
  )
}

export { MeterField }
