"""v1.1.4e: a deleted hero leaves the browser and the Hero Board; one nameless copy stays when the player shares play data, nothing otherwise. A battle watched again can only be watched.

  cd tests/server && python3 retire.py
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "restore.py"), encoding="utf-8").read()
exec(src.split("ok = True\n")[0]); ok = True
def check(name, cond, info=""):
    global ok; ok = ok and bool(cond); print(("PASS " if cond else "FAIL ") + name, info if not cond else "")
sql = lambda q: json.loads(call("/__all", q, "POST")[1])
def tel(i): return f"()=>localStorage.setItem('homa_tel',JSON.stringify({{id:'testretire{i}aaaaa',seq:0,out:[],chars:{{}},nChar:0,later1:'1.1.3c',later2:'1.1.3c'}}))"
def up(P): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900)
import base64, gzip
def unz(t): return gzip.decompress(base64.b64decode(t[2:])).decode() if t and t.startswith("z:") else t
def delete(P):
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.get_by_role("button", name="Delete…").click(); P.wait_for_timeout(300)
def posts(g):
    seen = []; g.page.on("request", lambda r: seen.append(r.url.split(".dev")[-1]) if r.url.startswith(TEL) else None); return seen
try:
    with sync_playwright() as pw:
        g = Game(pw, os.path.join(ROOT, "index.html"), "a", viewport={"width": 1440, "height": 900}); wire(g); g.open(); P = g.page
        P.evaluate(tel(1)); up(P); hid, okp, *_ = P.evaluate(MAKE, ["flame", "fire", 24]); check("published", okp); up(P); P.wait_for_timeout(1500)
        rc = P.evaluate("()=>{const p=JSON.parse(localStorage.homa_save);return BOARD.rc(p.charId)}"); name = P.evaluate("()=>JSON.parse(localStorage.homa_save).heroName"); cid = P.evaluate("()=>JSON.parse(localStorage.homa_save).charId")
        P.evaluate("()=>{const p=JSON.parse(localStorage.homa_save);return BOARD.cloud(p,true)}"); P.wait_for_timeout(500)
        # a season battle, then watched again
        P.keyboard.press("u"); P.wait_for_timeout(1500); P.locator(".sea-p .hb-fight,.sea-b .btn--primary").first.click(); P.wait_for_timeout(2300); P.locator(".ctl.auto").click(); P.wait_for_selector(".sea-num", timeout=120000); P.wait_for_timeout(1200)
        num = P.locator(".sea-num").inner_text(); P.get_by_role("button", name="Back to the Hero Board").click(); P.wait_for_timeout(1500); P.locator(".hb-row").first.click(); P.wait_for_timeout(500)
        P.get_by_role("button", name=re.compile("Watch")).first.click(); P.wait_for_selector(".is-watch"); P.wait_for_timeout(500); st = lambda: g.state()["run"]
        check("only the speed", P.locator(".ctl.auto").count() == 0 and P.locator(".ctl.spd").count() == 2 and P.locator(".sk-set,.sk-key").count() == 0 and P.locator(".run-screen .hub-tab").count() == 2, P.locator(".controls").inner_text())
        acts = lambda: len(st()["sea"]["acts"]); n = acts(); P.keyboard.press("a"); P.keyboard.press("1"); P.keyboard.press("w"); P.wait_for_timeout(200); P.locator(".unit.enemy").first.click(force=True); P.evaluate("()=>document.querySelectorAll('.skill2').forEach(b=>b.click())"); P.wait_for_timeout(200)
        check("nothing answers", st()["autoMode"] and P.locator(".arena2").count() == 1 and P.evaluate("()=>[...document.querySelectorAll('.skill2')].every(b=>getComputedStyle(b).pointerEvents==='none')"))
        P.locator(".ctl.spd").nth(1).click(); P.wait_for_timeout(300); check("speed", st()["autoSpeed"] == 2); P.locator(".ctl.spd").nth(1).focus(); P.keyboard.press(" "); P.wait_for_timeout(1200); check("plays on", acts() > n or P.locator(".sea-num").count() == 1)
        P.wait_for_selector(".sea-num", timeout=120000); P.wait_for_timeout(400); check("same number", P.locator(".sea-num").inner_text() == num); P.get_by_role("button", name="Watch again").click(); P.wait_for_timeout(1800); P.keyboard.press("u"); P.wait_for_timeout(1200); check("the board tab leaves", P.locator(".hb-row").count() >= 1 and g.state().get("run") is None)
        # delete: asked first, the button waits for the tick
        P.keyboard.press("q"); P.wait_for_timeout(500); delete(P); d = P.get_by_role("button", name="Delete for good"); check("asks", d.is_disabled() and "One copy of its play data" in P.locator(".modal").inner_text())
        P.get_by_role("button", name="Cancel").click(); P.wait_for_timeout(200); check("cancel keeps", P.locator(".hub-home").count() == 1); delete(P); P.locator(".modal input[type=checkbox]").check(); d.click(); P.wait_for_timeout(2500)
        ls = g.ls(); check("browser is empty", P.locator(".hub-home").count() == 0 and not [k for k in ls if k.startswith(("homa_save", "homa_run"))] and cid not in ls.get("homa_seen", "") and cid not in ls["homa_tel"], list(ls))
        call("/__tick", "300000", "POST"); check("off the board", json.loads(call("/b/board?by=sea")[1])["top"] == [] and call("/b/hero?hid=" + hid)[0] == 404 and json.loads(call("/b/run", json.dumps({"id": "testretire1aaaaa", "era": 2, "hid": hid}), "POST")[1]).get("error") == "none")
        r = sql("SELECT * FROM retired")[0]; data = json.loads(unz(r["data"])); check("one copy, no name", r["best"] == 24 and r["sea"] > 0 and data["martial"]["schoolId"] == "flame" and len(data["equips"]) == 6 and "heroName" not in data and "charId" not in data and "name" not in json.loads(r["card"]))
        allrows = json.dumps([sql(f"SELECT * FROM {t}") for t in ("heroes", "saves", "bossruns", "retired", "evb")], ensure_ascii=False); check("the name is nowhere", name not in allrows); check("its copy and its tickets are gone", sql("SELECT COUNT(*) n FROM saves")[0]["n"] == 0 and sql("SELECT COUNT(*) n FROM sources")[0]["n"] == 0)
        check("the code is dead", json.loads(call("/b/restore", json.dumps({"id": "testretire1aaaaa", "rc": rc}), "POST")[1])["error"] == "code"); check("cannot be asked for again", P.evaluate("()=>(JSON.parse(localStorage.homa_board).del||[]).length") == 0)
        body = {"id": "testretire1aaaaa", "era": 2, "v": "1.1.3c", "hid": hid, "save": json.dumps({"era": 2, "charId": cid, "elemId": "fire"})}; check("no way back", json.loads(call("/b/save", json.dumps(body), "POST")[1])["error"] == "deleted")
        n = sql("SELECT COUNT(*) n FROM retired")[0]["n"]; call("/b/retire", json.dumps({**body, "save": None, "id": "somebodyelse0000", "hid": "0" * 28}), "POST"); check("an unknown hero leaves no row", sql("SELECT COUNT(*) n FROM retired")[0]["n"] == n)
        # a new hero, then the server out of reach: it is asked again later
        g.create_char(); P.wait_for_timeout(500); up(P); hid2, okp, *_ = P.evaluate(MAKE, ["thunder", "fire", 22]); up(P); check("second hero", okp and sql("SELECT COUNT(*) n FROM heroes WHERE status='ok'")[0]["n"] == 1)
        check("not by others", json.loads(call("/b/retire", json.dumps({"id": "somebodyelse0000", "era": 2, "hid": hid2}), "POST")[1])["error"] == "owner" and sql("SELECT COUNT(*) n FROM heroes WHERE status='ok'")[0]["n"] == 1)
        P.route(TEL + "/**", lambda rt: rt.abort()); delete(P); P.locator(".modal input[type=checkbox]").check(); P.get_by_role("button", name="Delete for good").click(); P.wait_for_timeout(1500)
        check("told", "as soon as the server can be reached" in P.locator(".toast").inner_text() and sql("SELECT COUNT(*) n FROM heroes WHERE status='ok'")[0]["n"] == 1); P.unroute(TEL + "/**"); wire(g); up(P); P.wait_for_timeout(7500); check("asked again", sql("SELECT COUNT(*) n FROM heroes WHERE status='ok'")[0]["n"] == 0 and sql(f"SELECT COUNT(*) n FROM retired WHERE hid='{hid2}'")[0]["n"] == 1)
        # sharing was switched off before: the hero goes without a copy
        g.create_char(); P.wait_for_timeout(500); up(P); hid3, okp, *_ = P.evaluate(MAKE, ["flame", "fire", 21]); up(P); P.evaluate("()=>TEL.consentAll(false)"); P.wait_for_timeout(500); delete(P); check("no copy is announced", "One copy" not in P.locator(".modal").inner_text()); P.locator(".modal input[type=checkbox]").check(); P.get_by_role("button", name="Delete for good").click(); P.wait_for_timeout(2000)
        r = sql(f"SELECT * FROM retired WHERE hid='{hid3}'")[0]; check("no copy", r["data"] is None and r["card"] is None and r["best"] is None and sql(f"SELECT COUNT(*) n FROM heroes WHERE hid='{hid3}'")[0]["n"] == 0)
        # deleting the shared data takes the copies along
        call("/forget", json.dumps({"id": "testretire1aaaaa"}), "POST"); check("forget", sql("SELECT COUNT(*) n FROM retired WHERE pid='testretire1aaaaa'")[0]["n"] == 0)
        check("no errors", not [e for e in g.errors if "Failed to load" not in e], g.errors[:3]); g.close()
        # a player who never shared: not one request
        g = Game(pw, os.path.join(ROOT, "index.html"), "b", viewport={"width": 844, "height": 390}); wire(g); g.open(); P = g.page; P.evaluate("()=>TEL.consentAll(false)"); g.create_char(); P.wait_for_timeout(600); seen = posts(g)
        save = P.evaluate("()=>localStorage.homa_save"); delete(P); P.locator(".modal input[type=checkbox]").check(); P.get_by_role("button", name="Delete for good").click(); P.wait_for_timeout(1200); check("nothing sent", seen == [] and P.locator(".hub-home").count() == 0 and "homa_save" not in g.ls(), seen)
        check("a file brings a new hero", P.evaluate("s=>BOARD.gone(JSON.parse(s).charId)", save)); check("no errors 2", not g.errors, g.errors[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
