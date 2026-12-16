"use client"

import dynamic from "next/dynamic"

// The crane's path data is ~57 KB. Load it after hydration so it never sits in
// the initial bundle (the hero crane is hidden below the lg breakpoint anyway).
// Nothing is rendered while it loads: the hero crane is absolutely positioned
// and the empty-state crane is below the fold, so neither can shift layout.
export const TaichiCrane = dynamic(
  () => import("./crane").then((mod) => mod.TaichiCrane),
  { ssr: false, loading: () => null }
)
