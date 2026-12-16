"use client"

import * as React from "react"
import dynamic from "next/dynamic"

type LazyPreviewName = "dojo" | "gallery"

const PREVIEW_MIN_HEIGHTS: Record<LazyPreviewName, number> = {
  dojo: 1100,
  gallery: 900,
}

function PreviewPlaceholder({ minHeight }: { minHeight: number }) {
  return (
    <div
      aria-hidden="true"
      className="w-full rounded-xl bg-muted/60 ring-1 ring-foreground/5"
      style={{ minHeight }}
    />
  )
}

const PREVIEW_COMPONENTS: Record<LazyPreviewName, React.ComponentType> = {
  dojo: dynamic(() => import("./dojo").then((mod) => mod.TaichiDojo), {
    ssr: false,
    loading: () => <PreviewPlaceholder minHeight={PREVIEW_MIN_HEIGHTS.dojo} />,
  }),
  gallery: dynamic(() => import("./gallery").then((mod) => mod.TaichiGallery), {
    ssr: false,
    loading: () => (
      <PreviewPlaceholder minHeight={PREVIEW_MIN_HEIGHTS.gallery} />
    ),
  }),
}

// Mounts heavy sections only when they come within 800px of the viewport.
export function LazyPreview({ name }: { name: LazyPreviewName }) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const [shouldRender, setShouldRender] = React.useState(false)
  const PreviewComponent = PREVIEW_COMPONENTS[name]

  React.useEffect(() => {
    if (shouldRender) {
      return
    }

    const container = containerRef.current
    if (!container || !("IntersectionObserver" in window)) {
      setShouldRender(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true)
          observer.disconnect()
        }
      },
      { rootMargin: "800px 0px" }
    )

    observer.observe(container)
    return () => observer.disconnect()
  }, [shouldRender])

  return (
    <div ref={containerRef} className="taichi-lazy">
      {shouldRender ? (
        <PreviewComponent />
      ) : (
        <PreviewPlaceholder minHeight={PREVIEW_MIN_HEIGHTS[name]} />
      )}
    </div>
  )
}
