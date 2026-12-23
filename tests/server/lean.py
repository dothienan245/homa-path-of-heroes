"""v1.1.4e: the server reads little. One row per browser and per hero answers what is asked often, events come in parcels, a game that is told "not now" waits and loses nothing.

  cd tests/server && python3 lean.py
"""
import os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "restore.py"), encoding="utf-8").read()
exec(src.split("ok = True\n")[0]); ok = True
def check(name, cond, info=""):
    global ok; ok = ok and bool(cond); print(("PASS " if cond else "FAIL ") + name, info if not cond else "")
sql = lambda q: json.loads(call("/__all", q, "POST")[1])
ID = "leanplayer00001"
def e(ev, i=ID): s, b = call("/e", json.dumps({"id": i, "v": "1.1.3c", "ev": ev}), "POST"); return s, json.loads(b)
import time
now = int(time.time() * 1000); E = lambda s, k="stage", l=2, **x: {"s": s, "t": now, "lvl": l, "k": k, **x}
try:
    # an older browser: its agreement is only in the old table
    call("/__sql", f"INSERT INTO events (pid, seq, ver, k, lvl, t, data, rcv) VALUES ('{ID}', 1, '1.1.3c', 'consent', 2, 5, '{{\"k\":\"consent\"}}', 5)", "POST")
    check("agreement found once", e([E(2, stage=4, sec=9)])[1]["ok"] == 1 and sql(f"SELECT l2, n FROM meter WHERE pid='{ID}'") == [{"l2": 1, "n": 1}]); call("/__seen", "", "POST")
    e([E(3, stage=5)]); check("not looked for again", not [q for q in json.loads(call("/__seen", "", "POST")[1]) if "FROM events" in q])
    e([E(3, stage=5), E(4, stage=6), E(5, "death", stage=7)]); check("a parcel sent again grows", sql(f"SELECT s0, s1, n FROM evb WHERE pid='{ID}' ORDER BY s0") == [{"s0": 2, "s1": 2, "n": 1}, {"s0": 3, "s1": 5, "n": 3}])
    e([E(3, stage=5)]); check("an older copy changes nothing", sql(f"SELECT n FROM evb WHERE pid='{ID}' AND s0=3")[0]["n"] == 3)
    v = sql("SELECT seq, k, lvl, json_extract(data,'$.stage') st FROM events_all ORDER BY seq"); check("the view shows old and new", [x["seq"] for x in v] == [1, 2, 3, 4, 5] and v[4] == {"seq": 5, "k": "death", "lvl": 2, "st": 7}, v)
    for q in re.findall(r"(?m)^SELECT[^;]*events_all[^;]*;", open(os.path.join(ROOT, "server", "queries.sql"), encoding="utf-8").read()): sql(q)
    s, b = e([E(1)], "leanstranger001"); check("no agreement, no details", s == 400 and b["error"] == "l2" and not sql("SELECT * FROM evb WHERE pid='leanstranger001'")); s, b = e([E(1, "consent", best=0), E(2, stage=1)], "leanstranger001"); check("agreement in the parcel", b["ok"] == 2)
    call("/__sql", f"UPDATE meter SET n = 6000 WHERE pid = '{ID}'", "POST"); s, b = e([E(6, stage=8)]); check("too much is let go, not sent back", s == 200 and b.get("full") == 1 and len(sql(f"SELECT * FROM evb WHERE pid='{ID}'")) == 2)
    # the daily limit: the game waits and keeps everything
    with sync_playwright() as pw:
        g = Game(pw, os.path.join(ROOT, "index.html"), "a", viewport={"width": 1440, "height": 900}); wire(g); g.open(); P = g.page
        P.evaluate("()=>localStorage.setItem('homa_tel',JSON.stringify({id:'leanbrowser00001',seq:0,out:[],chars:{},nChar:0,later1:'1.1.3c',later2:'1.1.3c'}))"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
        hid, okp, *_ = P.evaluate(MAKE, ["flame", "fire", 24]); check("published as before", okp); P.wait_for_timeout(1500); n0 = sql(f"SELECT COUNT(*) n FROM clears WHERE hid='{hid}'")[0]["n"]
        seen = []; P.on("request", lambda r: seen.append(r.url.split(".dev")[-1]) if r.url.startswith(TEL) and r.method == "POST" else None); call("/__down", "1", "POST")
        s, b = call("/b/board", method="GET"); b = json.loads(b); check("says busy", s == 503 and b["error"] == "busy" and b["wait"] > 60000 and "ok" not in b, (s, b))
        P.evaluate("()=>{for(let i=0;i<60;i++)TEL.l2('stage','x',{mode:'endless',stage:i+1,sec:5})}"); P.wait_for_timeout(1500); a = len([x for x in seen if x == "/e"]); check("asks once, then waits", a == 1, seen)
        P.evaluate("()=>{window.__c={seq:24,head:'x'};let p=window.__p;for(let i=0;i<8;i++){const c=BOARD.clear({...p,boardChain:JSON.parse(localStorage.homa_save).boardChain},25);}}"); P.wait_for_timeout(1500); check("clears wait too", len([x for x in seen if x == "/b/log"]) <= 1 and P.evaluate("()=>JSON.parse(localStorage.homa_board).out.length") == 8, seen)
        kept = P.evaluate("()=>JSON.parse(localStorage.homa_tel).out.length"); check("nothing lost", kept >= 60, kept)
        call("/__down", "0", "POST"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.evaluate("()=>TEL.flushAll().then(()=>BOARD.flush())"); P.wait_for_timeout(1500)
        check("sent when it is back", P.evaluate("()=>[JSON.parse(localStorage.homa_tel).out.length,JSON.parse(localStorage.homa_board).out.length]") == [0, 0] and sql("SELECT COUNT(*) n FROM events_all WHERE pid='leanbrowser00001' AND k='stage' AND json_extract(data,'$.sec')=5")[0]["n"] >= 60)
        # nothing asked in normal play may walk through a table that grows
        plans = {}
        for q in json.loads(call("/__seen", "", "POST")[1]):
            if re.match(r"\s*(SELECT|UPDATE|INSERT)", q) and "sqlite_master" not in q:
                p = sql("EXPLAIN QUERY PLAN " + re.sub(r"\?\d*", "1", q)); bad = [x["detail"] for x in p if re.match(r"SCAN (events|clears|saves|evb|heads|meter|pvp|duels|bossruns|feedback)\b", x["detail"])]
                if bad: plans[q[:80]] = bad
        check("no question walks through a growing table", not plans, plans); check("no errors", not [x for x in g.errors if "Failed to load" not in x], g.errors[:3])
    call("/forget", json.dumps({"id": "leanbrowser00001"}), "POST"); check("forget takes the new rows along", not sql("SELECT 1 FROM evb WHERE pid='leanbrowser00001' UNION SELECT 1 FROM meter WHERE pid='leanbrowser00001'") and not sql(f"SELECT 1 FROM heads WHERE hid='{hid}'"))
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
