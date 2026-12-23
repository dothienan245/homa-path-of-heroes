#!/usr/bin/env python3
"""Enemy pictures: python3 tools/foe_import.py <id> <picture.png> <element> [element …] [--face x,y,w] [--side px]
The picture has a transparent background and is painted in greys plus cobalt blue; the blue becomes the colour of each element.
It is cut to the figure (loose pieces around it go) and saved as assets/foe/<id>_<element>.webp, with <id>_<element>_face.webp
for the round frames. --face: the square around the head, in thousandths of the source picture. --side: the longer side of the saved picture (860 for a
boss, less for those that stand smaller on the field). "all" for the element makes all five; "void" is the season boss. Prints the width/height ratio."""
import sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
EL = dict(fire="#B03A2A", water="#2F62A6", wood="#3F7A38", metal="#A9ACAE", earth="#C08F2C", void="#6B52B0")
KEY, SIDE = "#3A69A4", 860
OUT = Path(__file__).resolve().parent.parent / "assets" / "foe"
def lab(h):
    b = np.float32([[[int(h[i:i + 2], 16) / 255 for i in (5, 3, 1)]]]); return cv2.cvtColor(b, cv2.COLOR_BGR2LAB)[0, 0]
def tint(bgr, el):
    L = cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); a, b = L[..., 1], L[..., 2]
    h = np.degrees(np.arctan2(b, a)) % 360; c = np.hypot(a, b)
    m = np.clip((62 - np.abs((h - 265 + 180) % 360 - 180)) / 14, 0, 1) 
    s = m * np.clip((c - 4.5) / 6, 0, 1)                                       # blue, and not just a cold grey
    near = np.clip((cv2.GaussianBlur(s.astype(np.float32), (0, 0), 13) - .22) / .2, 0, 1)
    wide = np.clip((92 - np.abs((h - 250 + 180) % 360 - 180)) / 14, 0, 1)
    m = np.maximum(s, wide * near * np.clip((c - .8) / 2, 0, 1))                 # pale washes inside the blue parts belong to them
    edge = np.clip((cv2.GaussianBlur(s.astype(np.float32), (0, 0), 24) - .1) / .16, 0, 1)
    m = np.maximum(m, wide * edge * np.clip((c - 2) / 3, 0, 1) * .85)              # and so do bluish worn edges and tears next to them
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), .7)
    t, ref = lab(EL[el]), lab(KEY); f = np.clip(np.maximum(c / np.hypot(ref[1], ref[2]), .26 * near * np.clip(L[..., 0] / 50, 0, 1)), 0, 1.35)
    N = L.copy(); N[..., 0] = np.clip(L[..., 0] + (t[0] - ref[0]) * np.clip(L[..., 0] / ref[0], 0, 1) * .8, 0, 100)
    N[..., 1] = t[1] * f; N[..., 2] = t[2] * f
    if el != "water":                                                            # what is still bluish (metal, shadows) turns to a plain grey
        g = 1 - np.clip((80 - np.abs((h - 250 + 180) % 360 - 180)) / 14, 0, 1) * np.clip((c - 1.5) / 2, 0, 1) * .85
        L[..., 1] *= g; L[..., 2] = L[..., 2] * g + (1 - g) * 1.5
    m = m[..., None]
    return np.clip(cv2.cvtColor((L * (1 - m) + N * m).astype(np.float32), cv2.COLOR_LAB2BGR) * 255, 0, 255).astype(np.uint8)
def main(fid, src, els, face, side=SIDE):
    px = cv2.imread(src, cv2.IMREAD_UNCHANGED); H, W = px.shape[:2]
    n, lb, st, _ = cv2.connectedComponentsWithStats((px[..., 3] > 190).astype("uint8"), connectivity=8)
    keep = cv2.dilate((lb == 1 + int(st[1:, 4].argmax())).astype("uint8"), np.ones((9, 9), "uint8")); px[keep == 0] = 0
    ys, xs = np.where(px[..., 3] > 24); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    OUT.mkdir(parents=True, exist_ok=True)
    for el in els:
        a = px[..., 3:]; im = Image.fromarray(np.dstack([tint(px[..., :3], el)[..., ::-1], a]))
        fig = im.crop((x0, y0, x1, y1)); k = side / max(fig.size); fig = fig.resize((round(fig.width * k), round(fig.height * k)), Image.LANCZOS)
        fig.save(OUT / f"{fid}_{el}.webp", "WEBP", quality=84, method=6, alpha_quality=88)
        fx, fy, fw = [v * W / 1000 for v in face]
        im.crop((round(fx), round(fy), round(fx + fw), round(fy + fw))).resize((128, 128), Image.LANCZOS).save(OUT / f"{fid}_{el}_face.webp", "WEBP", quality=86, method=6)
        print(fid, el, "ratio", round(fig.width / fig.height, 3), (OUT / f"{fid}_{el}.webp").stat().st_size)
if __name__ == "__main__":
    a = sys.argv[1:]; face = (250, 0, 500)
    if "--face" in a: i = a.index("--face"); face = tuple(float(v) for v in a[i + 1].split(",")); a = a[:i] + a[i + 2:]
    side = SIDE
    if "--side" in a: i = a.index("--side"); side = int(a[i + 1]); a = a[:i] + a[i + 2:]
    main(a[0], a[1], list(EL)[:5] if a[2:] == ["all"] else a[2:], face, side)
