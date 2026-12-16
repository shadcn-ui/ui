import { type Metadata } from "next"
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import {
  PageActions,
  PageHeader,
  PageHeaderDescription,
  PageHeaderHeading,
} from "@/components/page-header"
import { PRESETS } from "@/registry/config"
import { Button } from "@/styles/radix-taichi/ui/button"
import { getPresetCode } from "@/app/(app)/(create)/lib/preset-code"

import { TaichiFeedback } from "./components/feedback"
import { TaichiHero } from "./components/hero"
import { LazyPreview } from "./components/lazy-preview"
import { TaichiOverlays } from "./components/overlays"
import { TaichiPlayground } from "./components/playground"
import { TaichiSection } from "./components/section"
import { getTaichiTheme, TaichiThemeVars } from "./components/theme-vars"
import { TaichiTokens } from "./components/tokens"

import "./style.css"

const title = "Introducing Taichi"
const description =
  "Ink and rice paper, bagua frames and yin-yang controls. Thunder strikes on press, focus flickers like lightning, and overlays bleed in like ink. Light is yang, dark is yin."

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
  twitter: { card: "summary_large_image", title, description },
}

const taichiPreset = PRESETS.find((preset) => preset.name === "radix-taichi")

export default function TaichiPage() {
  const theme = getTaichiTheme()
  const presetCode = taichiPreset ? getPresetCode(taichiPreset) : null

  return (
    <>
      <TaichiThemeVars />
      <PageHeader>
        <PageHeaderHeading className="font-heading text-[2.875rem] tracking-tight!">
          {title}
        </PageHeaderHeading>
        <PageHeaderDescription className="max-w-2xl text-pretty md:text-balance">
          {description}
        </PageHeaderDescription>
        <PageActions className="**:[.container]:justify-start">
          <Button asChild size="sm">
            <Link
              href={
                presetCode
                  ? `/create?preset=${presetCode}&base=radix`
                  : "/create?style=taichi"
              }
            >
              Open in shadcn/create
              <ArrowRightIcon data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="#playground">Try the effects</Link>
          </Button>
        </PageActions>
      </PageHeader>
      <div className="container-wrapper flex-1 px-0 md:px-2">
        <div className="container flex flex-col gap-16 px-4 pb-24 md:px-6">
          <TaichiHero />
          <TaichiSection
            id="tokens"
            trigram="☯ 太極 · Tokens"
            title="Yang and yin"
            description="One theme, two faces. Every color is an OKLCH token from registry/themes.ts, shared by the docs, /create and the CLI. Click a swatch to copy it."
          >
            <TaichiTokens
              light={theme.cssVars.light}
              dark={theme.cssVars.dark}
            />
          </TaichiSection>
          <TaichiSection
            id="playground"
            trigram="☳ 震 · Thunder"
            title="Interaction playground"
            description="Press for lightning, tab for an electric focus, check for a charge. Switches and radios turn like the taiji."
          >
            <TaichiPlayground />
          </TaichiSection>
          <TaichiSection
            id="overlays"
            trigram="☵ 坎 · Water"
            title="Overlays"
            description="Content bleeds in like ink with a single thunder flash, and lightning runs around the frame while it is open."
          >
            <TaichiOverlays />
          </TaichiSection>
          <TaichiSection
            id="feedback"
            trigram="☷ 坤 · Earth"
            title="Feedback"
            description="A yin-yang spinner, a thunder current through progress bars, and ink-wash skeletons."
          >
            <TaichiFeedback />
          </TaichiSection>
          <TaichiSection
            id="dojo"
            trigram="☲ 離 · Fire"
            title="The dojo"
            description="The style composed into a real dashboard: sidebar, stats, chart, calendar and table."
          >
            <LazyPreview name="dojo" />
          </TaichiSection>
          <TaichiSection
            id="gallery"
            trigram="☰ 乾 · Heaven"
            title="Every component"
            description="The rest of the library in the taichi style."
          >
            <LazyPreview name="gallery" />
          </TaichiSection>
        </div>
      </div>
    </>
  )
}
