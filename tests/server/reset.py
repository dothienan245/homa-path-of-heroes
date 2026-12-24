"""The lists begin again with v1.1.5b: heroes, clears, reports, duels and season battles are moved aside once, whole; saves stay.

  cd tests/server && python3 reset.py
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
tmp = tempfile.mkdtemp(); shutil.copy(os.path.join(ROOT, "server", "worker.js"), os.path.join(tmp, "worker.mjs"))
sql = open(os.path.join(ROOT, "server", "schema.sql"), encoding="utf8").read(); sql = sql[:sql.index("-- v1.1.5b: the lists")]   # the database as v1.1.5 left it
open(os.path.join(tmp, "old.sql"), "w").write(sql)
srv = subprocess.Popen(["node", os.path.join(HERE, "serve.mjs"), os.path.join(tmp, "old.sql"), os.path.join(tmp, "worker.mjs")], stdout=subprocess.PIPE); srv.stdout.readline()
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def call(url, data=None, method="POST"):
    r = urllib.request.Request("http://127.0.0.1:8799" + url, data=(data if isinstance(data, str) else json.dumps(data)).encode() if data is not None else None, method=method, headers={"origin": "http://localhost:8765"})
    try:
        with opener.open(r) as x: return x.status, json.loads(x.read() or "{}")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or "{}")
q = lambda s: call("/__all", s)[1]
ok = True
def check(n, c, info=""):
    global ok; ok = ok and bool(c); print(("PASS " if c else "FAIL ") + n, "" if c else info)
A, B = "a" * 28, "b" * 28; rc = hashlib.sha256(b"ABCDEFGHJK").hexdigest()
def names(): return {x["name"] for x in q("SELECT name FROM sqlite_master WHERE type = 'table'")}
n = lambda t: q(f"SELECT COUNT(*) n FROM {t}")[0]["n"]
try:
    call("/__sql", f"""CREATE INDEX my_own ON clears (hid, seq);
      INSERT INTO heroes (hid, pid, season, name, code, card, best, status, rc, sea, seat) VALUES ('{A}','oldbrowser0001','1.1.4','First','0001','{{"v":1,"name":"First","elem":"wood"}}',62,'ok','{rc}',900,5),('{B}','oldbrowser0002','1.1.4','Second','0002','{{"v":1}}',40,'ok','x',500,6);
      INSERT INTO saves VALUES ('{A}','oldbrowser0001','{rc}','{{"charId":"q"}}','1.1.3c',5); INSERT INTO clears (hid,seq,season,h,st,brk,rcv) VALUES ('{A}',1,'1.1.4','h1',20,0,9),('{B}',1,'1.1.4','h3',20,0,9);
      INSERT INTO heads (hid, season, seq, h, hi, gi) VALUES ('{A}','1.1.4',1,'h1',20,'x'); INSERT INTO meter VALUES ('oldbrowser0001', 1, 1, 1);
      INSERT INTO bossruns VALUES ('s1','oldbrowser0001','{A}','{{"v":1,"name":"First"}}',7,5,1,900,30,NULL,'0121'),('s2','oldbrowser0002','{B}','{{"v":1,"name":"Second"}}',8,6,1,500,20,NULL,'01');
      INSERT INTO reports VALUES ('{A}','oldbrowser0002','x',1); INSERT INTO pvp (season, atk, def, win) VALUES ('1.1.4','{A}','{B}',1);""")
    out = []; th = [threading.Thread(target=lambda: out.append(call("/b/board", method="GET"))) for _ in range(6)]; [t.start() for t in th]; [t.join() for t in th]
    check("the board opens empty, the season goes on", all(s == 200 and b["top"] == [] and b["season"] == "1.1.5b" and b["over"] is False for s, b in out), out)
    T = ("heroes", "clears", "reports", "duels", "bossruns")
    check("old rows are in the archive, whole", [n(t + "_1_1_5") for t in T] == [2, 2, 1, 0, 2], [n(t + "_1_1_5") for t in T])
    check("the lists are empty; saves, duel results and agreements stay", [n(t) for t in T] == [0] * 5 and n("heads") == 0 and n("saves") == 1 and n("pvp") == 1 and n("meter") == 1)
    check("the best battle is kept with its card, seed and skills", q("SELECT card, seed, acts, dmg FROM bossruns_1_1_5 WHERE sid = 's1'")[0] == {"card": '{"v":1,"name":"First"}', "seed": 7, "acts": "0121", "dmg": 900})
    ix = {x["name"]: x["tbl_name"] for x in q("SELECT name, tbl_name FROM sqlite_master WHERE type='index' AND sql IS NOT NULL")}
    check("the new tables have their indexes", all(ix.get(i) == t for i, t in (("heroes_board", "heroes"), ("heroes_pid", "heroes"), ("clears_head", "clears"), ("bossruns_hid", "bossruns"), ("saves_rc", "saves"))) and "my_own" not in ix, ix)
    s, b = call("/b/run", {"id": "oldbrowser0002", "era": 2, "hid": A}); check("an old battle can no longer be watched", s in (403, 404), (s, b))
    s, b = call("/b/run", {"id": "oldbrowser0001", "era": 2, "hid": A}); check("also not by its own player", s == 404 and b["error"] == "none", (s, b))
    s, b = call("/b/restore", {"id": "newbrowser0001", "rc": "ABCDE-FGHJK"}); check("a recovery code still brings the save", b.get("ok") == 1 and b["hid"] == A, (s, b))
    s, b = call("/b/boss", {"id": "oldbrowser0001", "era": 2, "hid": A, "card": {}, "eng": "1.1.4"}); check("a game that was not reloaded is told so", s == 409 and b["error"] == "version", (s, b))
    s, b = call("/b/retire", {"id": "oldbrowser0002", "era": 2, "hid": B, "keep": 0}); check("deleting a hero reaches the archive", b.get("ok") == 1 and n("heroes_1_1_5") == 1 and n("bossruns_1_1_5") == 1 and n("clears_1_1_5") == 1, (s, b))
    s, b = call("/b/retire", {"id": "oldbrowser0002", "era": 2, "hid": A, "keep": 0}); check("nobody else can delete it", s == 403, (s, b))
    s, b = call("/b/retire", {"id": "oldbrowser0001", "era": 2, "hid": A, "keep": 1}); r = q("SELECT card FROM bossruns_1_1_5"); check("a kept copy loses its name", b.get("kept") == 1 and r == [{"card": '{"v":1}'}] and n("heroes_1_1_5") == 0, (s, b, r))
    s, b = call("/forget", {"id": "oldbrowser0001"}); check("deleting a browser's data reaches the archive", b.get("ok") == 1 and n("bossruns_1_1_5") == 0, (s, b))
finally: srv.kill(); shutil.rmtree(tmp, ignore_errors=True)
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
