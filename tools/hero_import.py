#!/usr/bin/env python3
"""Hero pictures: python3 tools/hero_import.py <element> <picture.png> [state]
The picture must already have a transparent background. It is cut to the figure, set on a shared 3:4 frame
(same height, feet on the same line, centred on the feet) and saved as assets/hero/<element>_<state>.webp."""
import sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
W, H, TOP, FOOT = 480, 640, 20, 628
def main(elem, src, state="idle"):
    im = Image.open(src).convert("RGBA")
    px = np.array(im)                                                          # keep the figure only: loose specks around it go
    n, lab, st, _ = cv2.connectedComponentsWithStats((px[..., 3] > 24).astype("uint8"), connectivity=8)
    keep = cv2.dilate((lab == 1 + int(st[1:, 4].argmax())).astype("uint8"), np.ones((5, 5), "uint8"))
    px[keep == 0] = 0; im = Image.fromarray(px)
    a = im.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    x0, y0, x1, y1 = a.getbbox()
    k = (FOOT - TOP) / (y1 - y0)
    fig = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    foot = a.crop((0, y1 - round((y1 - y0) * .12), im.width, y1)).getbbox()     # centre on the feet, not on an outstretched hand
    cx = (foot[0] + foot[2]) / 2 * k
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.paste(fig, (round(W / 2 - cx), round(FOOT - y1 * k)), fig)
    dst = Path(__file__).resolve().parent.parent / "assets" / "hero" / f"{elem}_{state}.webp"
    dst.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst, "WEBP", quality=86, method=6, alpha_quality=90)
    if state == "idle":                                                        # small round pictures: the head alone
        x0, y0, _, _ = out.getchannel("A").getbbox(); head = out.getchannel("A").crop((0, y0, W, y0 + 100)).getbbox(); c = (head[0] + head[2]) / 2
        out.crop((round(c - 72), y0 - 12, round(c + 72), y0 + 132)).resize((128, 128), Image.LANCZOS).save(dst.with_name(f"{elem}_face.webp"), "WEBP", quality=86, method=6)
    print(dst.name, out.size, dst.stat().st_size, "box", out.getchannel("A").getbbox())
if __name__ == "__main__":
    main(*sys.argv[1:])
