# Lightning effect prompt

A prompt that lets Claude rebuild the "progress-bar lightning" micro-animation: a shimmer sweep plus a hand-drawn zig-zag spark. Everything here was measured frame by frame from `lightning-effect.mov` (780×170, 60 fps, 7.62 s).

## Files

| File | Purpose |
|---|---|
| `prompt.md` | **The prompt.** A self-contained spec with the bolt sprite embedded as base64. Paste it as is. |
| `assets/lightning-reference-frames.png` | Real frames from the video (full frame plus bar, labeled with times). Attach as an image. |
| `assets/lightning-bolt-sprite.png` | Bolt only, transparent, 9 cols × 240×170 cells, 1 cell = 1/30 s. Attach as an image. |
| `assets/lightning-bolt-sprite@1x.png` | The 1× copy (120×85 cells) that's embedded in `prompt.md` |
| `assets/lightning-bolt-sprite.json` | Index from cell to strike, source frame, time and crop x-offset |
| `preview.html` | Plays the embedded sprite over a CSS bar on the video's timeline, for comparing against the .mov |
| `tools/` | The scripts used to measure the video and build the sprite |

## Use

1. Open a Claude session and attach the two PNGs in `assets/` (optional but recommended).
2. Paste `prompt.md`.
3. Fill in the platform choice in §5 (React + SVG / CSS / SwiftUI / Lottie).

## Regenerate from a new recording

```sh
mise x conda:ffmpeg@9.0.2 -- ffmpeg -i input.mov frames/f_%04d.png
uv run --no-project --with numpy --with pillow python -I tools/analyze.py frames            # geometry, colors, bolt bbox and shimmer peak per frame
uv run --no-project --with numpy --with pillow --with scipy python -I tools/build_sprite.py frames assets
```

These scripts are tuned to this video. `analyze.py` treats `f_0090` as the quiet frame (no effect playing), and the bar rows, bolt color and strike frame ranges (`S={...}` in `build_sprite.py`) are hardcoded. Update them from the `analyze.py` output before rebuilding.
