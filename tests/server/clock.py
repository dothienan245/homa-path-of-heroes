"""v1.1.6d: heroes raised in a sped-up page do not stand on the board; a clock that is only wrong, or put right once, does no harm. A level must fit the battles won. Real screens, real Worker.

  cd tests/server && python3 clock.py [folder for pictures]
"""
import os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "board.py"), encoding="utf-8").read()
exec(src.split("try:\n    with sync_playwright")[0])
clk = lambda pid: (sql(f"SELECT lead, up, gain, bad FROM clocks WHERE pid = '{pid}'") or [None])[0]
def post(path, **o): return json.loads(call(path, json.dumps({"era": 2, "v": "1.1.3c", "g": "v1.1.6d", **o}), "POST")[1])
now = lambda: json.loads(call("/b/board")[1])["now"]
def later(ms): call("/__tick", str(ms), "POST")
def ev(pid, lead, s): return post("/e", id=pid, ev=[{"s": s, "t": now() + lead, "lvl": 1, "k": "sum", "c": "x", "n": 1, "best": 0, "cl": 1, "play": 1, "deaths": 0, "story": False}])
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"c{i}", viewport={"width": 1440, "height": 900}) for i in range(3)]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b, c = [x.page for x in g]
        A, B, C = a.evaluate(MAKE, ["flame", "fire", 24])[0], b.evaluate(MAKE, ["flame", "water", 23])[0], c.evaluate(MAKE, ["flame", "wood", 22])[0]
        for P in (a, b): fight(P)
        check("both stand on the board", len(on(A)) == 2 and len(on(B)) == 2)
        # the page of B is sped up sixty times: its clock, while the time of the server goes on as always
        b.evaluate("()=>{const r=Date.now.bind(Date),t0=r();window.__r=r;Date.now=()=>t0+(r()-t0)*600}")
        for i in range(14): b.evaluate("()=>BOARD.publish(loadFromLS())"); b.wait_for_timeout(500)
        check("a sped-up page is found while it plays", (sql("SELECT MAX(bad) b FROM clocks WHERE pid = (SELECT pid FROM heroes WHERE hid = '%s')" % B) or [{}])[0].get("b") == 1, sql("SELECT * FROM clocks"))
        was = json.loads(sql(f"SELECT ev FROM cases WHERE hid = '{B}'")[0]["ev"]); check("its hero leaves the board; what it had reached is gone, and stands in its case", row(B)["status"] == "removed" and row(B)["why"] == "clock" and row(B)["sea"] == 0 and was["sea"] > 0 and on(B) == [] and len(on(A)) == 2, row(B))
        r = fight(b); check("its battles are not taken", r.get("error") == "clock", r); n = sql(f"SELECT seq n FROM heads WHERE hid = '{B}'")[0]["n"]; b.evaluate(CLEAR, [2, 24]); check("nor its clears", sql(f"SELECT seq n FROM heads WHERE hid = '{B}'")[0]["n"] == n)
        fresh(b); b.keyboard.press("u"); b.wait_for_timeout(1500); check("the board says why, in words", "ran faster than time" in b.locator(".hb-tab").inner_text() and "rank 2" not in b.locator(".hb-tab").inner_text(), b.locator(".hb-tab").inner_text()[:700]); pic(b, "clock")
        r = b.evaluate("async h=>(await fetch(TEL_URL+'/b/publish',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),hid:h})})).json()", A)
        check("such a browser cannot take the hero of another player down", r.get("error") == "clock" and row(A)["status"] == "ok", (r, row(A)["status"]))
        # the same hero in another browser with a good clock
        code = b.evaluate("()=>BOARD.rc(loadFromLS().charId)"); s = b.evaluate("()=>localStorage.homa_save"); c.evaluate("s=>{localStorage.homa_save=s}", s); fresh(c); put(f"UPDATE heroes SET pid = (SELECT pid FROM heroes WHERE hid = '{C}') WHERE hid = '{B}'"); put(f"DELETE FROM saves WHERE hid = '{B}'")
        r = c.evaluate("()=>BOARD.publish(loadFromLS())"); r2 = c.evaluate(START); check("it does not come back through another browser", r.get("error") == "clock" and r2[1] == "clock", (r, r2))
        check("the browser itself stays free", (sql("SELECT MAX(bad) b FROM clocks WHERE pid = (SELECT pid FROM heroes WHERE hid = '%s')" % C) or [{}])[0].get("b") in (None, 0))
        # put back by hand
        put("DELETE FROM clocks"); put("DELETE FROM pardons"); put(f"UPDATE bossruns SET st = 1 WHERE hid = '{B}' AND st = 4"); put(f"UPDATE heroes SET status = 'ok', why = NULL, sea = {was['sea']}, best = {was['best']} WHERE hid = '{B}'"); check("the owner can put it back", len(on(B)) == 2)
        # a level that its battles cannot have given
        a.evaluate("()=>{const p=loadFromLS();p.achievements={...p.achievements,kills:40,stages:30};saveToLS(p)}"); put(f"UPDATE heroes SET pub = 0 WHERE hid = '{A}'"); r = a.evaluate("()=>BOARD.publish(loadFromLS())"); r2 = a.evaluate(START)
        check("a level without the battles for it is not taken", r.get("error") == "progress" and r2[1] == "progress", (r, r2)); fresh(a); a.keyboard.press("u"); a.wait_for_timeout(1500); check("and the board says why", "do not match the battles" in a.locator(".hb-tab").inner_text()); pic(a, "progress")
        a.evaluate("()=>{const p=loadFromLS();p.achievements={...p.achievements,kills:9e5,stages:9e4};saveToLS(p)}"); r = a.evaluate("()=>BOARD.publish(loadFromLS())"); check("with them it is", r.get("ok") == 1 and a.evaluate("()=>BOARD.off(loadFromLS().charId)") is None, r)
        # an entry of v1.1.6c that came by a battle alone gets the mark by itself, and loses it with a clear
        put(f"UPDATE heroes SET best = 0, why = NULL WHERE hid = '{A}'"); tick(); x = [x for x in board(1)["top"] if x["hid"] == A][0]; check("an entry without a clear is marked", x["why"] == "no clears" and row(A)["why"] == "no clears", x["why"])
        a.evaluate(CLEAR, [2, 25]); check("until its first clear from stage 20 up", row(A)["why"] is None and row(A)["best"] >= 25, row(A))
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "429", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
    # the numbers of real cases: 1. a page sped up about fourteen times, seen every twenty seconds by its events alone (a game before v1.1.6d)
    for i in range(12): ev("fastfastfast01", 60e3 + i * 5 * 60e3, i + 1); later(20000)
    c = clk("fastfastfast01"); check("a clock that runs away is found", c and c["bad"] == 1 and c["up"] >= 4, c)
    # 2. set hours ahead and back, again and again; 3. always 47 seconds or an hour ahead; 4. events that waited for hours; 5. a clock that gains half a minute an hour; 6. a clock that falls behind and catches up
    for i, l in enumerate([0, 0, 302.8, 302.8, 302.8, 302.8, 0, 0, 250.1, 250.1, 250.1, 250.1] * 5): ev("jumpjumpjump01", l * 60e3, i + 1); later(40000)
    c = clk("jumpjumpjump01"); check("a clock set wrong ten times is let be", c and c["bad"] == 0 and c["up"] < 4, c)
    def agreed(pid): post("/e", id=pid, ev=[{"s": 0, "t": now(), "lvl": 2, "k": "consent", "best": 0}])
    def ask(pid, lead): return post("/b/publish", id=pid, hid="0" * 28, n=now() + lead)
    for pid, lead in (("alwaysahead001", 47e3), ("alwaysahead002", 3600e3)):
        agreed(pid)
        for i in range(20): r = ask(pid, lead); later(30000)
        check(f"always {int(lead / 1000)} s ahead does no harm", r.get("error") not in ("l2", "clock") and (clk(pid) or {"bad": 0})["bad"] == 0, (r, clk(pid)))
    check("the hour was seen", (clk("alwaysahead002") or {}).get("lead", 0) > 3500e3, clk("alwaysahead002"))
    for i in range(10): ev("waitwaitwait01", -(10 - i) * 1800e3, i + 1)
    check("events that waited say nothing", clk("waitwaitwait01") is None)
    agreed("slowdrift00001")
    for i in range(30): r = ask("slowdrift00001", 70e3 + i * 31e3); later(3600e3)
    c = clk("slowdrift00001"); check("a bad clock that gains half a minute an hour is no tool", r.get("error") != "clock" and c and c["bad"] == 0 and c["lead"] > 600e3, c)
    agreed("sleepsleep0001")
    for i in range(24): r = ask("sleepsleep0001", [-8 * 3600e3, -4 * 3600e3, 0][i % 3]); later(20000)
    check("a clock that catches up is no tool", r.get("error") != "clock" and (clk("sleepsleep0001") or {"bad": 0})["bad"] == 0, clk("sleepsleep0001"))
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
