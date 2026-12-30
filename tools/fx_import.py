#!/usr/bin/env python3
"""Battle effects: python3 tools/fx_import.py <id> <sheet.png> [--hollow] [--side px]
The sheet holds six moments of one effect in three columns and two rows, painted on white, with small grey crosses as marks (the crosses go).
The white around the strokes becomes transparent; what an ink line closes in stays solid, so the effect reads on the dark ground too.
--glow: white heat in the middle of a stroke stays solid (lightning).
--solid px: a white patch inside the paint up to this many pixels stays solid (the shine on a blade).
--dot: a black dot in the middle of each place is a mark too and goes.
--left 2,3: in these places the painting runs in from the left and is cut off there: that end is closed and fades out.
--mark .83: another small grey cross stands at this height in the middle of every place.
--fade top:1,2 right:3: in these places the painting is cut off at that side of its own box and fades out there.
--up 1.5: a picture that will lie across the whole field is enlarged first, its ink drawn thinner by as much, so that a line is as fine as on the others.
--tone 1.8:310: brings a sheet that came out greyer than its school back to it: so much more colour, around this hue (degrees in Lab); a third number, such as :.86, darkens the paint. --thin 2: the ink of an enlarged picture is thinned so many times.
--vivid: the fuller colour of a third skill (it is in the file, a filter in the browser would cost frames).
--hollow: pale paper tints inside closed rings go as well (stun). Saved as one row of six frames: assets/fx/<id>.webp, each frame --side px square.
bits: python3 tools/fx_import.py bits heal=<sheet> up=<sheet> down=<sheet> shield=<sheet> cuts single strokes out of the sheets (BITS: which one, by the frame it is in and
the middle of it) into one picture, assets/fx/bits.webp, and prints where each lies: FX_BITS in src/ui/battle-fx.jsx.
star: python3 tools/fx_import.py star <stun sheet> takes one star off its ring for the stars that keep turning (assets/fx/star.webp)."""
import sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageEnhance
OUT = Path(__file__).resolve().parent.parent / "assets" / "fx"

def crosses(px, cw, ch):
    """The marks: at the corners of the places and, on some sheets, in their middle. A mark over the painting is filled in from around it."""
    H, W = px.shape[:2]; m = np.zeros((H, W), np.uint8); g = px.astype(int); grey = (g.max(2) - g.min(2) < 34)
    for i in range(7):
        for j in range(5):
            corner = i % 2 == 0 and j % 2 == 0
            if not corner and not (i % 2 and j % 2): continue
            x, y = min(max(i * cw // 2, 7), W - 9), min(max(j * ch // 2, 7), H - 9); r = 22
            x0, x1, y0, y1 = max(0, x - r), min(W, x + r + 1), max(0, y - r), min(H, y + r + 1)
            if corner: m[y0:y1, x0:x1] = 255; continue
            # in the middle: only if both arms are really there
            box = g[y0:y1, x0:x1].sum(2); c = box.shape[0] // 2
            best = min(((dy, dx) for dy in range(-6, 7) for dx in range(-6, 7)), key=lambda d: box[c + d[0], c + d[1] - 12:c + d[1] + 13].mean() + box[c + d[1] * 0 + d[0] - 12:c + d[0] + 13, c + d[1]].mean())
            cy, cx = y0 + c + best[0], x0 + c + best[1]
            arm = np.concatenate([g[cy, cx - 12:cx + 13].sum(1), g[cy - 12:cy + 13, cx].sum(1)])
            side = np.concatenate([g[cy - 5, cx - 12:cx - 3].sum(1), g[cy + 5, cx + 4:cx + 13].sum(1)])
            if side.mean() - arm.mean() < 60 or arm.std() > 130: continue
            m[cy - 2:cy + 3, cx - 16:cx + 17] = 255; m[cy - 16:cy + 17, cx - 2:cx + 3] = 255
    corner = np.zeros_like(m)
    for i in range(4):
        for j in range(3):
            x, y = min(max(i * cw, 7), W - 9), min(max(j * ch, 7), H - 9); corner[max(0, y - 22):y + 23, max(0, x - 22):x + 23] = 255
    px = cv2.inpaint(px, cv2.bitwise_and(m, cv2.bitwise_not(corner)), 5, cv2.INPAINT_TELEA)
    k = (corner > 0) & grey; px[k] = 255
    return px

def dots(px, cw, ch):
    for i in range(6):
        cx, cy = cw * (i % 3) + cw // 2, ch * (i // 3) + ch // 2; b = np.s_[cy - 12:cy + 13, cx - 12:cx + 13]
        n, lb, st, _ = cv2.connectedComponentsWithStats((px[b].max(2) < 90).astype(np.uint8)); k = lb[12, 12] or lb[14, 12]
        if k and st[k, 4] < 90 and st[k, 2] < 12: m = np.zeros(px.shape[:2], np.uint8); m[b] = cv2.dilate((lb == k).astype(np.uint8) * 255, np.ones((5, 5), np.uint8)); px = cv2.inpaint(px, m, 4, cv2.INPAINT_TELEA)
    return px

def crossmarks(px, cw, ch, share):
    for i in range(6):
        cx, cy = cw * (i % 3) + cw // 2, ch * (i // 3) + round(ch * share); g = px.astype(int); b = np.s_[cy - 22:cy + 23, cx - 22:cx + 23]; box = g[b]; grey = (box.max(2) - box.min(2) < 40) & (box.sum(2) < 640)
        best = max(((grey[y, 6:39].sum() + grey[6:39, x].sum(), y, x) for y in range(12, 33) for x in range(12, 33)))
        m = np.zeros(px.shape[:2], np.uint8); y, x = cy - 22 + best[1], cx - 22 + best[2]; m[y - 2:y + 3, x - 14:x + 15] = 255; m[y - 14:y + 15, x - 2:x + 3] = 255; px = cv2.inpaint(px, m, 4, cv2.INPAINT_TELEA)
    return px

def toned(px, more, hue, light=1):
    l = cv2.cvtColor(px.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); c = np.hypot(l[..., 1], l[..., 2]); h = np.deg2rad(hue); paint = np.clip((100 - l[..., 0]) / 12, 0, 1)
    n = np.minimum(c * more + 4 * (more - 1) * paint, 60) * paint; k = np.clip(c / 6, 0, 1)[..., None]; old = l[..., 1:] / np.maximum(c, .01)[..., None]; way = old * k * .5 + np.array([np.cos(h), np.sin(h)]) * (1 - k * .5); way /= np.maximum(np.hypot(way[..., 0], way[..., 1]), .01)[..., None]
    l[..., 1:] = way * n[..., None]; l[..., 0] *= 1 - (1 - light) * paint; return (np.clip(cv2.cvtColor(l.astype(np.float32), cv2.COLOR_LAB2BGR), 0, 1) * 255).astype(np.uint8)

def fade_out(px, cw, ch, spec):
    for part in spec:
        side, places = part.split(":")
        for i in (int(k) - 1 for k in places.split(",")):
            b = np.s_[ch * (i // 3):ch * (i // 3) + ch, cw * (i % 3):cw * (i % 3) + cw]; a = px[b][..., 3].astype(np.float32); ys, xs = np.where(a > 60)
            if not len(xs): continue
            x, y = np.arange(cw)[None, :], np.arange(ch)[:, None]; n = cw / 6
            d = {"top": y - ys.min(), "bottom": ys.max() - y, "left": x - xs.min(), "right": xs.max() - x}[side]; px[b][..., 3] = (a * np.clip(d / n, 0, 1) ** 1.3).astype(np.uint8)
    return px

def cut_ends(px, cw, ch, places):
    """Where the paint of a place starts with a straight cut near its left side: (x, from y, to y)"""
    o = []
    for i in places:
        x0, y0 = cw * (i % 3), ch * (i // 3); c = np.sqrt(((255 - px[y0:y0 + ch, x0:x0 + cw].astype(np.float32)) ** 2).sum(2)) > 30
        n = c[:, :cw // 6].sum(0); x = next((k for k in range(cw // 6 - 4) if n[k:k + 4].sum() > 24), None)
        if x is not None: ys = np.where(c[:, x:x + 5].any(1))[0]; o.append((x0 + x, y0 + ys.min(), y0 + ys.max()))
    return o

def matte(px, hollow, glow=False, solid=0, ends=()):
    H, W = px.shape[:2]; f = px.astype(np.float32); far = np.sqrt(((255 - f) ** 2).sum(2))
    paper = (far < 20).astype(np.uint8)
    for x, y0, y1 in ends: paper[y0:y1 + 1, x:x + 2] = 0
    n, lb, st, _ = cv2.connectedComponentsWithStats(paper, connectivity=4)
    edge = set(np.unique(np.concatenate([lb[0], lb[-1], lb[:, 0], lb[:, -1]])))
    out = np.zeros((H, W), bool)
    for i in range(1, n):
        if i not in edge and st[i, 4] <= solid: continue
        if i not in edge and glow:   # white heat inside the paint stays; a real gap has an ink line around it
            x, y, w, h = st[i][:4]; b = np.s_[max(0, y - 6):y + h + 6, max(0, x - 6):x + w + 6]; m = (lb[b] == i).astype(np.uint8)
            rim = (cv2.dilate(m, np.ones((9, 9), np.uint8)) > 0) & (m == 0)
            if (px[b].max(2)[rim] < 110).mean() < .16: continue
        if i in edge or st[i, 4] > 60: out |= lb == i          # the paper around, and every larger opening: the middle of a ring, the gap between two strokes
    if hollow:
        hsv = cv2.cvtColor(px, cv2.COLOR_BGR2HSV); pale = ((hsv[..., 1] < 74) & (hsv[..., 2] > 222)).astype(np.uint8)
        n, lb, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(pale, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), connectivity=4)
        for i in range(1, n):
            if st[i, 4] > 900: out |= cv2.dilate((lb == i).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & (pale > 0)
    d = cv2.distanceTransform((~out).astype(np.uint8), cv2.DIST_L2, 3)
    un = np.clip(far / 150, 0, 1); a = np.where(out, 0, np.where(d < 2.6, np.maximum(un, np.clip((d - 1) / 2, 0, 1)), 1))
    a = np.clip(a, 0, 1)[..., None]; c = np.where(a > .04, (f - 255 * (1 - a)) / np.maximum(a, .04), f)
    for x, y0, y1 in ends: n = W // 3 // 6; b = np.s_[y0 // (H // 2) * (H // 2):(y0 // (H // 2) + 1) * (H // 2), x - 3:x - 3 + n]; a[b] = a[b] * (np.linspace(0, 1, n) ** 1.3)[None, :, None]
    return np.dstack([np.clip(c, 0, 255), a * 255]).astype(np.uint8)

def main(fid, src, hollow, side, glow=False, solid=0, dot=False, left=(), mark=None, fade=(), up=0, tone=None, thin=1, vivid=False):
    px = cv2.imread(src, cv2.IMREAD_UNCHANGED)
    if px.shape[2] == 4: a = px[..., 3:] / 255; px = (px[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    H, W = px.shape[:2]; cw, ch = W // 3, H // 2; px = crosses(px[:ch * 2, :cw * 3].copy(), cw, ch)
    if dot: px = dots(px, cw, ch)
    if mark: px = crossmarks(px, cw, ch, mark)
    if tone: px = toned(px, *tone)
    if up:
        px = cv2.resize(px, None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC)
        for _ in range(thin): px = cv2.addWeighted(cv2.dilate(px, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))), .75, px, .25, 0)
        b = cv2.GaussianBlur(px, (0, 0), 1.5 * up); px = cv2.addWeighted(px, 1.7, b, -.7, 0); cw, ch, solid = px.shape[1] // 3, px.shape[0] // 2, int(solid * up * up)
    px = fade_out(matte(px, hollow, glow, solid, cut_ends(px, cw, ch, left)).copy(), cw, ch, fade)
    row = Image.new("RGBA", (side * 6, side))
    for i in range(6):
        c = px[ch * (i // 3):ch * (i // 3) + ch, cw * (i % 3):cw * (i % 3) + cw]
        ys, xs = np.where(c[..., 3] > 60)
        print(f"  {i + 1}: x {xs.min() / cw:.2f}-{xs.max() / cw:.2f}  y {ys.min() / ch:.2f}-{ys.max() / ch:.2f}")
        p = cv2.cvtColor(c, cv2.COLOR_BGRA2RGBA); row.paste(Image.fromarray(p).resize((side, side), Image.LANCZOS), (side * i, 0))
    if vivid: a = row.getchannel("A"); c = ImageEnhance.Color(row.convert("RGB")).enhance(1.2); row = Image.merge("RGBA", (*c.point([min(255, max(0, round((v - 128) * 1.06 + 128))) for v in range(256)] * 3).split(), a))
    OUT.mkdir(parents=True, exist_ok=True); o = OUT / f"{fid}.webp"; row.save(o, "WEBP", quality=84, method=6, alpha_quality=88); print(fid, row.size, o.stat().st_size)

BITS = {'heal': [(696, 323), (273, 309), (142, 331), (933, 218), (268, 691), (225, 604), (123, 731), (113, 681), (143, 512), (189, 731)], 'up': [(534, 274), (712, 275), (107, 601), (311, 600), (257, 514), (156, 528), (695, 664), (672, 504)], 'down': [(547, 155), (249, 160), (716, 191), (191, 144), (636, 526), (602, 603)], 'shield': [(549, 243), (706, 240), (540, 549), (707, 544)]}

def read(src):
    px = cv2.imread(src, cv2.IMREAD_UNCHANGED)
    if px.shape[2] == 4: a = px[..., 3:] / 255; px = (px[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    H, W = px.shape[:2]; cw, ch = W // 3, H // 2; return matte(crosses(px[:ch * 2, :cw * 3].copy(), cw, ch), False)

def bits(srcs):
    got = []
    for fid, src in srcs.items():
        m = read(src); n, lb, st, _ = cv2.connectedComponentsWithStats((m[..., 3] > 90).astype(np.uint8), connectivity=8)
        for cx, cy in BITS[fid]:
            i = min((k for k in range(1, n) if st[k, 4] > 260), key=lambda k: abs(st[k, 0] + st[k, 2] / 2 - cx) + abs(st[k, 1] + st[k, 3] / 2 - cy))
            x, y, w, h = st[i][:4]; s = np.s_[max(0, y - 2):y + h + 2, max(0, x - 2):x + w + 2]; c = m[s].copy()
            c[..., 3] *= cv2.dilate((lb[s] == i).astype(np.uint8), np.ones((5, 5), np.uint8)); got.append((fid, Image.fromarray(cv2.cvtColor(c, cv2.COLOR_BGRA2RGBA))))
    x = y = row = 0; at = {}; sheet = Image.new("RGBA", (1024, 1024))
    for fid, p in sorted(got, key=lambda t: -t[1].height):
        if x + p.width > 1024: x, y, row = 0, y + row + 4, 0
        sheet.paste(p, (x, y)); at.setdefault(fid, {})[id(p)] = [x, y, p.width, p.height]; x += p.width + 4; row = max(row, p.height)
    sheet = sheet.crop((0, 0, 1024, y + row)); o = OUT / "bits.webp"; sheet.save(o, "WEBP", quality=88, method=6, alpha_quality=90); print(sheet.size, o.stat().st_size)
    print("{" + ",".join(f"{f}:[" + ",".join(str(at[f][id(p)]).replace(" ", "") for g, p in got if g == f) + "]" for f in at) + "}")

def star(src):
    m = read(src); hsv = cv2.cvtColor(m[..., :3], cv2.COLOR_BGR2HSV); gold = ((hsv[..., 1] > 70) & (hsv[..., 2] > 150) & (m[..., 3] > 200)).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(gold, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))); i = max((k for k in range(1, n) if st[k, 0] < m.shape[1] // 3 and st[k, 1] < m.shape[0] // 2), key=lambda k: st[k, 4])
    a = cv2.dilate(cv2.morphologyEx((lb == i).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))   # with its ink line, without the ring
    ys, xs = np.where(a); s = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; c = m[s].copy(); c[..., 3] = np.minimum(c[..., 3], cv2.GaussianBlur(a[s] * 255, (3, 3), 0))
    o = OUT / "star.webp"; Image.fromarray(cv2.cvtColor(c, cv2.COLOR_BGRA2RGBA)).save(o, "WEBP", quality=90, method=6); print(c.shape, o.stat().st_size)

if __name__ == "__main__" and sys.argv[1:2] == ["star"]: star(sys.argv[2]); sys.exit()
if __name__ == "__main__" and sys.argv[1:2] == ["bits"]: bits(dict(a.split("=", 1) for a in sys.argv[2:])); sys.exit()
if __name__ == "__main__":
    a = sys.argv[1:]; side = 384
    if "--side" in a: i = a.index("--side"); side = int(a[i + 1]); a = a[:i] + a[i + 2:]
    solid = int(a[a.index("--solid") + 1]) if "--solid" in a else 0
    main(a[0], a[1], "--hollow" in a, side, "--glow" in a, solid, "--dot" in a, [int(k) - 1 for k in a[a.index("--left") + 1].split(",")] if "--left" in a else (), float(a[a.index("--mark") + 1]) if "--mark" in a else None,
         [k for k in a if k.split(":")[0] in ("top", "bottom", "left", "right")], float(a[a.index("--up") + 1]) if "--up" in a else 0, tuple(float(x) for x in a[a.index("--tone") + 1].split(":")) if "--tone" in a else None, int(a[a.index("--thin") + 1]) if "--thin" in a else 1, "--vivid" in a)
