"""Dựng phông biểu tượng pixel từ marks.txt; mã nào chưa vẽ tay thì thu từ hình cũ về đúng lưới 16. Chiêu lấy từ px-skills.js (skills.json).
python3 tools/pixel/font.py"""
import json,re,sys,os,base64,io
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
D=os.path.dirname(os.path.abspath(__file__));M={};B={};cur=None
for l in open(D+'/marks.txt'):
    l=l.rstrip('\n')
    if re.fullmatch(r'[#.]+',l): cur[1].append(l+l[::-1] if cur[0] else l)
    elif l and l[0]!='#':
        k=l.split()[0];b=k.startswith('B:');cur=[' = ' in l+' ',[]];(B if b else M)[int(k.split(':')[-1],16)]=cur
for S in(M,B):
    for k,(s,r) in S.items(): assert len(r)==16 and all(len(x)==16 for x in r),(hex(k),len(r),[len(x) for x in r])
    for k in S: S[k]=S[k][1]
A={int(k,16):v for k,v in json.load(open(D+'/tho.json')).items()};SK={int(k,16):v for k,v in json.load(open(D+'/skills.json')).items()}
ALL={**A,**M};ALL.update({c:M[0xE085] for c in range(0xE086,0xE08E)});ALT={**{k:v for k,v in A.items() if k in SK},**B};ALL.update(SK)
def font(G,name,out):
    names=['.notdef']+['u%X'%c for c in sorted(G)];fb=FontBuilder(1600,isTTF=True);fb.setupGlyphOrder(names);fb.setupCharacterMap({c:'u%X'%c for c in G});gl={'.notdef':TTGlyphPen(None).glyph()};mt={'.notdef':(1600,0)}
    for c,rows in G.items():
        p=TTGlyphPen(None);seen=set()   # gộp ô thành hình chữ nhật
        for y in range(16):
            x=0
            while x<16:
                if rows[y][x]!='#' or (x,y) in seen: x+=1;continue
                w=1
                while x+w<16 and rows[y][x+w]=='#' and (x+w,y) not in seen: w+=1
                h=1
                while y+h<16 and all(rows[y+h][i]=='#' and (i,y+h) not in seen for i in range(x,x+w)): h+=1
                for j in range(y,y+h):
                    for i in range(x,x+w): seen.add((i,j))
                a,b,t,u=x*100,(x+w)*100,1400-y*100,1400-(y+h)*100;p.moveTo((a,u));p.lineTo((a,t));p.lineTo((b,t));p.lineTo((b,u));p.closePath();x+=w
        gl['u%X'%c]=p.glyph();mt['u%X'%c]=(1600,min([r.find('#')*100 for r in rows if '#' in r] or [0]))
    fb.setupGlyf(gl);fb.setupHorizontalMetrics(mt);fb.setupHorizontalHeader(ascent=1400,descent=-200);fb.setupNameTable({'familyName':name,'styleName':'Regular'});fb.setupOS2(sTypoAscender=1400,usWinAscent=1400,usWinDescent=200,sTypoDescender=-200);fb.setupPost();b=io.BytesIO();fb.font.flavor='woff2';fb.font.save(b);open(out,'wb').write(b.getvalue());return len(b.getvalue())
def rng(G): return ','.join('U+%X'%c for c in sorted(G))
R=D+'/../../assets/lib/';print(len(M),len(B),font(ALL,'HoMaPixel',R+'homa-pixel.woff2'),font(ALT,'HoMaPixelB',R+'homa-pixel-b.woff2'))
css=open(D+'/../../src/css/px-font.css','w');css.write('/* tools/pixel/font.py dựng ra, không sửa tay */\n'+''.join(f"@font-face{{font-family:{n};font-weight:100 900;font-display:block;src:url(assets/lib/{f}.woff2) format('woff2');unicode-range:{rng(G)}}}\n" for n,f,G in(('HoMaPixel','homa-pixel',ALL),('HoMaPixelB','homa-pixel-b',ALT))));css.close()
