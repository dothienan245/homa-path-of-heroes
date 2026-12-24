"""Puts the game's own marks (tools/marks/marks.json, drawn on a 100 x 100 field) into the icon font in src/css/font.css.

  pip install fonttools brotli skia-pathops && python3 tools/icon_marks.py && node tools/build.js

Each mark is [shapes, cut-outs, shapes drawn after the cut]. TARGET says which character it takes. KEEP moves an older drawing to a free
character first, because something else still uses it. Pictures that no file of src/ uses any more leave the font.
"""
import base64, glob, io, json, os, re
import pathops
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); CSS = os.path.join(ROOT, "src", "css", "font.css")
SETS = "dragon guardian phoenix immortal shadow jade berserker gambler sage phantom aegis warlord mirage".split()
TARGET = {**{f"faction/{e}": 0xE04C + i for i, e in enumerate(("fire", "water", "wood", "metal", "earth"))}, **{f"set/{s}": 0xE02C + i for i, s in enumerate(SETS)}}
UI = dict(adventure=0xE052, battle=0x2694, helmet=0xE026, weapon=0xE027, armor=0xE028, ring=0xE029, amulet=0xE02A, boots=0xE02B, board=0x1F3C6, save=0x1F4BE, export=0x1F4E4,
          lock=0x1F512, unlock=0x1F513, trash=0x1F5D1, upgrade=0x2692, enhance=0xE05F, reforge=0xE060, retry=0x1F504, close=0x2715,
          character=0xE0A0, arts=0xE0A1, faction=0xE0A2, shop=0xE0A3, book=0xE0A4, info=0xE0A5)   # E0A0 and up are new characters
UI["import"] = 0x1F4E5; TARGET.update({f"ui/{k}": v for k, v in UI.items()})
KEEP = {0xE03D: 0xE02C, 0xE03E: 0xE02D, 0xE040: 0xE036,   # Guard, Hold Firm, First Guard
        0xE0A6: 0x2692, 0xE0A7: 0x1F504}   # Armor Shred, Reflect


def rdp(p, eps):
    if len(p) < 3: return p
    (x0, y0), (x1, y1) = p[0], p[-1]; dx, dy = x1 - x0, y1 - y0; l = (dx * dx + dy * dy) ** .5
    d = [abs(dx * (y0 - y) - dy * (x0 - x)) / l if l else ((x - x0) ** 2 + (y - y0) ** 2) ** .5 for x, y in p[1:-1]]; m = max(d); i = d.index(m) + 1
    return rdp(p[:i + 1], eps)[:-1] + rdp(p[i:], eps) if m > eps else [p[0], p[-1]]


def shape(ds):
    out = pathops.Path()
    for d in ds:
        q = pathops.Path(); pen = q.getPen(); pts = [tuple(map(float, a.split())) for a in d.strip("MZ").split("L")]
        pen.moveTo(pts[0]); [pen.lineTo(a) for a in pts[1:]]; pen.closePath(); q.simplify(fix_winding=True); out = pathops.op(out, q, pathops.PathOp.UNION)
    return out


def glyph(mark):
    a, b, c = mark; p = pathops.op(shape(a), shape(b), pathops.PathOp.DIFFERENCE) if b else shape(a)
    if c: p = pathops.op(p, shape(c), pathops.PathOp.UNION)
    p.simplify(fix_winding=True); pen = TTGlyphPen(None)
    for con in p.contours:
        pts = [a[0] for _, a in con.segments if a]; k = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
        pts = rdp(pts[:k + 1], .13)[:-1] + rdp(pts[k:] + pts[:1], .13)[:-1]
        if len(pts) < 3: continue
        f = [(round(85 + x * 8.3), round(795 - y * 8.3)) for x, y in pts][::-1]; pen.moveTo(f[0]); [pen.lineTo(q) for q in f[1:]]; pen.closePath()
    return pen.glyph()


def used():
    out = set()
    for p in glob.glob(os.path.join(ROOT, "src", "**", "*.*"), recursive=True):
        if p.endswith(("font.css", ".mp3")): continue
        t = open(p, encoding="utf8").read(); out |= {ord(c) for c in t} | {int(a or b, 16) for a, b in re.findall(r"\\u(?:\{([0-9a-fA-F]+)\}|([0-9a-fA-F]{4}))", t)} | {int(a, 16) for a in re.findall(r"\\([0-9a-fA-F]{4,5})\b", t)}
    return out


def main():
    css = open(CSS, encoding="utf8").read(); m = re.search(r"base64,([^)]+)\)", css); font = TTFont(io.BytesIO(base64.b64decode(m[1]))); cm = font.getBestCmap(); marks = json.load(open(os.path.join(ROOT, "tools", "marks", "marks.json")))
    gf, hm = font["glyf"], font["hmtx"]
    for cp in [c for c in (*KEEP, *TARGET.values()) if c not in cm]:   # a new character starts empty
        n = f"m{cp:X}"; gf[n] = TTGlyphPen(None).glyph(); hm[n] = (1000, 0); [t.cmap.__setitem__(cp, n) for t in font["cmap"].tables if t.isUnicode() and (cp < 0x10000 or t.format == 12)]
    cm = font.getBestCmap()
    done = os.path.join(ROOT, "tools", "marks", "kept.json"); kept = json.load(open(done)) if os.path.exists(done) else {}   # run twice: the old drawing must not be overwritten by the new one
    for new, old in KEEP.items():
        if f"{new:X}" in kept: continue
        gf[cm[new]] = gf[cm[old]]; hm[cm[new]] = hm[cm[old]]; kept[f"{new:X}"] = f"{old:X}"
    json.dump(kept, open(done, "w"))
    for k, cp in TARGET.items():
        g = glyph(marks[k]); n = cm[cp]; gf[n] = g; g.recalcBounds(gf); hm[n] = (1000, g.xMin)
    u = used(); keep = {c for c in cm if c in u or c < 0x80 or c in (0x200D, 0xFE0E, 0xFE0F)}; gone = sorted(set(cm) - keep); o = subset.Options(); o.notdef_outline = True; o.layout_features = ["*"]; o.name_IDs = ["*"]
    s = subset.Subsetter(o); s.populate(unicodes=keep); s.subset(font); print("dropped", len(gone), " ".join(f"{c:X}" for c in gone))
    font.flavor = "woff2"; o = io.BytesIO(); font.save(o); css = css[:m.start(1)] + base64.b64encode(o.getvalue()).decode() + css[m.end(1):]; open(CSS, "w", encoding="utf8").write(css); print(len(TARGET), "marks,", len(css) // 1024, "KB")


main()
