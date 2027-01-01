"""v1.1.6d: every new piece knows the battle it dropped in and the server can check it; repeats run in the background. Real screens, real Worker.

  cd tests/server && python3 source.py [folder for pictures]
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "board.py"), encoding="utf-8").read()
exec(src.split("try:\n    with sync_playwright")[0])
# these tests write into the save behind the back of the game: nothing may be on its way while the page is loaded again
def fresh(P, own=0):   # own: the game sends its parcels by itself; otherwise only when the test says so
    P.evaluate("()=>{window.fetch=()=>new Promise(()=>{});navigator.sendBeacon=()=>true}"); P.reload(); P.wait_for_function("window.homaLoaded===true")
    if not own: P.evaluate("()=>{BOARD.tick=()=>{}}")
    P.wait_for_timeout(1500)
S = "()=>loadFromLS()"
sv = lambda P: P.evaluate(S)
src_of = lambda h: (sql(f"SELECT k, far, ok, bad, note, length(old) old FROM sources WHERE hid = '{h}'") or [None])[0]
tks = lambda h: sql(f"SELECT k, n, log, st, v FROM tickets WHERE hid = '{h}' ORDER BY k")
later = lambda ms: call("/__tick", str(ms), "POST")
def edit(P, js): P.evaluate("js=>{const p=loadFromLS();(0,eval)('window.__f='+js);const q=window.__f(p)||p;saveToLS(q);localStorage.removeItem('homa_run')}", js); fresh(P); P.wait_for_timeout(300)
def sync(P): return P.evaluate("()=>BOARD.sync(loadFromLS(),{now:1})")
def boss(P): return P.evaluate("""async()=>{const p=loadFromLS();const j=await BOARD.boss(p);window.__j=j;return j}""")
def whole(P):
    j = boss(P)
    if not j.get("ok"): return j
    put("UPDATE bossruns SET t = t - 120000 WHERE st = 0"); r = P.evaluate(END); return {**r, "strange": j.get("strange")}
WEAR = """(p,pick)=>{const it=p.inventory.filter(x=>x.type==='equip'&&x.o);const by={};it.forEach(x=>{by[x.slot]=by[x.slot]||x});p.equips=EQUIP_SLOTS.map((s,i)=>by[s.id]||null);const on=new Set(p.equips.filter(Boolean).map(x=>x.id));p.inventory=p.inventory.filter(x=>!on.has(x.id));return p}"""
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"o{i}", lang="vi" if OUT else "en", viewport=v) for i, v in enumerate(({"width": 1440, "height": 900}, {"width": 844, "height": 390}))]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b = [x.page for x in g]
        A = a.evaluate(MAKE, ["flame", "fire", 30])[0]; a.evaluate("()=>{const p=loadFromLS();p.storyCleared=true;p.essence=60;p.huntClears={hunt_atk:0};p.equips.forEach(e=>{if(e)e.rarity=e.rarity});saveToLS(p)}"); fresh(a, 1)
        a.wait_for_function("()=>loadFromLS()?.tk?.s", timeout=15000); t = sv(a)["tk"]; check("the game gets a ticket by itself", t["k"] == 1 and len(t["s"]) == 16 and src_of(A)["old"] > 20, (t, src_of(A)))
        check("the key of the seeds stays on the server", "vault" not in json.dumps(t) and len(sql("SELECT v FROM vault")[0]["v"]) == 48)
        # a series of Endless in the background
        a.evaluate("()=>localStorage.setItem('homa_lootpop','never')"); a.locator(".hub-home button", has_text=re.compile("Chọn ải|Choose a stage")).first.click(); a.wait_for_timeout(500)
        [a.locator(".stp-p>.btn").first.click() for _ in range(9) if a.locator(".stp-p>.btn").first.is_enabled()]; a.locator(".stp-c").nth(5).click(); a.locator(".stp-x .btn", has_text="5").first.click(); a.locator(".stp .btn--primary").click(); a.wait_for_timeout(2500)
        check("no battlefield, one small window", a.locator(".sv").count() == 1 and a.locator(".arena2, .px-field").count() == 0); pic(a, "series")
        a.keyboard.press("t"); a.wait_for_timeout(700); check("on another tab it stands in the bar", a.locator(".sv-tab").count() == 1); pic(a, "dock"); a.locator(".sv-tab").click()
        a.wait_for_selector(".fd", timeout=90000); a.wait_for_timeout(500); p = sv(a); pic(a, "done")
        check("five battles were won", p["tk"]["log"] == ["endless|6:1-5*5"] and p["tk"]["n"] == 25, p["tk"]["log"]); new = [x for x in p["inventory"] if x.get("o")]; check("every new piece knows its place", len(new) > 8, len(new))
        r = sync(a); a.wait_for_function("()=>true"); a.wait_for_timeout(300); a.wait_for_function("()=>!BOARD.owes(loadFromLS().charId)", timeout=20000); a.wait_for_timeout(400); q = tks(A); check("the ticket is told in one parcel", r["ok"] == 1 and len(q) == 1 and q[0]["st"] is None and q[0]["n"] == 25 and src_of(A)["bad"] == 0, (r, q, src_of(A)))
        a.locator(".fd .btn").first.click(); a.wait_for_timeout(1200); check("the next ticket waits for the next battle", sv(a)["tk"].get("nx", {}).get("k") == 2, sv(a)["tk"])
        # gear of the game, upgraded and reforged, is known
        edit(a, WEAR); edit(a, "p=>{p.equips=p.equips.map(e=>{if(!e)return e;let u=e;for(let v;(v=upGear(u));)u=v;if(u.level>=15&&u.allSubStats.length){const k=['spd','critR','critD','atkPct','hpPct','defPct','eff'].find(k=>k!==u.mainStat&&STAT_INCREASE[k]&&!u.allSubStats.some(s=>s.key===k));u=rfGear(rfGear(u,0,k),0,k)}return u})}")
        w = whole(a); check("pieces of the game are recognised, upgrades and reforges too", w.get("ok") == 1 and not w["strange"] and row(A)["why"] != "source", (w, row(A)))
        good = json.dumps(sv(a))
        # a number changed, a piece written into the save, a piece given the place of another
        edit(a, "p=>{const e=p.equips.find(Boolean);e.allSubStats.at(-1).val+=1}"); j = boss(a); check("one changed number is seen", len(j.get("strange") or []) == 1 or j.get("error") == "card", j)
        a.evaluate("s=>localStorage.setItem('homa_save',s)", good); fresh(a); edit(a, "p=>{const i=p.equips.findIndex(Boolean);p.equips[i]=makeEquip(200,'endless',{rarity:'mythic',slot:EQUIP_SLOTS[i].id,setId:'dragon'})}"); j = boss(a); check("a piece written into the save is seen", len(j.get("strange") or []) == 1, j)
        edit(a, "p=>{const i=p.equips.findIndex(Boolean);p.equips[i].o='1.3.0';p.equips[i].q=5}"); j = boss(a); check("so is one with a borrowed place", len(j.get("strange") or []) == 1, j)
        edit(a, "p=>{p.equips=EQUIP_SLOTS.map(s=>{let u=makeEquip(200,'endless',{rarity:'mythic',slot:s.id,setId:'dragon'});for(let v;(v=upGear(u));)u=v;return u})}"); w = whole(a); check("a better battle with such gear stands on the board with the mark", w.get("ok") == 1 and len(w["strange"]) == 6 and row(A)["why"] == "source", (w, row(A)))
        on(A); fresh(a); a.keyboard.press("u"); a.wait_for_timeout(1500); a.locator(".hb-row").first.click(); a.wait_for_timeout(500); check("and the player reads why", any(w in a.locator(".hb-tab").inner_text() for w in ("không rơi trong game", "did not drop in the game"))); pic(a, "source")
        # the shop
        a.evaluate("s=>localStorage.setItem('homa_save',s)", good); fresh(a); a.keyboard.press("t"); a.wait_for_timeout(600); a.locator(".shop-sum .btn--primary").click(); a.locator(".bw .win-f .btn").last.click(); a.wait_for_timeout(600); p = sv(a); x = [i for i in p["inventory"] if str(i.get("o", "")).startswith("2.")]
        check("a bought piece has a place as well", len(x) == 1 and p["tk"]["k"] == 2 and p["tk"]["log"] == ["$epic|weapon|dragon"] and p["essence"] == 54, (p["tk"], p["essence"])); sync(a); a.wait_for_timeout(300); edit(a, "p=>{const i=p.inventory.findIndex(x=>(x.o||'').startsWith('2.')),j=EQUIP_SLOTS.findIndex(s=>s.id==='weapon'),o=p.equips[j];p.equips[j]=p.inventory[i];p.inventory.splice(i,1);if(o)p.inventory.push(o)}")
        j = boss(a); check("and is recognised", j.get("ok") == 1 and not j.get("strange"), j)
        edit(a, "p=>{p.cl=100;p.masteryLv=100;p.factionLevels={...p.factionLevels,fire:90}}")
        # a Hunt: only a difficulty that was won can be repeated
        a.locator(".hub-tab").first.click(); a.wait_for_timeout(500); a.locator('.mode-card[data-mode="hunt_atk"]').click(); a.wait_for_timeout(600); rep = a.locator(".hunt-prep button", has_text=re.compile("Lặp lại màn săn|Repeat this Hunt"))
        a.locator(".hunt-prep .seg button").nth(1).click(); check("a difficulty not won yet cannot be repeated", rep.count() == 0); a.locator(".hunt-prep .seg button").nth(0).click(); check("one that was won can", rep.is_enabled()); pic(a, "hunt")
        a.locator(".hp-lap .btn", has_text="5").first.click(); rep.click(); a.wait_for_selector(".fd, .death-m", timeout=120000); p = sv(a); check("the Hunt was fought five times", p["tk"]["log"][-1].startswith("hunt_atk|1|0|") and p["tk"]["log"][-1].endswith("*5"), p["tk"]["log"]); pic(a, "huntdone")
        sync(a); a.wait_for_timeout(300); q = tks(A); check("the server agrees", q[-1]["st"] is None and src_of(A)["bad"] == 0 and src_of(A)["ok"] >= 1, (q, src_of(A)))
        # the answer to a report gets lost: told again, nothing is counted twice and nothing is missing
        a.locator(".fd .btn, .death-m .btn").first.click(); a.wait_for_timeout(1200)
        PLAY = "()=>{let s=farmRun(loadFromLS(),6,3),n=0;while(!['farm_done','dead'].includes(s.phase)&&n++<9000)s=stepRun(s,autoChoose,takeLoot);saveToLS(runToPlayer(s));return s.farm.done}"
        def play(P): n = P.evaluate(PLAY); fresh(P); return n
        def best_new(k): return "p=>{const w=new Map();p.inventory.filter(x=>x.type==='equip'&&(x.o||'').startsWith('%s.')).forEach(x=>w.set(x.slot,x));EQUIP_SLOTS.forEach((s,i)=>{const x=w.get(s.id);if(x){const o=p.equips[i];p.equips[i]=x;p.inventory=p.inventory.filter(y=>y.id!==x.id);if(o)p.inventory.push(o)}})}" % k
        k = src_of(A)["k"]; check("three more battles", play(a) == 3); lost = lambda r: (call("/sync", r.request.post_data, "POST"), r.fulfill(status=503, body="{}", headers={"access-control-allow-origin": "*"}))
        a.route(TEL + "/sync", lost); sync(a); a.unroute(TEL + "/sync", lost); check("the server has it, the game does not know", src_of(A)["k"] == k + 1 and not sv(a)["tk"].get("nx"), (src_of(A), sv(a)["tk"].get("nx")))
        check("it plays on with the same ticket", play(a) == 3); a.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);localStorage.homa_board=JSON.stringify(s)}"); fresh(a); sync(a); a.wait_for_timeout(400); x = tks(A)[-1]
        check("told again, the ticket holds all of it", x["k"] == k and x["n"] == 30 and x["log"] == '["endless|6:1-5*6"]' and src_of(A)["k"] == k + 1, x); edit(a, best_new(k)); j = boss(a); check("and every piece of it is known", j.get("ok") == 1 and not j.get("strange"), j)
        # an older copy of the hero is loaded: it cannot draw the same ticket twice
        was = json.dumps(sv(a)); play(a); sync(a); play(a); sync(a); a.wait_for_timeout(300); k = src_of(A)["k"]; a.evaluate("s=>localStorage.setItem('homa_save',s)", was); fresh(a); sync(a); a.wait_for_timeout(300); check("an older save goes on with the ticket that is open: leaving one brings no other dice", src_of(A)["k"] == k and sv(a)["tk"].get("nx", {}).get("k", sv(a)["tk"]["k"]) == src_of(A)["k"], (k, src_of(A), sv(a)["tk"]))
        # an update of the game changes the rules of drops: what was begun before is only looked up
        play(a); edit(a, "p=>{p.tk.v='1.0/0'}"); play(a); k = sv(a)["tk"]["k"]; check("a ticket from before an update is marked", sv(a)["tk"]["v"] == "mix" and not sv(a)["tk"]["bs"], sv(a)["tk"]["v"]); sync(a); a.wait_for_timeout(300); edit(a, best_new(k)); j = boss(a); check("its pieces count", tks(A)[-1]["st"] is None and tks(A)[-1]["v"] == "mix" and not j.get("strange"), (j, tks(A)[-1]))
        # ---- claims that cannot be true
        T = "async([h,o])=>(await fetch(TEL_URL+'/sync',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),q:[{p:'/b/ticket',hid:h,tv:ticketVer(),...o}]})})).json()"
        k = src_of(A)["k"]; r = a.evaluate(T, [A, {"k": k, "log": ["endless|20:1-5*5000"]}])["a"][0]; check("five thousand battles in a moment do not count", r.get("st") == "no" and tks(A)[-1]["st"] == "fast" and tks(A)[-1]["st"] == "fast", r)
        k = src_of(A)["k"]; later(3600e3); r = a.evaluate(T, [A, {"k": k, "log": ["endless|900:1-5"]}])["a"][0]; check("nor a stage far beyond", r.get("st") == "no" and tks(A)[-1]["st"] == "jump", r)
        r = a.evaluate(T, ["ab" * 14, {"best": 5}])["a"][0]; H2 = b.evaluate(MAKE, ["iron", "metal", 25])[0]; r2 = a.evaluate(T, [H2, {"k": 1, "log": []}])["a"][0]; check("nobody reports for the hero of another player", r2.get("error") == "owner", r2)
        for i in range(2):
            k = src_of(A)["k"]; later(600e3); r = a.evaluate("""async([T,h,k])=>{const p=loadFromLS(),c=JSON.stringify({...heroCard(p),name:undefined,code:undefined,av:undefined}),b={i:0,n0:0,k:'endless|40',c:seedOf(c),l:[p.cl,p.exp,p.masteryLv,p.masteryExp],a:'0'};
              return(0,eval)(T)([h,{k,log:['endless|31:1-5','endless|40:1-5'].slice(1),bs:[b],cs:[{h:seedOf(c),i:c}]}])}""", [T, A, k])["a"][0]
        check("battles that end differently when fought again take the hero off the board", r.get("error", "").startswith("pause:") and row(A)["status"] == "removed" and row(A)["why"] == r["error"] and row(A)["sea"] == 0, (r, row(A), src_of(A)))
        fresh(a); a.wait_for_selector(".win h2, .win", timeout=9000); a.wait_for_timeout(800); txt = a.locator('[role="alertdialog"]').inner_text(); check("the player is told, with a way on", ("bị loại khỏi" in txt or "taken off the Hero Board" in txt), txt); pic(a, "barred")
        a.locator('[role="alertdialog"] .btn--primary').click(); a.wait_for_timeout(500); check("the hero is kept: it may come back after a week", a.locator(".win").count() == 0 and a.evaluate("()=>!!loadFromLS()"))
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "409", "429", "503", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
