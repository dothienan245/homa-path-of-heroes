"""v1.1.6c: everyone sees the same board, and a checked battle with the season boss always puts the name on it. Real screens, real Worker (two copies of it over one database, as on Cloudflare).

  cd tests/server && python3 board.py [folder for pictures]
"""
import os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
# the board turns every five minutes; here every minute, so its turns can be watched
if __file__.endswith("board.py"):
    _w = open(os.path.join(HERE, "..", "..", "server", "worker.js"), encoding="utf-8").read(); assert "MINUTE = 5 * 60e3" in _w
    os.environ["WORKER"] = os.path.join(tempfile.mkdtemp(), "w.js"); open(os.environ["WORKER"], "w", encoding="utf-8").write(_w.replace("MINUTE = 5 * 60e3", "MINUTE = 60e3"))
SLOT = 60000 if __file__.endswith("board.py") else 300000
src = open(os.path.join(HERE, "devices.py"), encoding="utf-8").read()
exec(src.split("try:\n    with sync_playwright")[0])
def quick(x): n = len(x.html); x.html = x.html.replace(b"MIN = 5 * 60e3", b"MIN = 60e3"); assert len(x.html) == n - 4, "the page has another word for five minutes"
put = lambda q: call("/__sql", q, "POST")
def board(copy=1): return json.loads(call(f"/b/board?by=sea&copy={copy}")[1])
tick = lambda: call("/__tick", str(SLOT), "POST")
def on(h): tick(); return [(x["hid"], x["sea"]) for c in (1, 2) for x in board(c)["top"] if x["hid"] == h]
def row(h): return (sql(f"SELECT status, why, sea, best, card FROM heroes WHERE hid = '{h}'") or [None])[0]
# a whole battle as the game fights it; the clock of the battle is moved back, for nobody plays forty skills in a blink
START = """async()=>{const p=loadFromLS();p.charId=p.charId||window.__p.charId;const j=await BOARD.boss(p);window.__j=j;return [j.ok||0,j.error||null]}"""
END = """async()=>{const p=loadFromLS(),j=window.__j;let s=newSeason(p,{sid:j.sid,seed:j.seed}),g=0;while(s.phase==='combat'&&g++<400)s=executeSkill(s,autoChoose(s).mi);s.sea.cid=p.charId;
  const r=await BOARD.strike(s.sea,s.seaResult.dmg);return{...r,dmg:s.seaResult.dmg}}"""
def fight(P):
    a = P.evaluate(START)
    if not a[0]: return {"ok": 0, "error": a[1]}
    put("UPDATE bossruns SET t = t - 120000 WHERE st = 0"); return P.evaluate(END)
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"b{i}", viewport={"width": 1440, "height": 900}) for i in range(3)]
        for x in g: quick(x)
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b, c = [x.page for x in g]
        A, B, C = a.evaluate(MAKE, ["flame", "fire", 24])[0], b.evaluate(MAKE, ["flame", "water", 23])[0], c.evaluate(MAKE, ["flame", "wood", 22])[0]
        # two copies of the Worker have both shown the board; a battle reaches only one of them
        board(1); board(2); r = fight(a); check("a battle is recorded", r.get("ok") == 1 and r.get("rank") == 1, r)
        check("both copies of the Worker show it at once", len(on(A)) == 2, on(A)); x, y = board(1), board(2); check("and the same list", x["top"] == y["top"] and x["t"] == y["t"])
        # something changes in the middle of a minute: whoever asks, and whichever copy answers, the time on the board stays true to what it shows
        tick(); x = board(1); put(f"UPDATE heroes SET best = 77 WHERE hid = '{A}'"); y, z = board(2), board(1); check("the same time always means the same content", x["t"] == y["t"] == z["t"] and x["top"] == y["top"] == z["top"])
        tick(); x, y = board(2), board(1); check("the next minute shows the change to both", x["top"] == y["top"] and x["top"][0]["best"] == 77 and len(sql("SELECT m FROM boards")) <= 6); put(f"UPDATE heroes SET best = 24 WHERE hid = '{A}'")
        put("CREATE TRIGGER stop BEFORE INSERT ON boards BEGIN SELECT RAISE(ABORT, 'limit'); END"); tick(); x, y = board(1), board(2); check("the board still answers when nothing can be written", x["top"] == y["top"] and len(x["top"]) == 1); put("DROP TRIGGER stop"); tick()
        # heroes that had no entry when they fought
        put(f"DELETE FROM heroes WHERE hid = '{B}'"); put(f"DELETE FROM heads WHERE hid = '{B}'"); b.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);s.pub={};localStorage.homa_board=JSON.stringify(s)}"); fresh(b)
        r = fight(b); check("a hero with no entry and no logged clear (agreed to share after stage 20)", r.get("ok") == 1 and len(on(B)) == 2 and r["rank"] in (1, 2), (r, row(B)))
        check("its best stage is not taken on trust", (row(B) or {}).get("best") == 0 and (row(B) or {}).get("why") == "no clears", row(B)); check("the game knows about its entry", b.evaluate("()=>BOARD.published(loadFromLS().charId)?.status") == "ok")
        put(f"UPDATE heroes SET pub = 0 WHERE hid = '{B}'"); j = b.evaluate("()=>BOARD.publish(loadFromLS())"); check("and it can be brought up to date like every other", j.get("ok") == 1 and j.get("why") == "no clears", j)
        put(f"UPDATE heroes SET status = 'wait', nxt = NULL WHERE hid = '{C}'"); r = fight(c); check("a hero whose entry was waiting for a clear", r.get("ok") == 1 and len(on(C)) == 2 and row(C)["best"] == 22, (r, row(C)))
        put(f"UPDATE heroes SET status = 'removed', why = 'replaced', sea = 0 WHERE hid = '{C}'"); r = fight(c); check("a hero that had made room for another one of the same browser", r.get("ok") == 1 and len(on(C)) == 2, r)
        put("UPDATE meter SET l2 = 0"); r = fight(a); check("a browser whose agreement the server has lost", r.get("ok") == 1, r)
        put(f"UPDATE heroes SET sea = NULL WHERE hid = '{A}'"); r = fight(a); check("a damage column that was never filled", r.get("ok") == 1 and len(on(A)) == 2, r)
        put(f"UPDATE heroes SET status = 'removed', why = 'edited', sea = 0 WHERE hid = '{C}'"); r = fight(c); check("one that was taken off by hand stays off", r.get("error") == "entry" and on(C) == [], r)
        put(f"UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '{C}'"); c.evaluate("()=>BOARD.cloud(loadFromLS(),true)"); n = len(sql(f"SELECT 1 x FROM saves WHERE hid = '{C}'")); put(f"UPDATE saves SET pid = 'someoneelse00' WHERE hid = '{C}'"); r = fight(c)
        check("a hero kept by another browser is still refused", n == 1 and r.get("error") == "owner", (n, r))
        # the open board follows the clock
        fresh(a); a.keyboard.press("u"); a.wait_for_selector(".hb-row"); a.wait_for_timeout(600); n = a.locator(".hb-row").count(); put(f"UPDATE heroes SET sea = 99999999 WHERE hid = '{B}'")
        a.wait_for_function("()=>/100\\.?0?M|99,?999|99\\.9|100M/.test(document.querySelector('.hb-row').textContent)||document.querySelector('.hb-row').textContent.includes('99999999')", timeout=66000); check("an open board follows within the minute, without a click", True)
        pic(a, "board")
        # five devices side by side: other sizes, languages, time zones and clocks that are wrong. What they show is read from the screen itself, again and again while the numbers change
        put(f"UPDATE heroes SET sea = 40000 WHERE hid = '{B}'"); put(f"UPDATE saves SET pid = (SELECT pid FROM heroes WHERE hid = '{C}') WHERE hid = '{C}'")
        DEV = [("pc", 1440, 900, 0, "Asia/Ho_Chi_Minh", "vi"), ("tablet", 1024, 768, 47, "Asia/Ho_Chi_Minh", "en"), ("phone", 844, 390, -170, "Asia/Ho_Chi_Minh", "vi"), ("small phone", 667, 375, 25, "Europe/Paris", "vi"), ("clock an hour off", 1280, 720, 3600, "America/New_York", "en")]
        ROWS = """()=>({t:(document.querySelector('.hb-cap .c-2')||{}).textContent,rows:[...document.querySelectorAll('.hb-list .hb-row')].map(r=>{const v=q=>{const e=r.querySelector(q);return e&&e.getClientRects().length?e.innerText.replace(/\\s+/g,' ').trim():null},n=[...r.querySelectorAll('.hb-num')].map(e=>e.getClientRects().length?e.innerText.trim():null);
          return[v('.hb-rank'),v('.hb-who b'),...n,!!r.querySelector('.hb-unv'),[...r.querySelectorAll('.hb-setc')].map(e=>e.innerText.trim()).join(),r.querySelector('.rar-tag')?.className].join('|')}),wide:document.documentElement.scrollWidth-innerWidth})"""
        dev = []
        for n, w, h, off, tz, lang in DEV:
            x = Game(pw, os.path.join(ROOT, "index.html"), n, lang=lang, viewport={"width": w, "height": h}); quick(x); x.ctx.close(); x.ctx = x.browser.new_context(viewport={"width": w, "height": h}, timezone_id=tz)
            x.ctx.add_init_script(f"{{const r=Date.now;Date.now=()=>r()+{off}*1000;localStorage.homa_lang=localStorage.homa_lang||'en';if(!localStorage.homa_tel)localStorage.homa_tel=JSON.stringify({{id:'boarddevice'+Math.random().toString(36).slice(2,8)+'aa',seq:0,out:[],chars:{{}},nChar:0,l1:'yes',l2:'yes',v1:'9',v2:'9'}})}}"); x.page = x.ctx.new_page(); x.ctx.route("**/*", x._route); wire(x); x.open(); x.create_char(); x.page.evaluate(f"()=>applyLang('{lang}')"); x.page.keyboard.press("u"); x.page.wait_for_timeout(900); q = x.page.locator(".tel-ask .btn").first; q.count() and q.click(); dev.append(x)
        def shown(): return [x.page.evaluate(ROWS) for x in dev]
        def same(s): return len({json.dumps(d["rows"]) for d in s}) == 1 and len(s[0]["rows"]) >= 2
        def mark(extra): d = json.loads(call("/b/board")[1]); dev[0].page.wait_for_timeout(max(0, d["t"] + 60e3 - d["now"]) + extra * 1000)
        import time; a.wait_for_timeout(1500); s = shown(); check("five devices show the same board", same(s), s); check("every column on every device", all("None" not in r and "null" not in r and r.count("|") == 8 and "||" not in r.replace("||", "|", 0)[:40] for d in s for r in d["rows"]), s[2]); check("the time is a time", all(__import__("re").search(r"\d\d:\d\d$", d["t"] or "") for d in s), [d["t"] for d in s]); check("nothing sticks out", all(d["wide"] <= 0 for d in s), [d["wide"] for d in s])
        for i, x in enumerate(dev): 
            if OUT: x.page.screenshot(path=f"{OUT}/dev{i}.png")
        odd = []
        for k in range(2):   # over two turns of the minute, a change each time; looked at in the middle and shortly after the turn
            put(f"UPDATE heroes SET sea = {50000 + 1000 * k}, best = {30 + k} WHERE hid = '{B if k else A}'"); dev[0].page.wait_for_timeout(3000); s = shown(); same(s) or odd.append(("before", k, s)); mark(6); s = shown(); (same(s) and any(str(30 + k) in r for r in s[0]["rows"])) or odd.append(("after", k, s))
        check("and go on showing the same while it changes", not odd, odd[:1])
        call("/__down", "1", "POST"); mark(6); s = shown(); check("cut off from the server they keep the list and say so", same(s) and all("·" in d["t"] for d in s), [d["t"] for d in s]); call("/__down", "0", "POST")
        for x in dev: x.browser.close()
        # v1.1.6h: without the agreement the game does not open; the hero waits where it is
        was = b.evaluate("()=>localStorage.homa_save"); b.evaluate("()=>TEL.consent(2,false,{best:24})"); b.wait_for_timeout(800); fresh(b); check("without shared data the game asks first and shows nothing else", b.locator(".pact").count() == 1 and not b.locator(".hub").count()); pic(b, "ask")
        b.locator(".pact .btn", has_text="Do not agree").click(); b.wait_for_timeout(300); check("a no says that the hero is still there", "still in this browser" in b.locator("[role=alertdialog]").inner_text()); pic(b, "no")
        b.locator(".btn", has_text="Read again and agree").click(); b.locator(".pact .btn--primary").click(); b.wait_for_timeout(1200); check("a yes opens the main menu with the same hero", b.locator(".hub-home").count() == 1 and b.evaluate("()=>loadFromLS().charId") == json.loads(was)["charId"])
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "429", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
