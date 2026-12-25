"""v1.1.6b: whether a battle with the season boss is recorded, through the real screens and the real Worker on a local database.

  cd tests/server && python3 record.py [folder for pictures]
"""
import json, os, re, subprocess, sys, time, tempfile, urllib.request, urllib.error
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,"..",".."); sys.path.insert(0,ROOT+"/tests/e2e")
from harness import Game
from playwright.sync_api import sync_playwright
TEL="https://con-duong-anh-hung.do-thienan-contact.workers.dev"
MAKE=open(HERE+"/duels.py",encoding="utf8").read().split('MAKE = r"""')[1].split('"""')[0]
tmp=tempfile.mkdtemp(); open(tmp+"/worker.mjs","w").write(open(ROOT+"/server/worker.js",encoding="utf8").read())
srv=subprocess.Popen(["node",HERE+"/serve.mjs",ROOT+"/server/schema.sql",tmp+"/worker.mjs"],stdout=subprocess.PIPE); srv.stdout.readline()
op=urllib.request.build_opener(urllib.request.ProxyHandler({})); FAIL={}; LOG=[]
def call(url,data=None,method="GET"):
    r=urllib.request.Request("http://127.0.0.1:8799"+url,data=data.encode() if data else None,method=method,headers={"origin":"http://localhost:8765"})
    try:
        with op.open(r) as x: return x.status,x.read()
    except urllib.error.HTTPError as e: return e.code,e.read()
def allq(q): return json.loads(call("/__all",q,"POST")[1])
def h(route):
    u=route.request.url.replace(TEL,"").split("?")[0]
    if FAIL.get(u,0)>0:
        FAIL[u]-=1; LOG.append((u,"FAILED")); return route.fulfill(status=503,body='{"error":"busy","wait":30000}',headers={"content-type":"application/json","access-control-allow-origin":"*"})
    st,b=call(route.request.url.replace(TEL,""),route.request.post_data,route.request.method)
    if u.startswith("/b/"): LOG.append((u,st,b[:110].decode("utf8","ignore")))
    route.fulfill(status=st,body=b,headers={"content-type":"application/json","access-control-allow-origin":"*"})
OUT=sys.argv[1] if len(sys.argv)>1 else None; ok=True
def check(name,cond,info=""):
    global ok; ok=ok and bool(cond); print(("PASS " if cond else "FAIL ")+name,"" if cond else info,flush=True)
def ready(P): P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900)
def press(P):
    LOG.clear(); P.locator(".hub-tab").nth(6).click(); P.wait_for_timeout(1300); P.locator(".hb-fight,.sea-b .btn--primary").locator("visible=true").first.click(); P.wait_for_timeout(1500)
    d=P.locator("[role=alertdialog][aria-label='This battle will not be recorded']"); return d.locator("p").inner_text() if d.count() else None
def finish(P):
    if P.locator(".ctl.auto").get_attribute("aria-pressed")!="true": P.locator(".ctl.auto").click()
    P.wait_for_selector(".sea-num",timeout=120000); P.wait_for_function("()=>{const x=document.querySelector('.pvp-chk');return x&&!/checking/.test(x.textContent)}",timeout=30000)
    t=P.locator(".pvp-chk").inner_text(); P.locator(".pvp-rep .btn",has_text="Main menu").click(); P.wait_for_timeout(900); return t
def edit(P,chain=False):   # another value on a piece: gear no clear has shown
    P.goto("http://homa.test/blank_none")
    P.evaluate("c=>{for(const k of Object.keys(localStorage)){let o;try{o=JSON.parse(localStorage.getItem(k))}catch(e){continue}if(o&&o.equips&&o.equips[0]){o.equips[0].allSubStats[0].val-=1;if(c)o.boardChain={...o.boardChain,head:'0'.repeat(28)};localStorage.setItem(k,JSON.stringify(o))}}}",chain)
    P.goto("http://homa.test/index.html"); ready(P)
def farm(P,stage,ix=0):
    P.locator(".hub-tab").first.click(); P.wait_for_timeout(400); P.locator(".mc-best").click(); P.wait_for_timeout(300)
    P.evaluate("s=>{const r=document.querySelector('.stp input[type=range]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(r,s);r.dispatchEvent(new Event('input',{bubbles:true}))}",str(stage))
    P.locator(".stp-x .btn").nth(ix).click(); P.get_by_role("button",name="Repeat this stage").click(); P.wait_for_selector(".fd",timeout=120000); P.wait_for_timeout(600); P.locator(".fd .btn",has_text="Main menu").click(); P.wait_for_timeout(1000)
try:
    with sync_playwright() as pw:
        g=Game(pw,ROOT+"/index.html","a",viewport={"width":1440,"height":900}); g.page.route(TEL+"/**",h); g.page.route("**/blank_none",lambda r:r.fulfill(status=200,content_type="text/html",body="<p>x")); g.open(); P=g.page
        P.evaluate("()=>localStorage.setItem('homa_tel',JSON.stringify({id:'testseasonuiaaaa',seq:0,out:[],chars:{},nChar:0,later1:'1.1.3c',later2:'1.1.3c'}))"); P.reload(); ready(P); P.evaluate(MAKE,["flame","fire",24]); P.reload(); ready(P)
        rows=lambda:allq("SELECT COUNT(*) n FROM bossruns WHERE st = 1")[0]["n"]
        w=press(P); check("known gear: no question",w is None,w); t=finish(P); check("and the battle is recorded","recorded · New best" in t and rows()==1,t)
        edit(P); w=press(P); t=finish(P) if w is None else w; check("new gear counts at once",w is None and "Checked by the server" in t and rows()==2,t)
        edit(P,True); farm(P,3,1); P.evaluate("()=>BOARD.flush()"); P.wait_for_timeout(500); c=allq("SELECT seq, brk FROM clears ORDER BY rowid DESC LIMIT 2"); check("a series is known also after the chain of clears was broken",[x["brk"] for x in c]==[0,1],c)
        FAIL["/b/boss"]=1; w=press(P); check("no answer: the game says so before the battle",w and not P.locator(".battle").count(),w)
        P.locator("[role=alertdialog] .btn",has_text="Cancel").click(); P.wait_for_timeout(300); check("Cancel stays on the board",P.locator("[role=alertdialog]").count()==0 and not P.locator(".battle").count())
        FAIL["/b/boss"]=2; press(P); P.locator("[role=alertdialog] .btn--primary").click(); P.wait_for_timeout(1200); t=finish(P); check("a battle for practice is still possible","Practice battle" in t and rows()==2,t)
        press(P); P.locator(".ctl.auto").click(); P.wait_for_timeout(500); P.locator(".ctl.quit").click(); P.wait_for_timeout(400); q=P.locator("[aria-label='Give up this battle?']"); check("giving up asks, and Auto rests",q.count()==1 and P.locator(".ctl.auto").get_attribute("aria-pressed")=="false")
        if q.count():
            q.locator(".btn",has_text="Cancel").click(); P.wait_for_timeout(300); check("Cancel goes on with Auto",P.locator(".ctl.auto").get_attribute("aria-pressed")=="true")
            P.locator(".ctl.quit").click(); P.locator("[aria-label='Give up this battle?'] .btn--danger").click(); P.wait_for_timeout(1000); check("a season battle given up is not recorded",P.locator(".hb-tab").count()==1 and rows()==2)
        P.locator(".hub-tab").first.click(); P.wait_for_timeout(300); P.locator(".mc-best").click(); P.wait_for_timeout(300); P.get_by_role("button",name="Climb from here").click(); P.wait_for_timeout(1500)
        P.locator(".ctl.quit").click(); P.wait_for_timeout(300)
        if OUT:
            P.evaluate("()=>{}"); P.screenshot(path=f"{OUT}/quit.png")
        P.locator("[aria-label='Give up this battle?'] .btn--danger").click(); P.wait_for_timeout(1000); st=g.state(); check("a stage given up leaves nothing unfinished",st["screen"]=="menu" and not st.get("run") and P.get_by_role("button",name="Resume Battle").count()==0 and st["player"]["endlessAt"]==3,(st["screen"],st["player"].get("endlessAt")))
        if OUT:
            P.evaluate("()=>localStorage.setItem('homa_lang','vi')"); P.reload(); ready(P)
            for n,W,H in (("pc",1440,900),("ph",844,390),("tb",1024,768)):
                P.set_viewport_size({"width":W,"height":H}); P.wait_for_timeout(300); P.locator(".hub-tab").first.click(); P.wait_for_timeout(400); P.locator(".mc-best").click(); P.wait_for_timeout(300); P.locator(".stp .win-f .btn:not(.seg .btn)").nth(-2).click(); P.wait_for_timeout(1800); P.screenshot(path=f"{OUT}/f_{n}.png"); P.locator(".ctl.quit").click(); P.wait_for_timeout(500); P.screenshot(path=f"{OUT}/q_{n}.png"); P.locator("[role=alertdialog] .btn--danger").click(); P.wait_for_timeout(900)
            P.set_viewport_size({"width":1440,"height":900}); P.evaluate("()=>localStorage.setItem('homa_lang','en')"); P.reload(); ready(P)
        # the beat that sends waiting results runs while the end of a battle waits to try again: both get the same answer
        r=P.evaluate("""async()=>{const o=window.fetch;let n=0;const sid='a'.repeat(24);window.fetch=(u,x)=>String(u).includes('/b/strike')?Promise.resolve(new Response(n++?'{"ok":1,"dmg":5,"best":5,"rank":1}':'{"error":"busy"}',{status:n>1?200:503})):o(u,x);
          const w=BOARD.strike({sid,acts:'000',cid:'x'},5);await new Promise(d=>setTimeout(d,1500));await BOARD.sendHits();const j=await w;window.fetch=o;return j}"""); check("sent by the beat, the answer still reaches the battle",r and r.get("ok")==1,r)
        FAIL["/b/strike"]=1; press(P); t=finish(P); check("a result the server refuses for a moment is sent again","Checked by the server" in t and rows()==3,t)
        check("no page errors",not [x for x in g.errors if "Failed to load resource" not in x],g.errors)
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
