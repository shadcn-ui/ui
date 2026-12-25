"use client"

import * as React from "react"
import { Vazirmatn } from "next/font/google"
import { getLocalTimeZone, type CalendarDate } from "@internationalized/date"
import { ChevronDownIcon } from "lucide-react"
import { I18nProvider } from "react-aria-components"

import { Button } from "@/styles/aria-nova/ui-rtl/button"
import { Calendar } from "@/styles/aria-nova/ui-rtl/calendar"
import { Popover, PopoverTrigger } from "@/styles/aria-nova/ui-rtl/popover"

const vazirmatn = Vazirmatn({ subsets: ["arabic"] })
const locale = "fa-IR-u-ca-persian"

export default function DatePickerPersian() {
  const [date, setDate] = React.useState<CalendarDate | null>(null)

  return (
    <I18nProvider locale={locale}>
      <PopoverTrigger>
        <Button
          variant="outline"
          data-empty={!date}
          dir="rtl"
          lang="fa"
          className={`${vazirmatn.className} w-[212px] justify-between font-normal data-[empty=true]:text-muted-foreground`}
        >
          {date
            ? date
                .toDate(getLocalTimeZone())
                .toLocaleDateString(locale, { dateStyle: "long" })
            : "انتخاب تاریخ"}
          <ChevronDownIcon data-icon="inline-end" />
        </Button>
        <Popover
          className={`${vazirmatn.className} w-auto p-0`}
          placement="bottom start"
          dir="rtl"
          lang="fa"
        >
          <Calendar aria-label="انتخاب تاریخ" value={date} onChange={setDate} />
        </Popover>
      </PopoverTrigger>
    </I18nProvider>
  )
}
