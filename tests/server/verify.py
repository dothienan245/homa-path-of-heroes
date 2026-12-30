"""v1.1.6c: an entry marked "imported save" is checked by the server itself: the ones that stand on the board already, and every one after. Real screens, real Worker, local database.

  cd tests/server && python3 verify.py [folder for pictures]
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, "devices.py"), encoding="utf-8").read()
exec(src.split("try:\n    with sync_playwright")[0].replace('__doc__', '""'))
put = lambda q: call("/__sql", q, "POST")
def row(h): return (sql(f"SELECT why, status, card FROM heroes WHERE hid = '{h}'") or [None])[0]
def mark(h, f=None, why="imported save"):   # the row as it stands today; f changes its card
    c = json.loads(row(h)["card"]); f and f(c); put(f"UPDATE heroes SET why = {repr(why)}, imp = 1, pub = 0, sea = 5000, seat = 1, card = '{json.dumps(c)}' WHERE hid = '{h}'")
def low(c): c["eq"][0]["sub"][1][1] = 0                  # a line below what the game can roll: the old check let it pass
def rolls(c): c["eq"][0]["lv"] = 0; c["eq"][0]["sub"][0][2] = 0
seen = lambda h: json.loads(call(f"/b/hero?hid={h}")[1]).get("why")
try:
    with sync_playwright() as pw:
        g = [Game(pw, os.path.join(ROOT, "index.html"), f"v{i}", viewport={"width": 1440, "height": 900}) for i in range(3)]
        for i, x in enumerate(g): wire(x); x.open(); x.page.evaluate(tel(i)); fresh(x.page)
        a, b, c = [x.page for x in g]
        A, B, C = a.evaluate(MAKE, ["flame", "fire", 24])[0], b.evaluate(MAKE, ["flame", "water", 23])[0], c.evaluate(MAKE, ["flame", "wood", 22])[0]
        # those that stand there today: one lawful, one not, one marked for another reason
        mark(A); mark(B, low); mark(C, None, "reports")
        call("/__tick", "60000", "POST"); top = {x["hid"]: x["why"] for x in json.loads(call("/b/board")[1])["top"]}
        check("the board checks the entries it lists", top == {A: None, B: "failed check", C: "reports"}, top)
        check("and writes the answer down", [row(x)["why"] for x in (A, B, C)] == [None, "failed check", "reports"])
        call("/__seen"); call("/b/board"); check("once: the next look asks and writes nothing", not [q for q in json.loads(call("/__seen")[1]) if "UPDATE" in q])
        mark(A); check("so does the page of one hero", seen(A) is None and row(A)["why"] is None); mark(A, rolls); check("which also finds upgrades that are missing or too many", seen(A) == "failed check")
        # a clear and a new card
        mark(B, low); b.evaluate(CLEAR, [1, 24]); check("a clear does not wash away what cannot exist", row(B)["why"] == "failed check", row(B)["why"])
        put(f"UPDATE heroes SET pub = 0 WHERE hid = '{B}'"); j = b.evaluate("()=>BOARD.publish(loadFromLS())"); check("lawful gear takes the mark away", j.get("ok") == 1 and j.get("why") is None and row(B)["why"] is None, j)
        put(f"UPDATE heroes SET pub = 0 WHERE hid = '{B}'"); j = b.evaluate("()=>BOARD.publish({...loadFromLS(),_imported:true})"); check("a hero from a file is entered with no mark", j.get("ok") == 1 and j.get("why") is None, j)
        put(f"UPDATE heroes SET pub = 0 WHERE hid = '{C}'"); put(f"UPDATE heroes SET why = NULL WHERE hid = '{C}'")
        # an unlawful new piece waits beside a lawful card: the card on the board is the one that is judged, and the new one when it takes its place
        j = c.evaluate("""async()=>{const p=loadFromLS();p._imported=true;const e=JSON.parse(JSON.stringify(p.equips[0]));e.allSubStats[1].val=0;p.equips=[e,...p.equips.slice(1)];saveToLS(p);return BOARD.publish(p)}""")
        check("the card on the board is judged, not the one that waits", j.get("wait") == 1 and j.get("why") is None, j)
        c.evaluate(CLEAR, [1, 23]); w = row(C); check("the waiting one is judged when it goes up", w["why"] == "failed check" and json.loads(w["card"])["eq"][0]["sub"][1][1] == 0, w["why"])
        # a player whose browser still remembers the old mark: opening the board clears it
        put(f"UPDATE heroes SET pub = 0, why = 'imported save' WHERE hid = '{A}'"); mark(A, lambda k: k["eq"].__setitem__(slice(None), json.loads(json.dumps(a.evaluate("()=>heroCard(loadFromLS()).eq")))))
        a.evaluate("h=>{const s=JSON.parse(localStorage.homa_board);s.pub[h].why='imported save';localStorage.homa_board=JSON.stringify(s)}", A); fresh(a); a.keyboard.press("u"); a.wait_for_timeout(2500)
        check("the own entry loses the mark when the board is opened", a.locator(".hb-tab").count() == 1 and a.evaluate("h=>JSON.parse(localStorage.homa_board).pub[h].why", A) is None and a.locator(".hb-mine .c-w").count() == 0)
        # what a visitor reads
        put(f"UPDATE heroes SET sea = 9000, seat = 1 WHERE hid = '{C}'"); put(f"UPDATE heroes SET pub = 0 WHERE hid = '{B}'"); b.evaluate("()=>BOARD.publish(loadFromLS())"); call("/__tick", "300000", "POST"); fresh(b); b.keyboard.press("u"); b.wait_for_timeout(2000)   # a new list: the one before still has the first marks
        pic(b, "list"); b.locator(".hb-row:has(.hb-unv),.pod-c:has(.pod-w)").first.click(); b.wait_for_timeout(600); t = b.locator(".hb-unvb").inner_text(); check("the board says why a mark stays, and what to do only to its owner", "cannot exist in the game" in t and "replaced" not in t, t); pic(b, "failed")
        errs = [e for x in g for e in x.errors if not any(k in e for k in ("400", "403", "404", "429", "ERR_FAILED"))]; check("no page errors", not errs, errs[:3])
finally: srv.kill()
print("ALL PASS" if ok else "SOME FAILED"); sys.exit(0 if ok else 1)
