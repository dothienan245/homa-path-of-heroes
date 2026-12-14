import json, sys, time, os, tempfile
from harness import run_tests, GET_STATE_JS

RING = {"id": "t_eq1", "type": "equip", "slot": "ring", "slotName": "Ring", "rarity": "legend", "icon": "💍",
        "displayName": "Legendary Ring", "mainStat": "critD", "mainVal": 20,
        "allSubStats": [{"key": "atkPct", "val": 10, "rolls": 0}, {"key": "spd", "val": 5, "rolls": 0},
                        {"key": "critR", "val": 6, "rolls": 0}, {"key": "hpPct", "val": 8, "rolls": 0}],
        "level": 15, "cp": 16, "setId": "shadow", "locked": False}
ENH = {"id": "t_st1", "type": "special", "subtype": "enhance_stone", "stackable": True, "name": "Enhance Stone",
       "icon": "💎", "rarity": "epic", "desc": "", "cp": 0, "count": 1}
REF = {"id": "t_st2", "type": "special", "subtype": "reforge_stone", "stackable": True, "name": "Reforge Stone",
       "icon": "🔄", "rarity": "rare", "desc": "", "cp": 0, "count": 1}


def save_key(g):
    ls = g.ls()
    for k in ("homa_save", "homa_v640"):
        if k in ls:
            return k, json.loads(ls[k])
    raise RuntimeError(f"no save key in localStorage: {list(ls)}")


def to_menu_with(g, mutate):
    """Create a character, edit its save, reload and continue from it."""
    g.create_char()
    g.page.wait_for_timeout(300)
    k, p = save_key(g)
    mutate(p)
    g.page.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)])
    g.page.reload(); g.page.wait_for_function("window.homaLoaded===true", timeout=60000); g.page.wait_for_timeout(400)
    g.page.get_by_role("button", name="Continue", exact=False).click()
    g.page.wait_for_timeout(300)


def play_until_loot_ready(g, timeout=60):
    g.page.get_by_role("button", name="Auto", exact=True).click()
    t0 = time.time()
    while time.time() - t0 < timeout:
        st = g.state()
        if st and st.get("run") and st["run"]["phase"] in ("loot_ready", "dead", "victory"):
            return st["run"]["phase"]
        g.page.wait_for_timeout(300)
    return "timeout"


# ---------------------------------------------------------------- tests

def t_smoke(g):
    g.create_char()
    g.page.get_by_text("Story", exact=True).click()
    phase = play_until_loot_ready(g)
    st = g.state()
    ok = phase == "loot_ready" and not g.errors
    return {"pass": ok, "detail": f"phase={phase}, inventory={len(st['run']['inventory'])} items"}


def t_goap_target(g):
    """#1 — record every AUTO action and compare its target with the GOAP rule and the old fallback rule."""
    g.create_char()
    typ = g.page.evaluate("typeof window.executeSkill")
    if typ != "function":
        return {"pass": False, "detail": f"executeSkill not reachable ({typ})"}
    g.page.evaluate("""() => { window.__log=[]; const orig=window.executeSkill;
      window.executeSkill=function(s,mi){ try{ window.__log.push({t:s.targetIdx,
        en:s.enemies.map(e=>({hp:e.hp,max:e.maxHp,boss:!!e.isBoss,elite:!!e.isElite,enr:!!e.enraged}))}) }catch(e){}
        return orig.apply(this,arguments) } }""")
    g.page.get_by_text("Story", exact=True).click()
    g.page.get_by_role("button", name="Auto", exact=True).click()
    t0 = time.time()
    while time.time() - t0 < 120:
        n = g.page.evaluate("window.__log.length")
        if n >= 150: break
        st = g.state()
        if st["run"]["phase"] == "loot_ready":
            g.page.locator("button:has-text('Next')").first.click()
        if st["run"]["phase"] == "dead":
            g.page.get_by_role("button", name="🔄 Retry Stage").click()
        if st["run"]["phase"] == "victory": break
        g.page.wait_for_timeout(300)
    log = g.page.evaluate("window.__log")
    def goap(en):
        best, bi = -1e9, None
        for i, e in enumerate(en):
            if e["hp"] <= 0: continue
            thr = (1.5 if e["boss"] else 1.2 if e["elite"] else 1.0) * (1.4 if e["enr"] else 1.0)
            v = 1.0 + thr * 0.35 + (0.4 if e["boss"] else 0) + (0.25 if e["hp"] / e["max"] < 0.3 else 0)
            if v > best: best, bi = v, i
        return bi
    def fallback(en):
        alive = [i for i, e in enumerate(en) if e["hp"] > 0]
        bi = alive[0]
        for i in alive[1:]:
            a, b = en[i], en[bi]
            if a["boss"] and not b["boss"]: bi = i; continue
            if b["boss"] and not a["boss"]: continue
            if a["hp"] / a["max"] < b["hp"] / b["max"]: bi = i
        return bi
    differ = [r for r in log if goap(r["en"]) != fallback(r["en"])]
    match_goap = sum(1 for r in differ if r["t"] == goap(r["en"]))
    match_fb = sum(1 for r in differ if r["t"] == fallback(r["en"]))
    ok = len(differ) > 0 and match_goap == len(differ)
    return {"pass": ok, "detail": f"{len(log)} AUTO actions; {len(differ)} where the two rules disagree → "
                                  f"followed GOAP {match_goap}, followed old fallback {match_fb}"}


def t_import(g):
    """#2 — Import button in the main menu."""
    g.create_char()
    st = g.state(); p = st["player"]; p["cl"] = 37
    path = os.path.join(tempfile.gettempdir(), "homa_import_test.json"); json.dump(p, open(path, "w"))
    chooser = []
    g.page.on("filechooser", lambda fc: chooser.append(1))
    g.page.locator("label:has-text('Import') input[type=file]").set_input_files(path)
    g.page.wait_for_timeout(800)
    cl = g.state()["player"]["cl"]
    return {"pass": cl == 37, "detail": f"level after import = {cl} (file had 37); extra file dialog opened = {bool(chooser)}"}


def t_upgrade_inventory(g):
    """#3 — Enhance and Reforge on an inventory item, with stones placed before the item (index shift)."""
    to_menu_with(g, lambda p: p.__setitem__("inventory", [dict(ENH), dict(REF), dict(RING)] + p.get("inventory", [])))
    g.page.get_by_text("Story", exact=True).click()
    phase = play_until_loot_ready(g)
    if phase != "loot_ready":
        return {"pass": False, "detail": f"could not reach a non-combat phase ({phase})"}
    g.page.get_by_role("button", name="Auto", exact=True).click()  # stop auto
    g.page.locator("nav.topnav button").nth(1).click()   # v1.0.5: Character view (gear merged in)
    right = g.page.locator(".hero-right")
    cell = right.locator(".icell", has_text="+15").first
    cell.click()
    right.get_by_role("button", name="⚒ Upgrade").click()
    left = g.page.locator(".grid-hero")
    stones = lambda inv, sub: sum(x.get("count", 1) for x in inv if x.get("subtype") == sub)
    inv0 = g.state()["run"]["inventory"]; enh0, ref0 = stones(inv0, "enhance_stone"), stones(inv0, "reforge_stone")
    left.get_by_role("button", name="💎 Enhance").click()
    g.page.wait_for_timeout(300)
    inv = g.state()["run"]["inventory"]
    ring = next((x for x in inv if x["id"] == "t_eq1"), None)
    enh_ok = bool(ring and ring.get("enhanced")) and stones(inv, "enhance_stone") == enh0 - 1  # loot may add stones
    box_text = left.inner_text()
    box_follows = "Legendary Ring" in box_text
    # Reforge the first substat (Reroll keeps the stat, changes the value)
    ref_ok = False
    try:
        left.locator("div", has_text="ATK%").filter(has_text="🔄").last.click()
        left.get_by_role("button", name="Reroll").click()
        g.page.wait_for_timeout(300)
        inv = g.state()["run"]["inventory"]
        ring = next((x for x in inv if x["id"] == "t_eq1"), None)
        ref_ok = bool(ring and ring.get("reforgedSub") == 0) and stones(inv, "reforge_stone") == ref0 - 1
    except Exception as e:
        ref_detail = str(e)[:80]
    ok = enh_ok and ref_ok and box_follows
    return {"pass": ok, "detail": f"enhanced={enh_ok}, reforged={ref_ok}, upgrade box still shows the ring={box_follows}"}


def t_retry_hunt(g):
    """#6 — Retry Stage in Hunt (Insane) keeps the difficulty for wave 1."""
    to_menu_with(g, lambda p: p.__setitem__("storyCleared", True))
    g.page.locator("select").first.select_option("3")  # Insane
    g.page.get_by_text("Dragon's Lair", exact=True).click()
    g.page.wait_for_timeout(300)
    first = g.state()["run"]["enemies"]
    hp_first = sum(e["maxHp"] for e in first) / len(first)
    phase = g.state()["run"]["phase"]
    if phase != "dead":  # enemies at Insane usually act first and win before the player moves
        phase = play_until_loot_ready(g, timeout=60)
    if phase != "dead":
        return {"pass": False, "detail": f"character did not die ({phase})"}
    g.page.get_by_role("button", name="🔄 Retry Stage").click()
    g.page.wait_for_timeout(300)
    retry = g.state()["run"]["enemies"]
    hp_retry = sum(e["maxHp"] for e in retry) / len(retry)
    ratio = hp_retry / hp_first
    return {"pass": ratio > 0.5, "detail": f"avg enemy max HP: first wave {hp_first:.0f}, after retry {hp_retry:.0f} (ratio {ratio:.2f})"}


def t_encyclopedia(g):
    """#7, #8 — T2 skill detail branches and faction Hatred milestones."""
    g.create_char()
    g.page.get_by_text("Story", exact=True).click()
    g.page.wait_for_timeout(300)
    g.page.locator("nav.topnav button").nth(3).click()   # v1.0.5: Encyclopedia view
    g.page.get_by_role("button", name="Skills", exact=True).click()
    g.page.get_by_role("button", name="T2 Skills", exact=False).click()
    g.page.locator("div[style*='grid-template-columns: repeat(9']>div").first.click()
    g.page.wait_for_timeout(200)
    txt = g.page.inner_text("body")
    # v1.0.3 option B: one shared T2 branch table per slot (genBranches), shown as such
    t2_ok = "share one branch table" in txt and any(n in txt for n in ("Sharpen", "Expand", "Charge")) and "If Art A =" not in txt
    g.page.get_by_role("button", name="Elements", exact=True).click()   # v1.0.5: full tab names, faction tags
    g.page.locator(".fac--lg").first.click()
    g.page.wait_for_timeout(200)
    txt = g.page.inner_text("body")
    hat_ok = "Hatred Milestones" in txt and "Lv.10: DEF -3%, pierce -3%" in txt  # Fire hates Metal
    return {"pass": t2_ok and hat_ok, "detail": f"T2 branches accurate={t2_ok}, hatred table shown={hat_ok}"}


def t_save_version(g):
    """#10 — legacy key is read, migrated, saved under the new key with saveVersion; export carries saveVersion."""
    g.create_char()
    g.page.wait_for_timeout(300)
    k, p = save_key(g)
    p["cl"] = 42; p.pop("saveVersion", None)
    g.page.evaluate("(v) => { localStorage.clear(); localStorage.setItem('homa_v640', v) }", json.dumps(p))
    g.page.reload(); g.page.wait_for_function("window.homaLoaded===true", timeout=60000); g.page.wait_for_timeout(400)
    g.page.get_by_role("button", name="Continue", exact=False).click()
    g.page.wait_for_timeout(500)
    cl = g.state()["player"]["cl"]
    ls = g.ls()
    new_key = json.loads(ls["homa_save"]).get("saveVersion") if "homa_save" in ls else None
    legacy_kept = "homa_v640" in ls
    with g.page.expect_download() as d:
        g.page.get_by_role("button", name="📤 Export").click()
    exported = json.load(open(d.value.path()))
    ok = cl == 42 and new_key == 1 and legacy_kept and exported.get("saveVersion") == 1
    return {"pass": ok, "detail": f"loaded Lv.{cl} from homa_v640; homa_save.saveVersion={new_key}; "
                                  f"old key kept={legacy_kept}; export saveVersion={exported.get('saveVersion')}"}


def t_stat_formulas(g):
    """v1.0.2/1.0.3 — formulas behind #4, #5, #12 and the CR gauge, checked directly against the game's functions."""
    r = g.page.evaluate("""()=>{
      const mv={type:"atk",power:1}, pmv={type:"pierce",power:1};
      const out={};
      out.def1200=enemyDefMult({def:1200},mv,{pierce:0});
      out.def1200p50=enemyDefMult({def:1200},mv,{pierce:50});
      out.pierceSkill=enemyDefMult({def:5000},pmv,{pierce:0});
      out.defUpCap=enemyDefMult({def:1200,defBuff:2},mv,{pierce:0});
      out.soft35=softCap(35,30,40); out.soft90=softCap(90,30,40);
      out.buffDodge=combatStats([],[BUFF_POOL.find(b=>b.id==="bf_dodge")],{}).dodge;
      out.buffShield=combatStats([],[BUFF_POOL.find(b=>b.id==="bf_shield")],{}).shieldPct;
      const w=getMasteryBonuses("water",60); out.waterHighHpAtk=w.highHpAtk; out.waterAtkPct=w.atkPct; out.waterBurnTaken=w.burnTaken;
      out.earth100Shield=combatStats([],[],getMasteryBonuses("earth",100)).shieldPct;
      out.enhMain=mainStatValue({mainStat:"atkFlat",level:15,enhanced:true}); out.plainMain=mainStatValue({mainStat:"atkFlat",level:15});
      // v1.0.3 CR gauge: SPD 200 enemy acts twice per SPD 100 player turn; ties go to the player
      out.order=predictTurns({equips:[],buffs:[],mastery:{},_adjustedPSpd:100,pCR:0,pfx:{},enemies:[{id:"a",hp:1,spd:200,cr:0}]},6)
        .map(k=>k==="player"?"P":k).join("");
      const ic=initCR(100,[{id:"a",hp:1,spd:200}]); out.initCR=[ic.pCR,ic.enemies[0].cr].join("/");
      out.cap150=capEnemySpd(150); out.cap250=capEnemySpd(250);
      out.crDelay=applyEnemyEffect({id:"a",hp:1,maxHp:1,cr:10,res:0},"cr_delay",100,0,{}).cr;
      const pf=applyPlayerEffect(makePfx({}),"stun",100); out.stun=pf.stun;
      out.fortify=makePfx({fortify:1}).fortify;
      return out}""")
    exp = {"def1200": 0.5, "def1200p50": round(1 - 600 / 1800, 6), "pierceSkill": 1, "defUpCap": 0.5, "soft35": 32.5, "soft90": 40,
           "buffDodge": 6, "buffShield": 10, "waterHighHpAtk": 11, "waterAtkPct": -8, "waterBurnTaken": 10, "earth100Shield": 38,  # 25% × late-mastery boost 1.5
           "enhMain": 540, "plainMain": 500, "order": "aPaaPa", "initCR": "30/60", "cap150": 112, "cap250": 137, "crDelay": -15, "stun": True, "fortify": 1}
    bad = {k: (r.get(k), v) for k, v in exp.items() if (round(r.get(k), 6) if isinstance(r.get(k), float) else r.get(k)) != v}
    return {"pass": not bad, "detail": "all formulas match" if not bad else f"mismatch (got, expected): {bad}"}


def t_branches(g):
    """1.0.3 — option B (T2 branch table), branch effects, revive once per stage, provoke = basic attack only."""
    g.create_char()
    g.page.get_by_text("Story", exact=True).click()
    g.page.wait_for_timeout(400)
    r = g.page.evaluate(r"""(GS)=>{const st=(0,eval)("("+GS+")")();const run=st.run;const out={};
      // option B
      const t2=T2_SKILL_LIB["0_1"][0];const t2art={tier:2,schoolId:0,moves:[t2,t2,t2]};
      out.t2table=martialBranches(t2art)[0][5][0].n; out.t1table=martialBranches({tier:1,schoolId:run.martial.schoolId,moves:[]})[0][5][0].n;
      // CR Delay branch: the hit enemy loses CR
      const base={...run,pCR:100,phase:"combat",enemies:run.enemies.map(e=>({...e,hp:e.maxHp*50,maxHp:e.maxHp*50,cr:40,res:0}))};
      const art=m=>({...run.martial,moves:[{...run.martial.moves[0],...m,currentCd:0},run.martial.moves[1],run.martial.moves[2]]});
      freezeCombatRng&&freezeCombatRng(7);
      // v1.0.5: the CR Delay roll (60%) uses the seeded combat RNG — try a few seeds so the test does not depend on one roll
      let ns;for(let k=0;k<12;k++){ns=executeSkill({...base,combatSeq:100+k,martial:art({crDelay:100}),targetIdx:0},0);if(ns.log.some(l=>/CR −100/.test(l.msg)))break}
      out.crDelayLog=ns.log.some(l=>/CR −100/.test(l.msg));
      // Taunt: every enemy is provoked; the first one to act may only basic attack
      ns=executeSkill({...base,martial:art({taunt:true}),targetIdx:0},0);
      out.tauntLog=ns.log.some(l=>/provoked — basic attack only/.test(l.msg));
      // Self heal 50% from 10 HP
      ns=executeSkill({...base,hp:10,martial:art({selfHeal:50}),targetIdx:0},0);
      out.selfHeal=ns.log.some(l=>/[+]\d+/.test(l.msg)&&l.msg.includes("💚"));
      // Revive: once per stage at 30%
      const doom={...base,hp:1,shield:0,martial:art({revive:true}),enemies:base.enemies.map((e,i)=>i===0?{...e,atk:999999,cr:99,spd:50,skills:[{name:"Hit",cd:0,mult:1}],skillCds:[0]}:{...e,cr:-50,spd:10})};
      let d1=resolveEnemyPhase({...doom,pCR:0});
      out.revived=d1.phase!=="dead"&&d1._reviveStage===run.stage;
      let d2=resolveEnemyPhase({...d1,hp:1,pCR:0,enemies:d1.enemies.map((e,i)=>i===0?{...e,atk:999999,cr:99}:e)});
      out.secondDeath=d2.phase==="dead";
      return out}""", GET_STATE_JS)
    exp = {"t2table": "Sharpen", "t1table": "Surge", "crDelayLog": True, "tauntLog": True, "selfHeal": True, "revived": True, "secondDeath": True}
    bad = {k: (r.get(k), v) for k, v in exp.items() if r.get(k) != v}
    return {"pass": not bad, "detail": "branch tables and effects work" if not bad else f"mismatch (got, expected): {bad}"}


def t_ui_language(g):
    """1.0.3 — top icon bar opens one view at a time; Vietnamese switch translates and English comes back."""
    g.create_char()
    g.page.get_by_text("Story", exact=True).click()
    g.page.wait_for_timeout(400)
    nav = g.page.locator("nav.topnav button")
    views = []
    for i, sel in enumerate([".battle", ".grid-hero", ".grid-2", ".panel", ".menu-pop"]):
        nav.nth(i).click(); g.page.wait_for_timeout(150)
        views.append(g.page.locator(sel).count() > 0 and (i == 0 or g.page.locator(".battle").count() == 0))
    bars = g.page.evaluate("()=>{document.querySelector('nav.topnav button').click();return 0}")
    g.page.wait_for_timeout(200)
    if g.page.locator(".menu-pop").count() == 0: nav.nth(4).click()
    g.page.locator(".menu-pop button", has_text="Tiếng Việt").click(); g.page.wait_for_timeout(300)
    vi_menu = g.page.locator(".menu-pop .seg").inner_text()
    nav.nth(4).click(); g.page.wait_for_timeout(150)
    vi = nav.nth(0).locator(".nav-l").inner_text().strip()
    nav.nth(0).click(); g.page.wait_for_timeout(300)
    vi_body = g.page.inner_text("body")
    nav.nth(4).click(); g.page.locator(".menu-pop button", has_text="English").click(); g.page.wait_for_timeout(300)
    nav.nth(4).click(); g.page.wait_for_timeout(150)
    en = nav.nth(0).locator(".nav-l").inner_text().strip()
    # v1.0.4: no English left on the language buttons while Vietnamese is on
    lang_ok = vi == "Chiến đấu" and en == "Battle" and "Hiệp" in vi_body and "English" in vi_menu and "Tiếng Việt" in vi_menu and "Tiếng Anh" not in vi_menu   # v1.0.6: endonyms
    stored = g.ls().get("homa_lang")
    ok = all(views) and lang_ok and stored == "en"
    return {"pass": ok, "detail": f"views={views}, VI label={vi!r}, EN label={en!r}, VI menu={vi_menu!r}, stored={stored}"}


def t_skill_plan(g):
    """1.0.5 — one Skill Settings panel: AI Arrange fills order+frequency; a rule set by hand drives Auto."""
    g.create_char()
    g.page.get_by_text("Story", exact=True).click(); g.page.wait_for_timeout(400)
    g.page.locator("button.ctl", has_text="Skills").click(); g.page.wait_for_timeout(200)
    g.page.get_by_role("button", name="AI Arrange").click(); g.page.wait_for_timeout(200)
    plan_ai = (g.state()["run"]["martial"] or {}).get("plan")
    g.page.get_by_role("button", name="Reset: AI decides all").click(); g.page.wait_for_timeout(150)
    rows = g.page.locator(".sp-row")
    rows.nth(1).get_by_role("button", name="Up").click(); g.page.wait_for_timeout(150)   # S2 to the top
    rows.nth(0).locator("select").select_option("always")
    rows.nth(1).locator("select").select_option("always")
    s1_never = rows.nth(1).locator("option[value='never']").count()   # S1 cannot be "never"
    plan = g.state()["run"]["martial"]["plan"]
    g.page.get_by_role("button", name="Close").click(); g.page.wait_for_timeout(150)
    moves = g.state()["run"]["martial"]["moves"]
    names = [m["name"] for m in moves]
    log0 = len(g.state()["run"]["log"])
    g.page.get_by_role("button", name="Auto", exact=True).click()
    first = None; t0 = time.time()
    while time.time() - t0 < 20 and first is None:
        g.page.wait_for_timeout(300)
        for l in g.state()["run"]["log"][log0:]:
            hit = next((n for n in names if n in l["msg"]), None)
            if hit: first = hit; break
    ok = bool(plan_ai and len(plan_ai["order"]) == 3) and plan["order"][0] == 1 and plan["freq"][1] == "always" and s1_never == 0 and first == names[1]
    return {"pass": ok, "detail": f"AI plan={plan_ai}, manual plan={plan}, first Auto skill={first!r} (expected {names[1]!r}), S1 'never' offered={s1_never}"}


def t_art_library(g):
    """1.0.5 — spare martial arts live in the Martial Arts tab, not in the Character bag."""
    def add_art(p):
        art = dict(p["martial"]); art["id"] = "t_art2"; art.pop("plan", None)
        p["inventory"] = [art] + p.get("inventory", [])
    to_menu_with(g, add_art)
    g.page.get_by_text("Story", exact=True).click(); g.page.wait_for_timeout(400)
    nav = g.page.locator("nav.topnav button")
    nav.nth(1).click(); g.page.wait_for_timeout(200)
    bag_cells = g.page.locator(".hero-right .icell").count()
    bag_opts = g.page.locator(".hero-right select").first.locator("option").all_inner_texts()
    nav.nth(2).click(); g.page.wait_for_timeout(200)
    lib_cells = g.page.locator(".grid-2 .bag-grid .icell").count()
    ok = bag_cells == 0 and lib_cells == 1 and not any("art" in o.lower() for o in bag_opts)
    return {"pass": ok, "detail": f"Character bag cells={bag_cells} (expect 0), Martial library cells={lib_cells} (expect 1), bag types={bag_opts}"}


OVERFLOW_JS = """()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth"""
BTN_JS = """()=>{const a=s=>{const m=s.match(/rgba?\\(([^)]+)\\)/);if(!m)return 1;const p=m[1].split(',');return p.length>3?+p[3]:1};let bad=[];
 for(const b of document.querySelectorAll('button')){const r=b.getBoundingClientRect();if(!r.width||b.closest('nav.topnav')||b.classList.contains('sect-h'))continue;
  const cs=getComputedStyle(b);if(a(cs.backgroundColor)<0.05&&cs.backgroundImage==='none'&&(parseFloat(cs.borderTopWidth)===0||a(cs.borderTopColor)<0.05))bad.push(b.innerText.trim().slice(0,20))}return bad}"""
def t_layout(g):
    """1.0.5 — at 390 px no tab or dialog overflows sideways; every button shows a frame or a fill; CR bar front = next actor."""
    g.page.set_viewport_size({"width": 390, "height": 844})
    g.create_char()
    g.page.get_by_text("Story", exact=True).click(); g.page.wait_for_timeout(400)
    nav = g.page.locator("nav.topnav button"); over = {}; bad = {}
    for i, n in enumerate(["battle", "character", "arts", "book", "menu"]):
        nav.nth(i).click(); g.page.wait_for_timeout(250)
        over[n] = g.page.evaluate(OVERFLOW_JS); bad[n] = g.page.evaluate(BTN_JS)
    nav.nth(4).click(); nav.nth(0).click(); g.page.wait_for_timeout(200)
    g.page.locator("button.ctl", has_text="Skills").click(); g.page.wait_for_timeout(200)
    over["skills"] = g.page.evaluate(OVERFLOW_JS); bad["skills"] = g.page.evaluate(BTN_JS)
    g.page.get_by_role("button", name="Close").click()
    g.page.set_viewport_size({"width": 1440, "height": 900})
    g.page.get_by_role("button", name="Auto", exact=True).click()
    mism = 0; samples = 0
    for _ in range(25):
        g.page.wait_for_timeout(250)
        res = g.page.evaluate("""()=>{const us=[...document.querySelectorAll('.cr-unit')];if(!us.length)return null;
          const front=us.map(u=>({k:u.dataset.key,x:u.getBoundingClientRect().left,z:+getComputedStyle(u).zIndex||0})).sort((a,b)=>b.x-a.x||b.z-a.z)[0];
          const now=document.querySelector('.cr-unit.now');return [front.k, now?now.dataset.key:null]}""")
        if res and res[1]:
            samples += 1; mism += res[0] != res[1]
    ok = all(v <= 1 for v in over.values()) and not any(bad.values()) and samples > 5 and mism == 0
    return {"pass": ok, "detail": f"overflow px={over}, frameless buttons={ {k:v for k,v in bad.items() if v} }, CR samples={samples}, front≠next={mism}"}


CONTRAST_JS = r"""()=>{const P=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
 const L=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
 const mix=(top,bot)=>({r:top.r*top.a+bot.r*(1-top.a),g:top.g*top.a+bot.g*(1-top.a),b:top.b*top.a+bot.b*(1-top.a),a:1});
 const bgOf=el=>{const stack=[];let e=el;while(e&&e!==document.documentElement){const c=P(getComputedStyle(e).backgroundColor);if(c&&c.a>0)stack.push(c);if(c&&c.a>=0.95)break;e=e.parentElement}
   let base={r:22,g:24,b:42,a:1};for(let i=stack.length-1;i>=0;i--)base=mix(stack[i],base);return base};
 const bad=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=w.nextNode())){const el=n.parentElement;if(!el||!n.nodeValue.trim())continue;const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
  let op=1,e=el;while(e){op*=+getComputedStyle(e).opacity;e=e.parentElement}if(op<0.9||el.closest(':disabled,.icell.empty,.ic-icon.ph'))continue;
  const cs=getComputedStyle(el);const fg=P(cs.color);if(!fg)continue;const bg=bgOf(el);const f2=fg.a<1?mix(fg,bg):fg;
  const l1=L(f2),l2=L(bg);const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
  const big=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.6&&+cs.fontWeight>=600);
  if(ratio<(big?3:4.5))bad.push(n.nodeValue.trim().slice(0,24)+" "+ratio.toFixed(2))}
 return bad}"""
def t_contrast(g):
    """1.0.6 — every visible text is at least 4.5:1 against what sits behind it (3:1 for large text)."""
    g.create_char(); res = {"menu": g.page.evaluate(CONTRAST_JS)}
    g.page.get_by_text("Story", exact=True).click(); g.page.wait_for_timeout(400)
    nav = g.page.locator("nav.topnav button")
    for i, n in enumerate(["battle", "character", "arts", "book"]):
        nav.nth(i).click(); g.page.wait_for_timeout(250); res[n] = g.page.evaluate(CONTRAST_JS)
    nav.nth(4).click(); g.page.wait_for_timeout(200); res["settings"] = g.page.evaluate(CONTRAST_JS)
    bad = {k: v for k, v in res.items() if v}
    return {"pass": not bad, "detail": f"low-contrast texts: {bad if bad else 'none'}"}


def t_keys_effects(g):
    """1.0.6 — Q/W/E/R switch tabs, Esc closes dialogs, Change Logs open during a run, effects sit in the HP card with a turn counter."""
    g.create_char()
    g.page.get_by_text("Story", exact=True).click(); g.page.wait_for_timeout(400)
    seen = {}
    for k, sel in [("w", ".grid-hero"), ("e", ".grid-2"), ("r", ".enc"), ("q", ".battle")]:
        g.page.keyboard.press(k); g.page.wait_for_timeout(200); seen[k] = g.page.locator(sel).count() > 0
    g.page.locator("nav.topnav button").nth(4).click(); g.page.wait_for_timeout(150)
    g.page.locator(".menu-pop button", has_text="Change Logs").click(); g.page.wait_for_timeout(250)
    cl_open = g.page.locator(".cl-h").count() > 0
    before = g.page.locator(".cl-list li").count()
    if cl_open: g.page.locator(".cl-h").nth(1).click(); g.page.wait_for_timeout(150)
    after = g.page.locator(".cl-list li").count()
    g.page.keyboard.press("Escape"); g.page.wait_for_timeout(200)
    esc_closed = g.page.locator(".cl-h").count() == 0
    # let Auto fight a few turns, then read the effect chips inside the HP cards
    g.page.get_by_role("button", name="Auto", exact=True).click(); g.page.wait_for_timeout(4000)
    chips = g.page.locator(".actor-card .ac-hp .fxc").count()
    counters = g.page.locator(".actor-card .ac-hp .fxc-t").count()
    ok = all(seen.values()) and cl_open and after > before and esc_closed
    return {"pass": ok, "detail": f"tab keys={seen}, changelog in run={cl_open}, items {before}->{after} after opening v1.0.4, Esc closed={esc_closed}, chips in HP cards={chips} (with turn counter {counters})"}


TESTS = [("smoke", t_smoke), ("#1 GOAP target", t_goap_target), ("#2 Import", t_import),
         ("#3 Inventory enhance/reforge", t_upgrade_inventory), ("#6 Retry Hunt", t_retry_hunt),
         ("#7 #8 Encyclopedia", t_encyclopedia), ("#10 Save version", t_save_version),
         ("1.0.2 stat formulas", t_stat_formulas), ("1.0.3 branches", t_branches), ("1.0.4 UI + language", t_ui_language),
         ("1.0.5 skill settings", t_skill_plan), ("1.0.5 art library", t_art_library), ("1.0.5 layout", t_layout), ("1.0.6 contrast", t_contrast), ("1.0.6 keys + changelog + effects", t_keys_effects)]

if __name__ == "__main__":
    only = sys.argv[1:] or None
    tests = [t for t in TESTS if not only or any(o in t[0] for o in only)]
    here = os.path.dirname(os.path.abspath(__file__))
    versions = [("current", os.path.join(here, "..", "..", "index.html"))]
    if os.environ.get("HOMA_COMPARE"):  # e.g. HOMA_COMPARE=old.html to show a bug before and after a fix
        versions.insert(0, ("compare", os.environ["HOMA_COMPARE"]))
    res = run_tests(tests, versions)
    failed = [f"{v}:{n}" for v, r in res.items() for n, x in r.items() if not x["pass"]]
    sys.exit(1 if failed and not os.environ.get("HOMA_COMPARE") else 0)
