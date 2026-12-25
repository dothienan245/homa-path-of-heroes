"""v1.1.6c: one hero, two devices: the code brings the newest progress, clears go on counting, and both devices know where the hero is. Real screens, real Worker, local database.

  cd tests/server && python3 devices.py [folder for pictures]
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "restore.py"), encoding="utf-8").read()
# gear upgraded as the game does it: the server looks at every roll of an imported hero
exec(src.split("ok = True\n")[0].replace("e.level=12;return e", "for(const L of [3,6,9,12]){const x=e.allSubStats[0];e.allSubStats[0]={...x,val:x.val+STAT_INCREASE[x.key][0],rolls:(x.rolls||0)+1}}e.level=12;return e")); assert "rolls:" in MAKE; ok = True; OUT = sys.argv[1] if len(sys.argv) > 1 else None
def check(name, cond, info=""):
    global ok; ok = ok and bool(cond); print(("PASS " if cond else "FAIL ") + name, info if not cond else "", flush=True)
sql = lambda q: json.loads(call("/__all", q, "POST")[1])
def age(ms=20000): call("/__sql", f"UPDATE saves SET t = t - {ms}", "POST")
def tel(i): return f"()=>localStorage.setItem('homa_tel',JSON.stringify({{id:'testdevices{i}aaaa',seq:0,out:[],chars:{{}},nChar:0,later1:'1.1.3c',later2:'1.1.3c'}}))"
# n clears of the stages from..., 20 seconds apart, as the game logs them; the hero gains a level with each
CLEAR = """async([n,from])=>{const p=loadFromLS(),real=Date.now;let t=real()-n*20e3;Date.now=()=>t;for(let i=0;i<n;i++){t+=20e3;p.boardChain=BOARD.clear(p,from+i);p.cl++;p.achievements={...p.achievements,endlessBest:from+i}}
 Date.now=real;saveToLS(p);for(let i=0;i<4;i++){await BOARD.flush();await new Promise(r=>setTimeout(r,120))}return p.cl}"""
ST = "()=>{const p=loadFromLS();return p&&[p.cl,p.achievements.endlessBest]}"
def fresh(P): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(1500)
def hero(h): return (sql(f"SELECT best, status, why FROM heroes WHERE hid = '{h}'") or [None])[0]
def pic(P, n):
    if OUT:
        P.evaluate("()=>applyLang('vi')")
        for s, w, h in (("pc", 1440, 900), ("ph", 844, 390)): P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(350); P.screenshot(path=f"{OUT}/{n}_{s}.png")
        P.set_viewport_size({"width": 1440, "height": 900}); P.evaluate("()=>applyLang('en')"); P.wait_for_timeout(200)
def take(P, code, first):
    (P.locator("button", has_text="Restore a hero with a code") if first else P.locator(".hc-rc")).click(); P.wait_for_timeout(300); P.locator(".rcv-in").fill(code); P.locator(".rcv-m button", has_text="Find").click()
    P.wait_for_selector(".rcv-hit"); P.locator(".rcv-m button", has_text="Bring this hero back").click(); P.wait_for_timeout(1600)
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"d{i}", viewport={"width": 1440, "height": 900}) for i in range(2)]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b = g[0].page, g[1].page
        H = a.evaluate(MAKE, ["flame", "fire", 24])[0]; fresh(a); a.wait_for_timeout(1500); code = a.evaluate("()=>BOARD.rc(loadFromLS().charId)"); age()
        copy = lambda: json.loads(sql(f"SELECT data FROM saves WHERE hid = '{H}'")[0]["data"]); check("a copy is on the server", copy()["cl"] == 40)
        # the first device plays on inside the waiting time of the copy, then its player opens the window to read the code
        a.evaluate(CLEAR, [3, 25]); fresh(a); a.locator(".hc-rc").click(); a.wait_for_function("()=>/Everything is saved/.test(document.querySelector('.rcv-m').textContent)", timeout=20000)
        check("opening the window sends the newest progress", copy()["cl"] == 43, copy()["cl"]); pic(a, "code"); a.keyboard.press("Escape")
        # leaving the page sends it as well; at most once a minute
        a.evaluate(CLEAR, [1, 28]); fresh(a); a.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);for(const k in s.cl)s.cl[k].tryT=0;localStorage.homa_board=JSON.stringify(s)}"); age(); n0 = copy()["cl"]
        a.evaluate("()=>{const p=loadFromLS();p.cl++;p.essence=(p.essence||0)+77;saveToLS(p)}"); a.reload(); a.wait_for_function("window.homaLoaded===true"); a.wait_for_timeout(1800); check("opening the game sends what is new", copy()["cl"] == n0 + 1 or copy()["cl"] == 45, (n0, copy()["cl"]))
        r = a.evaluate("""async()=>{const p=loadFromLS();const s=Date.now;let off=0;Date.now=()=>s()+off;off=61e3;const o=window.fetch,u=[];window.fetch=(x,y)=>{u.push([String(x).split('.dev')[1],!!y.keepalive]);return o(x,y)};
          BOARD.leave({...p,essence:(p.essence||0)+1});BOARD.leave({...p,essence:(p.essence||0)+2});const now=u.length;await new Promise(r=>setTimeout(r,600));window.fetch=o;Date.now=s;return [now,u]}""")
        check("leaving the page sends it, once", sum(1 for x in r[1] if x[0] == "/b/save") == 1, r); a.wait_for_timeout(500); age()
        # the other device takes the hero
        fresh(a); a.wait_for_timeout(1200); before = a.evaluate(ST); age(); a.locator(".hc-rc").click(); a.wait_for_timeout(900); a.wait_for_function("()=>/Everything is saved/.test(document.querySelector('.rcv-m').textContent)", timeout=20000); a.keyboard.press("Escape")
        take(b, code, True); got = b.evaluate(ST); check("the other device gets the newest progress", got == before, (got, before))
        check("and is asked to share, or nothing would be saved from there", b.locator(".tel-ask").count() == 1); pic(b, "ask"); b.locator(".tel-ask .btn--primary").click(); b.wait_for_timeout(900)
        b.evaluate(CLEAR, [2, 29]); h = hero(H); check("its clears count at once", h["best"] == 30 and h["why"] is None and not sql(f"SELECT 1 x FROM clears WHERE hid = '{H}' AND brk = 1"), h)
        j = b.evaluate("()=>BOARD.publish(loadFromLS())"); check("and the entry is not marked", j.get("error") == "rate" or j.get("ok") == 1 and j.get("why") is None, j); fresh(b); age(); b.locator(".hc-rc").click(); b.wait_for_function("()=>/Everything is saved/.test(document.querySelector('.rcv-m').textContent)", timeout=20000); b.keyboard.press("Escape")
        # the first device is still open and plays on: it cannot spoil the chain any more, and it says so
        n = sql(f"SELECT COUNT(*) n FROM clears WHERE hid = '{H}'")[0]["n"]; a.evaluate(CLEAR, [1, 29]); a.wait_for_timeout(500)
        check("the first device no longer writes into the chain", sql(f"SELECT COUNT(*) n FROM clears WHERE hid = '{H}'")[0]["n"] == n); a.wait_for_timeout(700)
        w = a.locator(".mv-m"); check("it says where the hero is and shows both", w.count() == 1 and w.locator(".mv-r").count() == 2, w.count()); t = w.inner_text() if w.count() else ""; check("with level and best stage of each", "Endless best: 30" in t and "Endless best: 28" in t, t.replace("\n", " | ")); pic(a, "moved")
        a.locator(".mv-m button", has_text="Take the other one").click(); a.wait_for_timeout(1500); check("one press takes the newest one back", a.evaluate(ST) == b.evaluate(ST) and a.locator(".mv-m").count() == 0, (a.evaluate(ST), b.evaluate(ST)))
        a.evaluate(CLEAR, [1, 31]); check("and it counts here again", hero(H)["best"] == 31 and hero(H)["why"] is None, hero(H))
        # the second device opens the game later: it is told before anything is played, and may also keep its own state
        fresh(b); check("the other device is told when the game opens", b.locator(".mv-m").count() == 1); mine = b.evaluate(ST); b.wait_for_selector(".mv-r"); b.locator(".mv-m button", has_text="Keep the one here").click(); b.wait_for_timeout(1500)
        check("keeping the one here changes nothing here", b.evaluate(ST) == mine and b.locator(".mv-m").count() == 0, (mine, b.evaluate(ST))); b.evaluate("()=>saveToLS(loadFromLS())"); fresh(b); b.evaluate(CLEAR, [1, 32]); check("and its clears count", hero(H)["best"] == 32 and hero(H)["why"] is None, hero(H))
        fresh(a); check("the first one is told in turn", a.locator(".mv-m").count() == 1); a.keyboard.press("Escape"); a.wait_for_timeout(300); check("the window can be put off", a.locator(".mv-m").count() == 0)
        # an imported save: marked until the next clear that goes on from the server's last one
        call("/__sql", f"UPDATE heroes SET why = 'imported save', imp = 1, pub = 0 WHERE hid = '{H}'", "POST"); b.evaluate(CLEAR, [1, 33]); check("the mark of an imported save goes with the next clear", hero(H)["why"] is None, hero(H))
        call("/__sql", f"UPDATE heroes SET pub = 0 WHERE hid = '{H}'", "POST"); j = b.evaluate("()=>BOARD.publish({...loadFromLS(),_imported:true})"); check("and does not come back", j.get("ok") == 1 and j.get("why") is None, j)
        call("/__sql", f"UPDATE heroes SET pub = 0 WHERE hid = '{H}'", "POST"); j = b.evaluate("()=>BOARD.publish({...loadFromLS(),boardChain:{seq:3,head:'0'.repeat(28)}})"); check("an older save is still marked", j.get("why") == "older save", j)
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "429", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
