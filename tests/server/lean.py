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
    e([E(1, "consent", best=0)])
    check("agreement found once", e([E(2, stage=4, sec=9)])[1]["ok"] == 1 and sql(f"SELECT l2 FROM meter WHERE pid='{ID}'") == [{"l2": 1}]); call("/__seen", "", "POST")
    e([E(3, stage=5)]); check("not looked for again", not [q for q in json.loads(call("/__seen", "", "POST")[1]) if "FROM evb" in q])
    e([E(3, stage=5), E(4, stage=6), E(5, "death", stage=7)]); check("a parcel sent again grows", sql(f"SELECT s0, s1, n FROM evb WHERE pid='{ID}' ORDER BY s0") == [{"s0": 1, "s1": 1, "n": 1}, {"s0": 2, "s1": 2, "n": 1}, {"s0": 3, "s1": 5, "n": 3}])
    e([E(3, stage=5)]); check("an older copy changes nothing", sql(f"SELECT n FROM evb WHERE pid='{ID}' AND s0=3")[0]["n"] == 3)
    v = sql("SELECT seq, k, lvl, json_extract(data,'$.stage') st FROM events_all ORDER BY seq"); check("the view shows old and new", [x["seq"] for x in v] == [1, 2, 3, 4, 5] and v[4] == {"seq": 5, "k": "death", "lvl": 2, "st": 7}, v)
    for q in re.findall(r"(?m)^SELECT[^;]*events_all[^;]*;", open(os.path.join(ROOT, "server", "queries.sql"), encoding="utf-8").read()): sql(q)
    s, b = e([E(1)], "leanstranger001"); check("no agreement, no details", s == 400 and b["error"] == "l2" and not sql("SELECT * FROM evb WHERE pid='leanstranger001'")); s, b = e([E(1, "consent", best=0), E(2, stage=1)], "leanstranger001"); check("agreement in the parcel", b["ok"] == 2)
    call("/__sql", f"UPDATE meter SET n = 6000 WHERE pid = '{ID}'", "POST"); s, b = e([E(6, stage=8)]); check("too much is let go, not sent back", s == 200 and b.get("full") == 1 and len(sql(f"SELECT * FROM evb WHERE pid='{ID}'")) == 3)
    for i in range(8): e([E(20 + i, stage=9)], "leanstranger001")
    m = sql("SELECT w, c FROM gauge"); check("a quiet day is counted too", len(m) == 1 and m[0]["c"] >= 6 and m[0]["w"] >= 1, m)   # v1.1.6i
    # the daily limit: the game waits and keeps everything
    with sync_playwright() as pw:
        g = Game(pw, os.path.join(ROOT, "index.html"), "a", viewport={"width": 1440, "height": 900}); wire(g); g.open(); P = g.page
        P.evaluate("()=>localStorage.setItem('homa_tel',JSON.stringify({id:'leanbrowser00001',seq:0,out:[],chars:{},nChar:0,l1:'yes',l2:'yes',v1:'9',v2:'9'}))"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
        hid, okp, *_ = P.evaluate(MAKE, ["flame", "fire", 24]); check("published as before", okp); P.wait_for_timeout(1500); pass
        seen = []; P.on("request", lambda r: seen.append(r.url.split(".dev")[-1]) if r.url.startswith(TEL) and r.method == "POST" else None); call("/__down", "1", "POST")
        s, b = call("/b/hero?hid=" + "0" * 28, method="GET"); b = json.loads(b); check("says busy", s == 503 and b["error"] == "busy" and b["wait"] > 60000 and "ok" not in b, (s, b))
        P.evaluate("()=>{for(let i=0;i<60;i++)TEL.l2('stage','x',{mode:'endless',stage:i+1,sec:5})}"); P.wait_for_timeout(1500); a = len([x for x in seen if x == "/e"]); check("asks once, then waits", a == 1, seen)
        P.evaluate("()=>{window.__c={seq:24,head:'x'};let p=window.__p;for(let i=0;i<8;i++){const c=BOARD.clear({...p,boardChain:JSON.parse(localStorage.homa_save).boardChain},25);}}"); P.wait_for_timeout(1500); check("clears wait too", len([x for x in seen if x == "/b/log"]) <= 1 and P.evaluate("()=>JSON.parse(localStorage.homa_board).out.length") == 8, seen)
        kept = P.evaluate("()=>JSON.parse(localStorage.homa_tel).out.length"); check("nothing lost", kept >= 60, kept)
        call("/__down", "0", "POST"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.evaluate("()=>TEL.flushAll().then(()=>BOARD.flush())"); P.wait_for_timeout(1500)
        check("sent when it is back", P.evaluate("()=>[JSON.parse(localStorage.homa_tel).out.length,JSON.parse(localStorage.homa_board).out.length]") == [0, 0] and sql("SELECT COUNT(*) n FROM events_all WHERE pid='leanbrowser00001' AND k='stage' AND json_extract(data,'$.sec')=5")[0]["n"] + sql("SELECT COALESCE(SUM(json_array_length(json_extract(data,'$.rows'))),0) n FROM events_all WHERE pid='leanbrowser00001' AND k='run'")[0]["n"] >= 60)
        # v1.1.6d: clears go with the common parcel; without it sixty at a time or after a quarter of an hour
        P.evaluate("()=>TEL.flushAll()"); P.wait_for_timeout(300); logs = lambda: len([x for x in seen if x == "/b/log"]); n1 = logs(); out = lambda: P.evaluate("()=>JSON.parse(localStorage.homa_board).out.length")
        CL = "n=>{const p=window.__p;for(let i=0;i<n;i++)p.boardChain=BOARD.clear(p,25)}"; P.evaluate("()=>{window.__p=JSON.parse(localStorage.homa_save)}")
        P.evaluate(CL, 59); P.wait_for_timeout(900); check("fifty-nine clears wait in the browser", logs() == n1 and out() == 59, (logs() - n1, out()))
        P.evaluate(CL, 1); P.wait_for_timeout(1200); check("the sixtieth sends them all, fifty a parcel", logs() == n1 + 2 and out() == 0, (logs() - n1, out()))
        P.evaluate(CL, 1); P.wait_for_timeout(300); check("one clear alone is due when a parcel is long overdue", P.evaluate("()=>{const n=Date.now;const a=BOARD.due();Date.now=()=>n()+1351e3;const b=BOARD.due();Date.now=n;return[a,b]}") == [False, True])
        # falling again and again on one stage is one event with a count
        P.evaluate("()=>{for(let i=0;i<30;i++){TEL.again('death','z',{mode:'endless',stage:95,wave:5});TEL.again('choice','z',{c:'retry',mode:'endless',stage:95})}}")
        x = P.evaluate("()=>JSON.parse(localStorage.homa_tel).out.map(e=>[e.k,e.stage,e.x])"); check("thirty falls are two lines", x == [["death", 95, 30], ["choice", 95, 30]], x); P.evaluate("()=>TEL.flushAll()"); P.wait_for_timeout(500)
        check("the count reaches the server", sql("SELECT json_extract(data,'$.x') x FROM events_all WHERE pid='leanbrowser00001' AND k='death'") == [{"x": 30}])
        # the result of a boss battle survives a server that cannot be reached and a lost answer
        FIGHT = "async()=>{const p=window.__p,j=await BOARD.boss(p);let r=newSeason(p,{sid:j.sid,seed:j.seed}),n=0;while(r.phase==='combat'&&n++<4000)r=executeSkill(r,autoChoose(r).mi);return{e:j.error,v:{...r.sea,cid:p.charId},dmg:r.seaResult&&r.seaResult.dmg}}"
        f = P.evaluate(FIGHT); check("a boss battle is fought", not f["e"] and f["dmg"], f); call("/__sql", "UPDATE bossruns SET t = t - 3000000 WHERE st = 0", "POST"); call("/__down", "1", "POST")
        j = P.evaluate("([v,d])=>BOARD.strike(v,d)", [f["v"], f["dmg"]]); check("kept while the server is busy", j.get("kept") == 1 and P.evaluate("()=>BOARD.hits()") == 1, j); call("/__down", "0", "POST")
        P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(6500); call("/__tick", "300000", "POST"); d = json.loads(call("/b/board")[1]); check("sent again after a reload, without a click", P.evaluate("()=>BOARD.hits()") == 0 and [x["sea"] for x in d["top"]] == [f["dmg"]], d["top"][:1])
        body = {"id": "leanbrowser00001", "era": 2, "v": "1.1.3c", "sid": f["v"]["sid"], "acts": f["v"]["acts"], "dmg": f["dmg"], "eng": P.evaluate("()=>ENGINE_VER")}
        j = json.loads(call("/b/strike", json.dumps(body), "POST")[1]); check("sent twice, the second answer says the same", j.get("ok") == 1 and j["best"] == f["dmg"] and j["rank"] == 1, j)
        # the board: twenty at most, one question of twenty rows, and the last list when the database is down
        for i in range(25): call("/__sql", f"INSERT INTO heroes (hid, pid, season, name, card, status, best, sea, seat) VALUES ('{i:028x}','p{i}','1.1.5b','n{i}','null','ok',20,{100 + i},{i})", "POST")
        call("/__seen", "", "POST"); d2 = json.loads(call("/b/board")[1]); check("a second look within the minute asks nothing", d2["t"] == d["t"] and d2["top"] == d["top"] and not json.loads(call("/__seen", "", "POST")[1]))
        d2 = json.loads(call("/b/board?copy=2")[1]); q = json.loads(call("/__seen", "", "POST")[1]); check("another copy of the Worker reads the same list, one row", d2["top"] == d["top"] and d2["t"] == d["t"] and not [x for x in q if "FROM heroes" in x], q)
        call("/__tick", "300000", "POST"); d2 = json.loads(call("/b/board")[1]); q = [x for x in json.loads(call("/__seen", "", "POST")[1]) if "FROM heroes" in x]; check("the next minute is one question, along the index", len(q) == 1 and "LIMIT 20" in q[0] and "heroes_sea" in str(json.loads(call("/__all", "EXPLAIN QUERY PLAN " + q[0].replace("?", "'s'"), "POST")[1])), q)
        call("/__down", "1", "POST"); s1, d3 = call("/b/board"); check("the list stays readable when the database is down", s1 == 200 and json.loads(d3)["t"] == d2["t"]); call("/__down", "0", "POST")
        call("/b/retire", json.dumps({"id": "p3", "era": 2, "hid": "f" * 28, "keep": 0}), "POST"); check("near is gone but still answered", json.loads(call("/b/near?pw=1")[1])["near"] == [])
        # nothing asked in normal play may walk through a table that grows
        plans = {}
        for q in json.loads(call("/__seen", "", "POST")[1]):
            if re.match(r"\s*(SELECT|UPDATE|INSERT)", q) and "sqlite_master" not in q:
                p = sql("EXPLAIN QUERY PLAN " + re.sub(r"\?\d*", "1", q)); bad = [x["detail"] for x in p if re.match(r"SCAN (tickets|sources|saves|evb|heads|meter|pvp|duels|bossruns|feedback)\b", x["detail"])]
                if bad: plans[q[:80]] = bad
        check("no question walks through a growing table", not plans, plans); check("no errors", not [x for x in g.errors if "Failed to load" not in x], g.errors[:3])
        # v1.1.5c: the server does not know of the agreement (the event was lost in an outage). The game used to ask five questions after every stage, for ever
        ID3 = "leanlost00000001"; P.evaluate("i=>{localStorage.setItem('homa_tel',JSON.stringify({id:i,seq:900,out:[],chars:{},nChar:1,l1:'yes',l2:'yes',v1:'9',v2:'9',ce:'2026-12-22b'}));localStorage.removeItem('homa_board');Storage.prototype.setItem=()=>{}}", ID3)   # nothing the old page writes while it leaves may cover this
        P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500); P.evaluate("()=>{window.__p={...JSON.parse(localStorage.homa_save),charId:'lostone',boardChain:null,tk:null}}"); seen.clear()
        r = P.evaluate("async()=>{const p=window.__p,o=[];for(let i=0;i<12;i++){p.boardChain=BOARD.clear(p,20+i);TEL.l2('stage','lostone',{mode:'endless',stage:20+i,sec:5});if(!BOARD.pubHeld()&&!BOARD.published('lostone'))o.push((await BOARD.publish(p)).ok||0)}await TEL.flushAll();return o}")
        check("it heals by itself and enters the board", 1 in r and sql(f"SELECT l2 FROM meter WHERE pid='{ID3}'") == [{"l2": 1}] and P.evaluate("()=>!!BOARD.published('lostone')"), r); check("with few questions", len(seen) <= 9, seen)
        check("the agreement is written down", len(sql(f"SELECT 1 FROM events_all WHERE pid='{ID3}' AND k='consent' AND lvl=2")) >= 1); ST12 = f"SELECT SUM(CASE k WHEN 'run' THEN json_array_length(json_extract(data,'$.rows')) ELSE 1 END) n FROM events_all WHERE pid='{ID3}' AND k IN ('stage','run')"; check("nothing of the queue is lost", sql(ST12)[0]["n"] == 12, sql(ST12))
        call("/__sql", f"DELETE FROM meter WHERE pid='{ID3}'; DELETE FROM evb WHERE pid='{ID3}'; UPDATE heroes SET status='removed', why='replaced' WHERE pid='{ID3}'", "POST"); P.evaluate("()=>{const b=JSON.parse(localStorage.homa_board);b.pub={};localStorage.homa_board=JSON.stringify(b)}"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500); seen.clear()
        r = P.evaluate("async p=>{let n=0;for(let i=0;i<30;i++){TEL.l2('stage','x',{mode:'endless',stage:i+1,sec:5});await TEL.flushAll()}for(let i=0;i<30;i++)if(!BOARD.pubHeld()){n++;await BOARD.publish(p)}return n}", P.evaluate("()=>JSON.parse(localStorage.homa_save)"))
        check("a refused entry waits", r <= 2 and len([x for x in seen if x == "/b/publish"]) <= 2, (r, seen)); check("told again in the next parcel", len([x for x in seen if x == "/e"]) <= 32 and sql(f"SELECT l2 FROM meter WHERE pid='{ID3}'") == [{"l2": 1}])
        # a very fast browser: only the head of the chain moves
        r = P.evaluate("async()=>{const p={...JSON.parse(localStorage.homa_save),charId:'fastone',boardChain:null,tk:null};await BOARD.sync(p,{now:1,save:false});for(let i=0;i<200;i++){p.boardChain=BOARD.clear(p,20);if(i%10===9){let k=0;while(BOARD.waiting()&&k++<20)await BOARD.flush()}}return[BOARD.hid('fastone'),p.boardChain.head,BOARD.waiting()]}")
        h = sql(f"SELECT seq, h, n, hi FROM heads WHERE hid='{r[0]}'")[0]; check("the chain goes on in one row", h == {"seq": 200, "h": r[1], "n": 200, "hi": 20} and r[2] == 0, (h, r))
    call("/forget", json.dumps({"id": "leanbrowser00001"}), "POST"); check("forget takes the new rows along", not sql("SELECT 1 FROM evb WHERE pid='leanbrowser00001' UNION SELECT 1 FROM meter WHERE pid='leanbrowser00001'") and not sql(f"SELECT 1 FROM heads WHERE hid='{hid}'"))
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
