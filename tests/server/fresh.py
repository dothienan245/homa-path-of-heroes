"""v1.1.6g: a hero made from now on stands on the Hero Board only with gear that dropped for it. Whoever plays honestly from the first minute notices nothing. Real screens, real Worker.

  cd tests/server && python3 fresh.py [folder for pictures]
"""
import os, re, sys
os.environ["FRESH"] = "1"
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "forged.py"), encoding="utf-8").read()
exec(src.split("try:\n    with sync_playwright")[0])
NEW = """([el,art])=>{const sc=SCHOOL_MAP[art],p=newPlayer(el);p.martial={id:uid(),type:'martial',schoolId:sc.id,name:sc.name,color:sc.color,rarity:'common',scaleStat:sc.scaleStat,desc:sc.desc,tags:[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m}))};
  localStorage.removeItem('homa_run');TEL.consentAll(true,{best:0,story:false});saveToLS(p);return[BOARD.hid(p.charId)]}"""
# plays a stage n times, then wears the strongest pieces and art of the bag, as a player does; upgrades with the dust there is
GO = """([st,n,mode])=>{let p=loadFromLS(),s=mode?{...newRun(p,mode,st),farm:farmMark(n)}:farmRun(p,st,n),g=0;while(!['farm_done','dead'].includes(s.phase)&&g++<9000)s=stepRun(s,autoChoose,takeLoot);p=runToPlayer(s);
  const pw=q=>powerOf(q);EQUIP_SLOTS.forEach((sl,i)=>{let b=p,v=pw(p);(p.inventory||[]).filter(x=>x.type==='equip'&&x.slot===sl.id).forEach(x=>{const e=[...(p.equips||[])];while(e.length<6)e.push(null);const old=e[i];e[i]=x;const q={...p,equips:e,inventory:[...p.inventory.filter(y=>y.id!==x.id),...(old?[old]:[])]};if(pw(q)>v){v=pw(q);b=q}});p=b});
  p.equips=(p.equips||[]).map(e=>{if(!e)return e;let u=e;for(let k=0;k<3;k++)u=upGear(u)||u;return u});const won=s.farm.done;
  if(won&&!mode){p.achievements={...p.achievements,endlessBest:Math.max(p.achievements.endlessBest||0,st)};p.boardChain=BOARD.clear(p,st)}saveToLS(p);return won}"""
fr = lambda h: (sql(f"SELECT has, ms, w, over FROM fresh WHERE hid = '{h}'") or [None])[0]
def parcel(P, h): r = sync(P); P.wait_for_timeout(400); proofs(P, h); P.wait_for_timeout(200); return r
def told(P): return P.evaluate("()=>BOARD.odd(loadFromLS().charId)")
MYTH = "p=>{const i=EQUIP_SLOTS.findIndex(x=>x.id==='weapon'),s='weapon';const o=p.equips[i];let u=makeEquip(120,'endless',{rarity:'mythic',slot:s,setId:'dragon'});for(let v;(v=upGear(u));)u=v;p.equips[i]=u;if(o)p.inventory.push(o)}"
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"n{i}", lang="vi" if OUT else "en", viewport=v) for i, v in enumerate(({"width": 1440, "height": 900}, {"width": 844, "height": 390}, {"width": 1440, "height": 900}))]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b, c = [x.page for x in g]
        # ---- an honest player from the first minute
        A = a.evaluate(NEW, ["fire", "iron"])[0]; fresh(a); parcel(a, A); check("a new hero has a ticket and is known as new", fr(A) is not None and sql(f"SELECT 1 y FROM elders WHERE hid = '{A}'") == [], (src_of(A), fr(A)))
        top = 0
        for st in range(1, 11):   # the story first, each stage until it is won
            for _ in range(6):
                if a.evaluate(GO, [st, 2, "normal"]): break
            if st % 3 == 0: fresh(a); later(600e3); parcel(a, A)
        for r in range(9):
            for st in range(top + 1, top + 4):
                w = a.evaluate(GO, [st, 4])
                if not w: break
                top = st
            fresh(a); later(600e3); parcel(a, A)
        p = sv(a); worn = [e for e in p["equips"] if e]; ks = tks(A)
        check("it climbs with what drops", top >= 5 and len(worn) >= 4, (top, len(worn), p["cl"], a.evaluate("()=>powerOf(loadFromLS())")))
        check("every ticket is good", all(x["st"] is None for x in ks) and src_of(A)["bad"] == 0, [(x["k"], x["st"]) for x in ks]); check("every clear counts", best(A) == top, (best(A), top)); check("no word about its gear", told(a) is None)
        check("the server has counted its waves", fr(A)["w"] == sum(x["n"] for x in ks), (fr(A), sum(x["n"] for x in ks)))
        w = whole(a); check("the season boss takes it, without a mark for its gear", w.get("ok") == 1 and row(A)["why"] in (None, "no clears"), (w, row(A)))
        good = json.dumps(sv(a)); sea = row(A)["sea"]
        # ---- a lawful Mythic piece written into the save
        edit(a, MYTH); r = boss(a); check("a battle with such a piece is refused, and the piece is named", r.get("error") == "source" and r.get("odd") == ["weapon"], r)
        fresh(a); a.wait_for_selector('[role="alertdialog"]', timeout=9000); t = a.locator('[role="alertdialog"]').inner_text(); check("the player is told at once", any(w in t for w in ("Sword", "Kiếm")), t); pic(a, "fresh-notice"); a.locator('[role="alertdialog"] .btn').last.click(); a.wait_for_timeout(500)
        n0 = best(A); w = a.evaluate(PLAY, [3, 2]); a.evaluate(LOG, [n0 + 1, 0]); fresh(a); later(600e3); parcel(a, A); x = tks(A)[-1]
        check("a stage won with it does not count", w >= 1 and best(A) == n0, (w, n0, best(A))); check("nor does what dropped there", x["st"] == "source" and src_of(A)["bad"] == 0, x); check("the hero stays where it was", row(A)["status"] == "ok" and row(A)["sea"] == sea and len(on(A)) == 2, row(A))
        a.locator('[role="alertdialog"] .btn').first.click(); a.keyboard.press("u"); a.wait_for_timeout(1500); check("the board says it", "unknown origin" in a.locator(".hb-tab").inner_text()); pic(a, "fresh-board")
        a.evaluate("s=>{const p=JSON.parse(s),q=loadFromLS();localStorage.setItem('homa_save',JSON.stringify({...q,equips:p.equips,inventory:p.inventory,martial:p.martial}))}", good); fresh(a); w = a.evaluate(GO, [3, 2]); a.evaluate(LOG, [n0 + 2, 0]); fresh(a); later(600e3); parcel(a, A)
        check("with its own gear everything counts again", w >= 1 and best(A) == n0 + 2 and told(a) is None and tks(A)[-1]["st"] is None, (w, best(A), told(a), tks(A)[-1])); r = boss(a); check("the season boss too", r.get("ok") == 1, r)
        # ---- Trophies written into the save
        base = json.dumps(sv(a)); a.evaluate("()=>{const p=loadFromLS();p.essence=0;saveToLS(p)}"); put(f"UPDATE fresh SET has = 6 WHERE hid = '{A}'")
        BUY = "o=>{const p=loadFromLS(),b=buyGear(p,o);const i=EQUIP_SLOTS.findIndex(s=>s.id===o.slot),e=[...p.equips];while(e.length<6)e.push(null);if(e[i])p.inventory.push(e[i]);e[i]=b.item;saveToLS({...p,equips:e,tk:b.tk})}"
        a.evaluate(BUY, {"rarity": "epic", "slot": "weapon", "setId": "dragon"}); fresh(a); later(600e3); parcel(a, A); r = boss(a); check("a piece paid with won Trophies is known", r.get("ok") == 1 and fr(A)["has"] == 0 and not fr(A)["over"], (r, fr(A)))
        a.evaluate(BUY, {"rarity": "mythic", "slot": "weapon", "setId": "dragon"}); fresh(a); later(600e3); parcel(a, A); r = boss(a); check("one nobody could pay for is not", r.get("error") == "source" and r.get("odd") == ["weapon"] and fr(A)["over"], (r, fr(A)))
        a.evaluate("s=>localStorage.setItem('homa_save',s)", base); a.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);delete s.odd;localStorage.homa_board=JSON.stringify(s)}"); fresh(a)
        # ---- a level nobody could have reached
        edit(a, "p=>{p.cl=90;p.masteryLv=80;p.achievements.kills=9e6;p.achievements.stages=9e6}"); r = boss(a); check("a level its battles cannot have given is seen, whatever the save says of them", r.get("error") == "progress", r)
        a.evaluate("s=>localStorage.setItem('homa_save',s)", base); fresh(a)
        # ---- a game that claims other rules for its ticket
        a.evaluate("()=>{const p=loadFromLS();p.tk={...p.tk,v:'0/0'};saveToLS(p)}"); k = src_of(A)["k"]; r = a.evaluate("""async([h,k])=>(await fetch(TEL_URL+'/sync',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),q:[{p:'/b/ticket',hid:h,tv:'0/0',k,log:['endless|1:1-5'],bs:[],cs:[]}]})})).json()""", [A, k])["a"][0]
        check("rules that never were are not believed", r.get("st") == "no" and tks(A)[-1]["st"] == "form", r)
        SEND = """async([h,k])=>(await fetch(TEL_URL+'/sync',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),q:[{p:'/b/ticket',hid:h,tv:ticketVer(),k,log:['endless|1:1-2'],bs:[],cs:[]}]})})).json()"""
        put("UPDATE eras SET t = t - 90000000 WHERE n = 8"); later(600e3); r = a.evaluate(SEND, [A, src_of(A)["k"]])["a"][0]; check("waves won by nobody in particular are not believed either", r.get("st") == "no" and tks(A)[-1]["st"] == "form", r)
        # a ticket that arrives in the middle of a battle: what drops from there on is told with its build
        r = a.evaluate("""()=>{const p=loadFromLS();let s={...newRun({...p,tk:null},'normal',1),farm:farmMark(1)};s={...s,tk:takeTicket(null,{ok:1,k:1,s:'abcdef0123456789'})};let g=0;while(!['farm_done','dead'].includes(s.phase)&&g++<9000)s=stepRun(s,autoChoose,takeLoot);return[s.tk.n>0,s.tk.cs.length,!!s.tk.cs[0]?.s]}"""); check("a ticket that comes during a battle knows the build too", r == [True, 1, True], r)
        # ---- what drops between two tickets is known at once
        B = b.evaluate(NEW, ["water", "iron"])[0]; fresh(b); parcel(b, B); b.evaluate(GO, [1, 2, "normal"]); fresh(b); later(600e3); parcel(b, B)
        SPLIT = "()=>{const p=loadFromLS(),nx=p.tk.nx,told=p.tk.told;let s={...newRun({...p,tk:{...p.tk,nx:null}},'normal',1),farm:farmMark(1)},g=0;while(!['farm_done','dead'].includes(s.phase)&&g++<9000)s=stepRun(s,autoChoose,takeLoot);const r=runToPlayer(s);r.tk={...r.tk,nx,told};saveToLS(r);return[r.tk.n,told,s.farm.done]}"
        x = b.evaluate(SPLIT); fresh(b); n0 = tks(B)[-1]["n"]; later(600e3); parcel(b, B); check("what was won after a ticket was told is told with the next parcel, not after the next battle", x[0] > x[1] and tks(B)[-1]["n"] == x[0] and n0 == x[1], (x, n0, tks(B)[-1]))
        # ---- an edited save twice in one browser
        def bad(P):
            h = P.evaluate(NEW, ["wood", "flame"])[0]; P.evaluate("()=>{const p=loadFromLS();p.equips=[{...makeEquip(5,'endless',{rarity:'mythic',slot:'weapon',setId:'dragon'})},null,null,null,null,null];p.equips[0].allSubStats[0].val=9e5;saveToLS(p)}"); fresh(P); return h, boss(P)
        def gone(P): P.evaluate("async()=>{const p=loadFromLS();await BOARD.retire(p);localStorage.removeItem('homa_save')}"); P.wait_for_timeout(300)
        pid = c.evaluate("()=>TEL.id()"); mark = lambda: (sql(f"SELECT bad FROM clocks WHERE pid = '{pid}'") or [{"bad": 0}])[0]["bad"]
        C, r = bad(c); check("the first edited save", r.get("error") == "forged" and mark() == 2 and row(C)["why"] == "forged", (r, mark(), row(C))); gone(c); check("deleting the hero does not open the browser", mark() == 2)
        D, r = bad(c); check("nor does an edited one that follows", r.get("error") == "forged" and mark() == 2, (r, mark())); fresh(c); c.wait_for_selector('[role="alertdialog"]', timeout=9000); t = c.locator('[role="alertdialog"]').inner_text(); check("says that this browser stays off the board", "until the season is over" in t or "hết mùa" in t, t); pic(c, "locked"); check("and offers no new start for it", c.locator('[role="alertdialog"] .win-f .btn, [role="alertdialog"] footer .btn').count() <= 1)
        gone(c); check("deleting does not open it again", mark() == 2); E = c.evaluate(NEW, ["wood", "flame"])[0]; fresh(c); r = boss(c); check("nor does a clean hero", r.get("error") == "forged", r); check("other browsers are not touched", boss(a).get("ok") == 1)
        call("/__night", "", "POST"); check("the bar holds over night", mark() == 2); put("UPDATE pardons SET season = 'old'; UPDATE cases SET season = 'old'"); call("/__night", "", "POST"); check("and ends with its season", mark() == 0)
        # ---- networks: a browser is quickly emptied, so the network remembers as well. Nobody who was there before is touched
        import urllib.request, urllib.error
        def ip(P, addr):
            def h(route):
                q = urllib.request.Request("http://127.0.0.1:8799" + route.request.url.replace(TEL, ""), data=(route.request.post_data or "").encode() or None, method=route.request.method, headers={"origin": "http://localhost:8765", "x-ip": addr})
                try:
                    with opener.open(q) as x: st, body = x.status, x.read()
                except urllib.error.HTTPError as e: st, body = e.code, e.read()
                route.fulfill(status=st, body=body, headers={"content-type": "application/json", "access-control-allow-origin": "*"})
            P.unroute(TEL + "/**"); P.route(TEL + "/**", h)
        def clean(P, n): P.evaluate("()=>{localStorage.removeItem('homa_save');localStorage.removeItem('homa_run');localStorage.removeItem('homa_board')}"); P.evaluate(tel(n)); P.evaluate("()=>{Storage.prototype.setItem=()=>{}}"); fresh(P)
        ip(a, "203.0.113.7"); ip(b, "2001:db8:1:2:aaaa::1"); ip(c, "198.51.100.9"); later(60e3)
        r = boss(a); pa, pb = a.evaluate("()=>TEL.id()"), b.evaluate("()=>TEL.id()"); boss(b); n = sql("SELECT nid, pid, bar FROM nets"); check("the network of a player who agreed is noted as a code", r.get("ok") == 1 and {x["pid"] for x in n} == {pa, pb} and all(re.fullmatch("[0-9a-f]{20}", x["nid"]) and not x["bar"] for x in n), (r, n))
        ts = [x["name"] for x in sql("SELECT name FROM sqlite_master WHERE type = 'table'")]; dump = json.dumps([sql(f"SELECT * FROM {x}") for x in ts]); check("the address itself is nowhere", "203.0.113" not in dump and "2001:db8" not in dump and "198.51" not in dump); check("and it is kept who agreed to what", {(x["pid"], x["ver"]) for x in sql("SELECT pid, ver FROM agreed")} >= {(pa, "1.1.6h"), (pb, "1.1.6h")}, sql("SELECT pid, ver FROM agreed"))
        # v1.1.6i: a newer text agreed to at home, on a network that is known, is written down as well
        call("/__sql", f"UPDATE agreed SET ver = '1.1.6g' WHERE pid = '{pa}'", "POST"); later(60e3); boss(a); check("also when only the text is new", {x["ver"] for x in sql(f"SELECT ver FROM agreed WHERE pid = '{pa}'")} == {"1.1.6g", "1.1.6h"}, sql("SELECT pid, ver FROM agreed"))
        clean(c, 5); F, r = bad(c); check("a first edited save on a network", r.get("error") == "forged" and sql("SELECT COUNT(*) n FROM netbars")[0]["n"] == 0, r)
        clean(c, 6); H, r = bad(c); check("an emptied browser on the same network is known again", r.get("error") == "locked" and sql("SELECT COUNT(*) n FROM netbars")[0]["n"] == 1, r)
        clean(c, 7); I = c.evaluate(NEW, ["wood", "flame"])[0]; fresh(c); parcel(c, I); r = boss(c); check("and so is the next one, with a clean hero", r.get("error") == "network" and r["until"] > 1.7e12, r)
        c.evaluate(LOG, [3, 0]); c.evaluate("()=>{const p=loadFromLS();p.achievements.stages=9;p.achievements.kills=99;saveToLS(p)}"); fresh(c); later(60e3); parcel(c, I); check("its clears do not count yet", not best(I) and fr(I) is not None, (best(I), fr(I))); fresh(c); check("no window for it, the game goes on", c.locator('[role="alertdialog"]').count() == 0); c.keyboard.press("u"); c.wait_for_timeout(1500); check("the board says why, and until when", "on this network" in c.locator(".hb-tab").inner_text() and re.search(r"\d\d/\d\d/20\d\d", c.locator(".hb-tab").inner_text())); pic(c, "network")
        ip(a, "198.51.100.9"); r = boss(a); check("a player from before who comes to that network is not touched", r.get("ok") == 1, r); ip(b, "198.51.100.9"); check("nor is another one", boss(b).get("ok") == 1)
        ip(c, "192.0.2.44"); r = boss(c); check("changing the network does not help the new one", r.get("error") == "network", r)
        later(8 * 24 * 3600e3); r = boss(c); check("after a week it may enter", r.get("ok") == 1, r); call("/__night", "", "POST"); check("the bar is gone, codes are kept for 30 days", sql("SELECT COUNT(*) n FROM netbars")[0]["n"] == 0 and sql("SELECT COUNT(*) n FROM nets")[0]["n"] > 2); put("UPDATE nets SET t = t - 31 * 86400000"); call("/__night", "", "POST"); check("and not longer", sql("SELECT COUNT(*) n FROM nets")[0]["n"] == 0)
        RAW = """async([h,o])=>{const p=loadFromLS();return(await fetch(TEL_URL+'/b/boss',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),hid:h,card:heroCard(p),src:sourcesOf(p),eng:ENGINE_VER,agree:1,...o})})).json()}"""
        r = a.evaluate(RAW, [A, {}]); check("whoever leaves the agreement out does not get in", r.get("error") == "l2", r); put("DELETE FROM eras WHERE n = 99")
        # ---- more won than time has passed for: a script that plays without the page
        put(f"UPDATE fresh SET busy = 1e13 WHERE hid = '{A}'"); a.evaluate(GO, [3, 1]); fresh(a); parcel(a, A); check("more than there was time for does not count", tks(A)[-1]["st"] == "rush" and src_of(A)["bad"] == 0, tks(A)[-1]); put(f"UPDATE fresh SET busy = 0 WHERE hid = '{A}'")
        # ---- two numbers that go with the ticket
        a.evaluate(GO, [3, 1]); fresh(a); r = parcel(a, A); check("they come back as they went", src_of(A)["bad"] == 0 and row(A)["status"] == "ok" and tks(A)[-1]["st"] is None, tks(A)[-1])
        keep = a.evaluate("()=>localStorage.homa_save"); a.evaluate(GO, [3, 1]); a.evaluate("()=>{const p=loadFromLS();p.tk={...p.tk,rate:{...p.tk.rate,drop:5}};if(p.tk.nx)p.tk.nx.rate={drop:5,rare:5};saveToLS(p)}"); fresh(a); parcel(a, A); check("who turns them up is found", row(A)["why"] in ("forged", "locked"), row(A)["why"])
        put("DELETE FROM clocks"); put("DELETE FROM pardons"); put("DELETE FROM netbars"); put("DELETE FROM nets"); put(f"UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '{A}'"); a.evaluate("k=>{localStorage.homa_save=k;const s=JSON.parse(localStorage.homa_board);s.off={};localStorage.homa_board=JSON.stringify(s)}", keep); fresh(a)
        # ---- the first start of this version: everybody known until then is an older hero
        put("DELETE FROM eras WHERE n = 8"); put("DELETE FROM elders"); put("DELETE FROM fresh"); put(f"UPDATE tickets SET st = 'jump' WHERE hid = '{B}' AND k = 1"); shutil.copy(os.path.join(tmp, "worker.mjs"), os.path.join(tmp, "worker_g.mjs")); call("/__load", os.path.join(tmp, "worker_g.mjs"), "POST"); on(A); e = {x["hid"] for x in sql("SELECT hid FROM elders")}
        check("a hero on the board keeps the rules it had", A in e and fr(A) is None, (len(e), fr(A))); check("one that is not on it, known from its first minute, follows the new ones", B not in e and fr(B) and fr(B)["w"] == sum(x["n"] for x in tks(B)) and all(x["st"] is None for x in tks(B)), (B in e, fr(B))); edit(a, MYTH); r = boss(a); check("their unknown gear only gets the mark", r.get("ok") == 1 and r.get("strange") == ["weapon"], r)
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "409", "410", "429", "503", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
