"""Season boss test (v1.1.4): the server gives the seed, fights the battle again and records its own damage; the board ranks by it.

  cd tests/server && python3 season.py [folder for pictures]
"""
import json, os, shutil, subprocess, sys, time, tempfile, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tests", "e2e"))
from harness import Game
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else None
TEL = "https://con-duong-anh-hung.do-thienan-contact.workers.dev"
src = open(os.path.join(HERE, "duels.py"), encoding="utf8").read(); MAKE = src.split('MAKE = r"""')[1].split('"""')[0]
tmp = tempfile.mkdtemp(); code = open(os.environ.get("WORKER") or os.path.join(ROOT, "server", "worker.js"), encoding="utf8").read()
open(os.path.join(tmp, "worker.mjs"), "w", encoding="utf8").write(code)
srv = subprocess.Popen(["node", os.path.join(HERE, "serve.mjs"), os.path.join(ROOT, "server", "schema.sql"), os.path.join(tmp, "worker.mjs")], stdout=subprocess.PIPE); srv.stdout.readline()
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
COST = {}
def note(url, v):
    if v: COST.setdefault(url.split("?")[0], []).append([float(x) for x in v.split()])
def call(url, data=None, method="GET"):
    r = urllib.request.Request("http://127.0.0.1:8799" + url, data=data.encode() if data else None, method=method, headers={"origin": "http://localhost:8765"})
    try:
        with opener.open(r) as x: note(url, x.headers.get("x-db")); return x.status, x.read()
    except urllib.error.HTTPError as e: return e.code, e.read()
def wire(g):
    def h(route):
        st, body = call(route.request.url.replace(TEL, ""), route.request.post_data, route.request.method)
        route.fulfill(status=st, body=body, headers={"content-type": "application/json", "access-control-allow-origin": "*"})
    g.page.route(TEL + "/**", h)
FIGHT = """async()=>{const p=window.__p,j=await BOARD.boss(p);if(!j.ok)return j;let s=newSeason(p,{sid:j.sid,seed:j.seed}),g=0;s.sea.cid=p.charId;
 while(s.phase==="combat"&&g++<400)s=executeSkill(s,autoChoose(s).mi);return{ok:1,v:s.sea,r:s.seaResult,phase:s.phase}}"""
# battles are fought at once here: the clock of the open battle is moved back, as if they had been played
def age(ms=60000): call("/__sql", f"UPDATE bossruns SET t = t - {ms} WHERE st = 0", "POST")
def allq(q): return json.loads(call("/__all", q, "POST")[1])
ok = True
def check(name, cond, info=""):
    global ok; ok = ok and bool(cond); print(("PASS " if cond else "FAIL ") + name, info if not cond else "")
try:
    with sync_playwright() as pw:
        gs = []
        for i, size in enumerate(((1440, 900), (844, 390))):
            g = Game(pw, os.path.join(ROOT, "index.html"), f"s{i}", lang="vi" if OUT else "en", viewport={"width": size[0], "height": size[1]}); wire(g); g.open(); gs.append(g)
            g.page.evaluate(f"()=>localStorage.setItem('homa_tel',JSON.stringify({{id:'testseason{i}aaaaa',seq:0,out:[],chars:{{}},nChar:0,l1:'yes',l2:'yes',v1:'9',v2:'9'}}))"); g.page.reload(); g.page.wait_for_function("()=>typeof BOARD!=='undefined'")
        a, b = gs[0].page, gs[1].page
        A = a.evaluate(MAKE, ["flame", "fire", 24]); B = b.evaluate(MAKE, ["iron", "metal", 22]); check("both heroes entered", A[1] and B[1], (A, B))
        f = a.evaluate(FIGHT); age(); check("a battle ends and has damage", f.get("phase") == "season_end" and f["r"]["dmg"] > 0, f)
        j = a.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"]]); check("the server finds the same damage", j.get("ok") == 1 and j["dmg"] == f["r"]["dmg"] and j["rank"] == 1, j); best = f["r"]["dmg"]
        j = a.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"]]); check("a battle counts once: sent again it answers the same", j.get("dup") == 1 and j["best"] == f["r"]["dmg"], j)
        f = a.evaluate(FIGHT); age(); j = a.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"] * 2]); check("a changed number is refused", j.get("error") == "mismatch", j)
        f = a.evaluate(FIGHT); age(); j = b.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"]]); check("another browser cannot send it", j.get("error") == "none", j)
        j = b.evaluate("async()=>{const q=JSON.parse(JSON.stringify(window.__p));const x=q.equips[0].allSubStats[0];x.val=lineRange('mythic',x.key,5)[1]*1.3;return BOARD.boss(q)}"); check("gear the game cannot make is refused", j.get("error") == "card", j)
        j = b.evaluate("""async()=>{const q=JSON.parse(JSON.stringify(window.__p));q.equips[0].allSubStats[0].val=Math.max(1,q.equips[0].allSubStats[0].val-1);const j=await BOARD.boss(q);if(!j.ok)return j;let s=newSeason(q,{sid:j.sid,seed:j.seed}),g=0;s.sea.cid=q.charId;
          while(s.phase==="combat"&&g++<400)s=executeSkill(s,autoChoose(s).mi);return{ok:1,v:s.sea,r:s.seaResult,fp:cardFps(heroCard(q))[0],hid:BOARD.hid(q.charId)}}"""); check("new gear needs no Endless clear first", j.get("ok") == 1, j); age()
        known = lambda: j["fp"] in allq(f"SELECT gi FROM heads WHERE hid = '{j['hid']}'")[0]["gi"]; k0 = known(); r = b.evaluate("([v,d])=>BOARD.strike(v,d)", [j["v"], j["r"]["dmg"]]); check("and is known once the battle was checked", not k0 and r.get("ok") == 1 and known(), (k0, r)); b1 = j["r"]["dmg"]
        f = b.evaluate(FIGHT); age(); j = b.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"]]); check("the second hero is recorded", j.get("ok") == 1, j); bb = max(b1, f["r"]["dmg"])   # the second hero fought twice: the better one counts
        d = a.evaluate("async()=>BOARD.board('sea')"); check("the board ranks by damage", [x["sea"] for x in d["top"]] == sorted([best, bb], reverse=True) and d["first"] is None, d)
        call("/__tick", "300000", "POST"); e = a.evaluate("async()=>BOARD.board()"); check("one list, ranked by the damage dealt to the boss", [x["sea"] for x in e["top"]] == sorted([x["sea"] for x in e["top"]], reverse=True) and e["top"][0]["sea"] > 0, e)
        # basic protection against cheating
        W = "async hid=>{const j=await BOARD.run(hid);if(!j.ok)return j;const x=replaySeason({card:j.card,seed:j.seed,acts:j.acts});return{same:x.ok&&x.res.dmg===j.dmg,dmg:j.dmg}}"
        ha = a.evaluate("()=>BOARD.hid(window.__p.charId)"); hb = b.evaluate("()=>BOARD.hid(window.__p.charId)")
        w = b.evaluate(W, ha); check("anyone can fight the best battle again and find the same number", w.get("same") and w["dmg"] == best, w)
        f = a.evaluate(FIGHT); j = a.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"]]); check("a battle fought with a key held down counts", j.get("ok") == 1, j)
        f = a.evaluate(FIGHT); f2 = a.evaluate(FIGHT); age(); j = a.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"]]); check("a new battle closes the one left open", j.get("error") == "closed", j)
        age(9 * 3600000); j = a.evaluate("([v,d])=>BOARD.strike(v,d)", [f2["v"], f2["r"]["dmg"]]); check("a battle older than eight hours is refused", j.get("error") == "late", j)
        L = [b.evaluate("()=>BOARD.boss(window.__p)").get("error") for _ in range(12)]; check("leaving battles stops after ten in an hour", L[:10] == [None] * 10 and L[10:] == ["left"] * 2, L)
        call("/__sql", "UPDATE bossruns SET t = t - 7200000 WHERE st = 3 OR st = 0", "POST")
        for _ in range(4): f = a.evaluate(FIGHT); a.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["r"]["dmg"] + 1])
        j = a.evaluate("()=>BOARD.boss(window.__p)"); check("five refused battles in a day close the recording until the next", j.get("error") == "held", j)
        call("/__sql", "DELETE FROM bossruns WHERE st != 1", "POST")
        n = allq("SELECT COUNT(*) n, SUM(acts IS NOT NULL) k FROM bossruns WHERE st = 1")[0]; check("one battle per hero is kept whole", n["k"] == 2, n)
        # Endless: a jump time does not allow is written down but not counted
        jump = "async n=>{const p=JSON.parse(JSON.stringify(window.__p));p.boardChain=BOARD.clear(p,n);await BOARD.flush();window.__p.boardChain=p.boardChain}"
        a.evaluate("()=>new Promise(r=>setTimeout(r,300))"); a.evaluate(jump, 400); g0 = allq(f"SELECT st, hi FROM heads WHERE hid = '{ha}'")[0]; check("a jump of hundreds of stages at once does not count", g0["st"] == 400 and g0["hi"] < 100, g0)
        a.evaluate(jump, 25); g1 = allq(f"SELECT st, hi FROM heads WHERE hid = '{ha}'")[0]; check("the next honest clear counts again", g1 == {"st": 25, "hi": 25}, g1)
        a.evaluate("()=>{window.__p.achievements.endlessBest=25}")
        # the reward picture is only for the winner
        a.evaluate("async()=>{window.__p.av='s:s1';await new Promise(r=>setTimeout(r,3300));const p=window.__p;p.achievements.endlessBest++;p.boardChain=BOARD.clear(p,p.achievements.endlessBest);await BOARD.flush();return BOARD.publish(p)}")
        d = a.evaluate("async()=>BOARD.board('sea')"); check("nobody shows the reward picture before the end", all(not x["card"].get("av") for x in d["top"]), [x["card"].get("av") for x in d["top"]])
        # the season picture stays shut before the end, also for somebody who edits the browser's data
        r = a.evaluate("""async()=>{const p=window.__p,h=BOARD.hid(p.charId);const st=JSON.parse(localStorage.getItem('homa_board'));st.won={[h]:1};localStorage.setItem('homa_board',JSON.stringify(st));BOARD.setWon(h);
          const off=BOARD.now()-Date.now();const at=t=>{const now=Date.now;Date.now=()=>t-off;const x=[AVATAR_MAP['s:s1'].ok(p),myAvatar({...p,av:'s:s1'})];Date.now=now;return x};return[SEASON.end,at(SEASON.end-1),at(SEASON.end)]}""")
        check("the picture opens at 00:00 on 16 January 2027 in Vietnam, not a millisecond before", r[0] == 1800032400000 and r[1] == [False, None] and r[2] == [True, "s:s1"], r)
        a.evaluate("()=>{const p={...window.__p,av:'s:s1'};saveToLS(p)}"); a.reload(); a.wait_for_selector(".hc-av"); src = a.locator(".hc-fig .hero-por").first.get_attribute("data-k"); a.locator(".hc-av").click(); a.wait_for_timeout(300)
        check("a save edited to wear it shows the faction portrait, and the tile is locked", "season" not in src and "off" in a.locator(".av-c").last.get_attribute("class"), src)
        a.locator(".av-c").last.click(force=True); a.wait_for_timeout(200); check("pressing the locked tile does not put it on", "season" not in a.locator(".hc-fig .hero-por").first.get_attribute("data-k")); a.locator(".av-m [data-close]").click()
        if OUT:
            for g, n in ((gs[0], "pc"), (gs[1], "ph")):
                if os.environ.get("THEME"): g.page.evaluate("()=>localStorage.setItem('homa_theme','kim-da')")
                p = g.page; p.reload(); p.wait_for_timeout(700)
                p.wait_for_timeout(900); p.screenshot(path=f"{OUT}/{n}_home.png")
                p.locator(".hc-av").click(); p.wait_for_timeout(500); p.screenshot(path=f"{OUT}/{n}_avatar.png")
                p.locator(".av-c.off").first.click(force=True); p.wait_for_timeout(250); p.screenshot(path=f"{OUT}/{n}_locked.png"); p.locator(".av-m [data-close]").click(); p.wait_for_timeout(300); p.screenshot(path=f"{OUT}/{n}_home2.png")
                p.locator(".hub-tab").nth(5).click(); p.wait_for_timeout(1500); p.screenshot(path=f"{OUT}/{n}_board.png")
                p.locator(".sea-b .btn").first.click(); p.wait_for_timeout(400); p.screenshot(path=f"{OUT}/{n}_boss.png")
                if p.locator(".hb-sheet [data-close]").count() and p.locator(".hb-sheet [data-close]").first.is_visible(): p.locator(".hb-sheet [data-close]").first.click()
                p.locator(".hb-row").first.click(); p.wait_for_timeout(400); p.screenshot(path=f"{OUT}/{n}_hero.png")
                p.locator("button", has_text="Xem trận boss mùa").locator("visible=true").first.click(); p.wait_for_timeout(2300); p.screenshot(path=f"{OUT}/{n}_replay.png")
                p.wait_for_selector(".sea-num", timeout=90000); p.wait_for_timeout(700); p.screenshot(path=f"{OUT}/{n}_replay_end.png"); check(f"{n}: the replay ends with the number of the board", p.locator(".pvp-chk.ok").count() == 1, p.locator(".pvp-chk").inner_text())
                p.locator(".pvp-rep .btn--primary").click(); p.wait_for_timeout(1500); p.locator(".sea-b .btn").first.click(); p.wait_for_timeout(300)
                c = p.locator(".hb-sheet [data-close]")
                if c.count() and c.first.is_visible(): c.first.click()
                p.locator(".sea-p .hb-fight,.sea-b .btn--primary").first.click(); p.wait_for_timeout(1500); p.screenshot(path=f"{OUT}/{n}_fight.png")
                p.locator(".ctl.auto").click(); p.wait_for_timeout(9000); p.screenshot(path=f"{OUT}/{n}_fight2.png")
                p.wait_for_selector(".sea-num", timeout=90000); p.wait_for_timeout(1500); p.screenshot(path=f"{OUT}/{n}_result.png")
        check("no page errors", not [x for g in gs for x in g.errors if "Failed to load resource" not in x], [g.errors for g in gs])
        for g in gs: g.browser.close()
finally: srv.kill()
# after the end: the ranking is closed and the winner is named
end = "1800032400000"; assert end in code
open(os.path.join(tmp, "worker2.mjs"), "w", encoding="utf8").write(code.replace(end, str(END := int(time.time() * 1000) + 6000)))
srv = subprocess.Popen(["node", os.path.join(HERE, "serve.mjs"), os.path.join(ROOT, "server", "schema.sql"), os.path.join(tmp, "worker2.mjs")], stdout=subprocess.PIPE); srv.stdout.readline()
try:
    H = ["a" * 28, "b" * 28]; card = json.dumps({"v": 1, "av": "s:s1", "name": "x", "code": "0001", "elem": "fire", "cl": 1, "eq": []})
    for i, h in enumerate(H): call("/__sql", f"INSERT INTO heroes (hid, pid, season, name, card, status, best, sea, seat) VALUES ('{h}','p{i}','1.1.5b','n{i}','{card}','ok',20,500,{100 - i})")
    d = json.loads(call("/b/board?by=sea")[1]); now = time.time() * 1000; check("before the end nobody is named and no picture is shown", now < END and not d["over"] and d["first"] is None and all(not x["card"]["av"] for x in d["top"]), d)
    time.sleep(max(0, (END - time.time() * 1000) / 1000) + .05)
    call("/__tick", "300000", "POST")   # the real end falls on the turn of a minute, this one does not
    d = json.loads(call("/b/board?by=sea")[1]); check("after the end the earlier of two equal scores wins", d["over"] and d["first"] == H[1], d)
    check("only the winner shows the reward picture", [x["card"]["av"] for x in d["top"]] == ["s:s1", None], d)
finally: srv.kill(); shutil.rmtree(tmp, ignore_errors=True)
for k, v in sorted(COST.items()):
    if k.startswith("/b/"): print(f"{k:12} {len(v):3} requests · {sum(x[0] for x in v) / len(v):4.1f} database trips · {sum(x[1] for x in v) / len(v):5.1f} ms of work")
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
