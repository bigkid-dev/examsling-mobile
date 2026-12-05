#!/usr/bin/env python3
"""
Builds the app's icon set from the school crest.

Source: parent-app/public/holy-cross-icon.png -- a 512px white-background
crest that bleeds to the top and bottom edges (it is already cropped there in
the original). Two consequences this script works around:

  * Android adaptive icons crop the foreground to roughly the middle 66%, so a
    full-bleed crest would lose its outer ring entirely. The foreground is
    therefore drawn at ~58% of the canvas on transparency.
  * iOS rejects icons that carry an alpha channel, so icon.png is flattened
    onto white -- the crest's own background colour.

Re-run with:  python3 scripts/build-icons.py
"""
import os
from PIL import Image

SRC = "../parent-app/public/holy-cross-icon.png"
OUT = "assets/images"
WHITE = (255, 255, 255, 255)

os.makedirs(OUT, exist_ok=True)
src = Image.open(SRC).convert("RGBA")


def crest_on(canvas_px: int, scale: float, background):
    """Crest centred at `scale` of the canvas, over `background` (None = transparent)."""
    target = int(canvas_px * scale)
    # LANCZOS up from 512 adds no detail; it only avoids a blocky edge.
    art = src.resize((target, target), Image.LANCZOS)
    base = Image.new("RGBA", (canvas_px, canvas_px), background or (0, 0, 0, 0))
    off = (canvas_px - target) // 2
    base.alpha_composite(art, (off, off))
    return base


# Store/app icon: flattened on white, inset so it is not edge-to-edge.
crest_on(1024, 0.86, WHITE).convert("RGB").save(f"{OUT}/icon.png")

# Android adaptive foreground: inside the safe circle, on transparency.
crest_on(1024, 0.58, None).save(f"{OUT}/android-icon-foreground.png")

# Flat background plate behind that foreground.
Image.new("RGB", (1024, 1024), (255, 255, 255)).save(f"{OUT}/android-icon-background.png")

# Splash mark and web favicon.
crest_on(512, 0.92, None).save(f"{OUT}/splash-icon.png")
crest_on(64, 0.92, WHITE).convert("RGB").save(f"{OUT}/favicon.png")

for name in ("icon.png", "android-icon-foreground.png", "android-icon-background.png",
             "splash-icon.png", "favicon.png"):
    im = Image.open(f"{OUT}/{name}")
    print(f"  {name:32} {im.size[0]}x{im.size[1]}  {im.mode}")
