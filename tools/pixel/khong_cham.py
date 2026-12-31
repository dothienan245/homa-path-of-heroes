"""Số 0 của Handjet có một chấm ở giữa, cỡ nhỏ trên Safari và Firefox dễ đọc nhầm thành 8. Bỏ các ô của chấm đó trong phông tiêu đề nhúng ở src/css/px-battle.css.
python3 tools/pixel/khong_cham.py"""
import re,base64,io,os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/css/px-battle.css');s=open(F).read()
def fix(m):
    f=TTFont(io.BytesIO(base64.b64decode(m.group(1))))
    if 'zero' not in f.getGlyphOrder():return m.group(0)
    gs=f.getGlyphSet();p=DecomposingRecordingPen(gs);gs['zero'].draw(p);C=[];cur=[]
    for op in p.value:
        cur.append(op)
        if op[0] in('closePath','endPath'):C.append(cur);cur=[]
    box=lambda c:(lambda P:(min(x for x,_ in P),min(y for _,y in P),max(x for x,_ in P),max(y for _,y in P)))([q for o in c for q in o[1] if q])
    B=[box(c) for c in C];x0,y0,x1,y1=(min(b[0] for b in B),min(b[1] for b in B),max(b[2] for b in B),max(b[3] for b in B));w,h=x1-x0,y1-y0
    print(len(C),'nét',(x0,y0,x1,y1),B[:4])
    keep=[c for c,b in zip(C,B) if not(b[0]>x0+w*.27 and b[2]<x1-w*.27 and b[1]>y0+h*.2 and b[3]<y1-h*.2)];print('bỏ',len(C)-len(keep))
    q=TTGlyphPen(None);[getattr(q,o)(*a) for c in keep for o,a in c];f['glyf']['zero']=q.glyph();o=io.BytesIO();f.flavor='woff2';f.save(o);return 'base64,'+base64.b64encode(o.getvalue()).decode()+')'
t=re.sub(r'base64,([^)]*)\)',fix,s);open(F,'w').write(t)
