#!/usr/bin/env python3
"""v1.1.7h — nothing leaves its frame. Opens every tab, and every window a tab can open, on the screens people really have (a 1366 x 768 laptop leaves 1366 x 625 under the
browser's own bars) and measures: a button, text or picture outside its panel, cut off, off the screen where nothing scrolls, lying under something else, or two texts on one another.
v1.1.7g went out with the Shop's buttons outside its panel on every laptop: all checks looked at 1440 x 900 only.
python3 tests/e2e/fit.py [tabs|windows|scenes] [size, for example 1280x600] [vi|en] [new|full]"""
import json, os, re, sys
import tests as T
from harness import Game
from playwright.sync_api import sync_playwright
from press import SEED, LIST, ACT, CLOSE, WINS, SKIP
HTML = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "index.html")
SIZES = [(1920, 1080, 1), (1536, 730, 1.25), (1440, 900, 1), (1366, 768, 1), (1366, 625, 1), (1280, 720, 1), (1280, 585, 1.5), (1101, 700, 1), (1024, 768, 2), (1024, 600, 1), (820, 1180, 2), (768, 1024, 2),
         (932, 430, 3), (844, 390, 3), (800, 360, 3), (740, 360, 4), (667, 375, 2), (667, 331, 2), (568, 320, 2)]
GEO = r"""()=>{const out=new Map(),wins=[...document.querySelectorAll('.ovl .win,.sheet,.fsheet,.modal')].filter(x=>x.offsetWidth),top=wins.pop(),root=top||document.querySelector('#root'),VW=innerWidth,VH=innerHeight;
 const nm=e=>{const c=(e.getAttribute('class')||'').trim().split(/\s+/).filter(x=>!/^(c-|fs-|f1|row|gap)/.test(x)).slice(0,2).join('.');return e.tagName.toLowerCase()+(c?'.'+c:'')},own=e=>[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()),
  say=(k,e,x)=>{const p=e.closest('.panel,.win,.btn,.hub-nav')||e,key=k+' | '+nm(p)+' > '+nm(e);if(!out.has(key))out.set(key,x+' “'+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,28)+'”')};
 const seen=e=>{for(let a=e;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.05)return false}return true};
 const T=[],stick=e=>{for(let a=e;a&&a!==root;a=a.parentElement)if(getComputedStyle(a).position!=='static'&&/sticky|fixed/.test(getComputedStyle(a).position))return true;return false};
 for(const e of root.querySelectorAll('*')){if(e.closest('svg')&&e.tagName!=='svg')continue;const btn=e.matches('button,[role=button],input,select,a'),txt=own(e),pic=e.matches('canvas,img');if(!btn&&!txt&&!pic)continue;let r=e.getBoundingClientRect();if(r.width<2||r.height<2||!seen(e))continue;
  if(e.closest('.arena2')&&!e.closest('.btn,.panel,.boss-bar,.u-head'))continue;if(e.closest('[aria-hidden=true]')&&!btn&&!txt&&e.closest('.px-road,.px-open,.px-scene'))continue;if(e.closest('.tc-p'))continue;
  if(txt){const g=document.createRange();g.selectNodeContents(e);const q=[...g.getClientRects()].filter(x=>x.width>1&&x.height>1);if(!q.length)continue;const l=Math.min(...q.map(x=>x.left)),t=Math.min(...q.map(x=>x.top)),R=Math.max(...q.map(x=>x.right)),b=Math.max(...q.map(x=>x.bottom)),lh=(b-t)/Math.max(1,Math.round((b-t)/(parseFloat(getComputedStyle(e).fontSize)*1.35)));r=btn?r:{left:l,top:t+2,right:R,bottom:b-2,width:R-l,height:b-t-4};e.__q=q}
  let sx=false,sy=false,box={...{left:r.left,top:r.top,right:r.right,bottom:r.bottom}},hid=false;
  for(let a=e.parentElement;a;a=a.parentElement){const s=getComputedStyle(a),q=a.getBoundingClientRect(),d=[sx?0:q.left-box.left,sy?0:q.top-box.top,sx?0:box.right-q.right,sy?0:box.bottom-q.bottom].map(Math.round),m=Math.max(...d),ox=s.overflowX,oy=s.overflowY;
   if(s.position==='fixed'&&a!==root&&!a.closest('.ovl'))break;
   if(/auto|scroll/.test(oy)&&a.scrollHeight>a.clientHeight+1){sy=true;const my=(box.top+box.bottom)/2;if(my<q.top+4||my>q.bottom-4)hid=true}if(/auto|scroll/.test(ox)&&a.scrollWidth>a.clientWidth+1)sx=true;
   if(hid)break;const D=Math.max(sx?0:q.left-box.left,sy?0:q.top-box.top,sx?0:box.right-q.right,sy?0:box.bottom-q.bottom),clip=/hidden|clip/.test(ox+oy);
   if(D>2&&clip&&!pic){say('CẮT',e,Math.round(D)+'px bởi '+nm(a));break}
   if(D>2&&!clip&&a.matches('.panel,.inset,.btn,.win,.modal,.sheet,.shop-mat,.win-f,.modal-h,.pod-c')&&!e.matches('.sk-key,.fxc,.sk-dmg,.ic-set')&&!e.closest('.sk-fx,.pod-m,.tab-n,.sk-key,.nav-k,.sk-dmg')){say('RỜI KHUNG',e,Math.round(D)+'px khỏi '+nm(a));break}
   if(a===root)break}
  if(hid)continue;if(!sy&&(box.bottom>VH+2||box.top<-2)||!sx&&(box.right>VW+2||box.left<-2)){const sc=document.scrollingElement;if(!(sc.scrollHeight>VH+1&&getComputedStyle(sc).overflowY!=='hidden'))say('NGOÀI MÀN',e,Math.round(Math.max(box.bottom-VH,box.right-VW,-box.top,-box.left))+'px')}
  if(txt&&!hid){const s=getComputedStyle(e);if(/hidden|clip/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+1&&!e.title)say('CHỮ CỤT',e,(e.scrollWidth-e.clientWidth)+'px');if(!hid&&box.top<VH&&box.bottom>0)T.push([e,r])}
  if(btn&&!hid&&!e.disabled){const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;if(x>0&&y>0&&x<VW&&y<VH){const t=document.elementFromPoint(x,y);if(t&&!stick(t)&&!(e===t||e.contains(t)||t.contains(e)))say('BỊ CHE',e,'bởi '+nm(t))}}}
 for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const[a,p]=T[i],[b,q]=T[j];if(a.contains(b)||b.contains(a))continue;let w=0,h=0;if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>3&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>4)for(const c of a.__q)for(const d of b.__q){const x=Math.min(c.right,d.right)-Math.max(c.left,d.left),y=Math.min(c.bottom,d.bottom)-Math.max(c.top,d.top);if(x>3&&y>7){w=x;h=y}}if(w&&!stick(a)&&!stick(b)){const top=document.elementFromPoint(Math.max(p.left,q.left)+w/2,Math.max(p.top,q.top)+h/2);if(top&&(a.contains(top)||b.contains(top)||top.contains(a)&&top.contains(b)))say('CHỮ ĐÈ',a,Math.round(w)+'x'+Math.round(h)+' lên '+nm(b)+' “'+b.textContent.trim().slice(0,14)+'”')}}
 for(const c of root.querySelectorAll('canvas.px-draw')){const p=c.parentElement,r=c.getBoundingClientRect(),q=p.getBoundingClientRect();if(!r.width||!q.width||!seen(c))continue;const D=Math.max(q.left-r.left,q.top-r.top,r.right-q.right-6,r.bottom-q.bottom-6);if(D>4&&getComputedStyle(c).position==='absolute'&&c.offsetParent!==p)say('HÌNH LẠC',c,Math.round(D)+'px ngoài '+nm(p))}
 const free=e=>{for(let a=e;a&&a!==root;a=a.parentElement)if(/absolute|fixed|sticky/.test(getComputedStyle(a).position))return true;return false},B=[...root.querySelectorAll('.btn,.icell,.psl,.inset,.panel,select')].filter(e=>e.offsetWidth&&seen(e)&&!e.closest('.arena2')&&!free(e)).map(e=>{const r=e.getBoundingClientRect(),q={left:r.left,top:r.top,right:r.right,bottom:r.bottom};for(let a=e.parentElement;a&&a!==root.parentElement;a=a.parentElement){const s=getComputedStyle(a);if(/auto|scroll|hidden|clip/.test(s.overflowY)){const c=a.getBoundingClientRect();q.top=Math.max(q.top,c.top);q.bottom=Math.min(q.bottom,c.bottom)}}return[e,q]}).filter(([,r])=>r.bottom>r.top&&r.bottom>0&&r.top<VH);
 for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const[a,p]=B[i],[b,q]=B[j];if(a.contains(b)||b.contains(a))continue;const w=Math.min(p.right,q.right)-Math.max(p.left,q.left),h=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);if(w>4&&h>4){const x=Math.max(p.left,q.left)+w/2,y=Math.max(p.top,q.top)+h/2,t=document.elementFromPoint(x,y);if(t&&!stick(t)&&(a.contains(t)||b.contains(t)))say('KHUNG ĐÈ',a,Math.round(w)+'x'+Math.round(h)+' lên '+nm(b))}}
 return[...out].map(([k,v])=>k+': '+v)}"""
RICH = """p=>{const S=Object.keys(SET_MAP);p.inventory=Array.from({length:60},(_,i)=>{const e=makeEquip(30,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:['rare','epic','legend','mythic'][i%4],setId:S[i%S.length]});e.id='g'+i;return e});
 p.equips=EQUIP_SLOTS.map((x,i)=>{const e=makeEquip(30,'endless',{slot:x.id,rarity:'mythic',setId:i<4?'warlord':'aegis'});e.level=15;e.id='w'+i;return e});p.essence=12900;p.heroName='Nguyễn Phúc Thiên Ân';return p}"""
found = {}
def look(P, where, shot=None):
    for x in P.evaluate(GEO):
        k = x.split(': ')[0]; key = (where[0].split()[0] if ' >' not in where[0] else where[0], k)
        if key not in found: print(f"NEW [{where[0]}] {where[1]}: {x}", flush=True)
        found.setdefault(key, [x, []])[1].append(where[1])
def start(pw, w, h, d, lang, state):
    ph = min(w, h) < 501; tab = max(w, h) <= 1180 and not ph
    g = Game(pw, HTML, "fit", lang="en", viewport={"width": w, "height": h}); P = g.page
    if ph or tab or d != 1:
        P.close(); g.ctx.close(); g.ctx = g.browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=d, has_touch=ph or tab, is_mobile=ph)
        g.ctx.add_init_script("try{if(!localStorage.getItem('homa_lang'))localStorage.setItem('homa_lang','en');localStorage.setItem('homa_s2','1');if(!localStorage.getItem('homa_tel'))localStorage.setItem('homa_tel',JSON.stringify({id:'testquiet0000000',seq:0,out:[],chars:{},nChar:0,l1:'yes',l2:'yes',v1:'9',v2:'9'}))}catch(e){}")
        g.ctx.route("**/*", g._route); g.page = P = g.ctx.new_page(); P.on("pageerror", lambda e: g.errors.append(str(e))); P.set_default_timeout(15000)
    M = json.loads(json.dumps(T.BOARD_MOCK))
    if M.get("top"):
        a = M["top"][0]; M["top"] = [{**a, "hid": f"h{i}", "name": n, "code": str(1000 + i), "elem": e, "cl": 100 - i * 9, "sea": int(4.2e9 / (i + 1)), "best": 120 - i * 7} for i, (n, e) in enumerate(zip(("Nguyễn Hoàng Bảo Trân", "Lê Thử", "Phạm Khánh Linh", "Trần Đại Nghĩa", "Võ An", "Hồ Minh Nam", "Đặng Quốc Thiên Phước", "Bùi Lan"), ("fire", "water", "wood", "metal", "earth") * 2))]
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(M)))
    g.open()
    if state == "full": P.evaluate(SEED); k, p = T.save_key(g); P.evaluate("([k,v])=>localStorage.setItem(k,JSON.stringify(eval('('+v[0]+')')(v[1])))", [k, [RICH, p]])
    else: g.create_char()
    P.evaluate("l=>localStorage.setItem('homa_lang',l)", lang); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(1000); P.evaluate(CLOSE); return g
def tab(P, k):
    P.keyboard.press(k); P.wait_for_timeout(520)
def run(only, sizes, langs, states):
    with sync_playwright() as pw:
        for w, h, d in sizes:
            for lang in langs:
                for state in states:
                    g = start(pw, w, h, d, lang, state); P = g.page; at = f"{w}x{h} {lang} {state}"
                    for k in "qwertu":
                        tab(P, k)
                        if "tabs" in only:
                            look(P, (k, at))
                            for sel in {"w": (".hero-left summary,.hero-left .sect-h", ".icell"), "e": (".cs-art", ".ma-s"), "r": (".fr-n,.fac-node,.fc-n",), "t": (".shop-rar", ".shop-set"), "u": (".hb-row", ".pod-c")}.get(k, ()):
                                n = P.locator(sel).count()
                                for i in ({n // 2, n - 1} if n else ()):
                                    try: P.evaluate("([s,i])=>document.querySelectorAll(s)[i]?.click()", [sel, i]); P.wait_for_timeout(260); look(P, (k + " chọn " + sel.split(",")[0], at)); P.evaluate(CLOSE)
                                    except Exception as x: print("  !", k, sel, str(x)[:80])
                                tab(P, k)
                        if "windows" in only: windows(g, P, k, at)
                    if "scenes" in only and state == "full": scenes(g, P, at, w > 900); newcomer(pw, w, h, d, lang, at)
                    er = [e for e in g.errors if "net::" not in e and "FAILED" not in e]
                    if er: found.setdefault(("lỗi", er[0][:160]), [er[0][:160], []])[1].append(at)
                    print("·", at, len(found), flush=True); g.close()
def scenes(g, P, at, wide):
    """what lies deeper: pages inside a tab, the upgrade window, the Encyclopedia, a battle in each of its states, the series, the first minutes of a new hero"""
    def go(name, js=None, wait=350):
        try:
            if js: P.evaluate(js)
            P.wait_for_timeout(wait); look(P, (name, at))
        except Exception as x: print("  !", at, name, str(x).split("\n")[0][:110], flush=True)
    click = lambda t, sel="button": "()=>{const b=[...document.querySelectorAll('%s')].filter(x=>x.offsetWidth&&/%s/i.test(x.textContent+(x.getAttribute('aria-label')||''))).pop();if(!b)throw Error('no %s');b.click()}" % (sel, t, t)
    P.evaluate("""()=>{const k=Object.keys(localStorage).find(k=>/save/i.test(k)&&/charId/.test(localStorage[k]))}""")
    tab(P, "w"); go("w > món", "()=>{const a=[...document.querySelectorAll('.hero-right .icell')];a[5]&&a[5].click()}"); go("w > nâng cấp", click("Upgrade|Nâng cấp", ".bag-det button")); P.evaluate(CLOSE)
    tab(P, "w"); go("w > vật phẩm", click("Items|Vật phẩm", ".hero-right button"))
    if P.locator(".gh-seg button:visible").count(): go("w > chỉ số", click("Stats|Chỉ số", ".gh-seg button"))
    for n, t in (("thứ tự auto", "Auto order|Thứ tự"), ("dung hợp", "^Fusion|^Dung hợp")): tab(P, "q"); tab(P, "e"); go("e > " + n, click(t, ".ma-top button"))
    P.keyboard.press("y"); P.wait_for_timeout(500); go("y > Bách khoa")
    n = P.locator(".cx-cat:visible,.enc-l button:visible,.cx-nav button:visible").count()
    for i in range(n): go(f"y > chương {i + 1}", "i=>[...document.querySelectorAll('.cx-cat,.enc-l button,.cx-nav button')].filter(x=>x.offsetWidth)[%d]?.click()" % i, 200)
    P.evaluate(CLOSE); tab(P, "q")
    P.evaluate("()=>[...document.querySelectorAll('.hub-home button')].find(b=>/Choose a stage|Chọn ải/.test(b.textContent))?.click()"); P.wait_for_timeout(350)
    if P.locator(".win").count():   # v1.1.7h: the series of repeats; its backdrop once lay over the whole bar
        P.locator(".win .btn--primary").last.click(); P.wait_for_timeout(1000); go("lặp ải")
        T.set_run(g, "if(r.farm){r.farm.done=r.farm.n;r.phase='farm_done'}return r"); go("lặp ải > xong", None, 600); P.keyboard.press("w"); P.wait_for_timeout(400)
        T.set_run(g, "return r") if False else None
        if P.locator(".ovl .win").count(): P.reload(); P.wait_for_timeout(1500); T.drop_battle(P)
        tab(P, "q")
    if not P.locator(".hub-cta").count(): return
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1300); T.begun(g); go("trận")
    T.set_run(g, "return{...r,autoMode:false,pfx:{...r.pfx,burnTurns:9,burnDmg:1,atkUp:9,spdDown:5,poisonStacks:3,poisonDur:9,healBlock:5,regenTurns:5,regenPct:3},enemies:r.enemies.map(e=>({...e,hp:9e8,maxHp:9e8,atk:1,defBreakTurns:9,spdDown:9,burnTurns:9,dotTurns:9,dotDmg:1,poisonStacks:2,poisonDur:9,atkUp:9,defBuff:9}))}"); go("trận > đầy hiệu ứng", None, 700)
    for k in "wertu": P.keyboard.press(k); go("giữa trận > " + k, None, 500)
    P.keyboard.press("q"); P.wait_for_timeout(500); T.set_run(g, "r.enemies.forEach(e=>e.hp=0);r.phase='loot_ready';return r"); go("trận > hết đợt", None, 900)
    T.set_run(g, "r.hp=0;r.phase='defeat';return r"); go("trận > thua", None, 900)
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900); P.evaluate(CLOSE); T.drop_battle(P)
def newcomer(pw, w, h, d, lang, at):
    """a browser that has never seen the game: language, agreement, Story opening, the hero's faction and name"""
    g = Game(pw, HTML, "fit", lang=None, viewport={"width": w, "height": h}, tel_ask=True); P = g.page; g.open(); P.wait_for_timeout(900); look(P, ("mới > ngôn ngữ", at))
    P.evaluate("l=>localStorage.setItem('homa_lang',l)", lang); P.reload(); P.wait_for_timeout(1500)
    for i in range(9):
        look(P, (f"mới > bước {i + 1}", at))
        ok = P.evaluate("""()=>{const v=x=>x.offsetWidth&&!x.disabled;document.querySelectorAll('.win input[type=checkbox]:not(:checked)').forEach(c=>c.click());const f=[...document.querySelectorAll('.cs-el')].filter(v);if(f.length&&!document.querySelector('.cs-el.sel')){f[0].click();return 'phe'}
          const b=[...document.querySelectorAll('.btn--primary')].filter(v).pop()||[...document.querySelectorAll('.win-f .btn')].filter(v).pop();if(!b)return null;b.click();return b.textContent}"""); P.wait_for_timeout(700)
        if ok is None or P.locator(".hub-nav:visible").count(): break
    g.close()
def windows(g, P, k, at):
    done = set()
    def find(it):
        m = [x for x in P.evaluate(LIST) if x[1:] == it[1:]]; return m[0][0] if m else None
    for it in [x for x in P.evaluate(LIST) if not SKIP.search(x[2]) and "hub-tab" not in x[1]]:
        if P.locator(".arena2").count(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(700)
        tab_ = P.keyboard.press(k); P.wait_for_timeout(60); n = find(it)
        if n is None: continue
        P.evaluate(ACT, [n, 2]); P.wait_for_timeout(280)
        if P.evaluate(WINS):
            t = P.evaluate("()=>[...document.querySelectorAll('.win .modal-t,.sheet h2,.sheet b')].filter(x=>x.offsetWidth).pop()?.textContent||'?'")[:26]
            if t not in done: done.add(t); look(P, (f"{k} > {t}", at))
        P.evaluate(CLOSE)
    print(f"  {at} {k}: {len(done)} windows: {' · '.join(sorted(done))}", flush=True)
if __name__ == "__main__":
    A = sys.argv[1:]; S = [tuple(map(int, a.split("x"))) for a in A if re.fullmatch(r"\d+x\d+", a)]
    sizes = [s for s in SIZES if s[:2] in S] + [(w, h, 1) for w, h in S if (w, h) not in [x[:2] for x in SIZES]] if S else SIZES
    run([a for a in A if a in ("tabs", "windows", "scenes")] or ["tabs", "windows", "scenes"], sizes, [a for a in A if a in ("vi", "en")] or ["vi", "en"], [a for a in A if a in ("new", "full")] or ["full", "new"])
    for (w, k), (x, L) in sorted(found.items()): print(f"[{w}] {x}   ({len(L)}: {', '.join(sorted(set(a.split()[0] for a in L)))})")
    print("ALL PASS" if not found else f"{len(found)} FOUND"); sys.exit(1 if found else 0)
