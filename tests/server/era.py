"""The one new start of v1.1.4: the Worker moves the v1.1.3 tables aside once, whole, and nothing of the old era gets back in.

  cd tests/server && python3 era.py
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
tmp = tempfile.mkdtemp(); shutil.copy(os.path.join(ROOT, "server", "worker.js"), os.path.join(tmp, "worker.mjs"))
sql = open(os.path.join(ROOT, "server", "schema.sql"), encoding="utf8").read(); sql = sql[:sql.index("-- v1.1.4: the era")]   # the database as v1.1.3 left it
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
try:
    rc = hashlib.sha256(b"ABCDEFGHJK").hexdigest(); A = "a" * 28; B = "b" * 28
    call("/__sql", f"""CREATE TABLE duels (did TEXT PRIMARY KEY, pid TEXT, atk TEXT, def TEXT, card TEXT, seed INTEGER, t INTEGER, st INTEGER DEFAULT 0, note TEXT); CREATE INDEX duels_pid ON duels (pid, t);
      INSERT INTO heroes (hid, pid, season, name, best, status, rc) VALUES ('{A}','oldbrowser0001','1.1.3','Old One',62,'ok','{rc}'),('{B}','oldbrowser0002','1.1.3','Old Two',40,'ok','x');
      INSERT INTO saves VALUES ('{A}','oldbrowser0001','{rc}','{{"charId":"q"}}','1.1.3c',5); INSERT INTO clears (hid,seq,h,st) VALUES ('{A}',1,'h1',20),('{A}',2,'h2',21),('{B}',1,'h3',20);
      INSERT INTO reports VALUES ('{A}','oldbrowser0002','x',1); INSERT INTO pvp (season, atk, def, win) VALUES ('1.1.3','{A}','{B}',1);
      INSERT INTO events (pid, seq, k, lvl, rcv) VALUES ('oldbrowser0001', 1, 'consent', 2, 1);""")
    out = []; th = [threading.Thread(target=lambda: out.append(call("/b/board", method="GET"))) for _ in range(6)]; [t.start() for t in th]; [t.join() for t in th]   # several requests at once
    check("the board opens empty", all(s == 200 and b["total"] == 0 and b["season"] == "1.1.4" for s, b in out), out)
    n = {t: q(f"SELECT COUNT(*) n FROM {t}")[0]["n"] for t in ("heroes", "saves", "clears", "reports", "duels", "heroes_1_1_3", "saves_1_1_3", "clears_1_1_3", "reports_1_1_3", "duels_1_1_3", "pvp", "events")}
    check("old rows are in the archive, whole", [n[t + "_1_1_3"] for t in ("heroes", "saves", "clears", "reports", "duels")] == [2, 1, 3, 1, 0], n)
    check("the new tables are empty; duel results and play data stay", [n[t] for t in ("heroes", "saves", "clears", "reports", "duels")] == [0] * 5 and n["pvp"] == 1 and n["events"] == 1, n)
    ix = {x["name"]: x["tbl_name"] for x in q("SELECT name, tbl_name FROM sqlite_master WHERE type='index' AND sql IS NOT NULL")}
    check("the new tables have their indexes", all(ix.get(i) == t for i, t in (("heroes_board", "heroes"), ("heroes_pid", "heroes"), ("clears_head", "clears"), ("saves_rc", "saves"), ("saves_pid", "saves"), ("duels_pid", "duels"))), ix)
    s, b = call("/b/restore", {"id": "newbrowser0001", "rc": "ABCDE-FGHJK"}); check("an old code is refused with its reason", s == 404 and b["error"] == "era", (s, b))
    s, b = call("/b/restore", {"id": "newbrowser0001", "rc": "ZZZZZ-ZZZZZ"}); check("a wrong code is still a wrong code", b["error"] == "code", b)
    for p in ("/b/log", "/b/publish", "/b/save", "/b/duel"):
        s, b = call(p, {"id": "oldbrowser0001", "v": "1.1.3c", "hid": A, "ev": [], "save": "{}", "atk": A, "def": B}); check(f"an old game is refused at {p}", s == 409 and b["error"] == "version", (s, b))
    s, b = call("/b/save", {"id": "oldbrowser0001", "era": 2, "hid": A, "save": json.dumps({"charId": "q", "elemId": "fire"})}); check("an old save cannot come in through a new game", b["error"] == "save", (s, b))
    s, b = call("/forget", {"id": "oldbrowser0001"}); n = [q(f"SELECT COUNT(*) n FROM {t}_1_1_3")[0]["n"] for t in ("heroes", "saves", "clears")]
    check("deleting a browser's data reaches the archive", b.get("ok") == 1 and n == [1, 0, 1], (b, n))
finally: srv.kill(); shutil.rmtree(tmp, ignore_errors=True)
# a new database (schema.sql with its era) is never moved aside
tmp = tempfile.mkdtemp(); shutil.copy(os.path.join(ROOT, "server", "worker.js"), os.path.join(tmp, "worker.mjs"))
srv = subprocess.Popen(["node", os.path.join(HERE, "serve.mjs"), os.path.join(ROOT, "server", "schema.sql"), os.path.join(tmp, "worker.mjs")], stdout=subprocess.PIPE); srv.stdout.readline()
try: call("/b/board", method="GET"); check("a new database is left as it is", not q("SELECT name FROM sqlite_master WHERE name LIKE '%1_1_3'"))
finally: srv.kill(); shutil.rmtree(tmp, ignore_errors=True)
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
