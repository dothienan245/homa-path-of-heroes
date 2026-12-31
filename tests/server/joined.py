"""The game and its server in one Worker (v1.1.5d), run by Cloudflare's own local runner with wrangler.jsonc and an empty local database,
together with homa-telemetry as it is now (server/forward.js). Needs wrangler:  npx wrangler@4  (or WRANGLER=/path/to/wrangler)

  cd tests/server && python3 joined.py
"""
import json, os, re, shutil, signal, subprocess, sys, tempfile, time, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tests", "e2e"))
from harness import Game
from playwright.sync_api import sync_playwright
W = os.environ.get("WRANGLER"); W = [W] if W else ["npx", "--yes", "wrangler@4"]; ENV = {**os.environ, "CI": "1", "WRANGLER_SEND_METRICS": "false", "NO_PROXY": "localhost,127.0.0.1"}
TEL = "https://con-duong-anh-hung.do-thienan-contact.workers.dev"; ok = True
def check(n, v, more=None):
    global ok; ok = ok and bool(v); print("PASS" if v else "FAIL", n, "" if v else more)
tmp = tempfile.mkdtemp(); site = os.path.join(tmp, "site"); fwd = os.path.join(tmp, "fwd"); os.makedirs(fwd); os.makedirs(site)
files = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True).stdout.split("\n")
for f in files:   # the folder as Cloudflare gets it from GitHub
    if f and os.path.isfile(os.path.join(ROOT, f)): os.makedirs(os.path.dirname(os.path.join(site, f)), exist_ok=True); shutil.copy(os.path.join(ROOT, f), os.path.join(site, f))
shutil.copy(os.path.join(ROOT, "server", "forward.js"), fwd)
json.dump({"name": "homa-telemetry", "main": "forward.js", "compatibility_date": "2026-12-20", "services": [{"binding": "GAME", "service": "con-duong-anh-hung"}]}, open(os.path.join(fwd, "wrangler.json"), "w"))
r = subprocess.run([*W, "d1", "execute", "homa-telemetry", "--local", "--persist-to", tmp + "/db", "--file", "server/schema.sql", "--yes"], cwd=site, env=ENV, capture_output=True, text=True)
# v1.1.6g: the hero of this test wears gear that never dropped: it counts as one from before (see serve.mjs)
open(os.path.join(tmp, "older.sql"), "w").write("CREATE TRIGGER older AFTER INSERT ON fresh BEGIN INSERT OR IGNORE INTO elders (hid) VALUES (NEW.hid); DELETE FROM fresh WHERE hid = NEW.hid; END;"); subprocess.run([*W, "d1", "execute", "homa-telemetry", "--local", "--persist-to", tmp + "/db", "--file", os.path.join(tmp, "older.sql"), "--yes"], cwd=site, env=ENV, capture_output=True, text=True)
check("the database is made", r.returncode == 0, r.stdout[-500:] + r.stderr[-800:])
def start(port, *cfg):
    log = open(f"{tmp}/{port}.log", "w"); p = subprocess.Popen([*W, "dev", *[x for c in cfg for x in ("-c", c)], "--port", str(port), "--ip", "127.0.0.1", "--persist-to", tmp + "/db", "--inspector-port", str(port + 1000)], cwd=site, env=ENV, stdout=log, stderr=log, stdin=subprocess.DEVNULL, start_new_session=True)
    for _ in range(120):
        if "Ready on" in open(log.name).read(): return p
        time.sleep(.5)
    print(open(log.name).read()[-3000:]); return p
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def call(path, data=None, port=8765, origin="http://localhost:8765", method=None, host=None):
    r = urllib.request.Request(f"http://127.0.0.1:{port}{path}", data=data.encode() if data else None, method=method or ("POST" if data else "GET"), headers={**({"origin": origin} if origin else {}), **({"host": host} if host else {}), "content-type": "text/plain"})
    try:
        with opener.open(r) as x: return x.status, x.read(), dict((k.lower(), v) for k, v in x.headers.items())
    except urllib.error.HTTPError as e: return e.code, e.read(), dict((k.lower(), v) for k, v in e.headers.items())
# v1.1.6j: this test writes a clear down without having fought, so here a new best stage needs no battle (see serve.mjs; best.py tries the real rule)
_w = os.path.join(site, "server", "worker.js"); _t = open(_w, encoding="utf-8").read(); assert "const free = Math.max(" in _t; os.path.islink(_w) and os.unlink(_w); open(_w, "w", encoding="utf-8").write(_t.replace("const free = Math.max(", "const free = Math.max(1e6, "))
srvs = [start(8765, site + "/wrangler.jsonc"), start(8766, fwd + "/wrangler.json", site + "/wrangler.jsonc")]
try:
    ver = re.search(r'CHANGE_LOGS=\[\s*\{ver:"(v[\d.]+[a-z]?)"', open(os.path.join(ROOT, "src/ui/changelog.jsx"), encoding="utf-8").read())[1]
    s, b, h = call("/"); check("the game's page", s == 200 and b == open(os.path.join(ROOT, "index.html"), "rb").read() and h.get("x-content-type-options") == "nosniff", (s, len(b), h))
    s, b, h = call("/assets/lib/react-18.3.1.min.js"); check("libraries are kept for a year", s == 200 and h["cache-control"] == "public, max-age=31536000, immutable" and "javascript" in h["content-type"], h)
    s, b, h = call("/version.json"); check("the version file, never kept", s == 200 and json.loads(b)["v"] == ver and h.get("cache-control") == "no-store", (s, b, h))
    s, b, h = call("/assets/lib/be-vietnam-pro-vietnamese-500-normal.woff2"); check("the font", s == 200 and b[:4] == b"wOF2", (s, h))
    s, b, h = call("/here.json"); check("the old page still finds the new one", s == 200 and json.loads(b)["game"] == "path-of-heroes" and h.get("access-control-allow-origin") == "https://dothienan245.github.io", (s, h))
    for x in ["/server/worker.js", "/server/worker.src.js", "/src/files.json", "/CLAUDE.md", "/wrangler.jsonc", "/tests/server/joined.py", "/nothing", "/.git/config", "/package.json"]:
        s, b, h = call(x); check("not published: " + x, s == 404, (s, b[:80]))
    s, b, h = call("/config"); j = json.loads(b); check("the server tells its version", s == 200 and j["gv"] == ver and j["pause"] is False and j["eng"], j)
    s, b, h = call("/b/board"); j = json.loads(b); check("the board answers", s == 200 and j["top"] == [] and j["gv"] == ver, j)
    s, b, h = call("/e", "{}", origin="https://elsewhere.example"); check("another site is refused", s == 403, (s, b))
    s, b, h = call("/e", "{}", origin=None); check("no origin is refused", s == 403, (s, b))
    for x, y in [("con-duong-anh-hung.do-thienan-contact.workers.dev", 200), ("dev-con-duong-anh-hung.do-thienan-contact.workers.dev", 404), ("1a2b3c4d-con-duong-anh-hung.do-thienan-contact.workers.dev", 404)]:
        s, b, h = call("/b/board", host=x); check(f"{x.split('.')[0]}: {'answers' if y == 200 else 'a preview touches no data'}", s == y, (s, b[:100]))
    # the old address passes everything on, and shows nothing of the game itself
    s, b, h = call("/config", port=8766); check("old address: passes on", s == 200 and json.loads(b)["gv"] == ver, (s, b[:200]))
    s, b, h = call("/", port=8766); check("old address: no second copy of the game", s == 404, (s, b[:80]))
    s, b, h = call("/b/publish", '{"id":"x"}', port=8766, origin=TEL); check("old address: a post keeps its origin", s == 400 and h.get("access-control-allow-origin") == TEL and json.loads(b)["error"] == "id", (s, b, h))
    s, b, h = call("/e", None, port=8766, origin=TEL, method="OPTIONS"); check("old address: a browser may ask first", s == 204 and h.get("access-control-allow-origin") == TEL, (s, h))
    with sync_playwright() as pw:
        def play(html, name, port, host):
            g = Game(pw, html, name); P = g.page; bad = []
            def wire(route):
                st, body, hd = call(route.request.url.split(".dev", 1)[1], route.request.post_data, port, method=route.request.method); (bad.append((route.request.url, st, body[:200])) if st >= 400 else None)
                route.fulfill(status=st, body=body, headers={"content-type": "application/json", "access-control-allow-origin": "*"})
            P.route(host + "/**", wire); g.open(); g.create_char(); P.wait_for_timeout(800)
            r = P.evaluate("""async()=>{TEL.consent(2,true,{best:25});await new Promise(r=>setTimeout(r,900));const p={...JSON.parse(localStorage.homa_save),storyCleared:true,cl:40,boardChain:null};p.achievements={...p.achievements,kills:9e5,stages:9e4};
              for(let i=0;i<4;i++)p.boardChain=BOARD.clear(p,20+i);const j=await BOARD.publish(p),b=await BOARD.board(),s=await BOARD.cloud(p,true);const f=await BOARD.find(Object.values(JSON.parse(localStorage.homa_board).rc)[0]);   // the game may have sent the copy by itself a moment ago: then the second one waits
              
              return{j,n:b&&b.total,s:s&&(s.ok===1||s.error==='rate')?1:0,f:!!(f&&f.save)}}""")
            return g, r, bad
        g, r, bad = play(os.path.join(ROOT, "index.html"), "new", 8765, TEL)
        check("a hero enters the board, its copy is kept and found again", r["j"].get("ok") == 1 and r["j"]["status"] == "ok" and r["s"] == 1 and r["f"] and not bad, (r, bad))
        f = g.page.evaluate("""async tel=>{const L=t=>document.fonts.load('16px "HoMa Chu"',t),a=await L('Đường'),b=await L('abc');
          return[a.length,b.length,[...a,...b].every(x=>x.status==='loaded'),performance.getEntriesByType('resource').map(x=>x.name).filter(x=>!x.startsWith('http://homa.test/')&&!x.startsWith(tel))]}""", TEL)
        check("the font is the game's own, nothing comes from another site", f[0] >= 2 and f[1] == 1 and f[2] and not f[3], f)
        check("no newer version, no notice", g.page.locator(".new-ver").count() == 0); check("no errors", not [e for e in g.errors if "Failed to load" not in e], g.errors[:3]); g.close()
        old = os.environ.get("OLD_HTML")   # a page of v1.1.5c, still open in a tab: git show v1.1.5c:index.html
        if old:
            g, r, bad = play(old, "old", 8766, "https://homa-telemetry.do-thienan-contact.workers.dev")
            check("an older tab goes on through the old address", r["j"].get("ok") == 1 and r["s"] == 1 and r["f"] and not bad, (r, bad)); g.close()
finally:
    for p in srvs:
        try: os.killpg(p.pid, signal.SIGTERM)
        except ProcessLookupError: pass
    shutil.rmtree(tmp, ignore_errors=True)
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
