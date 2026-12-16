# Prompt: reproduce the "progress-bar lightning" effect

> Paste this whole document to Claude. Attach `assets/lightning-reference-frames.png` (real frames from the source video) and `assets/lightning-bolt-sprite.png` (bolt only, transparent) as images when you can. The bolt sprite is also embedded at the end as a base64 PNG, so the prompt still works with no attachments.

---

## 0. What the effect actually is (read first)

This is **not** a cinematic blue lightning bolt. There's no glow, no bloom, no white-hot core and no branching. It's a **flat, cartoon-style UI micro-animation on a horizontal progress bar**, made of two independent loops:

1. **Shimmer.** A soft band of pale-yellow light pools at the left end of the filled part, sweeps left → right across the fill, then pools at the right end and fades out.
2. **Zig-zag spark.** Every ~3.1 s a thick, flat, pale-yellow hand-drawn zig-zag stroke **draws itself across the bar** (it crosses the bar vertically, sticking out above and below it). It is then **erased from its tail toward its head**. Two small leftover fragments stay above and below the bar, shrink and disappear. Some strikes **flicker** (they vanish for 1–5 frames, then come back).

The spark and the shimmer use **the exact same color**, so the spark looks like a crack of the shimmer's own light jumping out of the bar.

Visual language: flat vector, rounded caps and joins, no gradients on the stroke, no shadow, no blur. Think "Lottie trim-path doodle", not "particle system".

---

## 1. Canvas and static bar (measured from the video)

Source video: 780 × 170 px, 60 fps, 7.62 s, white background. It's most likely a **2× (retina) capture**, so divide every px value below by 2 to get CSS px.

| Element | Video px (2×) | CSS px (1×) | Color |
|---|---|---|---|
| Background | 780 × 170 | 390 × 85 | `#FEFEFE` |
| Track (empty part) | x 24 → 758, y 68 → 119 (734 × 52), fully rounded | 367 × 26, radius 13 | `#E0E0E0` |
| Fill (progress) | x 26 → 429 → **55 %** of track, fully rounded | ≈ 202 × 26 | base `#FFBD01` |
| Fill highlight stripe | horizontal stripe y 80 → 88 (≈ 12 px below the top edge, 8 px tall) across the whole fill | 4 px tall, 6 px from top | `#FDCC2B` |
| Fill top/bottom edge | 1–2 px anti-aliased rim, slightly lighter at the very top | – | – |
| **Light color** (shimmer and spark) | – | – | **`#F9DE61`** (rgb 249, 222, 97), fully opaque |

The bar never moves and the progress value never changes. Only the light animates.

---

## 2. Loop A: shimmer (period ≈ 4.0 s)

A vertical band of `#F9DE61`, clipped to the fill's rounded shape and blended over the fill. Horizontal intensity profile: a soft triangle/gaussian, **≈ 320 video px wide (≈ 160 CSS px, ~80 % of the fill width)**. It rises over ~180 px, then falls over ~140 px; at the peak it fully replaces the fill color.

Timeline in one period (t = 0 is the start of the fade-in; the video shows fade-ins starting at 2.50 s and 6.48 s):

| Phase | Time | What happens |
|---|---|---|
| Pool in | 0.00 → 0.50 s | Band sits centered on the **left end** of the fill; intensity ramps 0 → 1 (ease-in) |
| Sweep | 0.50 → 1.45 s | Peak moves **linearly** from fill-left (x 26) to fill-right (x 429), ~420 video px/s |
| Pool out | 1.45 → 1.77 s | Band sits at the **right end**; intensity 1 → 0 |
| Rest | 1.77 → 4.00 s | No shimmer; plain bar |

Measured peak positions during the sweep (video px, t relative to sweep start): 0.05 → 46, 0.10 → 66, 0.20 → 92, 0.30 → 134, 0.40 → 176, 0.50 → 233, 0.60 → 262, 0.70 → 306, 0.80 → 354, 0.90 → 391, 0.95 → 427.

---

## 3. Loop B: zig-zag spark (period ≈ 3.07 s, independent of the shimmer)

Strikes start at 0.083 s, 3.217 s and 6.133 s. Each strike has a **different random shape**, but all follow the same recipe.

### 3.1 Geometry
- One **open polyline of 5–9 segments** with sharp-ish direction changes (zig-zag / "M" / "N" / hook shapes). Corners are slightly rounded. The stroke uses **round caps**, so the ends look like rounded blobs.
- **Crosses the bar vertically**: one end 10–55 video px **above** the bar, the other end 10–45 px **below** it. Most of its horizontal travel happens in the part above or below the bar.
- Total bounding box ≈ 60–190 × 90–150 video px.
- Crossing point on the bar: **≈ 50–70 % of the fill length** (video x ≈ 225–300), so always inside the filled part, toward its right end.
- **Stroke width varies along the path** like a brush pen: ~4 px at the tips, swelling to **16–24 px (2×)** in the middle, so ≈ 2 → 10 CSS px. It's flat-filled `#F9DE61` with no outline.
- It is drawn **on top of both the track and the fill** in the same opaque color (visible over the orange fill as a lighter crack).

### 3.2 Motion (trim-path animation, stepped at **30 fps / on twos**)
The spark animates exactly like a Lottie/After Effects **Trim Paths**, with `end` animated first and `start` following:

| Phase | Duration | Behavior |
|---|---|---|
| Draw-on | ~0.20 s (6 steps) | `end` grows 0 → 1 from the origin tip; the stroke visibly "writes" itself (ease-out) |
| Hold | ~0.03–0.07 s | Full shape visible |
| Erase | ~0.15–0.20 s | `start` chases `end`, eating the stroke from the origin side, until only the **portion outside the bar** on each side remains |
| Fragments | ~0.30–0.35 s | 1–2 short leftover pieces (one above, one below the bar, 15–40 px long) **shrink toward their own far tip** and thin out until gone |
| Total | **≈ 0.60–0.85 s** | |

Steps are held for 2 video frames (30 fps). Keep that choppy cadence, because it's part of the hand-drawn feel. Don't interpolate at 60 fps.

### 3.3 Flicker (some strikes)
- Strike 2 (3.217 s): blinks fully **off for 1 step (33 ms)** in the middle of the erase.
- Strike 3 (6.133 s): visible 0.10 s → **off 0.17 s** → back on (longer, more drawn) for 0.07 s → **off 0.10 s** → back as fragments, which fade over 0.33 s.
- Strike 1 (0.083 s): no flicker.

Randomize: about 1 in 2 strikes gets 1–2 blackout gaps of 1–5 steps.

### 3.4 Measured bounding boxes (video px, crop-free coordinates)
Strike 1 (cell 0–26 of the sprite):
```
t=0.083  x121-135 y46-65    (origin tip, at bar top edge)
t=0.117  x121-164 y36-65
t=0.150  x120-193 y30-65
t=0.183  x121-221 y14-65
t=0.217  x122-225 y10-65
t=0.250  x125-244 y10-65    (peak above bar)
t=0.317  x134-248 y14-133   (crosses down through bar)
t=0.383  x137-261 y20-161   (fully drawn, hooks right below bar)
t=0.450  x135-310 y16-154
t=0.483  x139-275 y18-153   (erase starts)
t=0.650  x228-266 y138-152  (only bottom fragment left)
t=0.933  x230-254 y141-151  (last visible step)
```
Strike 2 (cells 27–44): starts **below** the bar at x158 y122 → V-shape down to y164 → back up through the bar → hooks right above it, up to y36 at x≈290–327 → erased → top fragment (x281–294, y62–65) and bottom fragment shrink → gone at 3.80 s.

Strike 3 (cells 45–68): small arch **above** the bar (x176–229, y50–65), drops down through the bar to y≈131 at x≈290, flickers (see 3.3), and ends as a short diagonal fragment below the bar at x271–287, y122–129 that shrinks until 6.93 s.

---

## 4. Embedded sprite (ground truth for the spark)

`lightning-bolt-sprite@1x.png` is embedded below as base64. It contains the **bolt only**, colored `#F9DE61` on transparent:
- Grid: **9 columns**, each cell **120 × 85 px** (1×). Cell (0, 0) is the top-left.
- **One cell = one 30 fps step (33.3 ms)**. Read the cells left → right, top → bottom.
- Cells **0–26** = strike 1 (cell 0 at t = 0.067 s; crop x-offset 50 CSS px from the video's left edge)
- Cells **27–44** = strike 2 (cell 27 at t = 3.200 s; crop x-offset 70 CSS px)
- Cells **45–68** = strike 3 (cell 45 at t = 6.133 s; crop x-offset 75 CSS px)
- Each cell spans the full height of the canvas, so the bar sits at cell y 33.5 → 60 (1×).
- Known gap: the in-bar part of strike 2 is missing from the sprite (the shimmer overlapped it in the source). Connect it with a straight segment in the same color.

The full-res version (`lightning-bolt-sprite.png`, 240 × 170 cells) and the frame index (`lightning-bolt-sprite.json`) come with this prompt.

```
data:image/png;base64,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
```

---

## 5. What I want you to build

Rebuild this effect as a reusable component **[pick one: React + SVG / CSS + SVG / SwiftUI Canvas / Lottie JSON]**:

- Props: `progress` (0–1, default 0.55), `color`, `trackColor`, `lightColor` (default `#F9DE61`), `shimmerPeriod` (4.0 s), `sparkPeriod` (3.07 s ± 10 % jitter), `seed`.
- Render the bar exactly as in §1.
- Shimmer per §2: a `linearGradient` moved with a transform, clipped to the fill's rounded rect.
- Spark per §3: generate a random zig-zag polyline that crosses the bar inside the fill (50–70 % of its length). Draw it as a variable-width ribbon (or as 2–3 stacked strokes with round caps that taper), animate `stroke-dasharray`/`dashoffset` (or trim start/end) stepped at 30 fps, and add random flicker gaps.
- Optional exact mode: play the embedded sprite instead of the procedural spark (`background-position` steps, 33.3 ms per cell), positioned with the crop offsets in §4.
- Respect `prefers-reduced-motion`: show the static bar only.
- Match the reference frames side by side before calling it done.

Must avoid: glow/blur/bloom, blue or white colors, branching bolts, smooth 60 fps tweening of the spark, a spark that lives only inside the bar, and changing the progress value.
