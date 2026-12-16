import { Inter, Noto_Serif } from "next/font/google"

// The taichi preset pairs Inter for body copy with Noto Serif headings.
// Body text is not the LCP element, so don't let its preload compete with the
// critical CSS on slow connections; it loads (with swap) when text needs it.
export const taichiSans = Inter({
  subsets: ["latin"],
  variable: "--font-taichi-sans",
  preload: false,
})

// The page's LCP element is the serif heading. With `display: "optional"` the
// browser never swaps the font in late (which re-paints the heading and pushes
// LCP back ~1.7s on throttled mobile); next/font's metric-matched serif
// fallback is used on a cold first view, and the cached font afterwards.
export const taichiSerif = Noto_Serif({
  subsets: ["latin"],
  variable: "--font-taichi-serif",
  display: "optional",
})
