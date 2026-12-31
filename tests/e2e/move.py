"""The move from GitHub Pages to Cloudflare (v1.1.4): both addresses are played here with the same page.

  cd tests/e2e && python3 move.py [folder for pictures]
"""
import json, os, sys
from playwright.sync_api import sync_playwright
from harness import CDN
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); OUT = sys.argv[1] if len(sys.argv) > 1 else None
OLD = "https://dothienan245.github.io/homa-path-of-heroes/"; NEW = "https://con-duong-anh-hung.do-thienan-contact.workers.dev/"
HTML = open(os.path.join(ROOT, "index.html"), "rb").read(); ok = True
def check(name, cond, info=""):
    global ok; ok = ok and bool(cond); print(("PASS " if cond else "FAIL ") + name, info if not cond else "")
def ctx(b, up=True, lang="vi-VN"):
    c = b.new_context(viewport={"width": 1280, "height": 800}, locale=lang); c.live = up; c.err = []
    def h(r):
        u = r.request.url.split("#")[0]
        for n, p in CDN.items():
            if u.endswith(n): return r.fulfill(status=200, content_type="application/javascript", body=open(p, "rb").read(), headers={"access-control-allow-origin": "*"})
        for base in (OLD, NEW):
            if u.startswith(base):
                f = u[len(base):].split("?")[0]
                if base == NEW and not c.live: return r.fulfill(status=404, content_type="text/html", body="There is nothing here yet")
                if f == "here.json": return r.fulfill(status=200, content_type="application/json", body='{"game":"path-of-heroes"}', headers={"access-control-allow-origin": OLD.split("/homa")[0]})
                if f in ("", "index.html"): return r.fulfill(status=200, content_type="text/html; charset=utf-8", body=HTML)
                p = os.path.join(ROOT, f); return r.fulfill(status=200, body=open(p, "rb").read()) if os.path.isfile(p) else r.fulfill(status=404, body="")
        if "fonts.googleapis" in u: return r.fulfill(status=200, content_type="text/css", body="")
        return r.abort()
    c.route("**/*", h); p = c.new_page(); p.on("pageerror", lambda e: c.err.append(str(e))); return c, p
ready = lambda p: (p.wait_for_function("window.homaLoaded===true&&!document.getElementById('move-veil')", timeout=60000), p.wait_for_timeout(600))
LS = "()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))"
MAKE = "best=>{const p=newPlayer('wood');p.cl=33;p.storyCleared=true;p.achievements={...p.achievements,endlessBest:best};saveToLS(p);localStorage.setItem('homa_theme','kim-da');localStorage.setItem('homa_lang','vi');const t=JSON.parse(localStorage.getItem('homa_tel'));localStorage.setItem('homa_tel',JSON.stringify({...t,l1:'yes',l2:'yes',v1:'9',v2:'9'}));Storage.prototype.setItem=()=>{};return p.heroName}"   # v1.1.6h: the player has agreed; without that the game shows the form alone
with sync_playwright() as pw:
    for kind in ("chromium", "firefox", "webkit"):
        try: b = getattr(pw, kind).launch(headless=not (kind == "webkit" and os.environ.get("WEBKIT_WINDOW")))   # WEBKIT_WINDOW=1 with xvfb-run where the headless engine will not start
       
        except Exception: print("----", kind, "is not installed here"); continue
        print("====", kind)
        # the new address does not exist yet: the old page goes on by itself
        c, p = ctx(b, up=False); p.goto(OLD); ready(p); check("without the new address the old page is played as before", p.url.startswith(OLD) and p.locator("#root").inner_text() != "", p.url)
        name = p.evaluate(MAKE, 27); p.goto(OLD); ready(p); a = p.evaluate(LS); check("the hero is there on the old page", name in p.locator("body").inner_text())
        # it exists now: one visit of the old page moves everything
        c.live = True; p.goto(OLD); p.wait_for_url(NEW + "**"); p.wait_for_function("window.homaLoaded===true&&!!localStorage.getItem('homa_save')&&!document.getElementById('move-veil')"); p.wait_for_timeout(900)
        n = p.evaluate(LS); t = p.locator("body").inner_text(); check("the hero, its record and the settings are on the new page", name in t and json.loads(n["homa_save"])["charId"] == json.loads(a["homa_save"])["charId"] and n["homa_theme"] == "kim-da" and json.loads(n["homa_tel"])["id"] == json.loads(a["homa_tel"])["id"], (p.url, list(n)))
        check("the address is clean and the player is told once", p.url == NEW and "địa chỉ mới" in t, (p.url, t[-200:]))
        if OUT: p.screenshot(path=os.path.join(OUT, f"{kind}_moved.png"))
        # playing on the new page, then an old bookmark: the newer hero stays
        p.evaluate("()=>{const p=JSON.parse(localStorage.getItem('homa_save'));p.cl=44;localStorage.setItem('homa_save',JSON.stringify(p))}"); p.goto(OLD); p.wait_for_url(NEW + "**"); ready(p)
        check("an old bookmark does not overwrite the hero on the new page", json.loads(p.evaluate(LS)["homa_save"])["cl"] == 44 and p.url == NEW)
        c.live = False; p.goto(OLD); ready(p); check("the old page still has its own copy", json.loads(p.evaluate(LS)["homa_save"])["cl"] == 33); check("no page errors", not c.err, c.err); c.close()
        # a hero from before 1.1.4: it is deleted on both pages, the settings come along, and the new start is told on the new page
        c, p = ctx(b, up=False); p.goto(OLD); ready(p)
        p.evaluate("""()=>{const p=newPlayer('fire');p.cl=70;p.achievements={...p.achievements,endlessBest:52};p.inventory=Array.from({length:500},(_,i)=>makeEquip(40,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:'legend'}));delete p.era;delete p.memento;const s=JSON.stringify(p);localStorage.setItem('homa_save',s);localStorage.setItem('homa_save:backup',s);localStorage.setItem('homa_lang','vi');const t=JSON.parse(localStorage.getItem('homa_tel'));localStorage.setItem('homa_tel',JSON.stringify({...t,l1:'yes',l2:'yes',v1:'9',v2:'9'}));window.n=s.length}"""); size = p.evaluate("n")
        c.live = True; p.goto(OLD); p.wait_for_url(NEW + "**"); p.wait_for_selector(".era-m", timeout=20000); p.wait_for_timeout(1200); t = p.locator(".era-m").inner_text(); n = p.evaluate(LS)
        check(f"an old save of {size // 1024} KB does not arrive; the new start is told, the settings are there", "đã được xóa" in t and not [k for k in n if k.startswith("homa_save") or k == "homa_memento"] and "homa_tel" in n and n.get("homa_era_note") == "1", (t, list(n)))
        if OUT: p.screenshot(path=os.path.join(OUT, f"{kind}_new_start.png"))
        p.locator(".era-m .btn--primary").click(); p.goto(OLD); p.wait_for_url(NEW + "**"); ready(p); check("it is told once, also after another visit of the old page", p.locator(".era-m").count() == 0)
        c.live = False; p.goto(OLD); ready(p); n = p.evaluate(LS); check("nothing of the old hero is left on the old page", not [k for k in n if k.startswith("homa_save") or k == "homa_memento"], list(n)); c.close()
        # a link made by somebody else, and a new player
        c, p = ctx(b); said = []; p.on("dialog", lambda d: (said.append(d.message), d.dismiss())); p.goto(NEW + "#from-github=p" + "eyJob21hX3NhdmUiOiJ7fSJ9"); ready(p)
        check("a link from elsewhere asks first and changes nothing without a yes", len(said) == 1 and "homa_save" not in p.evaluate(LS) and p.url == NEW, (said, p.url)); c.close()
        c, p = ctx(b); p.goto(OLD); p.wait_for_url(NEW + "**"); ready(p); check("a new player comes to the new page with nothing", p.url == NEW and "homa_save" not in p.evaluate(LS), p.url); c.close(); b.close()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
