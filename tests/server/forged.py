"""v1.1.6f: a save edited by hand does not climb the Hero Board, and nobody honest is taken for one. Real screens, real Worker.

  cd tests/server && python3 forged.py [folder for pictures]
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "source.py"), encoding="utf-8").read()
exec(src.split("try:\n    with sync_playwright")[0])
PLAY = "([st,n])=>{let s=farmRun(loadFromLS(),st,n),g=0;while(!['farm_done','dead'].includes(s.phase)&&g++<9000)s=stepRun(s,autoChoose,takeLoot);saveToLS(runToPlayer(s));return s.farm.done}"
LOG = "([st,pw])=>{const p=loadFromLS(),o=window.powerOf;if(pw)window.powerOf=()=>pw;p.boardChain=BOARD.clear(p,st);window.powerOf=o;p.achievements={...p.achievements,endlessBest:Math.max(p.achievements.endlessBest,st)};saveToLS(p)}"
best = lambda h: (sql(f"SELECT hi FROM heads WHERE hid = '{h}'") or [{"hi": None}])[0]["hi"]
# lines of 500, where a few dozen is the most
EDIT = "p=>{p.equips=p.equips.map(e=>e?{...e,mainVal:50000,allSubStats:e.allSubStats.map(s=>({...s,val:500}))}:e)}"
def proofs(P, h):   # v1.1.6h: the game hands in its battles by itself after a parcel; wait until none is left
    P.wait_for_timeout(300); P.wait_for_function("()=>!BOARD.owes(loadFromLS().charId)", timeout=20000); P.wait_for_timeout(400)
def again(P): P.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);localStorage.homa_board=JSON.stringify(s)}"); fresh(P)
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"f{i}", viewport={"width": 1440, "height": 900}) for i in range(3)]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b, c = [x.page for x in g]
        A, B, C = a.evaluate(MAKE, ["flame", "fire", 24])[0], b.evaluate(MAKE, ["flame", "water", 24])[0], c.evaluate(MAKE, ["flame", "wood", 24])[0]
        for P in (a, b, c): fresh(P); sync(P); P.wait_for_timeout(300)
        r = whole(a); check("two heroes stand on the board", r.get("ok") == 1 and whole(b).get("ok") == 1 and len(on(A)) == 2 and len(on(B)) == 2, r); sea = row(A)["sea"]
        # ---- the save is edited, as it was done: the stages climb with a Power nobody has
        n0 = best(A); a.evaluate(LOG, [n0 + 1, 600000]); a.evaluate("()=>BOARD.flush()"); a.wait_for_timeout(300)
        check("a clear with impossible Power is written down but not counted", best(A) == n0 and row(A)["best"] == n0 and sql(f"SELECT st FROM heads WHERE hid = '{A}'")[0]["st"] == n0 + 1, (n0, best(A), row(A)))
        good = a.evaluate("()=>localStorage.homa_save"); edit(a, EDIT); check("the gear is absurd", a.evaluate("()=>powerOf(loadFromLS())") > 840000, a.evaluate("()=>powerOf(loadFromLS())"))
        play = a.evaluate(PLAY, [6, 3]); fresh(a); a.evaluate(LOG, [n0 + 2, 0]); r = sync(a); a.wait_for_timeout(400); x = row(A)
        check("the first parcel takes the hero off the board, with the reason", play == 3 and x["status"] == "removed" and x["why"] == "forged" and on(A) == [], (r, x)); was = json.loads(sql(f"SELECT ev FROM cases WHERE hid = '{A}'")[0]["ev"]); check("its clears in that parcel do not count, nor do those before", best(A) == 0, best(A)); check("what it had reached stands in its case", x["sea"] == 0 and was["sea"] == sea and was["best"] == n0, (x, was))
        check("the game asks no more for it", a.evaluate("()=>BOARD.off(loadFromLS().charId)") == "forged")
        again(a); a.wait_for_selector('[role="alertdialog"]', timeout=9000); t = a.locator('[role="alertdialog"]').inner_text(); check("the player reads why, until when, and that a new hero does not help", "was edited" in t and "A new hero does not change that" in t and "15/01/2027" in t, t); pic(a, "forged")
        a.locator('[role="alertdialog"] .btn').nth(1).click() if False else a.locator('[role="alertdialog"] button', has_text="Play on without the board").click(); a.keyboard.press("u"); a.wait_for_timeout(1500); check("the board says it as well", "was edited" in a.locator(".hb-tab").inner_text())
        r = boss(a); check("no battle with the season boss for it", r.get("error") == "forged", r); r = a.evaluate("()=>BOARD.publish(loadFromLS())"); check("no entry either", r.get("error") == "forged", r)
        a.evaluate("s=>localStorage.setItem('homa_save',s)", good); fresh(a); r = boss(a); check("putting the old gear back changes nothing", r.get("error") == "forged", r)
        # the same player goes on with a second hero in the same browser, a lawful one
        A2 = "cd" * 14; r = a.evaluate("async h=>(await fetch(TEL_URL+'/sync',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),q:[{p:'/b/ticket',hid:h,best:5,old:[]}]})})).json()", A2)["a"][0]; check("a second hero of that browser does not get in either", r.get("error") == "forged" and row(A2) is None and not sql(f"SELECT 1 FROM sources WHERE hid = '{A2}'"), (r, row(A2)))
        put(f"DELETE FROM clocks WHERE pid = (SELECT pid FROM heroes WHERE hid = '{A}')"); put("DELETE FROM pardons"); put(f"UPDATE bossruns SET st = 1 WHERE hid = '{A}' AND st = 4"); put(f"UPDATE heads SET hi = {n0} WHERE hid = '{A}'"); put(f"UPDATE heroes SET status = 'ok', why = NULL, sea = {sea}, best = {n0} WHERE hid = '{A}'"); check("the owner can put it back", len(on(A)) == 2); a.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);s.off={};localStorage.homa_board=JSON.stringify(s)}"); fresh(a); r = boss(a); check("and then it fights again", r.get("ok") == 1, r)
        # a hero edited and never entered: caught at the door
        edit(c, EDIT); r = boss(c); check("the season boss finds it too", r.get("error") == "forged" and row(C)["why"] == "forged", (r, row(C)))
        r = a.evaluate("""async h=>{const p=loadFromLS(),k=heroCard(p);k.eq.find(Boolean).sub[0][1]=500;return(await fetch(TEL_URL+'/b/publish',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),hid:h,card:k})})).json()}""", B); check("nobody can take the hero of another player down with it", row(B)["status"] == "ok", (r, row(B)))
        put("DELETE FROM clocks"); put(f"UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '{A}'"); a.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);s.off={};localStorage.homa_board=JSON.stringify(s)}"); fresh(a)
        # ---- a battle that ends differently: until one ends as told, clears do not count
        n1 = best(B); put(f"UPDATE sources SET bad = 1 WHERE hid = '{B}'"); b.evaluate(LOG, [n1 + 1, 0]); b.evaluate("()=>BOARD.flush()"); b.wait_for_timeout(300); check("in doubt a clear does not count", best(B) == n1 and row(B)["status"] == "ok", (n1, best(B)))
        k = b.evaluate(PLAY, [6, 2]); fresh(b); b.evaluate(LOG, [n1 + 2, 0]); fresh(b); later(60e3); sync(b); b.wait_for_timeout(400); proofs(b, B); b.evaluate(PLAY, [6, 1]); fresh(b); b.evaluate(LOG, [n1 + 3, 0]); fresh(b); later(60e3); sync(b); b.wait_for_timeout(400); proofs(b, B); check("battles that end as told clear it, with the next parcel at the latest", k == 2 and src_of(B)["bad"] == 0 and best(B) == n1 + 3, (src_of(B), best(B), tks(B)))
        # ---- a stage won between two tickets is no jump (it was, and whoever was marked got away unchecked)
        T = "()=>{const p=loadFromLS();return p.tk&&{k:p.tk.k,nx:p.tk.nx&&p.tk.nx.k,pv:p.tk.pv&&p.tk.pv.k,log:p.tk.log}}"
        put(f"UPDATE sources SET far = 6 WHERE hid = '{B}'"); b.evaluate(PLAY, [7, 1]); fresh(b); sync(b); b.wait_for_timeout(300); proofs(b, B); t0 = b.evaluate(T); was = src_of(B)["far"]
        SPLIT = "()=>{const p=loadFromLS(),nx=p.tk.nx;let q={...p,tk:{...p.tk,nx:null}},s=farmRun(q,8,1),g=0;while(!['farm_done','dead'].includes(s.phase)&&g++<9000)s=stepRun(s,autoChoose,takeLoot);const r=runToPlayer(s);r.tk={...r.tk,nx,told:p.tk.told};saveToLS(r);return s.farm.done}"
        check("a stage falls between two tickets", b.evaluate(SPLIT) == 1); fresh(b); b.evaluate(PLAY, [9, 1]); fresh(b); t1 = b.evaluate(T); sync(b); b.wait_for_timeout(400); proofs(b, B); q = tks(B)
        check("it is told with the next parcel and nothing is a jump", t1["pv"] == t0["k"] and was == 7 and src_of(B)["far"] == 9 and all(x["st"] is None for x in q), (t0, t1, was, src_of(B), q)); check("the battle was checked", src_of(B)["bad"] == 0 and src_of(B)["ok"] >= 2, src_of(B))
        # and one that does jump is fought again all the same
        J = """async([h,k])=>{const p=loadFromLS(),c=JSON.stringify({...heroCard(p),name:undefined,code:undefined,av:undefined}),b={i:0,n0:0,k:'endless|40',c:seedOf(c),l:[p.cl,p.exp,p.masteryLv,p.masteryExp],a:'0'};
          return(await fetch(TEL_URL+'/sync',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),q:[{p:'/b/ticket',hid:h,tv:ticketVer(),k,log:['endless|40:1-5'],bs:[b],cs:[{h:seedOf(c),i:c}]}]})})).json()}"""
        for i in range(3): later(600e3); put(f"UPDATE sources SET far = 9 WHERE hid = '{B}'"); r = b.evaluate(J, [B, src_of(B)["k"]])["a"][0]
        check("skipping stages does not keep the battles from being checked", r.get("error", "").startswith("pause:") and row(B)["why"] == r["error"], (r, row(B), src_of(B)))
        # a card that is only a little too good, beside lawful ones
        put(f"UPDATE sources SET bad = 0, far = 30 WHERE hid = '{A}'"); M = """async([h,k])=>{const p=loadFromLS(),c=JSON.stringify({...heroCard(p),name:undefined,code:undefined,av:undefined}),z=JSON.parse(c),x=z.eq.find(Boolean).sub[0];x[1]=lineRange('mythic',x[0],5)[1]*1.3;const y=JSON.stringify(z),b=(i,q)=>({i,n0:i*5,k:'endless|6',c:seedOf(q),l:[p.cl,p.exp,p.masteryLv,p.masteryExp],a:'0'});
          return(await fetch(TEL_URL+'/sync',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),q:[{p:'/b/ticket',hid:h,tv:ticketVer(),k,log:['endless|6:1-5*2'],bs:[b(0,c),b(1,y)],cs:[{h:seedOf(c),i:c},{h:seedOf(y),i:y}]}]})})).json()}"""
        later(600e3); k = src_of(A)["k"]; r = a.evaluate(M, [A, k])["a"][0]; check("one unlawful card in a ticket is a strike, whichever battle is chosen", r.get("st") == "no" and tks(A)[-1]["st"] == "battle" and src_of(A)["bad"] == 1 and row(A)["status"] == "ok", (r, src_of(A))); put(f"UPDATE sources SET bad = 0 WHERE hid = '{A}'")
        # ---- without a ticket nothing is counted, and nothing is lost
        put(f"DELETE FROM sources WHERE hid = '{A}'"); n2 = best(A); a.evaluate(LOG, [n2 + 1, 0]); a.evaluate("()=>BOARD.flush()"); a.wait_for_timeout(300); check("no ticket: the clears wait in the browser", best(A) == n2 and a.evaluate("()=>BOARD.waiting()") >= 1, (n2, best(A)))
        a.evaluate("()=>{const p=loadFromLS();p.tk=null;saveToLS(p)}"); fresh(a); sync(a); a.wait_for_timeout(400); check("with one they count", best(A) == n2 + 1 and a.evaluate("()=>BOARD.waiting()") == 0, (n2, best(A), a.evaluate("()=>BOARD.waiting()")))
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "409", "429", "503", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
