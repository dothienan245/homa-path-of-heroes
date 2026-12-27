"""v1.1.6j on the page itself: a new best stage goes to the server with its battle; gear changed on the way is said on the board; what a hero off the board for a week, or a barred browser, reads.
  cd tests/server && python3 best.py [folder for pictures]
"""
import os, re, sys, json
os.environ["BATTLES"] = "1"
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "source.py"), encoding="utf8").read().split("\ntry:\n")[0].split('"""', 2)[2])
hi = lambda h: (sql(f"SELECT hi FROM heads WHERE hid = '{h}'") or [{"hi": None}])[0]["hi"]
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"n{i}", lang="vi" if OUT else "en", viewport=v) for i, v in enumerate(({"width": 1440, "height": 900}, {"width": 844, "height": 390}))]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b = [x.page for x in g]
        A = a.evaluate(MAKE, ["flame", "fire", 24])[0]; B = b.evaluate(MAKE, ["iron", "metal", 24])[0]
        STRONG = "p=>{p.storyCleared=true;p.cl=100;p.masteryLv=100;p.exp=0;p.endlessAt=21;p.achievements={...p.achievements,endlessBest:20,kills:9e5,stages:9e4};p.equips=EQUIP_SLOTS.map(s=>{let u=makeEquip(200,'endless',{rarity:'mythic',slot:s.id,setId:'dragon'});for(let v;(v=upGear(u));)u=v;return u});p.boardChain=null}"
        put("DELETE FROM heads"); a.evaluate("()=>{const s=JSON.parse(localStorage.homa_board);s.hi={};s.best={};s.out=[];localStorage.homa_board=JSON.stringify(s)}"); edit(a, STRONG); sync(a); a.wait_for_timeout(500)
        # Endless as a player climbs it: Auto at double speed
        a.evaluate("()=>localStorage.setItem('homa_lootpop','never')"); a.locator('.mode-card[data-mode="endless"] button, .hub-home button').filter(has_text=re.compile("Endless|Vô tận|Fight|Chiến")).first.click(); a.wait_for_timeout(1500)
        if a.locator(".arena, .ar-bg").count(): a.locator("button", has_text="2×").first.click(); a.keyboard.press("a")
        for _ in range(260):   # every wave ends with a button
            if a.evaluate("()=>(loadFromLS()?.achievements?.endlessBest||0)>=21 && JSON.parse(localStorage.homa_board).out.length>0"): break
            a.keyboard.press("Space")
            a.wait_for_timeout(700)
        a.wait_for_timeout(500); pic(a, "climbed")
        st = a.evaluate("()=>JSON.parse(localStorage.homa_board).best"); n = sv(a)["achievements"]["endlessBest"]; check("the battle of the best stage waits with it, or is with the server already", st.get(A, {}).get("st", 0) >= 21 and bool(st[A]["b"]["a"]) or (hi(A) or 0) >= 21, (n, {k: v for k, v in st.get(A, {}).items() if k != "c"}))
        a.keyboard.press("Escape"); r = sync(a); a.wait_for_timeout(1500); check("the stage counts once the server has fought that battle again", (hi(A) or 0) >= 21 and a.evaluate("()=>!(JSON.parse(localStorage.homa_board).best||{})[BOARD.hid(loadFromLS().charId)]"), (hi(A), r)); h0 = hi(A) or 0
        # gear changed on the way: the battle cannot be fought again
        ch = sql(f"SELECT seq, h head FROM heads WHERE hid = '{A}'")[0]; a.evaluate("([st,ch])=>{const p=loadFromLS();const t=p.tk;BOARD.clear({...p,boardChain:ch,tk:{...t,bs:[{i:0,x:1}]}},st)}", [h0 + 1, ch]); sync(a); a.wait_for_timeout(1500); check("without it the best stage stays", hi(A) == h0 and a.evaluate("()=>BOARD.redo(loadFromLS().charId)") == h0 + 1, (hi(A), h0))
        fresh(a); a.keyboard.press("u"); a.wait_for_timeout(1500); t = a.locator(".hb-tab").inner_text(); check("and the board says what to do", f"{h0 + 1}" in t and ("is not counted yet" in t or "chưa được ghi" in t), t[:500]); pic(a, "redo")
        # off for a week; barred until the season is over
        for P, H, k in ((a, A, "pc"), (b, B, "dt")):
            til = P.evaluate("()=>Date.now()+7*864e5"); put(f"INSERT OR REPLACE INTO heroes (hid, pid, season, status, why) SELECT hid, pid, '1.1.5b', 'removed', 'pause:{til}' FROM sources WHERE hid = '{H}'"); fresh(P); P.evaluate("()=>BOARD.where(loadFromLS().charId)"); P.wait_for_selector('[role="alertdialog"]', timeout=9000); P.wait_for_timeout(500)
            t = P.locator('[role="alertdialog"]').inner_text(); check(f"{k}: a week off, with the date and one way on", P.evaluate("t=>new Date(t).toLocaleDateString('en-GB')", til) in t and P.locator('[role="alertdialog"] .btn--primary').count() == 1, t); pic(P, "pause_" + k)
            box = P.locator('[role="alertdialog"]').bounding_box(); vh = P.viewport_size["height"]; check(f"{k}: it fits the screen", box["y"] >= 0 and box["y"] + box["height"] <= vh + 1, box)
            P.locator('[role="alertdialog"] .btn--primary').click(); P.keyboard.press("u"); P.wait_for_timeout(1500); t = P.locator(".hb-tab").inner_text(); check(f"{k}: the board says it too", P.evaluate("t=>new Date(t).toLocaleDateString('en-GB')", til) in t, t[:400]); pic(P, "pause_board_" + k)
            put(f"UPDATE heroes SET why = 'pause:1' WHERE hid = '{H}'"); P.evaluate("()=>{BOARD.tick=()=>{};const s=JSON.parse(localStorage.homa_board);s.off[BOARD.hid(loadFromLS().charId)]='pause:1';localStorage.homa_board=JSON.stringify(s)}"); fresh(P); P.evaluate("()=>BOARD.where(loadFromLS().charId)"); P.wait_for_timeout(800); check(f"{k}: after the week the message is gone", P.locator('[role="alertdialog"]').count() == 0 and P.evaluate("()=>BOARD.off(loadFromLS().charId)") is None)
            put(f"UPDATE heroes SET why = 'forged' WHERE hid = '{H}'"); fresh(P); P.evaluate("()=>BOARD.where(loadFromLS().charId)"); P.wait_for_selector('[role="alertdialog"]', timeout=9000); P.wait_for_timeout(400); t = P.locator('[role="alertdialog"]').inner_text(); check(f"{k}: an edited save, until the season is over", "15/01/2027" in t, t); pic(P, "forged_" + k)
            P.locator('[role="alertdialog"] .btn--sm').click(); P.wait_for_timeout(500); check(f"{k}: a mistake can be reported from there", P.locator("textarea").count() == 1); pic(P, "say_" + k)
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "409", "429", "503", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
