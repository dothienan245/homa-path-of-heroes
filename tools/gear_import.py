"""v1.1.2d: turn single gear pictures (one item per image, white background) into transparent webp icons.
Usage: python3 tools/gear_import.py folder_or_files...   (file names: <set>_<slot>.png, e.g. dragon_boots.png)
Writes assets/gear/<set>_<slot>.webp (256x256). Add the set id to GEAR_ART in src/index.src.html afterwards.
The background is the white that touches the picture's edge, plus large pure-white holes (inside a ring or a necklace loop);
white parts of the item itself (porcelain, silver) are kept because they are shaded and enclosed."""
import sys, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "gear")
SLOTS = {"helmet", "weapon", "armor", "ring", "necklace", "boots"}

def cut(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    d = 255 - a.min(axis=2)                      # 0 = pure white
    near = d <= 40
    lab, n = ndimage.label(near)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    # enclosed holes: big, almost pure white, flat
    pure = d <= 10
    lab2, n2 = ndimage.label(pure)
    if n2:
        sizes = ndimage.sum(pure, lab2, range(1, n2 + 1))
        big = [i + 1 for i, s in enumerate(sizes) if s > pure.size * 0.004]
        bg |= np.isin(lab2, big) & ndimage.binary_dilation(np.isin(lab2, big), iterations=0) if big else False
        if big: bg |= ndimage.binary_dilation(np.isin(lab2, big), iterations=2) & near
    alpha = np.where(bg, np.clip((d - 6) * 255 / 34, 0, 255), 255).astype(np.float32)
    alpha = ndimage.gaussian_filter(alpha, 0.6)
    k = np.maximum(alpha / 255, 1e-3)[..., None]
    rgb = np.clip((a - 255 * (1 - k)) / k, 0, 255)  # take the white back out of soft edges
    return Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")

def fit(im, size=256, pad=0.06):
    bb = im.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
    x0, y0, x1, y1 = bb; side = int(max(x1 - x0, y1 - y0) / (1 - 2 * pad))
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(im.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side)), (0, 0))
    return sq.resize((size, size), Image.LANCZOS)

if __name__ == "__main__":
    out = os.environ.get("GEAR_OUT", OUT); os.makedirs(out, exist_ok=True)
    files = []
    for p in sys.argv[1:]: files += sorted(glob.glob(os.path.join(p, "**", "*.png"), recursive=True)) if os.path.isdir(p) else [p]
    for f in files:
        key = os.path.splitext(os.path.basename(f))[0].lower(); s, _, slot = key.rpartition("_")
        if slot not in SLOTS: print("skip", f); continue
        fit(cut(Image.open(f))).save(os.path.join(out, f"{s}_{slot}.webp"), "WEBP", quality=86, method=6)
        print("ok", key)
