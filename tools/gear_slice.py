"""v1.1.1b: turn one 3x2 gear sheet per set (white background) into six transparent webp icons.
Usage: python3 tools/gear_slice.py path/to/dragon.png [more sheets...]
Writes assets/gear/<set>_<slot>.webp (256x256). Add the set id to GEAR_ART in src/index.src.html afterwards."""
import sys, os
from PIL import Image
import numpy as np
SLOTS = [["helmet", "weapon", "armor"], ["ring", "necklace", "boots"]]
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "gear")

def to_alpha(im):
    a = np.asarray(im.convert("RGB")).astype(np.int32)
    # distance from white -> alpha; soft edge between 8 and 40 so ink outlines keep their wash
    d = 255 - a.min(axis=2)
    alpha = np.clip((d - 8) * 255 // 32, 0, 255).astype(np.uint8)
    rgba = np.dstack([a.astype(np.uint8), alpha])
    return Image.fromarray(rgba, "RGBA")

def crop_item(tile):
    bb = tile.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
    if not bb: return None
    x0, y0, x1, y1 = bb; w, h = x1 - x0, y1 - y0; side = int(max(w, h) * 1.08)
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(tile.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)), (0, 0))
    return sq.resize((256, 256), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
for path in sys.argv[1:]:
    key = os.path.splitext(os.path.basename(path))[0].lower()
    im = to_alpha(Image.open(path)); W, H = im.size
    for r in range(2):
        for c in range(3):
            tile = im.crop((c * W // 3, r * H // 2, (c + 1) * W // 3, (r + 1) * H // 2))
            out = crop_item(tile)
            if out is None: print("empty tile", key, r, c); continue
            out.save(os.path.join(OUT, f"{key}_{SLOTS[r][c]}.webp"), "WEBP", quality=88, method=6)
    print("sliced", key)
