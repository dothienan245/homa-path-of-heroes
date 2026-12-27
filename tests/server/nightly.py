"""v1.1.6d: a database of v1.1.6c gets the new tables by itself, and the nightly clean-up drops what is no longer needed and nothing else.

  cd tests/server && python3 nightly.py
"""
import json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", ".."); tmp = tempfile.mkdtemp()
open(os.path.join(tmp, "worker.mjs"), "w", encoding="utf8").write(open(os.path.join(ROOT, "server", "worker.js"), encoding="utf8").read())
now = int(time.time() * 1000); DAY = 86400000
open(os.path.join(tmp, "rows.sql"), "w").write(f"""DROP TABLE IF EXISTS boards; DROP TABLE IF EXISTS clocks; UPDATE eras SET t = {now - 3 * DAY} WHERE n = 3;
CREATE TABLE saves_1_1_3 AS SELECT * FROM saves; INSERT INTO saves_1_1_3 (hid, pid, data) VALUES ('old','p','x');
INSERT INTO events (pid, seq, k, lvl, t, data, rcv) VALUES ('oldbrowser0001', 1, 'sum', 1, 1, '{{}}', {now - 9 * DAY});
INSERT INTO evb (pid, s0, s1, n, data, rcv) VALUES ('oldbrowser0001', 2, 2, 1, '[{{"s":2,"k":"stage","lvl":2,"t":1,"mode":"endless","stage":9,"sec":7}}]', {now - 5 * DAY}), ('newbrowser0001', 1, 2, 1, '[{{"s":1,"s1":3,"k":"run","lvl":2,"t":1,"mode":"endless","art":"flame","rows":[[30,8,10,500,0],[31,9,10,500,1]]}},{{"s":4,"k":"stage","lvl":2,"t":1,"mode":"endless","stage":32,"sec":9,"farm":5}}]', {now - DAY});
INSERT INTO meter (pid, hr, n, l2) VALUES ('newbrowser0001', 0, 0, 1);
INSERT INTO clears (hid, seq, h) VALUES ('{"a" * 28}', 1, 'x'); INSERT INTO heads (hid, season, hi) VALUES ('{"a" * 28}', '1.1.5b', 44);
INSERT INTO heroes (hid, pid, season, name, code, card, status, best, sea, seat) VALUES ('{"a" * 28}', 'newbrowser0001', '1.1.5b', 'A', '0001', 'null', 'ok', 44, 500, 5);
INSERT INTO saves (hid, pid, rc, data, t) VALUES ('{"a" * 28}', 'newbrowser0001', 'rc', '{{}}', {now - DAY}), ('{"b" * 28}', 'q', 'rd', '{{}}', {now - 340 * DAY});
INSERT INTO bossruns (sid, hid, pid, t, st, dmg, acts, card) VALUES ('best', '{"a" * 28}', 'newbrowser0001', {now - 90 * DAY}, 1, 500, '01', 'null'), ('other', '{"a" * 28}', 'newbrowser0001', {now - 9 * DAY}, 1, 400, NULL, NULL), ('fresh', '{"a" * 28}', 'newbrowser0001', {now - DAY}, 3, NULL, NULL, NULL);
INSERT INTO duels (did, pid, t, st) VALUES ('d1', 'q', {now - 3 * DAY}, 1), ('d2', 'q', {now - 1000}, 0), ('d3', 'q', {now - 8 * DAY}, 0); INSERT INTO pvp (season, win) VALUES ('1.1.4', 1);
INSERT INTO feedback (pid, text, save, rcv) VALUES ('q', 'hello', 'big', {now - 130 * DAY});""")
srv = subprocess.Popen(["node", os.path.join(HERE, "serve.mjs"), os.path.join(HERE, "schema_1_1_6c.sql"), os.path.join(tmp, "worker.mjs"), os.path.join(tmp, "rows.sql")], stdout=subprocess.PIPE); srv.stdout.readline()
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def call(u, data=None, m="GET"):
    try:
        with op.open(urllib.request.Request("http://127.0.0.1:8799" + u, data=data.encode() if data else None, method=m, headers={"origin": "http://localhost:8765"})) as x: return x.status, x.read(), x.headers.get("x-db")
    except urllib.error.HTTPError as e: return e.code, e.read(), None
sql = lambda q: json.loads(call("/__all", q, "POST")[1]); ok = True
def check(n, c, i=""):
    global ok; ok = ok and bool(c); print(("PASS " if c else "FAIL ") + n, "" if c else i)
tables = lambda: {x["name"] for x in sql("SELECT name FROM sqlite_master WHERE type IN ('table','view')")}
try:
    s, b, d = call("/b/board"); b = json.loads(b); check("the first question makes what is new and answers", s == 200 and [x["best"] for x in b["top"]] == [44] and {"vault", "sources", "tickets", "boards", "clocks"} <= tables(), (s, b)); check("few statements", int(d.split()[0]) <= 15, d)   # one step for every version that added tables
    check("nothing is dropped by a player's question", {"events", "clears", "saves_1_1_3", "heroes_1_1_5"} <= tables()); call("/b/board?copy=2"); check("a second copy of the Worker makes no second key", sql("SELECT COUNT(*) n FROM vault") == [{"n": 1}])
    call("/__night", "", "POST"); t = tables(); check("the night drops the old tables", not [x for x in t if re.search(r"_1_1_[35]$|^events$|^clears$", x)], t)
    check("play data of the rules before v1.1.5b is gone, the rest stays", [x["pid"] for x in sql("SELECT pid FROM evb")] == ["newbrowser0001"])
    check("the views read alone and packed stages", sql("SELECT stage, sec, times FROM stages ORDER BY stage") == [{"stage": 30, "sec": 8, "times": 1}, {"stage": 31, "sec": 9, "times": 1}, {"stage": 32, "sec": 9, "times": 5}], sql("SELECT * FROM stages"))
    for q in [q for q in re.split(r";\s*(?:\n|$)", re.sub(r"(?m)^--.*$", "", open(os.path.join(ROOT, "server", "queries.sql"), encoding="utf-8").read())) if q.strip()]: sql(q)
    check("the best battle stays, the others go", sorted(x["sid"] for x in sql("SELECT sid FROM bossruns")) == ["best", "fresh"], sql("SELECT sid FROM bossruns")); check("duels", [x["did"] for x in sql("SELECT did FROM duels")] == ["d2"] and sql("SELECT COUNT(*) n FROM pvp") == [{"n": 1}])
    check("saves, heroes and best stages stay", [x["hid"][0] for x in sql("SELECT hid FROM saves")] == ["a"] and sql("SELECT best, sea FROM heroes") == [{"best": 44, "sea": 500}] and sql("SELECT hi FROM heads") == [{"hi": 44}])
    check("a message stays without its old save", sql("SELECT text, save FROM feedback") == [{"text": "hello", "save": None}]); n = sql("SELECT t FROM eras WHERE n = 5"); call("/__night", "", "POST"); check("the next night drops nothing again", sql("SELECT t FROM eras WHERE n = 5") == n and tables() == t)
    s, b, d = call("/forget", json.dumps({"id": "newbrowser0001"}), "POST"); check("forget works without the old tables", s == 200 and not sql("SELECT 1 FROM heroes") and not sql("SELECT 1 FROM evb"), b)
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
