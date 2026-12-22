#!/usr/bin/env python3
"""Hero pictures: python3 tools/hero_import.py <element> <picture.png> [state], "faces" to cut the round heads again,
or "portrait <element> <picture.png>" for the painted portrait of the main menu and the Hero Board (3:4, ink on paper)
The picture must already have a transparent background. It is cut to the figure, set on a shared 3:4 frame
(same height, feet on the same line, centred on the feet) and saved as assets/hero/<element>_<state>.webp."""
import sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
W, H, TOP, FOOT = 480, 640, 20, 628
# v1.1.3g: the square around the head (centre x, centre y, side) in the 480 x 640 frame: hair or headwear at the top, chin at the bottom,
# without ribbons, hats on the back or shoulders, so the head sits in the middle of every round frame
HEAD = dict(fire=(244, 73, 112), water=(249, 66, 102), wood=(238, 69, 110), metal=(247, 67, 104), earth=(241, 67, 106))
def face(elem):
    d = Path(__file__).resolve().parent.parent / "assets" / "hero"; im = Image.open(d / f"{elem}_idle.webp").convert("RGBA"); x, y, w = HEAD[elem]
    im.crop((round(x - w / 2), round(y - w / 2), round(x + w / 2), round(y + w / 2))).resize((128, 128), Image.LANCZOS).save(d / f"{elem}_face.webp", "WEBP", quality=88, method=6)
def portrait(elem, src):
    d = Path(__file__).resolve().parent.parent / "assets" / "hero" / f"{elem}_portrait.webp"
    Image.open(src).convert("RGB").resize((600, 800), Image.LANCZOS).save(d, "WEBP", quality=84, method=6); print(d.name, d.stat().st_size)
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
    if state == "idle": face(elem)
    print(dst.name, out.size, dst.stat().st_size, "box", out.getchannel("A").getbbox())
if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["faces"]: [face(e) for e in HEAD]
    elif a[0] == "portrait": portrait(*a[1:])
    else: main(*a)
