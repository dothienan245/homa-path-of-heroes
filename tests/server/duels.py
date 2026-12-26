"""Hero Board server test (v1.1.3): runs server/worker.js locally (node:sqlite stands in for D1) with two real browsers.

  cd tests/server && python3 duels.py

Checks: a real duel is recorded with the server's own numbers; changed results, changed skills, a reused duel, another
browser's duel and an illegal card are refused; Power on the board is worked out by the server without rank blessings.
"""
import json, os, shutil, subprocess, sys, tempfile, urllib.error, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tests", "e2e"))
from harness import Game
from playwright.sync_api import sync_playwright
TEL = "https://con-duong-anh-hung.do-thienan-contact.workers.dev"
tmp = tempfile.mkdtemp(); shutil.copy(os.path.join(ROOT, "server", "worker.js"), os.path.join(tmp, "worker.mjs"))
srv = subprocess.Popen(["node", os.path.join(HERE, "serve.mjs"), os.path.join(ROOT, "server", "schema.sql"), os.path.join(tmp, "worker.mjs")], stdout=subprocess.PIPE)
srv.stdout.readline()
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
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
FIGHT = """async def=>{const j=await BOARD.duel(window.__p.charId,def);if(!j.ok)return j;let s=newDuel(window.__p,j.card,{did:j.did,seed:j.seed,hid:def});let g=0;
 while(s.phase==="combat"&&g++<400){const c=autoChoose(s);s=executeSkill({...s,targetIdx:0},c.mi)}return{pvp:s.pvp,win:s.pvpResult.win,res:s.pvpResult}}"""
REFORGE = r"""async ([slot,key])=>{const p=window.__p;p.equips=p.equips.map(e=>({...makeEquip(40,"endless",{slot:e.slot,rarity:"mythic"}),level:15}));
 const e=p.equips.find(x=>x.slot===slot),i=e.allSubStats.findIndex(x=>x.key===key);e.allSubStats[i>=0?i:0]={key,val:BASE_SUB.mythic[key][1],rolls:0};
 const st=p.achievements.endlessBest+1;p.achievements.endlessBest=st;p.boardChain=BOARD.clear(p,st);await BOARD.flush();await new Promise(r=>setTimeout(r,3300));
 const j=await BOARD.publish(p),h=await BOARD.hero(BOARD.hid(p.charId));return[j.ok,h.pw,pvpPower(p),BOARD.bad(p.charId),j]}"""
SEND = "async([v,win])=>BOARD.battle(v,win)"
ok = True
def check(name, cond, info=""):
    global ok; ok = ok and bool(cond); print(("PASS " if cond else "FAIL ") + name, info if not cond else "")
try:
    with sync_playwright() as pw:
        gs = []
        for i in range(2):
            g = Game(pw, os.path.join(ROOT, "index.html"), f"g{i}"); wire(g); g.open(); gs.append(g)
            g.page.evaluate(f"()=>localStorage.setItem('homa_tel',JSON.stringify({{id:'testbrowser{i}aaaa',seq:0,out:[],chars:{{}},nChar:0,l1:'yes',l2:'yes',v1:'9',v2:'9'}}))"); g.page.reload(); g.page.wait_for_function("window.homaLoaded===true")
        a, b = gs[0].page, gs[1].page
        A = a.evaluate(MAKE, ["flame", "fire", 24]); B = b.evaluate(MAKE, ["iron", "metal", 22])
        check("both heroes entered", A[1] and B[1], (A, B))
        top = {h: json.loads(call("/b/hero?hid=" + h, method="GET")[1])["pw"] for h in (A[0], B[0])}
        check("board Power is the server's and equals the main menu", top.get(A[0]) == A[3] and A[3] == A[2], (top, A))
        for i in range(6):
            f = a.evaluate(FIGHT, B[0]); j = a.evaluate(SEND, [f["pvp"], f["win"]])
            check(f"duel {i + 1} accepted ({len(f['pvp']['acts'])} skills)", j.get("ok") == 1 and j.get("win") == f["win"], (j, f["res"]))
        rows = json.loads(call("/__dump")[1])["pvp"]; last = rows[-1]
        check("recorded with the server's numbers", len(rows) == 6 and last["turns"] == f["res"]["turns"] and abs(last["hp_a"] - f["res"]["hpA"]) < 1e-9 and last["atk_pw"] == A[3], last)
        j = a.evaluate(SEND, [f["pvp"], f["win"]]); check("the same duel is not recorded twice", j.get("dup") == 1, j)
        f = a.evaluate(FIGHT, B[0]); j = a.evaluate(SEND, [f["pvp"], not f["win"]]); check("a changed result is refused", j.get("error") == "mismatch", j)
        f = a.evaluate(FIGHT, B[0]); v = dict(f["pvp"]); v["acts"] = v["acts"] + "000"; j = a.evaluate(SEND, [v, f["win"]]); check("extra skills are refused", j.get("error") == "mismatch", j)
        f = a.evaluate(FIGHT, B[0]); v = json.loads(json.dumps(f["pvp"])); v["atk"]["eq"][0]["sub"][0][1] = 9999; j = a.evaluate(SEND, [v, True]); check("an illegal card is refused", j.get("error") == "card", j)
        f = a.evaluate(FIGHT, B[0]); j = b.evaluate(SEND, [f["pvp"], f["win"]]); check("another browser cannot send it", j.get("error") == "none", j)
        st, body = call("/b/battle", json.dumps({"v": "1.1.2c", "id": "testbrowser0aaaa", "atk": A[0], "def": B[0], "r": {"win": True}}), "POST"); check("an old game is told to reload", st == 409, body)
        d = json.loads(call("/__dump")[1]); check("nothing else was recorded", len(d["pvp"]) == 6, len(d["pvp"]))
        j = b.evaluate("async()=>{await new Promise(r=>setTimeout(r,3300));const p=window.__p;p.elemId='earth';p.elem=ELEM_MAP.earth;const r=await BOARD.publish(p);const h=await BOARD.hero(BOARD.hid(p.charId));const again=await BOARD.publish(p);return [r.ok,h.elem,again.error,r]}")
        check("a changed faction shows at once, other updates keep the 10 minutes", j[:3] == [1, "earth", "rate"], j)
        # reforged gear: one line of a +15 piece may be a stat its slot never drops; the entry then follows the hero (it used to stay on the old build)
        for slot, key in (("armor", "atkPct"), ("weapon", "defPct"), ("helmet", "spd"), ("armor", "atkFlat")):
            j = b.evaluate(REFORGE, [slot, key]); check(f"a reforged {slot} ({key}) reaches the board", j[0] == 1 and j[1] == j[2] and j[3] is None, j)
        j = b.evaluate("async()=>{const p=window.__p,q=JSON.parse(JSON.stringify(p)),e=q.equips.find(x=>x.slot==='armor');e.allSubStats[0]={key:'atkPct',val:7,rolls:0};e.allSubStats[1]={key:'atkFlat',val:40,rolls:0};const r=await BOARD.publish(q);return[r.error,r.why,BOARD.bad(p.charId)]}")
        check("two lines the slot never drops are refused, and the game knows which part", j == ["card", "gear", "gear"], j)
        # opening the tab brings the entry up to date (here: the 10 minutes since the last update have passed on the server)
        call("/__sql", "UPDATE heroes SET pub = pub - 700000")
        j = b.evaluate("async()=>{const p=window.__p;p.masteryLv=60;const r=await BOARD.refresh(p);const h=await BOARD.hero(BOARD.hid(p.charId));return[r&&r.ok,h.pw===pvpPower(p),h.why,BOARD.bad(p.charId),await BOARD.refresh(p)]}")
        check("the entry is brought up to date without a new best, once", j == [1, True, None, None, None], j)
        # through the screen: challenge, Auto, report, "checked by the server"
        call("/__sql", "UPDATE heroes SET sea = 1000 + best, seat = 1")   # v1.1.5: only who fought the season boss is listed
        a.reload(); a.wait_for_function("window.homaLoaded===true"); a.wait_for_timeout(600)
        a.locator(".hub-tab", has_text="Hero Board").click(); a.wait_for_timeout(1200)
        a.locator(".hb-row:not(.mine)").first.click(); a.locator(".hb-detp .hb-fight").click(); a.wait_for_timeout(1200)
        a.locator(".ctl.auto").click(); a.wait_for_selector(".pvp-rep", timeout=60000); a.wait_for_timeout(1200)
        check("the report says the server checked it", "Checked by the server" in a.locator(".pvp-rep").inner_text(), a.locator(".pvp-rep").inner_text()[:300])
        a.locator(".pvp-rep [role=tab]", has_text="Skills").click(); a.wait_for_timeout(150)
        if os.environ.get("SHOT"): a.screenshot(path=os.environ["SHOT"] + "_skills.png")
        a.locator(".pvp-rep [role=tab]", has_text="Effects").click(); a.wait_for_timeout(150)
        if os.environ.get("SHOT"): a.screenshot(path=os.environ["SHOT"] + "_fx.png")
        check("no page errors", not [e for g in gs for e in g.errors if "409" not in e and "429" not in e and "403" not in e and "404" not in e and "400" not in e and "ERR_FAILED" not in e], [e for g in gs for e in g.errors][:3])
finally:
    srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
