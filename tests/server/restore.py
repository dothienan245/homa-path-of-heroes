"""Recovery code test (v1.1.3c): the code alone brings the whole hero back in a new browser. Runs server/worker.js locally.

  cd tests/server && python3 restore.py
"""
import base64, gzip, json, os, shutil, subprocess, sys, tempfile, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tests", "e2e"))
from harness import Game
from playwright.sync_api import sync_playwright
TEL = "https://con-duong-anh-hung.do-thienan-contact.workers.dev"
tmp = tempfile.mkdtemp(); shutil.copy(os.environ.get("WORKER") or os.path.join(ROOT, "server", "worker.js"), os.path.join(tmp, "worker.mjs"))
srv = subprocess.Popen(["node", os.path.join(HERE, "serve.mjs"), os.path.join(ROOT, "server", "schema.sql"), os.path.join(tmp, "worker.mjs")], stdout=subprocess.PIPE)
srv.stdout.readline()
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def unz(t): return gzip.decompress(base64.b64decode(t[2:])).decode() if t and t.startswith("z:") else t
def call(url, data=None, method="GET"):
    r = urllib.request.Request("http://127.0.0.1:8799" + url, data=data.encode() if data else None, method=method, headers={"origin": "http://localhost:8765"})
    try:
        with opener.open(r) as x: return x.status, x.read()
    except urllib.error.HTTPError as e: return e.code, e.read()
def wire(g):
    def h(route):
        st, body = call(route.request.url.replace(TEL, ""), route.request.post_data, route.request.method)
        route.fulfill(status=st, body=body, headers={"content-type": "application/json", "access-control-allow-origin": "*"})
    g.page.route(TEL + "/**", h)
MAKE = r"""async ([school,elem,best])=>{
 TEL.consent(2,true,{best});await new Promise(r=>setTimeout(r,600));
 let p=newPlayer(elem);const sc=MARTIAL_SCHOOLS.find(x=>x.id===school);
 p.martial={id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"epic",scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0}))};
 p.cl=40;p.masteryLv=30;p.storyCleared=true;p.buffs=[{id:"b1.1"},{id:"b2.11"}];
 p.equips=EQUIP_SLOTS.map(sl=>{let e=makeEquip(20,"endless",{slot:sl.id,rarity:"legend"});e.level=12;return e});
 const real=Date.now;let fake=real()-7200e3;Date.now=()=>fake;
 for(let st=1;st<=best;st++){fake+=20e3;p.boardChain=BOARD.clear(p,st)}
 Date.now=real;p.achievements={...p.achievements,endlessBest:best,kills:9e5,stages:9e4};window.__p=p;
 {const j=await(await fetch(TEL_URL+"/b/ticket",{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),hid:BOARD.hid(p.charId),best,old:[...p.equips,p.martial].map(oldKey)})})).json();p.tk=takeTicket(null,j)}   // v1.1.6f: clears count only for a hero with a ticket, as in the game
 for(let i=0;i<6;i++){await BOARD.flush();await new Promise(r=>setTimeout(r,150))}
 const j=await BOARD.publish(p);saveToLS(p);return[BOARD.hid(p.charId),j.ok,powerOf(p)|0,pvpPower(p)|0]}"""
ok = True
def check(name, cond, info=""):
    global ok; ok = ok and bool(cond); print(("PASS " if cond else "FAIL ") + name, info if not cond else "")
def tel(i): return f"()=>localStorage.setItem('homa_tel',JSON.stringify({{id:'testrestore{i}aaaa',seq:0,out:[],chars:{{}},nChar:0,later1:'1.1.3c',later2:'1.1.6g'}}))"
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"r{i}") for i in range(2)]
        for i, x in enumerate(g):
            wire(x); x.open(); x.page.evaluate(tel(i)); x.page.reload(); x.page.wait_for_function("window.homaLoaded===true"); x.page.wait_for_timeout(300)
        a, b = g[0].page, g[1].page
        # a hero from before the server kept saves: board entry and code, no copy
        A = a.evaluate(MAKE, ["flame", "fire", 24]); code0 = a.evaluate("()=>BOARD.rc(window.__p.charId)")
        check("entered on the board with a code", A[1] and len(code0 or "") == 10, (A, code0))
        check("right code, no copy yet", b.evaluate("c=>BOARD.find(c)", code0).get("error") == "nosave")
        a.reload(); a.wait_for_function("window.homaLoaded===true"); a.wait_for_timeout(300)
        a.evaluate("()=>{const t=loadFromLS();window.__p=t}")
        a.locator(".hc-io button", has_text="Recovery code").click() if a.locator(".hc-io").count() else None
        a.wait_for_timeout(1500)
        if not a.locator(".rcv-m").count(): a.locator("button", has_text="Recovery code").first.click(); a.wait_for_timeout(800)
        a.locator(".rcv-m button", has_text="Save a copy now").click(); a.wait_for_timeout(900)
        code = a.evaluate("()=>BOARD.rc(window.__p.charId)"); shown = a.locator(".rcv-v").inner_text()
        check("the code stays the same and is shown", code == code0 and shown.replace("-", "") == code, (code0, code, shown))
        check("a copy time is shown", "Everything is saved" in a.locator(".rcv-m").inner_text(), a.locator(".rcv-m").inner_text()[:300])
        j = a.evaluate("()=>BOARD.cloud(window.__p,true)"); check("an unchanged hero is not sent twice", j is None or j.get("error") == "rate", j)
        if os.environ.get("SHOT"): a.screenshot(path=os.environ["SHOT"] + "_mine.png")
        # refused: another hero's id, not agreed, broken save
        H = A[0]
        def post(p, o): return json.loads(call(p, json.dumps({"v": "1.1.3c", "era": 2, **o}), "POST")[1])
        good = a.evaluate("()=>JSON.stringify({...window.__p,era:2})")
        check("a save that is not this hero is refused", post("/b/save", {"id": "testrestore0aaaa", "hid": H, "save": good.replace('"charId":"', '"charId":"x')}).get("error") == "save")
        check("no agreement, no copy", post("/b/save", {"id": "testrestore9aaaa", "hid": H, "save": good}).get("error") == "l2")
        # the new browser: from the first screen
        b.locator("button", has_text="Restore a hero with a code").click(); b.wait_for_timeout(200)
        b.locator(".rcv-in").fill("AAAAA-BBBBB"); b.locator(".rcv-m button", has_text="Find").click(); b.wait_for_timeout(500)
        check("a wrong code says so", "No hero matches" in b.locator(".rcv-m").inner_text())
        b.locator(".rcv-in").fill(f" {code[:5].lower()} {code[5:]}"); b.locator(".rcv-m button", has_text="Find").click(); b.wait_for_timeout(600)
        hit = b.locator(".rcv-hit").inner_text(); check("the hero is shown first", "Lv.40" in hit, hit)
        if os.environ.get("SHOT"): b.screenshot(path=os.environ["SHOT"] + "_hit.png")
        check("finding does not move the hero", post("/b/restore", {"id": "testrestore1aaaa", "rc": code}).get("ok") == 1 and a.evaluate("()=>BOARD.cloudInfo(window.__p.charId).moved") is False)
        b.locator(".rcv-m button", has_text="Bring this hero back").click(); b.wait_for_timeout(900)
        same = b.evaluate("s=>{const o=JSON.parse(s),p=loadFromLS();return [p.charId===o.charId,JSON.stringify(p.equips)===JSON.stringify(o.equips),p.cl===o.cl,JSON.stringify(p.boardChain)===JSON.stringify(o.boardChain),!p._imported]}", good)
        check("the whole hero is back on the main menu", all(same) and b.locator(".hub-home").count() == 1, same)
        a.wait_for_timeout(14500)
        j = a.evaluate("()=>BOARD.cloud(window.__p,true)"); check("the old browser can no longer overwrite it", j is None or j.get("error") == "owner", j)
        j = b.evaluate("async()=>{TEL.consent(2,true,{best:24});await new Promise(r=>setTimeout(r,500));const p=loadFromLS();return [await BOARD.cloud(p,true),await BOARD.publish(p)]}")
        check("the new browser owns the hero", j[0].get("ok") == 1 and j[0].get("rc") is None and j[1].get("error") in (None, "rate"), j)   # "rate" comes after the owner check
        # switching the copy off removes it; players who agreed earlier are covered and told once
        j = b.evaluate("async()=>{const p=loadFromLS();const ok=await BOARD.cloudSet(false,p.charId);return [ok,BOARD.cloudOn(),await BOARD.cloud(p,true)]}")
        check("switched off: the copy is gone", j == [True, False, None] and a.evaluate("c=>BOARD.find(c)", code).get("error") == "nosave", j)
        j = b.evaluate("async()=>{const p=loadFromLS();const t=JSON.parse(localStorage.getItem('homa_tel'));t.v2='1.1.2c';localStorage.setItem('homa_tel',JSON.stringify(t));localStorage.setItem('homa_board',JSON.stringify({...JSON.parse(localStorage.getItem('homa_board')),cloudOff:undefined,cloudTold:undefined}));return 1}")
        b.reload(); b.wait_for_function("window.homaLoaded===true"); b.wait_for_timeout(1800)
        check("an earlier agreement: copied by itself and told once", b.locator(".cloud-note").count() == 1 and a.evaluate("c=>BOARD.find(c)", code).get("ok") == 1, b.locator(".cloud-note").count())
        b.locator(".cloud-note button", has_text="OK").click(); b.reload(); b.wait_for_function("window.homaLoaded===true"); b.wait_for_timeout(500); check("the note does not come back", b.locator(".cloud-note").count() == 0)
        j = b.evaluate("async()=>{BOARD.forgetLocal();return TEL.forget()}"); check("deleting shared data deletes the copy", j and a.evaluate("c=>BOARD.find(c)", code).get("error") == "code", j)
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "429", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally:
    srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
