"""v1.1.6c: everyone sees the same board, and a checked battle with the season boss always puts the name on it. Real screens, real Worker (two copies of it over one database, as on Cloudflare).

  cd tests/server && python3 board.py [folder for pictures]
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "devices.py"), encoding="utf-8").read()
exec(src.split("try:\n    with sync_playwright")[0])
put = lambda q: call("/__sql", q, "POST")
def board(copy=1): return json.loads(call(f"/b/board?by=sea&copy={copy}")[1])
def on(h): return [(x["hid"], x["sea"]) for c in (1, 2) for x in board(c)["top"] if x["hid"] == h]
def row(h): return (sql(f"SELECT status, why, sea, best, card FROM heroes WHERE hid = '{h}'") or [None])[0]
# a whole battle as the game fights it; the clock of the battle is moved back, for nobody plays forty skills in a blink
START = """async()=>{const p=loadFromLS();p.charId=p.charId||window.__p.charId;const j=await BOARD.boss(p);window.__j=j;return [j.ok||0,j.error||null]}"""
END = """async()=>{const p=loadFromLS(),j=window.__j;let s=newSeason(p,{sid:j.sid,seed:j.seed}),g=0;while(s.phase==='combat'&&g++<400)s=executeSkill(s,autoChoose(s).mi);s.sea.cid=p.charId;
  const r=await BOARD.strike(s.sea,s.seaResult.dmg);return{...r,dmg:s.seaResult.dmg}}"""
def fight(P):
    a = P.evaluate(START)
    if not a[0]: return {"ok": 0, "error": a[1]}
    put("UPDATE bossruns SET t = t - 120000 WHERE st = 0"); return P.evaluate(END)
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"b{i}", viewport={"width": 1440, "height": 900}) for i in range(3)]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b, c = [x.page for x in g]
        A, B, C = a.evaluate(MAKE, ["flame", "fire", 24])[0], b.evaluate(MAKE, ["flame", "water", 23])[0], c.evaluate(MAKE, ["flame", "wood", 22])[0]
        # two copies of the Worker have both shown the board; a battle reaches only one of them
        board(1); board(2); r = fight(a); check("a battle is recorded", r.get("ok") == 1 and r.get("rank") == 1, r)
        check("both copies of the Worker show it at once", len(on(A)) == 2, on(A)); x, y = board(1), board(2); check("and the same list", x["top"] == y["top"] and abs(x["t"] - y["t"]) < 5000)
        # heroes that had no entry when they fought
        put(f"DELETE FROM heroes WHERE hid = '{B}'"); put(f"DELETE FROM heads WHERE hid = '{B}'"); put(f"DELETE FROM clears WHERE hid = '{B}'"); b.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);s.pub={};localStorage.homa_board=JSON.stringify(s)}"); fresh(b)
        r = fight(b); check("a hero with no entry and no logged clear (agreed to share after stage 20)", r.get("ok") == 1 and len(on(B)) == 2 and r["rank"] in (1, 2), (r, row(B)))
        check("its best stage is not taken on trust", (row(B) or {}).get("best") == 0 and (row(B) or {}).get("why") is None, row(B)); check("the game knows about its entry", b.evaluate("()=>BOARD.published(loadFromLS().charId)?.status") == "ok")
        put(f"UPDATE heroes SET pub = 0 WHERE hid = '{B}'"); j = b.evaluate("()=>BOARD.publish(loadFromLS())"); check("and it can be brought up to date like every other", j.get("ok") == 1, j)
        put(f"UPDATE heroes SET status = 'wait', nxt = NULL WHERE hid = '{C}'"); r = fight(c); check("a hero whose entry was waiting for a clear", r.get("ok") == 1 and len(on(C)) == 2 and row(C)["best"] == 22, (r, row(C)))
        put(f"UPDATE heroes SET status = 'removed', why = 'replaced', sea = 0 WHERE hid = '{C}'"); r = fight(c); check("a hero that had made room for another one of the same browser", r.get("ok") == 1 and len(on(C)) == 2, r)
        put("UPDATE meter SET l2 = 0"); r = fight(a); check("a browser whose agreement the server has lost", r.get("ok") == 1, r)
        put(f"UPDATE heroes SET sea = NULL WHERE hid = '{A}'"); r = fight(a); check("a damage column that was never filled", r.get("ok") == 1 and len(on(A)) == 2, r)
        put(f"UPDATE heroes SET status = 'removed', why = 'edited', sea = 0 WHERE hid = '{C}'"); r = fight(c); check("one that was taken off by hand stays off", r.get("error") == "entry" and on(C) == [], r)
        put(f"UPDATE heroes SET status = 'ok', why = NULL WHERE hid = '{C}'"); c.evaluate("()=>BOARD.cloud(loadFromLS(),true)"); n = len(sql(f"SELECT 1 x FROM saves WHERE hid = '{C}'")); put(f"UPDATE saves SET pid = 'someoneelse00' WHERE hid = '{C}'"); r = fight(c)
        check("a hero kept by another browser is still refused", n == 1 and r.get("error") == "owner", (n, r))
        # the open board follows the clock
        fresh(a); a.keyboard.press("u"); a.wait_for_selector(".hb-row"); a.wait_for_timeout(600); n = a.locator(".hb-row").count(); put(f"UPDATE heroes SET sea = 99999999 WHERE hid = '{B}'")
        a.wait_for_function("()=>/100\\.?0?M|99,?999|99\\.9|100M/.test(document.querySelector('.hb-row').textContent)||document.querySelector('.hb-row').textContent.includes('99999999')", timeout=66000); check("an open board follows within the minute, without a click", True)
        pic(a, "board")
        # a player who does not share: told before the battle, one press opens the form
        b.evaluate("()=>{const t=JSON.parse(localStorage.homa_tel);t.l2='no';localStorage.homa_tel=JSON.stringify(t)}"); fresh(b); b.keyboard.press("Escape"); b.keyboard.press("u"); b.wait_for_timeout(1500); f = b.locator("button", has_text="Fight").first; f.click(); b.wait_for_timeout(900)
        w = b.locator("[role=alertdialog]"); check("without shared data the game says so first", w.count() == 1 and "only when you share" in w.inner_text(), w.count()); pic(b, "ask_l2"); w.locator(".btn--primary").click(); b.wait_for_timeout(500); check("and one press opens the form", b.locator(".tel-ask").count() == 1)
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "429", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
