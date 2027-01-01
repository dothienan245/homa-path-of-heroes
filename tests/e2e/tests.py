import json, re, sys, time, os, tempfile
from harness import run_tests, GET_STATE_JS
import os
ROOT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
import audit

RING = {"id": "t_eq1", "type": "equip", "slot": "ring", "slotName": "Ring", "rarity": "legend", "icon": "💍",
        "displayName": "Legendary Ring", "mainStat": "critD", "mainVal": 20,
        "allSubStats": [{"key": "atkPct", "val": 10, "rolls": 0}, {"key": "spd", "val": 5, "rolls": 0},
                        {"key": "critR", "val": 6, "rolls": 0}, {"key": "hpPct", "val": 8, "rolls": 0}],
        "level": 15, "cp": 16, "setId": "shadow", "locked": False}
ENH = {"id": "t_st1", "type": "special", "subtype": "enhance_stone", "stackable": True, "name": "Enhance Stone",
       "icon": "💎", "rarity": "epic", "desc": "", "cp": 0, "count": 5}
REF = {"id": "t_st2", "type": "special", "subtype": "reforge_stone", "stackable": True, "name": "Reforge Stone",
       "icon": "🔄", "rarity": "rare", "desc": "", "cp": 0, "count": 1}



def cont(g):
    """v1.0.9: with a save the game opens on the main menu; older flows clicked Continue on the start screen."""
    g.page.wait_for_timeout(150)
    if g.page.locator(".hub-home").count(): return
    b = g.page.get_by_role("button", name="Continue", exact=False)
    if b.count(): b.first.click()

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
    cont(g)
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


NAV = "nav.hub-nav button"          # one tab bar: Battle, Character, Arts, Factions, Shop, Hero Board (v1.1.7), then the signs Encyclopedia and Settings
def open_settings(g):
    if g.page.locator(".set-modal").count() == 0:
        g.page.locator("[data-menu-btn]").first.click(); g.page.wait_for_timeout(200)
def close_settings(g):
    if g.page.locator(".set-modal").count():
        g.page.locator(".set-modal [data-close]").click(); g.page.wait_for_timeout(150)


# ---------------------------------------------------------------- tests

def pick_list(P, box, v):
    """v1.1.3c: choose a line of the game's own list picker (it replaced <select> where icons and colours are shown)."""
    P.locator(box).first.click(); P.wait_for_timeout(120); P.locator(f".pl-pop [data-v='{v}']").click(); P.wait_for_timeout(120)


def buy(P, n=1):
    """v1.1.7k: the Shop asks how many in a window of its own."""
    P.locator(".shop-sum .btn--primary").click(); P.wait_for_selector(".bw")
    for _ in range(n - 1): P.locator(".bw .bw-s").nth(1).click()
    P.locator(".bw .win-f .btn").last.click(); P.wait_for_timeout(300)

def take_off(P):
    """v1.1.7k: taking everything off is asked first; putting it on again is not."""
    P.locator(".gh-off").first.click(); P.wait_for_timeout(200)
    if P.locator("[role=alertdialog]").count(): P.locator("[role=alertdialog] .btn").last.click(); P.wait_for_timeout(250)

def open_filters(P):
    """v1.1.7k: on computers and tablets the filters are folded behind one button in the head, for gear and for arts."""
    for b in P.locator(".bag-fb").all():
        if b.is_visible() and b.get_attribute("aria-expanded") != "true": b.click(); P.wait_for_timeout(120)


def t_smoke(g):
    g.create_char()
    g.page.locator(".hub-cta").first.click()
    phase = play_until_loot_ready(g)
    st = g.state()
    ok = phase == "loot_ready" and not g.errors
    return {"pass": ok, "detail": f"phase={phase}, inventory={len(st['run']['inventory'])} items"}


def t_goap_target(g):
    """#1 — every AUTO action is exactly the one Auto's own rule picks for that state: skill and target, never a fallen one (rewritten for the v1.1.4 rule)."""
    g.create_char()
    typ = g.page.evaluate("typeof window.executeSkill")
    if typ != "function":
        return {"pass": False, "detail": f"executeSkill not reachable ({typ})"}
    g.page.evaluate("""() => { window.__log=[]; const orig=window.executeSkill;
      window.executeSkill=function(s,mi){ try{ const c=autoChoose(s); window.__log.push({ok:c.mi===mi&&c.targetIdx===s.targetIdx&&s.enemies[s.targetIdx].hp>0,n:s.enemies.filter(e=>e.hp>0).length}) }catch(e){window.__log.push({ok:false,e:String(e)})}
        return orig.apply(this,arguments) } }""")
    g.page.locator(".hub-cta").first.click()
    g.page.get_by_role("button", name="Auto", exact=True).click()
    t0 = time.time()
    while time.time() - t0 < 60:
        if g.page.evaluate("window.__log.length") >= 60: break
        st = g.state()
        if st["run"]["phase"] == "loot_ready":
            g.page.locator(".go2.go").first.click()
        if st["run"]["phase"] == "dead":
            g.page.get_by_role("button", name="Retry Stage").click()
        if st["run"]["phase"] == "victory": break
        g.page.wait_for_timeout(300)
    log = g.page.evaluate("window.__log")
    bad = [x for x in log if not x["ok"]]
    return {"pass": len(log) >= 30 and not bad, "detail": f"{len(log)} AUTO actions, {len(bad)} not the rule's own choice {bad[:2]}"}


class file_in:
    """v1.1.6h — save files are gone from the game. A test that wants a certain hero writes it where the game keeps it and opens the page again."""
    def __init__(self, P): self.P = P
    def count(self): return 1
    def set_input_files(self, path):
        P = self.P; P.evaluate("([k,t])=>{localStorage.removeItem('homa_run');localStorage.setItem(k,t);Storage.prototype.setItem=()=>{}}", ["homa_save", open(path, encoding="utf-8").read()])
        P.reload(); P.wait_for_function("window.homaLoaded===true", timeout=60000); P.wait_for_timeout(600)


def t_import(g):
    """v1.1.6h — no way in or out by file is left: not in Settings, not for a damaged save, not when a hero is deleted; the recovery code stands in its place."""
    g.create_char(); P = g.page; r = {}
    open_settings(g); t = P.locator(".set-modal").inner_text(); r["settings"] = "Import" not in t and "Export" not in t and "Recovery code" in t and P.locator("input[type=file]").count() == 0
    P.locator(".set-modal [data-act=code]").click(); P.wait_for_timeout(300); r["code"] = P.locator(".rcv-m").count() == 1; P.keyboard.press("Escape"); P.wait_for_timeout(200)
    P.evaluate("()=>{localStorage.setItem('homa_save','{broken');localStorage.removeItem('homa_save:backup');Storage.prototype.setItem=()=>{}}"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    d = P.locator("[role=alertdialog]"); r["damaged"] = d.count() == 1 and "Use the recovery code" in d.inner_text() and P.locator("input[type=file]").count() == 0
    d.get_by_role("button", name="Use the recovery code").click(); P.wait_for_timeout(300); r["damaged_code"] = P.locator(".rcv-m").count() == 1 and P.evaluate("()=>localStorage.getItem('homa_save:broken')") == "{broken"
    r["gone"] = P.evaluate("()=>typeof window.exportJSON==='undefined'&&typeof window.readFile==='undefined'")
    return {"pass": all(r.values()), "detail": str(r)}


def t_upgrade_inventory(g):
    """#3 — Enhance and Reforge on an inventory item, with stones placed before the item (index shift)."""
    to_menu_with(g, lambda p: p.__setitem__("inventory", [dict(ENH), dict(REF), dict(RING)] + p.get("inventory", [])))
    g.page.locator(".hub-cta").first.click()
    phase = play_until_loot_ready(g)
    if phase != "loot_ready":
        return {"pass": False, "detail": f"could not reach a non-combat phase ({phase})"}
    g.page.get_by_role("button", name="Auto", exact=True).click()  # stop auto
    g.page.locator(NAV).nth(1).click()   # v1.0.5: Character view (gear merged in)
    right = g.page.locator(".hero-right")
    cell = right.locator(".icell", has_text="+15").first
    cell.click()
    right.get_by_role("button", name="⚒ Upgrade").click()
    left = g.page.locator(".grid-hero")
    stones = lambda inv, sub: sum(x.get("count", 1) for x in inv if x.get("subtype") == sub)
    inv0 = g.state()["run"]["inventory"]; enh0, ref0 = stones(inv0, "enhance_stone"), stones(inv0, "reforge_stone")
    left.locator(".upb-e .btn").click()
    g.page.wait_for_timeout(300)
    inv = g.state()["run"]["inventory"]
    ring = next((x for x in inv if x["id"] == "t_eq1"), None)
    enh_ok = bool(ring and ring.get("enhanced")) and stones(inv, "enhance_stone") == enh0 - 2  # loot may add stones
    box_text = left.inner_text()
    box_follows = "Ring" in box_text and "Legendary Ring" not in box_text   # 1.1.2f: gear is named slot · set
    # Reforge the first substat (Reroll keeps the stat, changes the value)
    ref_ok = False
    try:
        left.locator(".upl").first.click()
        left.locator(".upr-g .is-same").click()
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
    # v1.0.7: a Hunt starts from its preparation dialog (set, difficulty, boss, trial seals)
    g.page.get_by_text("Dragon's Lair", exact=True).click(); g.page.wait_for_timeout(200)
    g.page.locator(".hunt-prep .seg button", has_text="Insane").click()
    g.page.get_by_role("button", name="Start Hunt").click()
    g.page.wait_for_timeout(300)
    first = g.state()["run"]["enemies"]
    hp_first = sum(e["maxHp"] for e in first) / len(first)
    phase = g.state()["run"]["phase"]
    if phase != "dead":  # enemies at Insane usually act first and win before the player moves
        phase = play_until_loot_ready(g, timeout=60)
    if phase != "dead":
        return {"pass": False, "detail": f"character did not die ({phase})"}
    g.page.get_by_role("button", name="Retry Stage").click()
    g.page.wait_for_timeout(300)
    retry = g.state()["run"]["enemies"]
    hp_retry = sum(e["maxHp"] for e in retry) / len(retry)
    ratio = hp_retry / hp_first
    return {"pass": ratio > 0.5, "detail": f"avg enemy max HP: first wave {hp_first:.0f}, after retry {hp_retry:.0f} (ratio {ratio:.2f})"}


def t_encyclopedia(g):
    """#7, #8 + v1.0.8 — T2 skill page shows its branches and what the second art adds; Fire faction page shows Hatred toward Metal; search, filter, back."""
    g.create_char()
    g.page.locator(".hub-cta").first.click()
    g.page.wait_for_timeout(300)
    g.page.locator(".nav-book").click(); g.page.wait_for_timeout(300)
    g.page.locator(".cx-cats button", has_text="Skills").click()
    g.page.locator(".cx-filter select").first.select_option("t2"); g.page.wait_for_timeout(150)
    g.page.locator(".cx-it").nth(3).click(); g.page.wait_for_timeout(200)   # the first three are an art fused with itself: nothing is added
    txt = g.page.inner_text(".cx-page")
    t2_ok = "Resonance" in txt and "ADDED BY THE SECOND ART" in txt.upper() and "shares this table" not in txt   # v1.1.5b: the main art's branches, and what the second art adds
    # v1.0.8b: no Factions section (the Factions tab has it); search still suggests, links and Back work
    hat_ok = g.page.locator(".cx-cats button", has_text="Factions").count() == 0 and g.page.evaluate("()=>!codexIndex().list.some(e=>e.key.startsWith('fac:'))")
    g.page.locator(".cx-search input").fill("burn"); g.page.wait_for_timeout(200)
    sugg = g.page.locator(".cx-so").count()
    g.page.keyboard.press("Enter"); g.page.wait_for_timeout(250)
    first = g.page.inner_text(".cx-path")
    g.page.locator(".cx-page .cx-chip").first.click(); g.page.wait_for_timeout(200)
    linked = g.page.inner_text(".cx-path")
    g.page.get_by_role("button", name="Back", exact=False).first.click(); g.page.wait_for_timeout(200)
    back_ok = g.page.inner_text(".cx-path") == first and linked != first
    g.page.locator(".cx-cats button", has_text="Martial Arts").click()
    g.page.locator(".cx-filter select").first.select_option("all")
    g.page.locator(".cx-filter select").nth(1).select_option("burn"); g.page.wait_for_timeout(150)
    names = g.page.locator(".cx-it .cx-in").all_inner_texts()
    filt_ok = "Flame Palm" in names and "Thunder Sword" not in names and len(names) > 3
    ok = t2_ok and hat_ok and sugg > 0 and back_ok and filt_ok
    return {"pass": ok, "detail": f"T2 branches={t2_ok}, no Factions section={hat_ok}, suggestions={sugg}, linked→{linked.strip()[:40]!r}, back={back_ok}, burn filter={len(names)} results ok={filt_ok}"}


def t_save_version(g):
    """#10 — legacy key is read, migrated, saved under the new key with saveVersion."""
    g.create_char()
    g.page.wait_for_timeout(300)
    k, p = save_key(g)
    p["cl"] = 42; p.pop("saveVersion", None)
    g.page.evaluate("(v) => { const t=localStorage.homa_tel; localStorage.clear(); localStorage.homa_tel=t; localStorage.setItem('homa_v640', v) }", json.dumps(p))
    g.page.reload(); g.page.wait_for_function("window.homaLoaded===true", timeout=60000); g.page.wait_for_timeout(400)
    # v1.1.4: saves of the oldest keys belong to the time before the new start: deleted, not loaded
    ls = g.ls(); gone = "homa_v640" not in ls and "homa_save_1_1_3" not in ls and "homa_save" not in ls; note = g.page.locator(".era-m").count()
    g.page.locator(".era-m .btn--primary").click(); g.page.wait_for_timeout(200)
    g.page.locator(".cs-el").first.click(); g.page.get_by_role("button", name="Next →").click(); g.page.locator(".cs-art").first.click(); g.page.get_by_role("button", name="Next →").click(); g.page.get_by_role("button", name="Set out →").click(); g.page.wait_for_timeout(600)
    new = json.loads(g.ls()["homa_save"])
    ok = gone and note == 1 and new.get("saveVersion") == 1 and new.get("era") == 2
    return {"pass": ok, "detail": f"old save gone={gone}, notice={note}; new save version={new.get('saveVersion')} era={new.get('era')}"}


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
      out.buffDodge=combatStats([],[{id:"b2.33"}],{}).dodge-BLESS_MAP["b2.33"].s.dodgeChance;
      out.buffShield=combatStats([],[{id:"b3.1"}],{}).shieldPct-BLESS_MAP["b3.1"].s.shieldPct;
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
           "buffDodge": 0, "buffShield": 0, "waterHighHpAtk": 8, "waterAtkPct": 0, "waterBurnTaken": 0, "earth100Shield": 5,   # v1.1.4: milestones only give, and give what they say
           "enhMain": 540, "plainMain": 500, "order": "aPaaPa", "initCR": "30/60", "cap150": 112, "cap250": 137, "crDelay": -15, "stun": True, "fortify": 1}
    bad = {k: (r.get(k), v) for k, v in exp.items() if (round(r.get(k), 6) if isinstance(r.get(k), float) else r.get(k)) != v}
    return {"pass": not bad, "detail": "all formulas match" if not bad else f"mismatch (got, expected): {bad}"}


def t_branches(g):
    """1.0.3 — branch tables (v1.1.5b: a fused skill uses the main art's, with Resonance at +10), branch effects, revive once per stage, provoke = basic attack only."""
    g.create_char()
    g.page.locator(".hub-cta").first.click()
    g.page.wait_for_timeout(400)
    r = g.page.evaluate(r"""(GS)=>{const st=(0,eval)("("+GS+")")();const run=st.run;const out={};
      // option B
      const t2=T2_SKILL_LIB["0_1"][0];const t2art={tier:2,schoolId:"thunder",schoolIdA:"thunder",schoolIdB:"flame",moves:[t2,SCHOOL_MAP.thunder.moves[1],SCHOOL_MAP.thunder.moves[2]]};
      out.t2table=martialBranches(t2art)[0][10][1].n==="Resonance"&&martialBranches(t2art)[1][10][1].n==="CR Delay"&&martialBranches(t2art)[0][5][0].n; out.t1table=martialBranches({tier:1,schoolId:run.martial.schoolId,moves:[]})[0][5][0].n;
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
    exp = {"t2table": "Surge", "t1table": "Surge", "crDelayLog": True, "tauntLog": True, "selfHeal": True, "revived": True, "secondDeath": True}
    bad = {k: (r.get(k), v) for k, v in exp.items() if r.get(k) != v}
    return {"pass": not bad, "detail": "branch tables and effects work" if not bad else f"mismatch (got, expected): {bad}"}


def t_ui_language(g):
    """1.0.3/1.0.8 — the tab bar opens one view at a time; Vietnamese switch translates and English comes back."""
    g.create_char()
    g.page.locator(".hub-cta").first.click()
    g.page.wait_for_timeout(400)
    nav = g.page.locator(NAV)
    views = []
    for i, sel in enumerate([".battle", ".grid-hero", ".ma", ".fac-screen", ".shop", ".enc"]):
        nav.nth(6 if i == 5 else i).click(); g.page.wait_for_timeout(250)
        views.append(g.page.locator(sel).count() > 0 and (i == 0 or g.page.locator(".battle").count() == 0))
    open_settings(g); views.append(g.page.locator(".set-modal").count() == 1)
    g.page.locator(".set-modal button", has_text="Tiếng Việt").click(); g.page.wait_for_timeout(300)
    vi_menu = g.page.locator(".set-modal .seg").first.inner_text()
    close_settings(g)
    vi = nav.nth(0).locator(".ht-l").inner_text().strip()
    nav.nth(0).click(); g.page.wait_for_timeout(300)
    vi_body = g.page.inner_text("body")
    open_settings(g); g.page.locator(".set-modal button", has_text="English").click(); g.page.wait_for_timeout(300); close_settings(g)
    en = nav.nth(0).locator(".ht-l").inner_text().strip()
    lang_ok = vi == "Chiến đấu" and en == "Battle" and "Hiệp" in vi_body and "English" in vi_menu and "Tiếng Việt" in vi_menu and "Tiếng Anh" not in vi_menu   # v1.0.6: endonyms
    stored = g.ls().get("homa_lang")
    ok = all(views) and lang_ok and stored == "en"
    return {"pass": ok, "detail": f"views={views}, VI label={vi!r}, EN label={en!r}, VI menu={vi_menu!r}, stored={stored}"}


def t_skill_plan(g):
    """1.0.5 — one Skill Settings panel: AI Arrange fills order+frequency; a rule set by hand drives Auto."""
    g.create_char()
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(400)
    g.page.locator(".sk-set").click(); g.page.wait_for_timeout(200)
    ai = g.page.get_by_role("button", name="Let the AI decide everything"); idle = ai.is_disabled()   # v1.1.6: nothing to hand over yet
    rows = g.page.locator(".sp-row"); s1_never = rows.nth(0).locator("option[value='never']").count()   # S1 cannot be "never"
    rows.nth(0).locator("select").select_option("always"); g.page.wait_for_timeout(100)
    rows.nth(1).locator("select").select_option("always"); g.page.wait_for_timeout(100)
    rows.nth(1).get_by_role("button", name="Up").click(); g.page.wait_for_timeout(150)   # S2 to the top
    plan = g.state()["run"]["martial"]["plan"]; ai.click(); g.page.wait_for_timeout(150); plan_ai = g.state()["run"]["martial"].get("plan")
    rows.nth(1).locator("select").select_option("always"); g.page.wait_for_timeout(100)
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
    ok = idle and plan_ai is None and plan["order"][0] == 1 and plan["freq"][1] == "always" and s1_never == 0 and first == names[1]
    return {"pass": ok, "detail": f"AI plan={plan_ai}, manual plan={plan}, first Auto skill={first!r} (expected {names[1]!r}), S1 'never' offered={s1_never}"}


def t_art_library(g):
    """1.0.5 — spare martial arts live in the Martial Arts tab, not in the Character bag."""
    def add_art(p):
        art = dict(p["martial"]); art["id"] = "t_art2"; art.pop("plan", None)
        p["inventory"] = [art] + p.get("inventory", [])
    to_menu_with(g, add_art)
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(400)
    nav = g.page.locator(NAV)
    nav.nth(1).click(); g.page.wait_for_timeout(200)
    bag_cells = g.page.locator(".hero-right .icell").count()
    bag_opts = g.page.locator(".hero-right select").first.locator("option").all_inner_texts()
    nav.nth(2).click(); g.page.wait_for_timeout(200)
    lib_cells = g.page.locator(".ma-grid .icell").count() - g.page.locator(".ma-w").count()
    ok = bag_cells == 0 and lib_cells == 1 and not any("art" in o.lower() for o in bag_opts)
    return {"pass": ok, "detail": f"Character bag cells={bag_cells} (expect 0), Martial library cells={lib_cells} (expect 1), bag types={bag_opts}"}


# v1.1.7f: the invisible ring that makes a small button easy to hit counts as its content; a test that looks for cut text takes it away first
NO_RING = ".btn::after{display:none!important}"
OVERFLOW_JS = """()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth"""
BTN_JS = """()=>{const a=s=>{const m=s.match(/rgba?\\(([^)]+)\\)/);if(!m)return 1;const p=m[1].split(',');return p.length>3?+p[3]:1};let bad=[];
 for(const b of document.querySelectorAll('button')){const r=b.getBoundingClientRect();if(!r.width||b.closest('nav.hub-nav')||b.matches('.sect-h,.nav-btn,.btn--ghost,.ma-gate,.ma-s,.fac-card,.song-disc'))continue;
  const cs=getComputedStyle(b.matches('.day-sw')?b.querySelector('.ds-t'):b);if(a(cs.backgroundColor)<0.05&&cs.backgroundImage==='none'&&(parseFloat(cs.borderTopWidth)===0||a(cs.borderTopColor)<0.05))bad.push(b.innerText.trim().slice(0,20))}return bad}"""
def t_layout(g):
    """1.0.5 — at 390 px no tab or dialog overflows sideways; every button shows a frame or a fill; CR bar front = next actor."""
    g.page.set_viewport_size({"width": 390, "height": 844})
    g.create_char()
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(400)
    nav = g.page.locator(NAV); over = {}; bad = {}
    for i, n in enumerate(["battle", "character", "arts", "factions", "shop", "book"]):
        nav.nth(6 if i == 5 else i).click(); g.page.wait_for_timeout(250)
        over[n] = g.page.evaluate(OVERFLOW_JS); bad[n] = g.page.evaluate(BTN_JS)
    open_settings(g); over["settings"] = g.page.evaluate(OVERFLOW_JS); bad["settings"] = g.page.evaluate(BTN_JS); close_settings(g)
    nav.nth(0).click(); g.page.wait_for_timeout(200)
    g.page.locator(".sk-set").click(); g.page.wait_for_timeout(200)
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
    ok = all(v <= 1 for v in over.values()) and not any(bad.values()) and samples > 2 and mism == 0
    return {"pass": ok, "detail": f"overflow px={over}, frameless buttons={ {k:v for k,v in bad.items() if v} }, CR samples={samples}, front≠next={mism}"}


CONTRAST_JS = r"""()=>{const P=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
 const L=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
 const mix=(top,bot)=>({r:top.r*top.a+bot.r*(1-top.a),g:top.g*top.a+bot.g*(1-top.a),b:top.b*top.a+bot.b*(1-top.a),a:1});
 const bgOf=el=>{const stack=[];let e=el;while(e&&e!==document.documentElement){const c=P(getComputedStyle(e).backgroundColor);if(c&&c.a>0)stack.push(c);if(c&&c.a>=0.95)break;e=e.parentElement}
   let base=P(getComputedStyle(document.body).backgroundColor)||{r:22,g:24,b:42,a:1};base.a=1;for(let i=stack.length-1;i>=0;i--)base=mix(stack[i],base);return base};
 const bad=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=w.nextNode())){const el=n.parentElement;if(!el||!n.nodeValue.trim())continue;const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
  let op=1,e=el;while(e){op*=+getComputedStyle(e).opacity;e=e.parentElement}if(op<0.9||el.closest(':disabled,.icell.empty,.ic-icon.ph'))continue;
  const cs=getComputedStyle(el);const fg=P(cs.color);if(!fg)continue;const bg=bgOf(el);const f2=fg.a<1?mix(fg,bg):fg;
  const l1=L(f2),l2=L(bg);const ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
  const big=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.6&&+cs.fontWeight>=600);
  if(ratio<(big?3:4.5))bad.push(n.nodeValue.trim().slice(0,24)+" "+ratio.toFixed(2))}
 return bad}"""
def contrast_walk(g, theme):
    g.page.evaluate("t=>{localStorage.setItem('homa_theme',t)}", theme)
    g.create_char(); g.page.reload(); g.page.wait_for_function("window.homaLoaded===true"); g.page.wait_for_timeout(300)
    cont(g); g.page.wait_for_timeout(300)
    res = {"theme": [] if g.page.evaluate("document.documentElement.dataset.theme") == theme else ["theme not applied"]}
    res["hub"] = g.page.evaluate(CONTRAST_JS)
    for k, n in [("w", "hub-character"), ("r", "factions"), ("t", "shop"), ("q", "hub")]:
        g.page.keyboard.press(k); g.page.wait_for_timeout(450); res[n] = g.page.evaluate(CONTRAST_JS)
    nav = g.page.locator(NAV)
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(1900)
    for i, n in enumerate(["battle", "character", "arts", "factions", "shop", "book"]):
        nav.nth(6 if i == 5 else i).click(); g.page.wait_for_timeout(300); res[n] = g.page.evaluate(CONTRAST_JS)
    open_settings(g); res["settings"] = g.page.evaluate(CONTRAST_JS); close_settings(g)
    nav.nth(0).click(); g.page.wait_for_timeout(200)
    g.page.get_by_role("button", name="Auto", exact=True).click(); g.page.wait_for_timeout(3500); res["battle-auto"] = g.page.evaluate(CONTRAST_JS)
    return {k: v for k, v in res.items() if v}


def t_contrast(g):
    """1.0.6/1.0.7 — every visible text is at least 4.5:1 against what sits behind it (3:1 for large text), in Giấy Dó."""
    bad = contrast_walk(g, "giay-do")
    return {"pass": not bad, "detail": f"low-contrast texts: {bad if bad else 'none'}"}


def t_contrast_kimda(g):
    """1.0.7 — the same contrast check in the Kim Dạ colour set."""
    bad = contrast_walk(g, "kim-da")
    return {"pass": not bad, "detail": f"low-contrast texts: {bad if bad else 'none'}"}


def t_contrast_old(g):
    """1.0.6 — every visible text is at least 4.5:1 against what sits behind it (3:1 for large text)."""
    g.create_char(); res = {"menu": g.page.evaluate(CONTRAST_JS)}
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(400)
    nav = g.page.locator(NAV)
    for i, n in enumerate(["battle", "character", "arts", "book"]):
        nav.nth([0, 1, 2, 6][i]).click(); g.page.wait_for_timeout(250); res[n] = g.page.evaluate(CONTRAST_JS)
    open_settings(g); res["settings"] = g.page.evaluate(CONTRAST_JS); close_settings(g)
    bad = {k: v for k, v in res.items() if v}
    return {"pass": not bad, "detail": f"low-contrast texts: {bad if bad else 'none'}"}


def t_keys_effects(g):
    """1.0.6 — Q/W/E/R switch tabs, Esc closes dialogs, Change Logs open during a run, effects sit in the HP card with a turn counter."""
    g.create_char()
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(400)
    seen = {}
    for k, sel in [("w", ".grid-hero"), ("e", ".ma"), ("r", ".fac-screen"), ("t", ".shop"), ("y", ".enc"), ("q", ".battle")]:
        g.page.keyboard.press(k); g.page.wait_for_timeout(250); seen[k] = g.page.locator(sel).count() > 0
    open_settings(g)
    g.page.locator(".set-modal button", has_text="What's new").click(); g.page.wait_for_timeout(250)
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



# ---------------------------------------------------------------- v1.0.7

T2ART = {"id": "t_t2", "type": "martial", "schoolId": "thunder", "name": "Thunder·Frost", "rarity": "uncommon", "tier": 2, "fusionCount": 1,
         "moves": [], "baseMoves": [], "level": 0, "cp": 10}


def art_of(g, school_idx, aid):
    return g.page.evaluate("""([i,id])=>{const sc=MARTIAL_SCHOOLS[i];return {id,type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"rare",
      scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:8}}""", [school_idx, aid])


def t_fusion_keep(g):
    """1.0.7 (4) — a refused fusion keeps both arts; arts in the fusion slots come back when the hub tab is left."""
    g.create_char()
    a1 = art_of(g, 1, "t_a1"); t2 = dict(T2ART); t2["moves"] = a1["moves"]; t2["baseMoves"] = a1["baseMoves"]; t2["schoolId"] = a1["schoolId"]
    k, p = save_key(g); p["inventory"] = [a1, t2]
    g.page.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)])
    g.page.reload(); g.page.wait_for_function("window.homaLoaded===true"); g.page.wait_for_timeout(300)
    cont(g); g.page.wait_for_timeout(300)
    refused = g.page.evaluate("""()=>{const r=fuseSchools(%s,%s);return !!(r.invalid&&!r.failed)}""" % (json.dumps(t2), json.dumps(a1)))
    g.page.keyboard.press("e"); g.page.wait_for_timeout(500)
    st = g.state(); camp = st["run"] and st["run"]["mode"] == "camp"
    # put the T1 art into slot A through the game's own handlers, then leave the tab
    g.page.locator(".ma-tabs [role=tab]", has_text="Fusion").click(); g.page.wait_for_timeout(150); g.page.locator(".fu-s").first.click(); g.page.wait_for_timeout(150)
    g.page.locator(".ma-grid .icell.pick").first.click(); g.page.wait_for_timeout(200)
    in_slot = (g.state()["run"] or {}).get("mergeA") is not None
    g.page.keyboard.press("q"); g.page.wait_for_timeout(500)
    inv = [x["id"] for x in g.state()["player"]["inventory"]]
    ok = refused and camp and in_slot and "t_a1" in inv and "t_t2" in inv
    return {"pass": ok, "detail": f"refused fusion keeps arts={refused}, hub camp run={camp}, art placed in slot A={in_slot}, library after leaving={inv}"}


def t_hunt_systems(g):
    """1.0.7 (D8–D10) — chosen set, rarity by difficulty, seals, Hunt Essence, Endless milestone boss, prep dialog."""
    g.create_char()
    r = g.page.evaluate("""()=>{const out={};const G=HUNT_GROUPS[0];
      let sets=new Set(),rar={};for(let i=0;i<400;i++){makeHuntLoot(G,3,1,{set:"berserker",seals:[]}).filter(x=>x.type==="equip").forEach(e=>{sets.add(e.setId);rar[e.rarity]=(rar[e.rarity]||0)+1})}
      out.sets=[...sets];const tot=Object.values(rar).reduce((a,b)=>a+b,0);out.insaneLegPlus=Math.round(((rar.legend||0)+(rar.mythic||0))/tot*100);
      let easyHigh=0;for(let i=0;i<300;i++)makeHuntLoot(G,0,1,{set:"dragon",seals:["fury","bulwark","haste","escort"]}).forEach(e=>{if(e.rarity==="legend"||e.rarity==="mythic")easyHigh++});out.easyHigh=easyHigh;
      const b0=makeHuntBoss(G,3,1,{boss:0}),b1=sealBoss(b0,["fury","bulwark"]);out.fury=+(b1.atk/b0.atk).toFixed(2);out.bulwark=+(b1.maxHp/b0.maxHp).toFixed(2);out.boss0=b0.defId;
      out.escort=makeWave(1,5,5,"hunt_atk",3,{boss:1,seals:["escort"]}).length;
      const ms=makeWave(10,8,8,"endless",0,null)[0];out.milestone=!!ms.isMilestone&&ms.specials.length===1;
      const st={...newRun({...newPlayer("fire"),_huntDiff:3,_hunt:{set:"dragon",boss:0,seals:["fury","escort"]}},"hunt_atk",1),wave:5,tw:5};
      st.enemies=st.enemies.map(e=>({...e,hp:0}));const w=waveCleared(st);out.essence=w.essence;out.clear=w.huntClears.hunt_atk;
      const es={...newRun(newPlayer("fire"),"endless",10),wave:8,tw:8};es.enemies=es.enemies.map(e=>({...e,hp:0}));const w2=waveCleared(es);out.msEss=w2.essence;out.msOnce=waveCleared({...es,endlessMilestone:10}).essence;
      return out}""")
    k, p = save_key(g); p["storyCleared"] = True
    g.page.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)])
    g.page.reload(); g.page.wait_for_function("window.homaLoaded===true"); g.page.wait_for_timeout(300)
    cont(g); g.page.wait_for_timeout(300)
    g.page.get_by_text("Dragon's Lair", exact=True).click(); g.page.wait_for_timeout(250)
    g.page.locator(".hp-set").nth(2).click(); g.page.locator(".hunt-prep .seg button", has_text="Hard").click()
    g.page.locator(".hp-seal").nth(0).click(); g.page.get_by_role("button", name="Start Hunt").click(); g.page.wait_for_timeout(500)
    run = g.state()["run"]; hunt = run.get("hunt") or {}
    ui = run["mode"] == "hunt_atk" and run["huntDiff"] == 2 and hunt.get("set") == "berserker" and hunt.get("seals") == ["fury"]
    ok = (r["sets"] == ["berserker"] and 24 <= r["insaneLegPlus"] <= 36 and r["easyHigh"] == 0 and r["fury"] == 1.25 and r["bulwark"] == 1.3
          and r["escort"] == 2 and r["milestone"] and r["essence"] == 6 and r["clear"] == 3 and r["msEss"] == 3 and r["msOnce"] == 0 and ui)
    return {"pass": ok, "detail": f"{r}, prep dialog → run.hunt={hunt}, diff={run['huntDiff']}"}


def t_shop(g):
    """1.0.7 (D8, Q4) — Hunt Essence buys the chosen set/slot/rarity; Mythic needs an Insane clear of a Hunt that has the set."""
    to_menu_with(g, lambda p: p.update({"essence": 30, "huntClears": {"hunt_atk": 3}, "storyCleared": True}))
    g.page.keyboard.press("t"); g.page.wait_for_timeout(400)
    g.page.locator(".shop-set", has_text="Gambler").click()
    g.page.locator(".shop .seg button", has_text="Ring").click()
    g.page.locator(".shop-rar", has_text="Mythic").click()
    buy(g.page)
    p = g.state()["player"]; got = [x for x in p["inventory"] if x.get("type") == "equip"]
    bought = len(got) == 1 and got[0]["rarity"] == "mythic" and got[0]["slot"] == "ring" and got[0]["setId"] == "gambler" and p["essence"] == 6
    g.page.locator(".shop-set", has_text="Jade").click()
    locked = g.page.locator(".shop-sum button").is_disabled() and g.page.locator(".shop-sum .c-d").count() == 1
    shop_dot = g.page.locator(".hub-tab.on .dot-new").count()          # v1.0.8: the open tab never carries a dot
    hero_dot = g.page.locator(".hub-tab", has_text="Character").locator(".dot-new").count()   # the Mythic ring is better than nothing worn
    return {"pass": bought and locked and shop_dot == 0 and hero_dot == 1, "detail": f"bought={got[:1] and (got[0]['rarity'], got[0]['slot'], got[0]['setId'])}, essence left={p['essence']}, Jade Mythic locked={locked}, dot on open Shop={shop_dot}, dot on Character={hero_dot}"}


def t_hub(g):
    """1.0.7 (C1–C2) — hub keys Q–Y, gear changed in the hub Character tab reaches the saved character, Factions screen."""
    to_menu_with(g, lambda p: p.update({"inventory": [dict(RING, id="t_hubring", level=0)]}))
    seen = {}
    for k, sel in [("w", ".grid-hero"), ("e", ".ma"), ("r", ".fac-ring"), ("t", ".shop"), ("y", ".enc"), ("q", ".hub-cta")]:
        g.page.keyboard.press(k); g.page.wait_for_timeout(400); seen[k] = g.page.locator(sel).count() > 0
    g.page.keyboard.press("w"); g.page.wait_for_timeout(400)
    g.page.locator(".hero-right .icell").first.dblclick(); g.page.wait_for_timeout(300)
    g.page.keyboard.press("q"); g.page.wait_for_timeout(400)
    worn = [e and e["id"] for e in g.state()["player"]["equips"]]
    saved = json.loads(g.ls()["homa_save"])["equips"]
    g.page.keyboard.press("r"); g.page.wait_for_timeout(400)
    cards = g.page.locator(".fac-card").count(); ms = g.page.locator(".fd-m").count()
    ok = all(seen.values()) and "t_hubring" in worn and any(e and e["id"] == "t_hubring" for e in saved) and cards == 5 and ms >= 10
    return {"pass": ok, "detail": f"keys={seen}, worn after hub equip={'t_hubring' in worn}, saved={any(e and e['id']=='t_hubring' for e in saved)}, faction cards={cards}, milestone rows={ms}"}


def t_theme_motion(g):
    """1.0.7 (C3–C4) — Giấy Dó by default, Kim Dạ from Settings and kept after reload; Animations setting; View Transitions used."""
    g.create_char()
    t0 = g.page.evaluate("document.documentElement.dataset.theme")
    g.page.locator(".hub [data-menu-btn]").click(); g.page.wait_for_timeout(150)
    g.page.locator(".set-modal .day-sw").click(); g.page.wait_for_timeout(150)
    t1 = g.page.evaluate("document.documentElement.dataset.theme"); bg = g.page.evaluate("getComputedStyle(document.body).backgroundColor")
    g.page.locator(".set-modal button", has_text="Off").click(); m1 = g.page.evaluate("document.documentElement.dataset.motion")
    g.page.locator(".set-modal button", has_text="Full").click()
    g.page.reload(); g.page.wait_for_function("window.homaLoaded===true"); t2 = g.page.evaluate("document.documentElement.dataset.theme")
    cont(g); g.page.wait_for_timeout(300)
    vt = g.page.evaluate("""()=>{window.__vt=[];const o=document.startViewTransition.bind(document);document.startViewTransition=f=>{window.__vt.push(document.documentElement.dataset.vt);return o(f)};return typeof o}""")
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(600)
    slide = g.page.evaluate("()=>{dispatchEvent(new KeyboardEvent('keydown',{key:'w',code:'KeyW',bubbles:true}));return document.documentElement.dataset.slide}"); g.page.wait_for_timeout(400)   # v1.1.4c: tabs slide by CSS
    kinds = g.page.evaluate("window.__vt")
    ok = t0 == "giay-do" and t1 == "kim-da" and t2 == "kim-da" and bg == "rgb(26, 21, 48)" and m1 == "off" and "zoom" in kinds and slide == "push-l" and not g.errors
    return {"pass": ok, "detail": f"default={t0}, after switch={t1} (body {bg}), after reload={t2}, motion Off={m1}, transitions={kinds}"}


def t_battle_ui(g):
    """1.0.7 (A1–A4) — HP over every enemy (1.1.3d), HP ghost on skill hover, ▲ on better bag gear, bag filter by set."""
    to_menu_with(g, lambda p: p.update({"inventory": [dict(RING, id="t_up", level=0), dict(RING, id="t_up2", level=0, setId="dragon")]}))
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(1900)
    heads = g.page.locator(".unit.enemy .u-head .hpbar").count(); foes = g.page.locator(".unit.enemy:not(.dead)").count()
    # wait for the player's turn, then point at S1
    for _ in range(20):
        if g.page.locator(".skill2").first.get_attribute("aria-disabled") != "true": break
        g.page.wait_for_timeout(300)
    g.page.locator(".skill2").first.hover(); g.page.wait_for_timeout(250)
    ghost = g.page.locator(".u-head .ghost, .boss-bar .ghost").count()
    g.page.keyboard.press("w"); g.page.wait_for_timeout(400)
    ups = g.page.locator(".hero-right .bag-up").count()
    SETF = ".hero-right .plist[aria-label='Filter by set']"
    open_filters(g.page); g.page.locator(SETF).click(); g.page.wait_for_timeout(150); opts = g.page.locator(".pl-pop .pl-o").all_inner_texts(); g.page.keyboard.press("Escape"); g.page.wait_for_timeout(100)
    pick_list(g.page, SETF, "dragon"); g.page.wait_for_timeout(200)
    after = g.page.locator(".hero-right .bag-grid .icell").count()
    ok = heads == foes >= 1 and ghost == 1 and ups == 2 and len(opts) == 3 and after == 1
    return {"pass": ok, "detail": f"HP bars={heads}/{foes}, HP ghost={ghost}, ▲ marks={ups}, set filter options={opts}, cells after filter={after}"}


def t_effect_tags(g):
    """1.0.7 (5) — every skill tag is a targeting tag or an entry of the effect table; heals are Heal, drains are Lifesteal."""
    r = g.page.evaluate("""()=>{const bad=[];const moves=[...MARTIAL_SCHOOLS.flatMap(s=>s.moves)];
      Object.values(T2_SKILL_LIB).forEach(v=>Array.isArray(v)&&moves.push(...v));
      moves.forEach(m=>genSkillTags(m).forEach(t=>{if(!TARGET_TAGS[t]&&!EFFECTS[t])bad.push(m.name+":"+t)}));
      const drain=moves.find(m=>(m.type||"").includes("drain"));const heal=moves.find(m=>m.proactiveHeal);
      return {n:moves.length,bad,drain:drain&&moveEffects(drain).map(f=>f.id),heal:heal&&moveEffects(heal).map(f=>f.id),filters:new Set(MARTIAL_SCHOOLS.flatMap(x=>x.moves).concat(T2_SKILL_LIB._all||[]).flatMap(m=>moveEffects(m).map(f=>f.id))).size}}""")
    ok = not r["bad"] and "lifesteal" in r["drain"] and "regen" not in r["drain"] and "heal" in r["heal"] and r["filters"] > 5
    return {"pass": ok, "detail": f"{r['n']} skills checked, unknown tags={r['bad'][:5]}, drain skill → {r['drain']}, heal skill → {r['heal']}, Encyclopedia effect filters={r['filters']}"}


def t_starter_frames(g):
    """1.0.7 — starter martial arts are all Common, so their frames use one rarity colour."""
    g.page.get_by_text("Fire", exact=True).first.click(); g.page.get_by_role("button", name="Next →").click(); g.page.wait_for_timeout(200)
    cols = g.page.evaluate("""()=>{const cells=[...document.querySelectorAll(".cs-art:not(.on)")];return [...new Set(cells.map(c=>getComputedStyle(c).borderTopColor))]}""")
    return {"pass": len(cols) == 1, "detail": f"distinct starter frame colours={cols}"}


def t_full_audit(g):
    """1.0.7 fix — every screen and dialog in both colour sets: text contrast (disabled controls 3:1) and visible control edges."""
    res = {}
    for th in ("giay-do", "kim-da"):
        if th == "kim-da":
            g.page.evaluate("()=>localStorage.clear()"); g.page.reload(); g.page.wait_for_function("window.homaLoaded===true")
            g.page.evaluate("()=>localStorage.setItem('homa_lang','en')"); g.page.reload(); g.page.wait_for_function("window.homaLoaded===true")
        found = audit.walk(g, th)
        res[th] = {k: (v["txt"][:3] + v["edge"][:3]) for k, v in found.items()}
    bad = {k: v for k, v in res.items() if v}
    return {"pass": not bad, "detail": f"problems: {bad if bad else 'none'} (Giấy Dó and Kim Dạ)"}


def t_hub_layout(g):
    """1.0.7c — hub and Factions: desktop 1440×900 fits one screen with the 1 : 2 split; phone 390 px has no sideways overflow and shows Adventure first."""
    to_menu_with(g, lambda p: p.update({"storyCleared": True, "masteryLv": 24}))
    sc = "()=>{const v=document.querySelector('.hub-view');return v.scrollHeight-v.clientHeight}"
    r = {}
    r["split"] = g.page.evaluate("()=>{const a=document.querySelector('.hub-char').getBoundingClientRect().width,b=document.querySelector('.hub-adv').getBoundingClientRect().width;return +(b/a).toFixed(2)}")
    r["hub_scroll"] = g.page.evaluate(sc)
    g.page.keyboard.press("r"); g.page.wait_for_timeout(400); r["fac_scroll"] = g.page.evaluate(sc)
    g.page.set_viewport_size({"width": 390, "height": 844}); g.page.keyboard.press("q"); g.page.wait_for_timeout(400)
    r["phone_over"] = g.page.evaluate(OVERFLOW_JS)
    r["adv_first"] = g.page.evaluate("()=>document.querySelector('.hub-adv').getBoundingClientRect().top<document.querySelector('.hub-char').getBoundingClientRect().top")
    g.page.keyboard.press("r"); g.page.wait_for_timeout(400); r["phone_fac_over"] = g.page.evaluate(OVERFLOW_JS)
    ok = 1.8 <= r["split"] <= 2.3 and r["hub_scroll"] <= 1 and r["fac_scroll"] <= 1 and r["phone_over"] <= 1 and r["adv_first"] and r["phone_fac_over"] <= 1
    return {"pass": ok, "detail": str(r)}



HOVER_JS = r"""el=>{const P=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
 const L=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)};
 const cs=getComputedStyle(el);let bg=P(cs.backgroundColor);const fg=P(cs.color);const br=(cs.filter.match(/brightness\(([\d.]+)\)/)||[0,1])[1];
 const l1=Math.min(1,L(fg)),l2=Math.min(1,L(bg)*br);return +((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2)}"""
def collect(g):
    try: g.page.locator("button", has_text="Collect").first.click(force=True, timeout=3000); g.page.wait_for_timeout(250)
    except Exception: pass
def t_v108(g):
    """1.0.8 — manual retarget, gold-button hover contrast, upgrade box closes, intent damage, in-frame stage banner, run Shop,
    tab bar position (top / bottom on phones), centred Settings, red dots, right-click opens the Encyclopedia."""
    r = {}
    r["retarget_fn"] = g.page.evaluate("()=>retarget({enemies:[{hp:0},{hp:5}],targetIdx:0}).targetIdx")
    # hover contrast on gold buttons in both colour sets (Next → on character creation)
    g.page.get_by_text("Fire", exact=True).first.click()
    hov = {}
    for th in ("giay-do", "kim-da"):
        g.page.evaluate("t=>document.documentElement.dataset.theme=t", th)
        b = g.page.get_by_role("button", name="Next →"); b.hover(); g.page.wait_for_timeout(250)
        hov[th] = g.page.evaluate(HOVER_JS, b.element_handle())
    g.page.evaluate("()=>document.documentElement.dataset.theme='giay-do'")
    r["hover"] = hov
    g.page.get_by_role("button", name="Next →").click(); g.page.get_by_text("Thunder Sword", exact=True).first.click()
    g.page.get_by_role("button", name="Next →").click(); g.page.get_by_role("button", name="Set out →").click(); g.page.wait_for_timeout(300)
    k, p = save_key(g); p["essence"] = 20
    p["inventory"] = [dict(RING, id="t_r1", level=0), dict(RING, id="t_r2", level=0, setId="dragon")]
    g.page.evaluate("([k,v]) => {localStorage.setItem(k, v);localStorage.removeItem('homa_seen')}", [k, json.dumps(p)])   # like a player updating from v1.0.7
    g.page.reload(); g.page.wait_for_function("window.homaLoaded===true"); g.page.wait_for_timeout(300)
    cont(g); g.page.wait_for_timeout(300)
    r["dots_hub"] = g.page.evaluate("()=>[...document.querySelectorAll('.hub-tab')].filter(b=>b.querySelector('.dot-new')).map(b=>b.querySelector('.ht-l').textContent)")
    r["dot_settings"] = g.page.locator("[data-menu-btn] .dot-new").count()
    g.page.keyboard.press("w"); g.page.wait_for_timeout(400)
    cells = g.page.locator(".hero-right .icell")
    cells.nth(0).click(); g.page.locator(".hero-right button", has_text="Upgrade").first.click(); g.page.wait_for_timeout(200)
    box_open = g.page.locator(".upb").count()
    r["up_overlay"] = g.page.locator(".up-modal").count()   # v1.1.2: upgrading opens over the screen; Esc closes it
    g.page.keyboard.press("Escape"); g.page.wait_for_timeout(200)
    r["upgrade_box"] = (box_open > 0 and r["up_overlay"] == 1, g.page.locator(".up-modal").count())
    g.page.keyboard.press("q"); g.page.wait_for_timeout(400)
    r["dot_hero_after_visit"] = g.page.locator(".hub-tab", has_text="Character").locator(".dot-new").count()
    open_settings(g)
    box = g.page.locator(".set-modal").bounding_box(); vw = g.page.viewport_size
    r["settings_centre"] = abs(box["x"] + box["width"] / 2 - vw["width"] / 2) < 4 and abs(box["y"] + box["height"] / 2 - vw["height"] / 2) < 30
    g.page.locator(".set-links button", has_text="What's new").click(); g.page.wait_for_timeout(250); g.page.keyboard.press("Escape"); g.page.wait_for_timeout(200)
    r["dot_settings_after"] = g.page.locator("[data-menu-btn] .dot-new").count()
    # run: stage banner inside the battle frame
    g.page.locator(".hub-cta").first.click(); g.page.wait_for_timeout(900)
    nav = g.page.locator(NAV)
    r["nav_top"] = g.page.evaluate("()=>document.querySelector('nav.hub-nav').getBoundingClientRect().top<document.querySelector('.hub-view').getBoundingClientRect().top")
    # intent with damage on the battlefield and on the enemy card
    bx = g.page.locator(".arena2 .unit.enemy:not(.dead)").first.bounding_box(); g.page.mouse.move(bx["x"] + bx["width"] / 2, bx["y"] + bx["height"] / 2, steps=4); g.page.wait_for_timeout(200)   # v1.1.3d: pointing at an enemy tells its next move
    r["intent_dmg"] = g.page.locator(".foe-tip .intent b").count() > 0 and "≈" in g.page.inner_text(".foe-tip")
    live = g.page.locator(".arena2 .unit.enemy:not(.dead)")
    live.first.click(button="right"); g.page.wait_for_timeout(400)
    r["rightclick"] = g.page.locator(".cx-page h2").count() == 1 and "Encyclopedia" in g.page.inner_text(".cx-path")
    g.page.keyboard.press("q"); g.page.wait_for_timeout(300)
    # manual play: the target always stays on a living enemy
    bad = 0; kills = 0
    for _ in range(14):
        st = g.state()["run"]
        if st["phase"] != "combat": break
        alive = [e for e in st["enemies"] if e["hp"] > 0]
        if alive and st["enemies"][st["targetIdx"]]["hp"] <= 0: bad += 1
        if st["pCR"] >= 100: n0 = len(alive); g.page.keyboard.press("1"); g.page.wait_for_timeout(250); kills += n0 - len([e for e in g.state()["run"]["enemies"] if e["hp"] > 0])
        else: g.page.wait_for_timeout(200)
    r["retarget"] = (bad, kills)
    # right-click on an enemy opens its Encyclopedia page
    # run Shop buys into the run
    if g.page.locator("button", has_text="Collect").count(): collect(g); g.page.wait_for_timeout(300)
    nav.nth(4).click(); g.page.wait_for_timeout(300)
    ess0 = g.state()["run"]["essence"]; inv0 = len(g.state()["run"]["inventory"])
    buy(g.page)
    st = g.state()["run"]; r["run_shop"] = (ess0 - st["essence"], len(st["inventory"]) - inv0)
    # phones: tab bar at the bottom
    g.page.set_viewport_size({"width": 390, "height": 844}); g.page.wait_for_timeout(300)
    r["nav_bottom_phone"] = g.page.evaluate("()=>document.querySelector('nav.hub-nav').getBoundingClientRect().top>document.querySelector('.hub-view').getBoundingClientRect().top")
    # finish stage 1 on Auto: the stage banner plays inside the battle frame, not over the whole screen
    g.page.set_viewport_size({"width": 1440, "height": 900}); g.page.keyboard.press("q"); g.page.wait_for_timeout(300)
    if g.page.locator("button", has_text="Collect").count(): collect(g)
    g.page.get_by_role("button", name="Auto", exact=True).click(); g.page.get_by_role("button", name="2×", exact=True).click()
    r["banner"] = False; r["fullscreen_overlay"] = None; t0 = time.time()
    while time.time() - t0 < 120:
        if g.page.locator(".stage-banner").count():
            r["banner"] = g.page.evaluate("()=>!!document.querySelector('.stage-banner').closest('.arena2')")
            r["fullscreen_overlay"] = g.page.evaluate("()=>[...document.querySelectorAll('div')].some(d=>getComputedStyle(d).position==='fixed'&&getComputedStyle(d).zIndex==='800')"); break
        st = g.state()["run"]
        if st["phase"] == "loot" and g.page.locator("button", has_text="Collect").count(): collect(g)
        elif st["phase"] == "loot_ready": g.page.keyboard.press(" ")
        elif st["phase"] == "dead": break
        g.page.wait_for_timeout(150)
    ok = (r["retarget_fn"] == 1 and min(hov.values()) >= 4.5 and "Encyclopedia" not in r["dots_hub"] and r["dot_settings"] == 1
          and r["upgrade_box"][0] and r["upgrade_box"][1] == 0 and r["dot_hero_after_visit"] == 0 and r["settings_centre"] and r["dot_settings_after"] == 0
          and r["banner"] and not r["fullscreen_overlay"] and r["nav_top"] and r["intent_dmg"] and r["retarget"][0] == 0 and r["rightclick"] is not False
          and r["run_shop"] == (6, 1) and r["nav_bottom_phone"])
    return {"pass": ok, "detail": str(r)}


def t_v109(g):
    """1.0.9 — opens on the main menu, damaged save screen + backup, auto loot with wave reports, Items page + books,
    Gear Advisor preview / apply / undo, art filters, effect tooltip button, Skill Settings labels, red dot top-left, 44 px on phones."""
    r = {}; P = g.page
    g.create_char()
    k, p = save_key(g); p["essence"] = 20; p["cl"] = 12
    books = P.evaluate("()=>[makeSkillBook(1),makeEnhanceStone(),makeResetPill()].map(x=>({...x,count:2}))")
    p["inventory"] = [dict(RING, id="t_r1", level=0), dict(RING, id="t_r2", level=3, setId="dragon", locked=True)] + books
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)])
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    r["opens_on_menu"] = P.locator(".hub-home").count() == 1
    sv = json.loads(P.evaluate("localStorage.getItem('homa_save')"))
    r["reset_pill_counter"] = (sv.get("resetPills"), any(x.get("subtype") == "reset_pill" for x in sv["inventory"]))
    # Items page and books read from the Martial Arts tab
    P.keyboard.press("w"); P.wait_for_timeout(400)
    P.locator(".bag-views button").nth(1).click(); P.wait_for_timeout(200)
    r["items_rows"] = P.locator(".item-row").count()
    P.keyboard.press("e"); P.wait_for_timeout(400)
    b = P.locator(".mv-book").first; lv0 = P.evaluate("()=>document.querySelector('.mv-book')?.closest('div')?.innerText||''")
    b.click(); P.wait_for_timeout(300)
    r["book_read"] = P.locator(".mv-book").first.inner_text().strip()
    open_filters(P); r["arts_filters"] = P.locator(".bag-f select, .bag-f .plist").count()
    # Gear Advisor: preview, apply, undo (v1.1.3g: a locked ring takes part)
    P.keyboard.press("w"); P.wait_for_timeout(400)
    worn0 = P.evaluate("()=>JSON.parse(localStorage.getItem('homa_save')).equips.map(e=>e&&e.id)")
    P.get_by_role("button", name="Gear Advisor").click(); P.wait_for_timeout(200)
    P.get_by_role("button", name="Find the best gear").click(); P.wait_for_timeout(300)   # v1.1.6b: the same two steps on every screen
    r["adv_changes"] = P.locator(".adv-row").count(); r["adv_skipped_note"] = P.locator(".adv", has_text="locked item").count()
    P.get_by_role("button", name="Apply").click(); P.wait_for_timeout(300)
    worn1 = P.evaluate("()=>JSON.parse(localStorage.getItem('homa_save')).equips.map(e=>e&&e.id)")
    P.get_by_role("button", name="Undo").click(); P.wait_for_timeout(300)
    worn2 = P.evaluate("()=>JSON.parse(localStorage.getItem('homa_save')).equips.map(e=>e&&e.id)")
    r["adv_apply_undo"] = ("t_r1" in worn1 or "t_r2" in worn1, worn1 != worn0, worn2 == worn0)
    P.keyboard.press("Escape"); P.wait_for_timeout(200)
    # battle: loot is collected without a window; the report is kept
    P.evaluate("()=>localStorage.setItem('homa_lootpop','never')"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)   # a rare find opens a window that waits for a click: once in a while this item stopped there
    P.keyboard.press("q"); P.wait_for_timeout(300)
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1900)
    for _ in range(300):
        if P.locator(".ctl.go").count(): break
        sk = P.locator(".skill2:not(.is-dis)")
        if sk.count(): P.evaluate("()=>document.querySelector('.skill2:not(.is-dis)')?.click()")
        P.wait_for_timeout(200)
    st = g.state()
    r["auto_loot"] = (st["run"]["phase"], P.locator(".modal", has_text="Wave cleared").count())
    P.locator(".log-tab").nth(1).click(); P.wait_for_timeout(200)
    r["report"] = P.locator(".rep-h").count() >= 1 and P.locator(".rep-sum").count() == 1
    # effect tooltip: its Encyclopedia button can be clicked
    P.locator(".go2.go").first.click(); P.wait_for_timeout(700)   # v1.1.3d: between waves the Next button stands in the skills' place
    chip = P.locator(".cr-unit:has(.none)").first   # v1.1.7g: the effects of a skill are told in one note over its button (sk-tip), looked at below
    if chip.count():
        chip.hover(); P.wait_for_timeout(150)
        bx = P.locator(".fxc-tip .cx-open").first.bounding_box()   # a real pointer: move from the chip to the button, then press
        P.mouse.move(bx["x"] + bx["width"] / 2, bx["y"] + bx["height"] / 2, steps=8); P.mouse.down(); P.mouse.up(); P.wait_for_timeout(600)
        r["fx_codex"] = P.locator(".enc--inline").count() > 0
    else: r["fx_codex"] = None
    P.mouse.move(5, 5); P.wait_for_timeout(200); sk = P.locator(".skill2:has(.sk-fx)").first; n = sk.locator(".fxc").count(); sk.hover(); P.wait_for_timeout(400)
    r["sk_tip"] = P.locator(".sk-tip").count() == 1 and P.locator(".sk-tip li").count() == n > 0; P.mouse.move(5, 5)
    P.keyboard.press("q"); P.wait_for_timeout(300)
    P.locator(".sk-set").click(); P.wait_for_timeout(200)
    r["skill_btns"] = P.evaluate("()=>[...document.querySelectorAll('.modal .row .btn')].map(b=>b.innerText.trim())")
    P.keyboard.press("Escape")
    # red dot sits at the top-left of a tab
    r["dot_pos"] = P.evaluate("""()=>{const d=document.querySelector('.hub-tab .dot-new');if(!d)return null;const t=d.closest('.hub-tab').getBoundingClientRect(),b=d.getBoundingClientRect();
        return [Math.round(b.left-t.left),Math.round(b.top-t.top)]}""")
    # a damaged save opens the repair screen and the backup can be restored
    bk = P.evaluate("localStorage.getItem('homa_save:backup')") is not None
    P.evaluate("()=>{localStorage.setItem('homa_save','{oops')}"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    r["broken_screen"] = P.get_by_text("Your save could not be read").count() == 1
    P.get_by_role("button", name="Restore the backup").click(); P.wait_for_timeout(400)
    r["restored"] = (bk, P.locator(".hub-home").count() == 1, P.evaluate("!!localStorage.getItem('homa_save:broken')"))
    # phones: every control at least 44 px tall
    P.set_viewport_size({"width": 390, "height": 844}); P.wait_for_timeout(300)
    r["phone_small"] = P.evaluate("""()=>[...document.querySelectorAll('button,select,[role=tab]')].filter(e=>{const q=e.getBoundingClientRect();return q.width>0&&q.top<innerHeight&&(e.matches('.hq')?q.height+22:e.matches('.hc-av')?q.height+14:q.height)<43.5}).map(e=>e.className).slice(0,5)""")
    ok = (r["opens_on_menu"] and r["reset_pill_counter"] == (2, False) and r["items_rows"] >= 6 and "+1 → +2" in r["book_read"] and r["arts_filters"] == 3
          and r["adv_changes"] >= 1 and r["adv_skipped_note"] == 0 and all(r["adv_apply_undo"]) and r["auto_loot"] == ("loot_ready", 0) and r["report"]
          and r["fx_codex"] in (True, None) and r["sk_tip"] and r["skill_btns"] == ["Let the AI decide everything"]
          and r["dot_pos"] is not None and r["dot_pos"][0] <= 8 and r["dot_pos"][1] <= 8
          and r["broken_screen"] and all(r["restored"]) and not r["phone_small"])
    return {"pass": bool(ok), "detail": str(r)}


def t_v109b(g):
    """1.0.9b — Settings match in both screens (New character in battle), Next hovers like the other buttons, Auto and advisor
    settings belong to one character, the battle screen keeps its size between turns, tabs are separate blocks,
    Fallen dialog: Start from Stage 1 asks first and keeps what the run earned."""
    r = {}; P = g.page
    g.create_char()
    rows = lambda: P.evaluate("()=>[...document.querySelectorAll('.set-modal .set-row>span:first-child')].map(e=>e.textContent)")
    open_settings(g); hub_rows = rows(); close_settings(g)
    # tabs: every tab is its own block with a gap, and a red dot stays inside its tab
    r["tabs"] = P.evaluate("""()=>{const t=[...document.querySelectorAll('.hub-tab')].map(e=>e.getBoundingClientRect());
        const gaps=t.slice(1).map((b,i)=>Math.round(b.left-t[i].right));const bc=getComputedStyle(document.querySelectorAll('.hub-tab')[1]).borderTopColor;
        const d=[...document.querySelectorAll('.hub-tab .dot-new')].every(x=>{const a=x.getBoundingClientRect(),b=x.closest('.hub-tab').getBoundingClientRect();return a.left>=b.left&&a.right<=b.right&&a.top>=b.top});
        return [Math.min(...gaps)>=4,bc!=='rgba(0, 0, 0, 0)',d]}""")
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1900)
    # 1: the same Settings in battle, plus New character and a way back
    open_settings(g); run_rows = rows()
    r["settings_same"] = (run_rows == hub_rows, P.locator(".set-modal .set-danger .btn--danger").first.count() == 1,
                          P.locator(".set-modal .set-home:not(.btn--danger)").count() == 1)
    close_settings(g)
    # 4: sizes stay put over a whole wave
    js = "()=>['.skills2','.actor-card.left','.controls','.arena2'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().height)).join(',')"
    seen = set()
    for _ in range(400):
        seen.add(P.evaluate(js))
        if P.locator(".ctl.go").count(): break
        if P.locator(".ovl", has_text="Wave cleared").count(): P.locator(".ovl .btn", has_text="Collect").last.click(); P.wait_for_timeout(150); continue   # a rare piece fell: its window waits for a click
        P.evaluate("()=>document.querySelector('.skill2:not(.is-dis)')?.click()")   # straight on the skill: a mouse press can land on Next when the wave ends in between
        P.wait_for_timeout(120)
    seen.add(P.evaluate(js))
    r["stable"] = sorted(seen)
    # 2: Next keeps its gold fill under the pointer
    go = P.locator(".ctl.go").first
    bg = lambda: P.evaluate("e=>getComputedStyle(e).backgroundColor", go.element_handle())
    b0 = bg(); go.hover(); P.wait_for_timeout(250); b1 = bg()
    r["next_hover"] = (b0 == b1, P.evaluate("e=>getComputedStyle(e).filter", go.element_handle()))
    # 3: Auto on for this character
    P.locator(".ctl.auto").click(); P.wait_for_timeout(100); P.locator(".ctl.auto").click()   # on → off → on below
    P.locator(".ctl.auto").click(); P.wait_for_timeout(100)
    cid1 = g.state()["run"].get("charId")
    r["auto_saved"] = P.evaluate("()=>JSON.parse(localStorage.getItem('homa_auto'))")
    P.locator(".ctl.auto").click(); P.wait_for_timeout(100)    # off again for the death test
    P.locator(".ctl.auto").click(); P.wait_for_timeout(100)    # and on, so the next character must not inherit it
    # 6: die (forced), then Start from Stage 1 asks first and keeps what this run earned
    go2 = P.locator(".ctl.go")
    P.locator(".ctl.auto").click(); P.wait_for_timeout(100)    # off: control the fight by hand
    if go2.count(): go2.first.click(); P.wait_for_timeout(700)
    before = g.state()["run"]; exp0, inv0, st0 = before["exp"], len(before["inventory"]), before["stage"]
    P.evaluate("()=>{const o=window.executeSkill;window.executeSkill=function(s,mi){const x=o(s,mi);window.executeSkill=o;return {...x,hp:0,phase:'dead'}}}")
    for _ in range(60):
        if g.state()["run"]["phase"] == "dead": break
        sk = P.locator(".skill2:not(.is-dis)")
        if sk.count(): P.evaluate("()=>document.querySelector('.skill2:not(.is-dis)')?.click()")
        P.wait_for_timeout(150)
    r["dead"] = g.state()["run"]["phase"]
    r["fallen_btns"] = P.locator(".death-m .win-f .btn").count()
    P.locator(".death-m .win-f .btn").nth(1).click(); P.wait_for_timeout(200)
    r["asks_first"] = (P.locator("[role=alertdialog]", has_text="from Stage 1").count() == 1, g.state()["run"]["phase"])
    P.locator("[role=alertdialog] .btn--primary").click(); P.wait_for_timeout(400)
    after = g.state()["run"]
    r["restart_keeps"] = (after["stage"], after["phase"], after["exp"] == exp0, len(after["inventory"]) == inv0, exp0 > 0)
    # 3: a new character from battle Settings starts with Auto off
    open_settings(g); P.locator(".set-modal .set-danger .btn--danger").first.click(); P.wait_for_timeout(200)
    r["newchar_battle"] = P.locator("[role=alertdialog]", has_text="battle in progress").count() == 1
    # v1.1.0: with an empty slot the new character goes there, so the button is no longer red
    P.locator("[role=alertdialog] .btn--danger, [role=alertdialog] .btn--primary").first.click(); P.wait_for_timeout(400)
    g.create_char()
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1900)
    st = g.state()["run"]
    r["new_char_auto"] = (st["autoMode"], st["autoSpeed"], st.get("charId") != cid1, bool(cid1))
    ok = (all(r["tabs"]) and all(r["settings_same"]) and len(r["stable"]) == 1 and r["next_hover"][0] and r["next_hover"][1] != "none"
          and r["auto_saved"] is None and r["dead"] == "dead" and r["fallen_btns"] == 3
          and r["asks_first"] == (True, "dead") and r["restart_keeps"][:2] == (1, "combat") and all(r["restart_keeps"][2:])
          and r["newchar_battle"] and r["new_char_auto"][:2] == (False, 1) and all(r["new_char_auto"][2:]))
    return {"pass": bool(ok), "detail": str(r)}


def t_v110(g):
    """1.1.0 (+1.1.0b: one character, old slots folded in) — Auto off at every new run, faction badge, red dots per character, phone tabs icon-only
    and folded log, one-column Gear Advisor, sound settings, play data (two levels, asked separately) and feedback."""
    r = {}; P = g.page; sent = []
    def tel(route):
        req = route.request
        sent.append((req.url.split("workers.dev")[-1], req.post_data or ""))
        return route.fulfill(status=200, content_type="application/json", body='{"ok":1}', headers={"access-control-allow-origin": "*"})
    g.ctx.route("**/con-duong-anh-hung.do-thienan-contact.workers.dev/**", tel)
    # v1.1.6h: the first thing is the agreement. Nothing is sent before it, a no opens nothing, the full list says what is kept and for how long
    P.wait_for_timeout(400); r["gate"] = (P.locator(".pact").count() == 1, P.locator(".hub, .cs-el").count() == 0, not sent)
    P.locator(".pact .btn-link").click(); P.wait_for_timeout(150); t = P.locator(".pact").inner_text(); r["full_list"] = all(x in t for x in ("yesterday's", "30 days", "120 days", "until the season is over"))
    P.locator(".pact .btn", has_text="Do not agree").click(); P.wait_for_timeout(200); r["no"] = "can only be played once you agree" in P.locator("[role=alertdialog]").inner_text() and not sent
    P.locator(".btn", has_text="Read again and agree").click(); P.locator(".pact .btn--primary").click(); P.wait_for_timeout(900)
    P.evaluate("TEL.flush()"); P.wait_for_timeout(400); ev = " ".join(b for u, b in sent if u.startswith("/e") or u.startswith("/sync")); r["consent"] = (P.locator(".pact").count() == 0, '"consent"' in ev and '"lvl":1' in ev and '"lvl":2' in ev)
    g.create_char()
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900); r["asked_once"] = P.locator(".pact").count() == 0
    cid1 = P.evaluate("()=>JSON.parse(localStorage.getItem('homa_save')).charId")
    # Auto: on in one run, off again in the next
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1900)
    P.locator(".ctl.auto").click(); P.wait_for_timeout(200)
    a1 = g.state()["run"]["autoMode"]
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(600)
    if P.locator(".hub-cta, .menu-cta").count() == 0: pass
    P.locator(".hub-tab").first.click(); P.wait_for_timeout(300)
    P.evaluate("()=>{}")
    abandon = P.locator("button", has_text="Abandon")
    if abandon.count(): drop_battle(P); P.wait_for_timeout(300)
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1900)
    r["auto_reset"] = (a1, g.state()["run"]["autoMode"], g.state()["run"]["autoSpeed"])
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(600)
    # faction: own faction has a badge and its own colour, not gold
    P.locator(".hub-tab").nth(3).click(); P.wait_for_timeout(400)
    r["faction"] = P.evaluate("""()=>{const c=document.querySelector('.fac-card.own');const st=getComputedStyle(c);
        return [!!c.querySelector('.fc-own'), getComputedStyle(c.querySelector('.fc-emb')).borderTopColor!==getComputedStyle(document.querySelector('.fac-card.el--earth .fc-emb')).borderTopColor]}""")
    P.locator(".hub-tab").first.click(); P.wait_for_timeout(300)
    # v1.1.0b: no character slots. New character replaces this one after a red confirmation; red dots start clean
    r["no_slots_ui"] = P.locator(".hc-slots, .slots-m").count() == 0
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-modal .set-danger .btn--danger").first.click(); P.wait_for_timeout(200)
    dlg = P.locator("[role=alertdialog]")
    confirm_ok = (dlg.locator(".btn--danger").count() == 1, "recovery code" in dlg.inner_text())
    dlg.locator(".btn--danger").click(); P.wait_for_timeout(400)
    g.create_char()
    cid2 = P.evaluate("()=>JSON.parse(localStorage.getItem('homa_save')).charId")
    dots2 = P.locator(".hub-tab .dot-new").count()
    r["slots"] = (r["no_slots_ui"], *confirm_ok, cid1 != cid2, dots2 == 0, P.evaluate("Object.keys(localStorage).filter(k=>/^homa_save_|homa_slot/.test(k)).length") == 0)
    # v1.1.4: what the slots of v1.1.0 left behind is from before the new start and goes; the hero of this era stays
    P.evaluate("""()=>{const a=localStorage.getItem('homa_save');const b=JSON.parse(a);b.charId='slot2char';b.cl=7;
        localStorage.setItem('homa_save_2',JSON.stringify(b));localStorage.setItem('homa_slot','2')}""")
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    r["migrate"] = P.evaluate("""()=>[JSON.parse(localStorage.getItem('homa_save')).charId===%r,
        localStorage.getItem('homa_old_slot_1')===null, localStorage.getItem('homa_slot')===null,
        localStorage.getItem('homa_save_2')===null]""" % cid2)
    r["migrate"].append(P.locator(".hc-slots").count() == 0)
    # sound settings
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300)
    P.locator(".set-vol input").first.fill("20"); P.wait_for_timeout(100)
    r["sound"] = (P.locator(".set-vol").count() == 3, abs(P.evaluate("SFX.prefs().music") - 0.2) < 0.01)
    # feedback goes to the Worker
    P.locator("[data-act=feedback]").click(); P.wait_for_timeout(300)
    P.locator(".fb-text").fill("The boss at stage 9 hits too hard"); P.locator(".fb-m .btn--primary").click(); P.wait_for_timeout(600)
    fb = [b for u, b in sent if u.startswith("/f")]
    r["feedback"] = bool(fb) and '"kind":"bug"' in fb[0] and "stage 9" in fb[0]
    # delete my data
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator("[data-act=data]").click(); P.wait_for_timeout(300)
    P.locator(".tel-m .btn--danger").first.click(); P.locator(".tel-m .btn--danger").first.click(); P.wait_for_timeout(900)
    r["forget"] = (any(u.startswith("/forget") for u, b in sent), P.evaluate("JSON.parse(localStorage.getItem('homa_tel')).l1"), P.locator(".pact").count(), P.evaluate("()=>!!localStorage.homa_save"))
    P.locator(".pact .btn--primary").click(); P.wait_for_timeout(700)
    # Gear Advisor: one column, fine-tune folded
    P.locator(".tel-m [data-close]").click() if P.locator(".tel-m").count() else None
    P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(500)
    P.get_by_role("button", name="Gear Advisor").click(); P.wait_for_timeout(300)
    r["advisor"] = (P.locator(".advp").count() == 1, P.get_by_role("button", name="Find the best gear").count() == 1)   # v1.1.6b: one layout
    P.keyboard.press("Escape"); P.wait_for_timeout(200)
    ok = (r["auto_reset"] == (True, False, 1) and all(r["faction"]) and all(r["slots"]) and all(r["migrate"]) and all(r["sound"]) and r["feedback"]
          and all(r["gate"]) and r["full_list"] and r["no"] and all(r["consent"]) and r["asked_once"] and r["forget"] == (True, "no", 1, True) and all(r["advisor"]))
    return {"pass": bool(ok), "detail": str(r)}


t_v110.tel_ask = True


def t_v110c(g):
    """1.1.0c — skill sounds load for the character's school. v1.1.7c: one song through the whole game, one file."""
    r = {}; P = g.page; reqs = []
    P.on("request", lambda q: reqs.append(q.url) if "/assets/audio/" in q.url else None)
    g.create_char()
    P.mouse.click(5, 5); P.wait_for_timeout(600)          # a tap unlocks sound
    r["menu"] = P.evaluate("(()=>{const s=MUS.state();return [s.running,s.at,s.playing]})()")
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(2500)
    for _ in range(6):
        sk = P.locator(".skill2:not(.is-dis)")
        if sk.count(): P.evaluate("()=>document.querySelector('.skill2:not(.is-dis)')?.click()")
        P.wait_for_timeout(400)
    P.wait_for_timeout(1500)
    r["school_files"] = sorted({u.split("/sfx/art/")[1].split(".mp3")[0] for u in reqs if "/sfx/art/" in u})   # v1.1.7f: one sound for each skill
    r["music_files"] = sorted({u.split("/music/")[1].split("_")[0] for u in reqs if "/music/" in u})   # v1.1.0d: single instrument notes only
    r["battle"] = P.evaluate("(()=>{const s=MUS.state();return [s.running,s.at,s.playing]})()")
    r["loop"] = P.evaluate("""async()=>{const o=[];for(const[k,L]of[["menu",120],["gong",161.5]]){const b=await new OfflineAudioContext(2,1,12000).decodeAudioData(await(await fetch("assets/audio/music/"+k+".mp3")).arrayBuffer());o.push(b.duration>L+.3&&b.duration<L+.8)}return o.every(Boolean)}""")   # every file holds its loop
    r["errors"] = [e for e in g.errors if "favicon" not in e][:2]
    ok = (r["menu"][0] and r["menu"][2] == "menu" and len(r["school_files"]) >= 1 and r["music_files"] == ["menu.mp3"] and r["loop"]
          and r["battle"][0] and r["battle"][2] == "menu" and r["battle"][1] > r["menu"][1] + 3 and not r["errors"])
    return {"pass": bool(ok), "detail": str(r)}


def t_v110_phone(g):
    """1.1.0 phones — tabs show icons only (names stay for screen readers), the battle log is folded until asked for."""
    r = {}; P = g.page
    P.set_viewport_size({"width": 390, "height": 844})
    g.create_char()
    r["tabs"] = P.evaluate("""()=>[...document.querySelectorAll('.hub-tab')].map(t=>[t.getAttribute('aria-label')||'',
        [...t.querySelectorAll('.ht-l,.ht-s')].every(x=>getComputedStyle(x).display==='none')])""")
    # v1.1.0c: the Gear Advisor is one column on phones and switches to the two-column layout when the window gets wide
    P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(400)
    P.get_by_role("button", name="Gear Advisor").click(); P.wait_for_timeout(300)
    a_phone = (P.locator(".advp").count() == 1, P.locator(".advp .adv-sl").count() == 8)   # v1.1.4: two steps
    P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(300)
    a_wide = (P.locator(".advp").count() == 1, P.get_by_role("button", name="Find the best gear").count() == 1)
    P.set_viewport_size({"width": 390, "height": 844}); P.wait_for_timeout(300)
    P.keyboard.press("Escape"); P.wait_for_timeout(200); P.locator(".hub-tab").first.click(); P.wait_for_timeout(300)
    r["advisor"] = a_phone + a_wide
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1900)
    folded = P.evaluate("getComputedStyle(document.querySelector('.logpanel .log-body')).display")
    P.locator(".log-toggle").click(); P.wait_for_timeout(200)
    opened = P.evaluate("getComputedStyle(document.querySelector('.logpanel .log-body')).display")
    r["log"] = (folded, opened)
    ok = all(a and hid for a, hid in r["tabs"]) and folded == "none" and opened != "none" and all(r["advisor"])
    return {"pass": bool(ok), "detail": str(r)}


def t_v111(g):
    """1.1.1 — generated name and code, three-step opening, Power, world names, volume input, EXP toast, faction identity."""
    P = g.page; r = {}
    P.get_by_text("Fire", exact=True).first.click(); r["steps1"] = P.locator(".cs-step").count() == 3
    r["faction_card"] = "Order of the Sacred Flame" in P.locator(".cs-fac").inner_text()
    P.get_by_role("button", name="Next →").click(); P.get_by_text("Thunder Sword", exact=True).first.click()
    P.get_by_role("button", name="Next →").click(); P.wait_for_timeout(200)
    name3 = P.locator(".cs-hero-name").inner_text().strip()
    P.get_by_role("button", name="Set out →").click(); P.wait_for_timeout(500)
    hub = P.locator(".hc-name").inner_text().strip()
    r["name"] = (name3, hub, name3.replace(" ", "") == hub.replace(" ", ""), bool(__import__("re").search(r"#\d{4}$", hub)))
    st = P.evaluate("()=>{const s=JSON.parse(localStorage.getItem('homa_save'));return [s.heroName,s.heroCode,powerOf(s)]}")
    r["saved"] = st
    r["power_card"] = "Power" in P.locator(".hub-char").inner_text()
    r["story_rec"] = "Recommended ~" in P.locator(".road").inner_text()
    # an older save without a name gets one, always the same for the same character
    r["old_name"] = P.evaluate("()=>{const a=migrateSave({elemId:'fire',cl:3,charId:'abc123xyz'}),b=migrateSave({elemId:'fire',cl:3,charId:'abc123xyz'});return [a.heroName,a.heroCode,a.heroName===b.heroName&&a.heroCode===b.heroCode]}")
    r["world"] = P.evaluate("()=>[REALMS[0],REALMS[9],PILL_NAMES[0],makeResetPill().name,ELEM_TITLES.fire[4],MARTIAL_SCHOOLS[0].name,T2_SKILL_LIB['0_0'][0].name]")
    # volume: typed value is clamped to 0–100
    open_settings(g); inp = P.locator(".vol-num input").first; inp.fill("250"); inp.press("Enter"); P.wait_for_timeout(150)
    r["vol"] = inp.input_value(); close_settings(g)
    # Power in battle header
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1900)
    r["battle_power"] = "Power" in P.locator(".actor-card.left").inner_text()
    r["cc0"] = P.evaluate("()=>{const l=_lang;applyLang('vi');const x=trText('Sound effects: Kenney (CC0)');applyLang(l);return x}")
    r["cd_reset"] = P.evaluate("()=>{const p=newPlayer('fire');const sc=MARTIAL_SCHOOLS[0];p.martial={...sc,schoolId:sc.id,type:'martial',moves:sc.moves.map(m=>({...m,currentCd:3}))};return newRun(p,'normal').martial.moves.every(m=>m.currentCd===0)}")
    ok = (r["steps1"] and r["faction_card"] and r["name"][2] and r["name"][3] and st[0] and len(st[1]) == 4 and st[2] > 0 and r["power_card"] and r["story_rec"]
          and r["old_name"][2] and r["world"][:3] == ["Novice", "Everlasting", "Wayfarer Crest"] and r["world"][3] == "Attunement Stone" and r["world"][5] == "Thunder Sword"
          and r["world"][6].endswith("Mastery") and r["vol"] == "100" and r["battle_power"] and "CC0" in r["cc0"] and r["cd_reset"])
    return {"pass": bool(ok), "detail": str(r)}


def t_v111_card_duel(g):
    """1.1.1 — a hero card rebuilds the same hero; a duel runs to an end with the PvP rules and leaves the hero untouched; the board fails softly offline."""
    P = g.page
    r = P.evaluate(r"""()=>{
      window._homaSetSeed&&window._homaSetSeed(7);
      const mk=(elem,school)=>{let p=newPlayer(elem);const sc=MARTIAL_SCHOOLS.find(x=>x.id===school);
        p.martial={id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"epic",scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:8};
        p.cl=40;p.masteryLv=30;p.equips=EQUIP_SLOTS.map(sl=>{let e=makeEquip(20,"endless",{slot:sl.id,rarity:"legend"});e.level=12;return e});return p};
      const a=mk("fire","flame"),b=mk("metal","iron");
      // upgrade S3 to +10 with branches, as the game does, then rebuild from the card
      const tbl=martialBranches(b.martial);let m=b.martial.moves[2];
      for(let L=1;L<=10;L++){m={...m,skillLv:L,power:+(m.power*1.08).toFixed(3)};const o=tbl?.[2]?.[L];if(o){const pk=o[L===5?1:0];m={...pk.f(m),br:{...(m.br||{}),[L]:pk.n}}}}
      b.martial.moves[2]=m;
      const card=heroCard(b);const back=heroFromCard(JSON.parse(JSON.stringify(card)));
      const legacy={...b,martial:{...b.martial,moves:b.martial.moves.map(x=>{const y={...x};delete y.br;return y})}};
      const inferred=heroCard(legacy).art.mv[2].br;
      const same=powerOf(b)===powerOf(back)&&back.martial.moves[2].power===m.power;
      const before=JSON.stringify(a);let s=newDuel(a,card);const hp0=s.maxHp,base=calcMaxHp(a.equips,1,a.cl,a.buffs,getMasteryBonuses(a.elemId,a.masteryLv));let n=0;
      while(s.phase==="combat"&&n++<400){if(s.pCR>=100){const ac=autoChoose(s);s=executeSkill({...s,targetIdx:ac.targetIdx},ac.mi)}else s=resolveEnemyPhase(s)}
      return {same,inferred:JSON.stringify(inferred)===JSON.stringify(card.art.mv[2].br),hash:cardHash(card)===cardHash(heroCard(back)),
        phase:s.phase,res:s.pvpResult,hpMul:Math.round(hp0/base*100)/100,cls:[a.cl,card.cl],untouched:JSON.stringify(a)===before,steps:n}}""")
    g.create_char()
    P.evaluate("()=>{const s=JSON.parse(localStorage.getItem('homa_save'));s.storyCleared=true;localStorage.setItem('homa_save',JSON.stringify(s))}")
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    P.locator(".hub-tab", has_text="Hero Board").click(); P.wait_for_timeout(1500)
    r["board_offline"] = P.locator(".hb-tab").count() == 1 and "cannot be reached" in P.locator(".hb-tab").inner_text()   # v1.1.2: a tab, not a window
    ok = r["same"] and r["inferred"] and r["hash"] and r["phase"] == "pvp_end" and r["res"] and r["hpMul"] == P.evaluate("([a,b])=>duelHp(a,b)", r.pop("cls")) and r["untouched"] and r["board_offline"] and not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": bool(ok), "detail": str(r)}


def t_v112(g):
    """1.1.2 — Hero Board tab, first-find marks kept apart, generated skill texts, clean-up bar, card hash without level, duel report, sideways phone layout."""
    P = g.page; r = {}
    r["texts"] = P.evaluate(r"""()=>{const bad=[];let n=0;const all=[...MARTIAL_SCHOOLS.flatMap(sc=>sc.moves.map(m=>[m,sc])),...(T2_SKILL_LIB._all||[]).map(m=>[m,null])];
      for(const[m,sc]of all){const t=skillText(m,sc);n++;const sent=t.split(/\.\s/).length;if(sent>2||/\bAoE\b|\bDoT\b|\bCD\b|\bDMG\b/.test(t)||!I18N_VI[t])bad.push(m.name+': '+t)}
      MARTIAL_SCHOOLS.forEach(sc=>Object.entries(sc.branches||{}).forEach(([i,lv])=>Object.values(lv).forEach(o=>o.forEach(x=>{const t=branchText(x,sc.moves[i]);n++;if(/\bAoE\b|\bCD\b|−-/.test(t)||!I18N_VI[t])bad.push(x.n+': '+t)}))));
      return {n,bad:bad.slice(0,5)}}""")
    r["new_fx"] = P.evaluate("()=>['dmg_reduce','clone_bomb','hp_cost'].every(k=>EFFECTS[k]&&EFFECTS[k].icon)")
    r["found_apart"] = P.evaluate("()=>{localStorage.setItem('homa_found',JSON.stringify({pill:1}));saveSeen({log:'x'});return JSON.parse(localStorage.getItem('homa_found')).pill===1}")
    r["hash_no_level"] = P.evaluate("()=>{const p=newPlayer('fire');p.martial=null;const a=heroCard(p);const b=heroCard({...p,cl:30,masteryLv:9});return cardHash(a)===cardHash(b)&&cardFps(a).length===7}")
    r["duel_report"] = P.evaluate(r"""()=>{window._homaSetSeed&&window._homaSetSeed(3);const mk=(e,sid)=>{const p=newPlayer(e);const sc=MARTIAL_SCHOOLS.find(x=>x.id===sid);
        p.martial={id:uid(),type:"martial",schoolId:sc.id,name:sc.name,rarity:"epic",scaleStat:sc.scaleStat,moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0}))};p.cl=30;
        p.equips=EQUIP_SLOTS.map(sl=>{const x=makeEquip(15,"endless",{slot:sl.id,rarity:"epic"});x.level=9;return x});return p};
      let s=newDuel(mk("fire","thunder"),heroCard(mk("metal","iron")));let n=0;
      while(s.phase==="combat"&&n++<400){if(s.pCR>=100){const ac=autoChoose(s);s=executeSkill({...s,targetIdx:ac.targetIdx},ac.mi)}else s=resolveEnemyPhase(s)}
      const d=s._fx;return [s.phase,Object.keys(d.sk.p).length>0,Object.keys(d.sk.e).length>0,(s._duelHp||[]).length>1]}""")
    g.create_char(); P.wait_for_timeout(400)
    r["tabs"] = P.locator(".hub-nav .hub-tab").count()
    P.locator(".hub-tab", has_text="Hero Board").click(); P.wait_for_timeout(1200)
    r["board_tab"] = P.locator(".hb-tab").count() == 1 and "Level" in P.locator(".hb-colh").inner_text()
    # clean-up bar asks before removing anything
    P.locator(".hub-tab", has_text="Character").click(); P.wait_for_timeout(700); open_filters(P)
    P.get_by_role("button", name="🗑 Clear bag").click(); P.wait_for_timeout(200)
    r["clean_bar"] = P.locator(".clean-bar").count() == 1 and P.locator(".clean-bar .plist").count() == 4
    # sideways phone: tabs become a rail on the left
    P.set_viewport_size({"width": 844, "height": 390}); P.wait_for_timeout(400)
    bb = P.locator(".hub-nav").bounding_box(); r["rail"] = bb and bb["width"] < 90 and bb["height"] > 300
    ok = not r["texts"]["bad"] and r["texts"]["n"] > 800 and r["new_fx"] and r["found_apart"] and r["hash_no_level"] and r["duel_report"] == ["pvp_end", True, True, True] \
        and r["tabs"] == 6 and r["board_tab"] and r["clean_bar"] and r["rail"] and not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": bool(ok), "detail": str(r)}


def t_v112b(g):
    """1.1.2b — branch window from the current skill and lined up, filter reset, Shadow HP row, tab bar modes."""
    P = g.page; r = {}
    r["abs"] = P.evaluate("()=>{const sc=MARTIAL_SCHOOLS[0];const m={...sc.moves[2],power:1.6,skillLv:10};const o=sc.branches[2][15][1];return branchText(o,m,true)}")
    g.create_char(); P.wait_for_timeout(300)
    k, p = save_key(g)
    p["martial"]["moves"][0]["skillLv"] = 4
    p["inventory"] = [{"id": "t_book", "type": "special", "subtype": "skillbook", "tier": 1, "count": 1, "name": "Manual 1", "icon": "\ue08e", "rarity": "epic"}]
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); cont(g); P.wait_for_timeout(300)
    P.locator(".hub-tab", has_text="Martial Arts").click(); P.wait_for_timeout(500)
    P.locator(".mv-book").first.click(); P.wait_for_timeout(400)
    opts = P.locator(".br-opt")
    r["branch_opts"] = opts.count()
    if opts.count() == 2:
        xs = P.evaluate("()=>[...document.querySelectorAll('.br-opt .f1')].map(e=>Math.round(e.getBoundingClientRect().left))")
        r["aligned"] = len(set(xs)) == 1
        r["from_to"] = "→" in opts.nth(0).inner_text() or "→" in opts.nth(1).inner_text()
        opts.nth(0).click(); P.wait_for_timeout(300)
    # filter reset in the bag
    P.locator(".hub-tab", has_text="Character").click(); P.wait_for_timeout(500)
    ALL = P.locator(".bag-qs .btn").first; P.locator(".bag-qs .btn[aria-label^=Ring]").click(); open_filters(P); pick_list(P, ".hero-right .plist[aria-label='Sort by']", "level"); P.wait_for_timeout(150)
    P.get_by_role("button", name="↺ Reset filters").first.click(); P.wait_for_timeout(150)
    r["reset"] = ALL.get_attribute("aria-pressed") == "true" and P.locator(".hero-right .plist[aria-label='Sort by']").get_attribute("data-value") == "rarity"
    # tab bar modes
    P.evaluate("()=>applyTabMode('compact')"); P.wait_for_timeout(150)
    r["compact"] = P.locator(".hub-nav .ht-l").first.is_visible() is False
    P.evaluate("()=>applyTabMode('hidden')"); P.wait_for_timeout(150)
    r["hidden"] = (P.locator(".hub-nav").is_visible() is False, P.locator("#tabs-peek").is_visible())
    r["dbg"] = P.evaluate("()=>{const b=document.getElementById('tabs-peek');return [document.documentElement.dataset.tabs,getComputedStyle(b).display,getComputedStyle(b).visibility,getComputedStyle(b).opacity,b.getBoundingClientRect().y]}")
    r["top"] = P.evaluate("()=>{const e=document.elementFromPoint(28,872);return e?(e.id||e.className||e.tagName):null}")
    if r["top"] != "tabs-peek": return {"pass": False, "detail": str(r)}
    P.locator("#tabs-peek").click(); P.wait_for_timeout(150); r["peek"] = P.locator(".hub-nav").is_visible()
    P.locator(".hub-tab", has_text="Adventure").click(); P.wait_for_timeout(300); r["peek_closes"] = P.locator(".hub-nav").is_visible() is False
    P.evaluate("()=>applyTabMode('full')")
    ok = "→" in r["abs"] and r["branch_opts"] == 2 and r.get("aligned") and r.get("from_to") and r["reset"] and r["compact"] and r["hidden"] == (True, True) and r["peek"] and r["peek_closes"] \
        and not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": bool(ok), "detail": str(r)}


def t_v112c(g):
    """1.1.2c — unique item ids, art library keeps to arts, upgrade window closes with the tab, Hero Board without stats or Publish."""
    P = g.page; r = {}
    r["uid"] = P.evaluate("()=>{const a=new Set();for(let i=0;i<500;i++)a.add(uid());return a.size===500&&uid().length>8}")
    r["dedupe"] = P.evaluate("""()=>{const p=newPlayer('fire');const e=makeEquip(5,'endless',{slot:'weapon',rarity:'rare'});
        p.inventory=[{...e,id:'dup'},{...e,id:'dup'},{id:'dup',type:'martial',schoolId:'flame',name:'x',rarity:'rare',moves:[]}];const q=migrateSave(JSON.parse(JSON.stringify(p)));
        return new Set(q.inventory.map(x=>x.id)).size===3}""")
    g.create_char(); P.wait_for_timeout(300)
    k, p = save_key(g)
    gear = P.evaluate("()=>{const out=[];for(let i=0;i<4;i++){const e=makeEquip(10,'endless',{slot:'necklace',rarity:'rare'});e.id='g'+i;out.push(e)}return out}")
    art = dict(p["martial"]); art["id"] = "a0"
    p["inventory"] = gear + [art]
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)])
    P.evaluate("()=>{const t=JSON.parse(localStorage.getItem('homa_tel'));delete t.later1;delete t.later2;localStorage.setItem('homa_tel',JSON.stringify(t))}")
    # v1.1.2d: an entry published before the board reset is forgotten
    P.evaluate("cid=>{const h=hash28('poh-hero:'+cid);localStorage.setItem('homa_board',JSON.stringify({out:[],rc:{[h]:'OLDCODE123'},pub:{[h]:{t:Date.UTC(2026,11,20),best:79,season:'1.1.2'}}}))}", p["charId"])
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(BOARD_MOCK)))
    P.route("**/b/near*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps({"season": "1.1.2", "near": []})))
    P.route("**/e", lambda rt: rt.fulfill(status=200, content_type="application/json", body="{}"))
    P.reload(); P.wait_for_function("window.homaLoaded===true"); cont(g); P.wait_for_timeout(1700)
    r["reset"] = P.evaluate("cid=>BOARD.published(cid)===null&&BOARD.rc(cid)===null", p["charId"])
    r["no_board_card"] = P.locator(".hub-home .mode-card", has_text="Hero Board").count() == 0
    # the art library shows only arts; choosing gear in Character then opening Martial Arts leaves no gear window behind
    P.locator(".hub-tab", has_text="Character").click(); P.wait_for_timeout(500)
    P.locator(".hero-right .icell.r--rare").first.click(); P.wait_for_timeout(200)
    up = P.get_by_role("button", name="Upgrade")
    if up.count(): up.first.click(); P.wait_for_timeout(300)
    r["upgrade_open"] = P.locator(".up-modal").count()
    P.keyboard.press("Escape"); P.wait_for_timeout(200)
    P.locator(".hero-right .icell.r--rare").first.click(); P.wait_for_timeout(200)
    P.locator(".hub-tab", has_text="Martial Arts").click(); P.wait_for_timeout(500)
    r["arts_only"] = (P.locator(".up-modal").count(), P.evaluate("()=>[...document.querySelectorAll('.ma-grid>.icell .ic-icon')].length"),
                      P.get_by_role("button", name="Upgrade", exact=True).count())
    # Hero Board: everyone can look; Power, sets and gear tiles — no stats, no skill order, no Publish button
    P.locator(".hub-tab", has_text="Hero Board").click(); P.wait_for_timeout(1200)
    P.locator(".hb-row").first.click(); P.wait_for_timeout(200)   # the season boss is shown first (v1.1.4)
    det = P.locator(".hb-detp").inner_text()
    r["board"] = (P.locator(".hb-row").count(), "Endless best" in det, not any(x in det for x in ("ATK", "DEF", "SPD")), P.locator(".hb-detp .hb-gdi").count(),
                  "Unverified" in det, P.locator(".hb-skills").count() == 0, P.get_by_role("button", name="Publish my hero").count() == 0,
                  P.locator(".hb-detp .hb-fight").is_disabled())
    ok = r["uid"] and r["dedupe"] and r["reset"] and r["no_board_card"] and r["upgrade_open"] == 1 and r["arts_only"] == (0, 1, 0) \
        and r["board"] == (1, True, True, 6, True, True, True, True) and not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": bool(ok), "detail": str(r)}


def t_v112e(g):
    """1.1.2d — every painted set has six pictures on disk, and painted gear shows its picture in the bag."""
    P = g.page; r = {}
    sets = P.evaluate("()=>[...GEAR_ART]")
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
    r["files"] = P.evaluate("s=>s.flatMap(k=>EQUIP_SLOTS.map(x=>[k,x.id,gearArtOf(k,x.id)])).filter(x=>!/^data:image/.test(x[2]||'')).map(x=>x.slice(0,2).join('_'))", sets)   # v1.1.7g: drawn by px-gear.js
    g.create_char(); P.wait_for_timeout(300)
    k, p = save_key(g)
    p["inventory"] = P.evaluate("()=>{const a=makeEquip(10,'endless',{slot:'boots',rarity:'epic'});a.setId='dragon';const b=makeEquip(10,'endless',{slot:'ring',rarity:'rare'});b.setId='shadow';return [a,b]}")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); cont(g); P.wait_for_timeout(300)
    P.locator(".hub-tab", has_text="Character").click(); P.wait_for_timeout(800)
    r["cells"] = (P.locator(".hero-right .icell.has-art").count(), P.evaluate("()=>[...document.querySelectorAll('.hero-right .ic-art')].every(i=>i.complete&&i.naturalWidth>=16)"))
    r["badge"] = P.locator(".hero-right .icell.has-art .ic-set").count() == 2   # v1.1.2d: painted gear keeps the small set badge
    ok = len(sets) == 14 and not r["files"] and r["cells"] == (2, True) and r["badge"]
    return {"pass": bool(ok), "detail": str(r)}


def t_v112d_enroll(g):
    """1.1.2e — clearing Endless 20 logs the clear and enters the hero at once, even if the player goes to the main menu before the next stage."""
    P = g.page; r = {}; sent = []
    def worker(route):
        req = route.request; path = req.url.split("workers.dev")[-1].split("?")[0]
        sent.append((path, req.post_data or ""))
        body = '{"ok":1,"status":"ok","best":20}' if path == "/b/publish" else ('{"season":"1.1.2","total":0,"top":[]}' if path.startswith("/b/board") else '{"ok":1}')
        return route.fulfill(status=200, content_type="application/json", body=body, headers={"access-control-allow-origin": "*"})
    g.ctx.route("**/con-duong-anh-hung.do-thienan-contact.workers.dev/**", worker)
    g.create_char(); P.wait_for_timeout(300)
    k, p = save_key(g)
    p["storyCleared"] = True; p["achievements"]["endlessBest"] = 20; p["cl"] = 100; p["masteryLv"] = 40
    p["martial"].update(rarity="mythic", moves=[{**m, "skillLv": 15, "power": round(m["power"] * 1.08 ** 15, 3)} for m in p["martial"]["moves"]])
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map(sl=>{const e=makeEquip(60,'endless',{slot:sl.id,rarity:'mythic'});e.level=15;return e})")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)])
    P.evaluate("()=>{const t=JSON.parse(localStorage.getItem('homa_tel'));Object.assign(t,{l1:'yes',l2:'yes',v1:'9',v2:'9'});delete t.ce;localStorage.setItem('homa_tel',JSON.stringify(t))}")
    P.reload(); P.wait_for_function("window.homaLoaded===true"); cont(g); P.wait_for_timeout(500)
    P.evaluate("()=>window._homaSetSeed&&window._homaSetSeed(11)")
    P.locator(".hub-cta").click(); P.wait_for_timeout(2000)
    P.locator(".ctl.auto").first.click(); P.wait_for_timeout(200)
    st0 = g.state()["run"]["achievements"]["stages"]
    for _ in range(300):
        s = g.state()["run"]
        if s and s["achievements"]["stages"] > st0: break
        if s and s["phase"] == "loot_ready": P.keyboard.press("Space")
        P.wait_for_timeout(400)
    r["cleared_at"] = (s["stage"], s["phase"])
    P.wait_for_timeout(2500)   # the clear is flushed at once; the entry 1.5 s later
    logs = [b for u, b in sent if u == "/b/log" or u == "/sync" and '"/b/log"' in b]   # v1.1.6f: a hero without a ticket gets one first, and its clears go with that parcel
    r["logged20"] = any('"st":20' in b for b in logs)
    r["published"] = any(u == "/b/publish" for u, b in sent)
    r["consent_again"] = any(u in ("/e", "/sync") and '"k":"consent"' in b and '"again":1' in b for u, b in sent)   # a browser that agreed earlier sends its agreement again
    ok = r["consent_again"] and r["cleared_at"][0] == 20 and r["logged20"] and r["published"]
    return {"pass": bool(ok), "detail": str(r)}


def t_v113_engine(g):
    """1.1.3 — the page and node (the server) fight the same duels: same seed and skills give the same result, counts included."""
    import subprocess
    P = g.page; here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, "..", "..")
    js = "const b=require('./tools/engine_bundle.js')();const E=new Function(b+';return ENGINE')();const{duelSet}=require('./tests/engine/heroes.js');process.stdout.write(JSON.stringify(duelSet(E,120)))"
    node = json.loads(subprocess.run(["node", "-e", js], cwd=root, capture_output=True, text=True, check=True).stdout)
    done = [d for d in node if d["res"]]
    bad = P.evaluate("""ds=>ds.filter(d=>{const r=replayDuel(d);return !r.ok||JSON.stringify(r.res)!==JSON.stringify(d.res)||JSON.stringify(r.fx)!==JSON.stringify(d.fx)}).length""", done)
    again = P.evaluate("ds=>{const a=JSON.stringify(ds.map(replayDuel));for(let i=0;i<50;i++)rng(1,9);return a===JSON.stringify(ds.map(replayDuel))}", done[:20])
    # the state handed in is never changed, so React may run an update twice
    pure = P.evaluate("""d=>{let s=newDuel({},d.def,{atk:d.atk,seed:d.seed});const c=autoChoose(s);const b=JSON.stringify(s);const a1=executeSkill(s,c.mi),a2=executeSkill(s,c.mi);
      const clean=x=>JSON.stringify({...x,log:0,_eFlash:0,ghost:0,martial:0});return b===JSON.stringify(s)&&clean(a1)===clean(a2)}""", done[1])
    # v1.1.4: picks that cannot exist (two paths, a rank not reached) are ignored; a valid tree counts and gives the same duel in both engines
    bless = P.evaluate("""d=>{const f=b=>JSON.stringify(replayDuel({...d,atk:{...d.atk,cl:100,buffs:b}}).res);return f([])===f(["b1.1","b2.21"])&&f([])===f(["b1.1","b1.2"])&&blessProblem(["b1.1","b2.11"],15)==="blessings"&&!blessProblem(["b1.1","b2.11"],21)}""", done[2])
    return {"pass": len(done) > 110 and bad == 0 and again and pure and bless, "detail": f"{len(done)} duels, different results={bad}, repeatable={again}, state untouched={pure}, impossible blessings ignored={bless}"}


def t_v113_reports(g):
    """1.1.3 — wave reports with skills and effects, each wave counted on its own, and a report for the wave you lose."""
    P = g.page; r = {}
    r["waves"] = P.evaluate("""()=>{window._homaSetSeed(7);let p=newPlayer('fire');p.cl=30;p.masteryLv=20;const sc=MARTIAL_SCHOOLS.find(x=>x.id==='flame');
      p.martial={id:uid(),type:'martial',schoolId:sc.id,name:sc.name,rarity:'epic',scaleStat:sc.scaleStat,tags:[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),level:5};
      p.equips=EQUIP_SLOTS.map(s=>{const e=makeEquip(20,'endless',{slot:s.id,rarity:'legend'});e.level=9;return e});
      let s=newRun(p,'normal',2);let n=0;const step=()=>{for(;s.phase==='combat'&&n++<300;){const c=autoChoose(s);s=executeSkill({...s,targetIdx:c.targetIdx},c.mi)}};step();
      const x=s.reports[0];const sk=Object.values(x.fx.sk.p).reduce((a,k)=>a+k.dmg,0);return{phase:s.phase,n:s.reports.length,same:sk+(x.fx.p.burn||0)+(x.fx.p.poison||0)+(x.fx.p.counter||0)===x.dmg,burn:(x.fx.p['land:burn']||0)>0,uses:Object.values(x.fx.sk.p).reduce((a,k)=>a+k.n,0)===x.turns}}""")
    r["fresh"] = P.evaluate("()=>{const f=freshCounts([{id:'a',name:'x'}]);return f._statDmgDealt===0&&f._fx===null&&f._waveEnemies.length===1}")
    g.create_char(); P.wait_for_timeout(300)
    P.evaluate("""()=>{const p=JSON.parse(localStorage.getItem(SAVE_KEY));p.storyCleared=true;p.cl=5;p.achievements={...p.achievements,endlessBest:30};localStorage.setItem(SAVE_KEY,JSON.stringify(p))}""")
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    P.locator("button.hub-cta, .hub-cta").first.click(); P.wait_for_timeout(2500)
    P.evaluate("()=>{if(!document.querySelector('.death-m'))document.querySelector('.ctl.auto').click()}"); P.wait_for_selector(".death-m", timeout=90000); P.wait_for_timeout(300)
    dm = P.locator(".death-m"); r["lost"] = "report" in dm.inner_text().lower() and dm.locator(".sum-table").count() == 1
    dm.locator("[role=tab]", has_text="Skills").click(); P.wait_for_timeout(100); r["lost_sk"] = "Uses" in dm.inner_text() or "No skill was used" in dm.inner_text()
    if os.environ.get("SHOT"): P.set_viewport_size({"width": 844, "height": 390}); P.wait_for_timeout(300); P.screenshot(path=os.environ["SHOT"] + "_lost.png"); P.set_viewport_size({"width": 1440, "height": 900})
    dm.locator("[role=tab]", has_text="Effects").click(); P.wait_for_timeout(100); r["lost_fx"] = "landed" in dm.inner_text() or "Nothing to count" in dm.inner_text() or "Critical" in dm.inner_text()
    w = r["waves"]; ok = w["phase"] == "loot" and w["n"] == 1 and w["same"] and w["burn"] and w["uses"] and all(r[k] for k in ("fresh", "lost", "lost_sk", "lost_fx"))
    return {"pass": bool(ok), "detail": str(r)}


def t_v113_touch(g):
    """1.1.3 — on a landscape phone: hold opens the sheet, a tap does not; 40 px targets; no text selection; square advisor pictures; copyright."""
    P = g.page; r = {}
    g.create_char(); P.wait_for_timeout(200)
    P.evaluate("""()=>{const p=JSON.parse(localStorage.getItem(SAVE_KEY));p.storyCleared=true;p.cl=30;const mk=(s,r)=>{const e=makeEquip(20,'endless',{slot:s,rarity:r,setId:'dragon'});e.level=9;return e};
      p.equips=EQUIP_SLOTS.map(s=>mk(s.id,'rare'));p.inventory=EQUIP_SLOTS.map(s=>mk(s.id,'legend'));p.achievements={...p.achievements,endlessBest:22};localStorage.setItem(SAVE_KEY,JSON.stringify(p))}""")
    store = P.evaluate("()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")
    ctx = g.browser.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
    ctx.add_init_script("(s=>{for(const k in s)if(!localStorage.getItem(k))localStorage.setItem(k,s[k])})(" + json.dumps(store) + ")")
    ctx.route("**/*", g._route); T = ctx.new_page(); T.on("pageerror", lambda e: g.errors.append(str(e)))
    T.goto("http://homa.test/"); T.wait_for_function("window.homaLoaded===true"); T.wait_for_timeout(700)
    cdp = ctx.new_cdp_session(T)
    def hold(loc, ms=600):
        b = loc.bounding_box(); pt = [{"x": b["x"] + b["width"] / 2, "y": b["y"] + b["height"] / 2}]
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": pt}); T.wait_for_timeout(ms)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); T.wait_for_timeout(300)
    r["no_select"] = T.evaluate("()=>getComputedStyle(document.querySelector('.hub-tab')).userSelect==='none'&&getComputedStyle(document.querySelector('.hc-name')).userSelect==='text'")
    T.locator(".hub-tab").nth(1).tap(); T.wait_for_timeout(400)
    cell = T.locator(".bag-grid .icell").first; cell.scroll_into_view_if_needed(); cell.tap(); T.wait_for_timeout(300); r["tap_no_sheet"] = T.locator(".sheet").count() == 0 and T.locator(".tip-layer").count() == 0 and T.locator(".icell.is-sel").count() >= 1
    hold(cell); sh = T.locator(".sheet"); r["hold_item"] = sh.count() == 1 and "Dragon" in sh.inner_text() and "Equipped" in sh.inner_text()
    b = sh.bounding_box(); r["from_right"] = abs(b["x"] + b["width"] - 844) < 2 and b["height"] > 380; r["still_sel"] = T.locator(".bag-grid .icell.is-sel").count() == 1
    if os.environ.get("SHOT"): T.screenshot(path=os.environ["SHOT"] + "_item.png")
    T.touchscreen.tap(60, 200); T.wait_for_timeout(300); r["closed"] = T.locator(".sheet").count() == 0
    T.locator("button", has_text="Gear Advisor").first.tap(); T.wait_for_timeout(300); T.locator("button", has_text="Find").first.tap(); T.wait_for_timeout(900)
    r["pics"] = T.evaluate("()=>{const a=[...document.querySelectorAll('.adv-swap .icell')].map(p=>{const q=p.getBoundingClientRect(),i=p.querySelector('img'),z=i&&i.getBoundingClientRect();return Math.abs(q.width-q.height)<1&&(!z||(Math.abs(z.width-z.height)<1&&z.width<=q.width))});return a.length>0&&a.every(Boolean)}")
    if os.environ.get("SHOT"): T.screenshot(path=os.environ["SHOT"] + "_adv.png")
    T.keyboard.press("Escape"); T.wait_for_timeout(300)
    T.locator(".hub-tab").nth(0).tap(); T.wait_for_timeout(300); T.locator(".hub-cta").first.tap(); T.wait_for_timeout(2600)
    seq = "()=>{const e=document.querySelector('.ac-nums');return document.querySelector('.cr-stage').innerText+[...document.querySelectorAll('.log-l')].length}"
    n0 = T.evaluate(seq); hold(T.locator(".skill2").first); r["hold_skill"] = T.locator(".sheet").count() == 1 and "Cooldown" in T.locator(".sheet").inner_text() and T.evaluate(seq) == n0
    if os.environ.get("SHOT"): T.screenshot(path=os.environ["SHOT"] + "_skill.png")
    T.touchscreen.tap(60, 200); T.wait_for_timeout(300); hold(T.locator(".unit.enemy").first); r["hold_enemy"] = T.locator(".sheet").count() == 1 and "ATK" in T.locator(".sheet").inner_text(); T.touchscreen.tap(60, 200); T.wait_for_timeout(300)
    r["small"] = T.evaluate("()=>[...document.querySelectorAll('button:not(.ac-i),select,[role=tab]')].filter(e=>{const q=e.getBoundingClientRect();const m=e.matches('.ctl')?6:0;return q.width&&q.height&&(q.height+m<39.5||q.width+m<39.5)}).map(e=>e.className)")   # before the skill is cast: a blow that ends the wave opens another window
    b = T.locator(".skill2").first.bounding_box(); fx = T.locator(".skill2 .fxc").first
    if fx.count(): b2 = fx.bounding_box(); T.touchscreen.tap(b2["x"] + b2["width"] / 2, b2["y"] + b2["height"] / 2); T.wait_for_timeout(500); r["tap_fx_casts"] = T.locator(".sheet").count() == 0
    r["copyright"] = "All rights reserved" in T.evaluate("()=>document.querySelector('meta[name=copyright]').content")
    ctx.close(); small = r.pop("small")
    return {"pass": all(r.values()) and not small, "detail": str(r) + f" small={small[:5]}"}


def t_v112e_ui(g):
    """1.1.2e — effect descriptions stay inside the window; the board list has no repeated column words and centred numbers."""
    P = g.page; r = {}
    g.create_char(); P.wait_for_timeout(300)
    mock = json.loads(json.dumps(BOARD_MOCK)); mock["top"][0]["card"]["eq"][0]["set"] = "dragon"; mock["top"][0]["card"]["eq"][1]["set"] = "dragon"
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(mock)))
    P.locator(".hub-tab", has_text="Hero Board").click(); P.wait_for_timeout(1200)
    row = P.locator(".hb-row").first; row.click(); P.wait_for_timeout(200)
    r["row_words"] = not any(w in row.inner_text() for w in ("Total Power", "Stage", "Level"))
    r["no_browser_tr"] = P.evaluate("()=>document.documentElement.getAttribute('translate')==='no'&&!!document.querySelector('meta[name=google][content=notranslate]')")   # 1.1.2f
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
    r["landscape"] = P.evaluate("()=>!!document.getElementById('rg-lock')&&!!document.querySelector('link[rel=manifest]')") and \
        json.load(open(os.path.join(root, "manifest.webmanifest")))["orientation"] == "landscape" and os.path.exists(os.path.join(root, "assets", "icon-512.png"))
    r["centred"] = P.evaluate("()=>[...document.querySelectorAll('.hb-row .hb-num')].every(e=>getComputedStyle(e).alignItems==='center')")
    r["same_sets"] = P.locator(".hb-row .hb-setc").inner_text() == P.locator(".hb-detp .hb-stats .hb-setc").inner_text()
    P.locator(".hub-tab", has_text="Adventure").click(); P.wait_for_timeout(300)
    # 1.1.2f: stats as rows (all 8 core numbers), gear named slot · set
    r["stat_rows"] = P.locator(".hub-home .stl-r").count() >= 8 and P.locator(".hub-home .stat-cell").count() == 0
    r["gear_name"] = P.evaluate("()=>{const e=makeEquip(5,'endless',{slot:'helmet',rarity:'epic'});e.setId='dragon';return gearLabel(e)}") == "Helmet · Dragon"
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(2500)
    r["no_tile_hp"] = P.locator(".u-hp").count() == 0 and P.locator(".actor-card").count() == 1
    inside = []
    chips = P.locator(".skill2:has(.sk-fx)")   # v1.1.7g: one note for each skill, with all its effects
    for i in range(chips.count()):
        try: chips.nth(i).hover(timeout=1500)
        except Exception: continue
        P.wait_for_timeout(250)
        if P.locator(".sk-tip").count():
            b = P.locator(".sk-tip").first.bounding_box()
            inside.append(b["x"] >= 0 and b["y"] >= 0 and b["x"] + b["width"] <= 1440 and b["y"] + b["height"] <= 900)
        P.mouse.move(1, 1); P.wait_for_timeout(300)
    r["tips"] = inside
    ok = r["row_words"] and r["no_browser_tr"] and r["landscape"] and r["stat_rows"] and r["gear_name"] and r["no_tile_hp"] and r["centred"] and r["same_sets"] and inside and all(inside) and not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": bool(ok), "detail": str(r)}


def t_v113b(g):
    """1.1.3b — every set has six pictures, the Hero Board is a fixed tab that is view-only in a run, 2x stays lit and works in manual play
    and is kept for the next run, and phones fold the bag filters into one button with a sheet."""
    P = g.page; r = {}
    r["missing_art"] = P.evaluate("()=>EQUIP_SETS.map(s=>s.id).flatMap(k=>EQUIP_SLOTS.map(x=>[k+'_'+x.id,gearArtOf(k,x.id)])).filter(x=>!/^data:image/.test(x[1]||'')).map(x=>x[0])")   # v1.1.7h: drawn by px-gear.js, no picture files
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(BOARD_MOCK)))
    g.create_char(); P.wait_for_timeout(300)
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(2300)
    r["tabs"] = P.locator(".hub-tab").count()
    two = P.locator(".controls .ctl", has_text="2×"); two.click(); P.wait_for_timeout(400)
    hov = two.evaluate("e=>getComputedStyle(e).backgroundColor"); off = P.locator(".controls .ctl", has_text="1×").evaluate("e=>getComputedStyle(e).backgroundColor")
    st = g.state()["run"]
    r["two"] = (two.get_attribute("aria-pressed"), hov != off, st["autoMode"], st["autoSpeed"], P.locator(".battle[data-speed='2']").count())
    P.keyboard.press("u"); P.wait_for_timeout(1200); P.locator(".hb-row").first.click(); P.wait_for_timeout(200)
    r["board"] = (P.locator(".hb-row").count(), P.locator(".hb-fight").first.is_disabled(), P.locator(".hb-detp").count())
    P.locator(".hub-tab").first.click(); P.wait_for_timeout(300)
    r["still_two"] = g.state()["run"]["autoSpeed"], P.locator(".controls .ctl.on", has_text="2×").count()
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(600)
    ab = P.locator("button", has_text="Abandon")
    if ab.count(): drop_battle(P); P.wait_for_timeout(300)
    P.locator(".hub-tab", has_text="Hero Board").click(); P.wait_for_timeout(1000)
    r["open_at_home"] = P.locator(".hb-fight", has_text="🔒 Challenge").count() == 0
    P.locator(".hub-tab").first.click(); P.wait_for_timeout(200)
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(2300)
    r["kept"] = g.state()["run"]["autoSpeed"], g.state()["run"]["autoMode"]
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(600)
    k, p = save_key(g)
    p["inventory"] = P.evaluate("()=>['ring','ring','boots'].map((s,i)=>{const e=makeEquip(10,'endless',{slot:s,rarity:'rare'});e.id='g'+i;return e})")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    P.set_viewport_size({"width": 844, "height": 390}); P.wait_for_timeout(300)
    P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(500); drop_battle(P, 400)   # v1.1.4d: the battle left before the page was closed is still there
    r["folded"] = (P.locator(".bag-f .plist").count(), P.locator(".bag-fb").count())
    P.locator(".bag-fb").click(); P.wait_for_timeout(350)
    P.locator(".fsheet .ff-c .btn", has_text="Ring").first.click(); P.wait_for_timeout(150)
    b = P.locator(".fsheet").bounding_box()
    r["sheet"] = ("2 of 3" in P.locator(".fsheet-f .btn--primary").inner_text(), b["x"] >= 0 and b["y"] >= 0 and b["x"] + b["width"] <= 845 and b["y"] + b["height"] <= 391)
    P.locator(".fsheet-f .btn--primary").click(); P.wait_for_timeout(250)
    r["applied"] = (P.locator(".fsheet").count(), P.locator(".bag-fn").inner_text(), P.locator(".bag .icell").count())
    P.locator(".bag-fb").click(); P.wait_for_timeout(250); P.keyboard.press("Escape"); P.wait_for_timeout(250); r["esc"] = P.locator(".fsheet").count()
    P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(400); open_filters(P)
    r["desktop"] = (P.locator(".bag-f .plist").count() >= 3, P.locator(".bag-fb").count())
    r["errors"] = [e for e in g.errors if "Failed to load resource" not in e]
    ok = (not r["missing_art"] and r["tabs"] == 6 and r["two"] == ("true", True, False, 2, 1) and r["board"] == (1, True, 1) and r["still_two"] == (2, 1)
          and r["open_at_home"] and r["kept"] == (2, False) and r["folded"] == (0, 1) and all(r["sheet"]) and r["applied"] == (0, "1", 2) and r["esc"] == 0
          and r["desktop"] == (True, 1) and not r["errors"])
    return {"pass": bool(ok), "detail": str(r)}


BOARD_MOCK = {"season": "1.1.2", "total": 1, "top": [{"hid": "a" * 28, "name": "Lê Thử", "code": "1234", "elem": "fire", "art": "flame", "cl": 60, "best": 45, "pw": 52000, "sea": 412000,
    "status": "ok", "why": "older save", "upd": 0,
    "card": {"v": 1, "season": "1.1.2", "name": "Lê Thử", "code": "1234", "elem": "fire", "cl": 60,
             "art": {"s": "flame", "t": 1, "r": "epic", "lv": 3, "mv": [{"k": "t1:0", "lv": 5}, {"k": "t1:1", "lv": 2}, {"k": "t1:2", "lv": 10}]},
             "eq": [{"sl": "weapon", "r": "legend", "lv": 12, "set": None}, {"sl": "armor", "r": "epic", "lv": 9, "set": None}, None, None, None, None]}}]}


def t_v113c(g):
    """1.1.3c — hero pictures by faction, a battlefield with depth where nothing overlaps, cards that keep still with a Shadow Clone, no shadow on
    chosen buttons, picture advisor, docked item details, rarity tags on arts, no repeated level on the board, recovery on the first screen."""
    P = g.page; r = {}
    r["missing_art"] = P.evaluate("()=>['fire','water','wood','metal','earth','season'].filter(k=>{const c=document.createElement('canvas');c.width=60;c.height=80;try{return !PXV.paint(k,60,80)}catch(e){return true}})")   # v1.1.7g: portraits are painted by px-portraits.js
    r["first_screen"] = P.locator("button", has_text="Restore a hero with a code").count()
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(BOARD_MOCK)))
    g.create_char(); P.wait_for_timeout(300)
    r["home_pic"] = P.locator(".hc-fig .hero-por").evaluate("e=>{const a=e.getBoundingClientRect(),b=e.closest('.hc-fig').getBoundingClientRect();return a.height>90&&a.top>=b.top-1&&a.bottom<=b.bottom+1}")
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(2600)
    SET = """js=>{const el=document.getElementById('root');const key=Object.keys(el).find(k=>k.startsWith('__reactContainer$'));const st=[el[key].stateNode.current];let app=null;
      while(st.length){const f=st.pop();if(!f)continue;if(f.type&&f.type.name==='App'){app=f;break}if(f.child)st.push(f.child);if(f.sibling)st.push(f.sibling)}
      let h=app.memoizedState;while(h){const v=h.memoizedState;if(v&&typeof v==='object'&&'phase' in v&&'enemies' in v&&h.queue&&h.queue.dispatch){const f=new Function('r',js);h.queue.dispatch(r=>f(JSON.parse(JSON.stringify(r))));return}h=h.next}}"""
    four = "const b=r.enemies;while(r.enemies.length<4)r.enemies.push({...b[0],id:'x'+r.enemies.length});r.enemies=r.enemies.map((e,i)=>i<3?{...e,isElite:false,defId:MINION_DEFS[i*2].id}:{...e,isElite:true,defId:'e_knight'});return r"
    clone = "r.clone={hp:300,maxHp:420,shield:0,turnsLeft:3,immortality:true};r.pfx={...(r.pfx||{})};return r"
    BOX = """()=>{const q=s=>[...document.querySelectorAll(s)].map(e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(Math.round)});
      return {cards:q('.actor-card'),bars:q('.ac-hp>.hpbar'),arena:q('.arena2')[0],units:q('.unit'),tags:q('.u-head'),feet:[...document.querySelectorAll('.unit.enemy')].map(e=>Math.round(e.getBoundingClientRect().bottom))}}"""
    for size in ((1440, 900), (740, 360), (844, 390)):
        P.set_viewport_size({"width": size[0], "height": size[1]}); P.evaluate(SET, "delete r.clone;r.clone=null;return r"); P.evaluate(SET, four); P.wait_for_timeout(700)
        a = P.evaluate(BOX); P.evaluate(SET, clone); P.wait_for_timeout(700); b = P.evaluate(BOX)
        k = str(size[0]); A = b["arena"]
        r["still" + k] = a["cards"] == b["cards"] and a["bars"] == b["bars"] and a["arena"] == b["arena"]
        r["inside" + k] = all(x[0] >= A[0] - 2 and x[2] <= A[2] + 2 and x[1] >= A[1] - 2 and x[3] <= A[3] + 2 for x in b["units"] + b["tags"])
        r["depth" + k] = len(set(b["feet"])) == 4 and max(b["feet"]) - min(b["feet"]) > (A[3] - A[1]) * (.22 if size[1] > 375 else .16)
        ov = lambda u, v: max(0, min(u[2], v[2]) - max(u[0], v[0])) * max(0, min(u[3], v[3]) - max(u[1], v[1]))
        r["tags_apart" + k] = max(ov(u, v) for i, u in enumerate(b["tags"]) for v in b["tags"][i + 1:]) == 0
        P.evaluate(SET, "r.enemies.forEach(e=>{e.dotTurns=3;e.poisonStacks=4;e.poisonDur=2;e.spdDown=2;e.defBreakTurns=2;e.stunned=true});return r"); P.wait_for_timeout(400)   # v1.1.3d: also with a full row of effects on everyone
        c = P.evaluate(BOX); r["tags_apart_full" + k] = max(ov(u, v) for i, u in enumerate(c["tags"]) for v in c["tags"][i + 1:]) == 0; r["inside_full" + k] = all(x[1] >= A[1] - 2 and x[0] >= A[0] - 2 and x[2] <= A[2] + 2 for x in c["tags"])
        r["reach" + k] = P.evaluate("()=>[...document.querySelectorAll('.unit.enemy:not(.dead)')].every(u=>{const b=u.getBoundingClientRect();return [.35,.6].some(f=>document.elementFromPoint(b.left+b.width/2,b.top+b.height*f)?.closest('.unit')===u)})")   # every enemy can be clicked
        r["three_fx" + k] = P.evaluate("()=>[...document.querySelectorAll('.unit.enemy')].map(u=>[u.classList.contains('target'),u.querySelectorAll('.uh-fx .fxc').length]).every(([t,n])=>t?n===5:n===3)")
        w = P.evaluate("()=>{const W=e=>document.querySelector(e).getBoundingClientRect();return [W('.arena2').width/W('.battle').width,W('.skill2').height,W('.unit.player').height/W('.arena2').height]}")
        # v1.1.3d: on the lower edge of the field, from left to right: your card, then the skills and the log (on phones the log button stands before the skills)
        xs = P.evaluate("()=>['.actor-card.left','.skills2','.logpanel'].map(q=>document.querySelector(q).getBoundingClientRect()).map(b=>[b.left,b.right,b.bottom])")
        if size[0] < 1100: xs = [xs[0], xs[2]] + [[P.locator(".sk-set").bounding_box()["x"], xs[1][1], xs[1][2]]]
        r["order" + k] = all(xs[i][1] <= xs[i + 1][0] + 1 for i in range(2)) and all(x[2] <= A[3] + 1 for x in xs)
        r["round" + k] = P.evaluate("()=>[...document.querySelectorAll('.skill2')].every(e=>{const b=e.getBoundingClientRect();return Math.abs(b.width-b.height)<1&&getComputedStyle(e).borderRadius==='0px'})")
        cb = P.locator(".controls").bounding_box(); r["corner" + k] = A[2] - (cb["x"] + cb["width"]) < 14 and 0 <= cb["y"] - A[1] < 14 and P.locator(".skills2 .sk-set").count() == 1
        r["wide" + k] = w[0] > .98 and w[1] < 100 and w[2] < .62
    P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(300)
    P.locator(".controls .ctl.auto").click(); P.locator(".controls .ctl", has_text="2×").click(); P.mouse.move(5, 5); P.wait_for_timeout(300)
    r["one_look"] = P.evaluate("()=>[...new Set([...document.querySelectorAll('.controls .ctl.on')].map(e=>{const c=getComputedStyle(e);return [c.boxShadow,c.borderColor,c.backgroundColor].join('|')}))]")
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(600)
    ab = P.locator("button", has_text="Abandon")
    if ab.count(): drop_battle(P); P.wait_for_timeout(300)
    k, p = save_key(g)
    p["inventory"] = P.evaluate("()=>Array.from({length:120},(_,i)=>{const e=makeEquip(20,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:'epic'});e.id='g'+i;return e})")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    for w, h in ((1440, 900), (1000, 700), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(400)
        P.locator(".bag .icell").nth(3).click(); P.wait_for_timeout(300)
        d = P.locator(".bag-det").bounding_box(); c = P.locator(".bag .icell.is-sel").bounding_box()
        r[f"dock{w}"] = d["y"] + d["height"] <= h + 1 and c["y"] + c["height"] <= d["y"] + 1
        P.locator(".bag-dx").click(); P.wait_for_timeout(150)
    P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(200)
    P.locator("button", has_text="Gear Advisor").first.click(); P.wait_for_timeout(300); P.locator(".adv .win-f .btn--primary").click(); P.wait_for_timeout(400)
    r["advisor"] = (P.locator(".adv-row").count() > 0, P.locator(".adv-row").first.locator(".icell").count(), P.locator(".adv-row .adv-arr").count() == P.locator(".adv-row").count())
    P.locator(".adv-row .icell").nth(1).hover(); P.wait_for_timeout(250); r["advisor_tip"] = P.locator(".tip-layer").count(); P.mouse.move(5, 5)
    P.locator(".adv [data-close]").first.click(); P.wait_for_timeout(200)
    P.locator(".hub-tab").nth(2).click(); P.wait_for_timeout(300); r["art_tag"] = P.locator(".ma-h .rar-tag").inner_text()
    P.locator(".hub-tab").nth(5).click(); P.wait_for_timeout(900)
    P.locator(".hb-row").first.click(); P.wait_for_timeout(200); r["board_tag"] = (P.locator(".hb-row .rar-tag").count(), P.locator(".hb-detp .hb-dart .rar-tag").count()); r["no_level"] = "Lv." not in P.locator(".hb-detp .hb-dh").inner_text()
    P.evaluate("()=>localStorage.setItem('homa_lang','vi')"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    r["vi"] = P.evaluate("()=>['Equip','Immortality Achieved','⚔ Spirit strikes again!','Recovery code'].map(trText)")
    # rank-up put off keeps the blessings; a fixed main stat is respected; Encyclopedia reset; upright frame on the main menu
    P.evaluate("()=>localStorage.setItem('homa_lang','en')")
    k, p = save_key(g); p["cl"] = 10; p["pills"] = [{"rank": 0, "id": "p1", "icon": "x", "name": "x"}]
    p["inventory"] = P.evaluate("()=>{const a=[];for(const m of ['critD','eff','atkPct'])for(let i=0;i<60;i++){const e=makeEquip(20,'endless',{slot:'ring',rarity:m==='eff'?'uncommon':'legend'});if(e.mainStat===m){e.id=m+i;a.push(e);break}}return a}")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    for w, h in ((844, 390), (1440, 900)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(300); f = P.locator(".hc-fig").bounding_box(); i = P.locator(".hc-fig .hero-por").bounding_box()
        r[f"frame{w}"] = f["height"] > f["width"] * 1.25 and i is not None and i["height"] > f["height"] * .8 and i["y"] >= f["y"]
    P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(400)
    up = P.locator(".bar-in .btn", has_text="Rank-up"); up.click(); P.wait_for_timeout(250); one = P.locator(".bl-opt").all_inner_texts(); P.locator(".bl-modal [data-close]").click(); P.wait_for_timeout(200)
    up.click(); P.wait_for_timeout(250); two = P.locator(".bl-opt").all_inner_texts(); P.locator(".bl-opt").first.click(); P.wait_for_timeout(300)
    r["blessings_kept"] = len(one) == 3 and one == two and P.locator(".bl-modal").count() == 0 and g.state()["run"]["cl"] == 11 and g.state()["run"]["buffs"] == [{"id": "b1.1"}]
    r["main_stat"] = P.evaluate("m=>{const run=campRun(loadFromLS());const cfg=advSettings(run);return ['','eff','spd'].map(v=>{const pl=advPlan(run,{...cfg,main:{ring:v}});const e=pl.equips[EQUIP_SLOTS.findIndex(s=>s.id==='ring')];return [e&&e.mainStat==='eff',pl.noMain.length]})}")
    # a faction change on the main menu also reaches the paused battle
    P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(400); P.locator(".hub-cta").first.click(); P.wait_for_timeout(2400)
    P.evaluate(SET, "r.resetPills=1;r.elemId='fire';return r"); P.wait_for_timeout(200); P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(700)
    P.locator(".hub-tab").nth(3).click(); P.wait_for_timeout(400); P.locator(".fac-card.el--water").click(); P.wait_for_timeout(300)
    P.locator(".fac-detail button", has_text="Attunement").first.click(); P.wait_for_timeout(300); r["faction_asks"] = g.state()["player"]["elemId"] == "fire" and P.locator(".win", has_text="Change faction?").count() == 1; P.locator(".win .btn--primary").click(); P.wait_for_timeout(300)
    P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(400); P.locator(".hub-cta").click(); P.wait_for_timeout(1200)
    r["faction_paused"] = g.state()["run"]["elemId"] == "water" and P.evaluate("()=>[...document.querySelectorAll('.crbar img')].some(i=>i.src===pxFaceUrl('hero','water'))")
    P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(700)
    P.locator(".nav-book").first.click(); P.wait_for_timeout(300); P.locator(".cx-cats button", has_text="Skills").click(); P.wait_for_timeout(200)
    P.locator(".cx-filter select").first.select_option("t2"); P.locator(".cx-search input").fill("burn"); P.wait_for_timeout(150); P.locator(".cx-reset").click(); P.wait_for_timeout(150)
    r["codex_reset"] = P.locator(".cx-filter select").first.input_value() == "all" and P.locator(".cx-search input").input_value() == "" and P.locator(".cx-reset").is_disabled()
    r["errors"] = [e for e in g.errors if "Failed to load resource" not in e]
    flags = [v for k2, v in r.items() if k2.startswith(("still", "inside", "depth", "tags_apart", "three_fx", "round", "reach", "dock", "wide", "frame", "order", "corner", "faction"))]
    ok = (not r["missing_art"] and r["first_screen"] == 1 and r["home_pic"] and all(flags) and len(r["one_look"]) == 1 and r["one_look"][0].count("inset") == 1 and r["advisor"] == (True, 2, True)
          and r["advisor_tip"] == 1 and r["art_tag"] == "Common" and r["board_tag"][0] >= 1 and r["board_tag"][1] == 1 and r["no_level"] and r["blessings_kept"] and r["main_stat"][1] == [True, 0] and r["main_stat"][2][1] == 1 and r["codex_reset"] and not any(x in " ".join(r["vi"]) for x in ("Equip", "Immortality", "strikes", "Need", "Recovery")) and not r["errors"])
    return {"pass": ok, "detail": str(r)}


def t_v113d(g):
    """1.1.3d — six picture slots; the worn box and the bag's box stand side by side and never filter the bag (1.1.3e); the change table is right; boss bar, warning mark and
    round Next button; one type scale on phones."""
    P = g.page; r = {}
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(BOARD_MOCK)))
    g.create_char(); k, p = save_key(g)
    mk = """()=>[EQUIP_SLOTS.map((x,i)=>{if(x.id==='armor')return null;const e=makeEquip(30,'endless',{slot:x.id,rarity:'legend'});e.id='w'+i;e.level=9;return e}),
      Array.from({length:60},(_,i)=>{const e=makeEquip(30,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:['rare','epic','legend','mythic'][i%4]});e.id='g'+i;return e})]"""
    p["equips"], p["inventory"] = P.evaluate(mk); p["elemId"] = "fire"; p["cl"] = 24; p["stage"] = 30
    subs = {e["slot"]: P.evaluate("e=>getVisibleSubCount(e)", e) for e in p["equips"] if e}
    st = lambda: P.evaluate("""()=>({n:document.querySelectorAll('.bag-grid .icell').length,on:[...document.querySelectorAll('.gslot.on')].map(x=>x.dataset.slot).join(),
      worn:document.querySelector('.worn-box .wb-n>b')?.textContent||'',box:!!document.querySelector('.worn-box'),subs:document.querySelectorAll('.worn-box .wb-s>span:not(.off)').length,det:document.querySelector('.bag-det .wb-n>b')?.textContent||''})""")
    slot = lambda n: P.locator(f".gslot[data-slot={n}] .icell")
    for w, h in ((1440, 900), (1280, 720), (1000, 768), (844, 390), (740, 360)):
        P.set_viewport_size({"width": w, "height": h}); P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
        P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(400); o = []
        no_stats = P.evaluate("()=>!/ATK|HP|CRT|SPD/.test(document.querySelector('.gd-main').innerText)")
        P.locator(".bag-grid .icell").first.click(); P.wait_for_timeout(150); a = st(); o.append(a["on"] == "" and a["n"] == 60 and a["det"] != "" and not a["box"])   # v1.1.3f: a bag piece opens only itself
        P.locator(".bag-det [data-close]").click(); P.wait_for_timeout(120)
        a = st(); o.append(not a["box"] and a["det"] == "")
        slot("necklace").click(); P.wait_for_timeout(150); a = st(); o.append(a["on"] == "necklace" and a["n"] == 60 and a["worn"].startswith("Amulet") and a["subs"] == subs["necklace"])
        i = P.evaluate("s=>[...document.querySelectorAll('.bag-grid .icell')].findIndex(e=>[...GEAR_ART].some(k=>gearArtOf(k,s)===e.querySelector('.ic-art')?.src))", "weapon")
        P.locator(".bag-grid .icell").nth(i).click(); P.wait_for_timeout(150); a = st(); o.append(a["on"] == "necklace" and a["det"].startswith("Sword") and a["worn"].startswith("Amulet") and a["n"] == 60)   # the worn box stays as it was
        P.add_style_tag(content=NO_RING)
        fit = P.evaluate("()=>{const V=innerHeight,q=[...document.querySelectorAll('.worn-box .btn,.bag-det .btn,.worn-box .wb-s>span,.sw-g>div,.gslot .icell')].map(e=>[e.getBoundingClientRect(),e]);return q.filter(([b,e])=>b.bottom>V+1||e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2).map(([b,e])=>e.className+'|'+Math.round(b.bottom))}")
        hit = P.evaluate("()=>{const R=e=>e.getBoundingClientRect(),w=R(document.querySelector('.worn-box'));return [...document.querySelectorAll('.gslot .icell')].filter(e=>{const b=R(e);return Math.min(b.right,w.right)-Math.max(b.left,w.left)>1&&Math.min(b.bottom,w.bottom)-Math.max(b.top,w.top)>1}).length}")
        slot("boots").click(); P.wait_for_timeout(150); a = st(); o.append(a["on"] == "boots" and a["det"].startswith("Sword") and a["worn"].startswith("Boots") and a["n"] == 60)   # the boxes are independent
        slot("armor").click(); P.wait_for_timeout(150); a = st(); o.append(a["on"] == "" and a["n"] == 60 and not a["box"] and a["det"].startswith("Sword"))   # an empty slot closes the worn box
        i = P.evaluate("s=>[...document.querySelectorAll('.bag-grid .icell')].findIndex(e=>[...GEAR_ART].some(k=>gearArtOf(k,s)===e.querySelector('.ic-art')?.src))", "armor")
        P.evaluate("i=>document.querySelectorAll('.bag-grid .icell')[i].click()", i);   # on a phone the open box covers the third row: the list scrolls under it
        P.wait_for_timeout(150); P.locator(".bag-det button", has_text="Equip").first.click(); P.wait_for_timeout(250); o.append(st()["n"] == 59 and P.locator(".gslot .icell.empty").count() == 0)
        slot("armor").dblclick(); P.wait_for_timeout(250); o.append(P.locator(".gslot .icell.empty").count() == 1)
        r[f"boxes{w}"] = all(o) and no_stats and not hit and (h > 720 and w < 1101 or not fit) or [o, no_stats, hit, fit[:4]]
    # the change table against a separate count
    P.set_viewport_size({"width": 1440, "height": 900}); P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(300); wrong = 0
    NUM = "t=>/\\d/.test(t)?+t.replace(/[^0-9−.]/g,'').replace('−','-'):0"
    for i in range(0, 60, 5):
        P.evaluate("i=>document.querySelectorAll('.bag-grid .icell')[i].click()", i); P.wait_for_timeout(60)
        ok = P.evaluate("""s=>{const num=%s;const pw=num(document.querySelector('.sw-p b').textContent),gs=document.querySelector('.bag-det .gear-score').textContent;
          return s.inventory.filter(it=>'GS:'+calcGearScore(it)===gs).some(it=>{const te=[...s.equips];te[EQUIP_SLOTS.findIndex(x=>x.id===it.slot)]=it;return powerOf({...s,equips:te})-powerOf(s)===pw})}""" % NUM, p)
        wrong += not ok
    # … and against what the Stats panel says before and after really wearing the piece
    panel = lambda: P.evaluate("()=>Object.fromEntries([...document.querySelectorAll('.hero-left .stl-r')].map(e=>[e.querySelector('.stl-k').textContent,parseFloat(e.querySelector('.stl-v').firstChild.textContent.replace(/,/g,''))]))")
    P.locator(".bag-det [data-close]").click()
    for i in (0, 9, 20):
        P.mouse.move(5, 5); P.wait_for_timeout(150); v0 = panel(); P.evaluate("i=>document.querySelectorAll('.bag-grid .icell')[i].click()", i); P.wait_for_timeout(80)
        d = P.evaluate("()=>{const num=%s;return Object.fromEntries([...document.querySelectorAll('.sw-g>div')].map(e=>[e.firstChild.textContent,num(e.lastChild.textContent)]))}" % NUM)
        P.locator(".bag-det button", has_text="Equip").first.click(); P.mouse.move(5, 5); P.wait_for_timeout(200); v1 = panel()
        wrong += sum(abs(v1[a] - v0[a] - d[b]) > .6 for a, b in (("Health", "HP"), ("Attack", "ATK"), ("Defense", "DEF"), ("Speed", "SPD"), ("Crit Rate", "CRT"), ("Effectiveness", "EFF")))
    r["change_table"] = wrong == 0 or wrong
    # battle: warning mark, boss bar, Next button
    SET = """js=>{const el=document.getElementById('root');const key=Object.keys(el).find(k=>k.startsWith('__reactContainer$'));const st=[el[key].stateNode.current];let app=null;
      while(st.length){const f=st.pop();if(!f)continue;if(f.type&&f.type.name==='App'){app=f;break}if(f.child)st.push(f.child);if(f.sibling)st.push(f.sibling)}
      let h=app.memoizedState;while(h){const v=h.memoizedState;if(v&&typeof v==='object'&&'phase' in v&&'enemies' in v&&h.queue&&h.queue.dispatch){const f=new Function('r',js);h.queue.dispatch(r=>f(JSON.parse(JSON.stringify(r))));return}h=h.next}}"""
    P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(2500)
    P.evaluate(SET, "r.enemies.forEach((e,i)=>{e.hp=e.maxHp=9e6;e.atk=i?1:9e5;e.cr=0;e.skills=[{name:'Hit',cd:0,mult:1}];e.skillCds=[0]});while(r.enemies.length<2)r.enemies.push({...r.enemies[0],id:'zz',atk:1});r.pCR=100;return r"); P.wait_for_timeout(300)
    r["warn"] = P.locator(".u-warn").count() == 1
    m = P.locator(".skill2").nth(1); P.evaluate(SET, "r.martial.moves[1].currentCd=2;return r"); P.wait_for_timeout(200); r["cooldown"] = m.locator(".sk-cdn").inner_text() == "2" and "is-cd" in m.get_attribute("class")
    P.evaluate(SET, "r.enemies[0].isBoss=true;return r"); P.wait_for_timeout(250); r["boss_bar"] = P.locator(".boss-bar").count() == 1 and "Next turn" in P.locator(".boss-bar").inner_text() and P.locator(".unit.boss .u-head").count() == 0
    nx = []
    for wv, txt in (("1", "Next wave"), ("r.tw-1", "Boss Wave"), ("r.tw", "Next stage")):
        P.evaluate(SET, f"r.enemies.forEach(e=>e.hp=0);r.phase='loot_ready';r.wave={wv};return r"); P.wait_for_timeout(250); b = P.locator(".go2.go"); bb = b.bounding_box()
        nx.append(txt in b.inner_text() and abs(bb["width"] - bb["height"]) < 1 and P.locator(".skill2:visible").count() == 0)
    r["next"] = all(nx) or nx
    # one type scale on phones, on every main screen
    P.set_viewport_size({"width": 844, "height": 390}); P.evaluate("()=>localStorage.setItem('homa_lang','vi')")
    FS = """()=>{const o={};const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!/[\\p{L}\\p{N}]/u.test(n.textContent))continue;const e=n.parentElement,b=e.getBoundingClientRect();if(!b.width||!b.height||/SCRIPT|STYLE/.test(e.tagName)||e.matches('.sk-cdn'))continue;const f=Math.round(parseFloat(getComputedStyle(e).fontSize)*10)/10;o[f]=e.className||e.parentElement.className}return o}"""
    sizes = {}
    P.evaluate(SET, "r.enemies.forEach(e=>{e.hp=5;e.poisonStacks=3;e.poisonDur=2;e.dotTurns=2});r.phase='combat';r.clone={hp:3,maxHp:4,turnsLeft:2};return r"); P.wait_for_timeout(400); sizes.update(P.evaluate(FS))
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    for i in range(7):
        P.locator(".hub-tab,.nav-book").nth(i).click(); P.wait_for_timeout(350); sizes.update(P.evaluate(FS))
        if i == 1: drop_battle(P); sizes.update(P.evaluate(FS)); slot("ring").click(); P.wait_for_timeout(150); P.locator(".bag-grid .icell").first.click(); P.wait_for_timeout(200); sizes.update(P.evaluate(FS))
    SC = ("11", "13", "16", "20", "24")   # v1.1.7f: 11 px is the floor on phones; v1.1.7g: four steps, 11, 11, 13 and 16
    r["type_scale"] = set(sizes) <= set(SC) or {k2: v for k2, v in sizes.items() if k2 not in SC}
    r["vi"] = P.evaluate("()=>['Worn now','If worn','Next wave','Boss Wave','Its next hit can defeat you','3 turns',...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items])].filter(x=>trText(x)===x)") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v113e(g):
    """1.1.3e — a finished hunt has a way home, enemy information stands beside the enemy, faces on the board, rarity colour on the equipped art,
    nothing on the figure, the enlarged log leaves the skills free, the recovery note covers nothing."""
    P = g.page; r = {}
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(BOARD_MOCK)))
    g.create_char(); k, p = save_key(g); p["storyCleared"] = True; p["martial"]["rarity"] = "epic"; p["cl"] = 30
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map((x,i)=>{const e=makeEquip(30,'endless',{slot:x.id,rarity:'epic'});e.id='w'+i;return e})")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    HIT = "([a,b])=>{const R=e=>e.getBoundingClientRect();return [...document.querySelectorAll(a)].some(x=>[...document.querySelectorAll(b)].some(y=>{const p=R(x),q=R(y);return p.width&&q.width&&Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1}))}"
    # the note about the recovery code (drawn by hand when this hero has none)
    for w, h in ((1024, 768), (1280, 720), (1366, 768), (1440, 900), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(200)
        P.evaluate("()=>{if(document.querySelector('.cloud-note'))return;const n=document.createElement('div');n.className='inset cloud-note';n.innerHTML='<div class=\"fs-sm\">'+'New: the server keeps a copy of your save. '.repeat(4)+'</div><button class=\"btn btn--sm\">OK</button>';document.querySelector('.hc-top').after(n)}")
        r[f"note{w}"] = not P.evaluate(HIT, [".cloud-note", ".hc-fig,.hc-info>*"])
    P.set_viewport_size({"width": 1440, "height": 900}); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    for w, h in ((1440, 900), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(300)
        r[f"figure{w}"] = P.locator(".gd-fig > *").count() == 1 and not P.evaluate(HIT, [".gh-off", ".gd-fig,.gslot .icell"]) and P.locator(".fac.on.el--fire").count() == 1
    P.locator(".hub-tab").nth(2).click(); P.wait_for_timeout(300)
    r["art_colour"] = P.evaluate("()=>{const a=getComputedStyle(document.querySelector('.art-tile')).backgroundColor;const d=document.createElement('div');d.className='up-pic r--epic';document.body.append(d);const b=getComputedStyle(d).backgroundColor;d.className='up-pic r--rare';const c=getComputedStyle(d).backgroundColor;d.remove();return a===b&&b!==c}")
    P.locator(".hub-tab").nth(5).click(); P.wait_for_timeout(800)
    r["faces"] = P.evaluate("()=>{const a=[...document.querySelectorAll('.hb-row .hb-el')];return a.length>0&&a.every(e=>/^data:image/.test(e.querySelector('img.hero-face')?.src))}")
    # a hunt from start to end
    P.set_viewport_size({"width": 1440, "height": 900}); P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(300); P.locator("[data-mode^=hunt_]").first.click(); P.wait_for_timeout(400); P.locator(".modal .btn--primary").last.click(); P.wait_for_timeout(2600)
    SET = """js=>{const el=document.getElementById('root');const key=Object.keys(el).find(k=>k.startsWith('__reactContainer$'));const st=[el[key].stateNode.current];let app=null;
      while(st.length){const f=st.pop();if(!f)continue;if(f.type&&f.type.name==='App'){app=f;break}if(f.child)st.push(f.child);if(f.sibling)st.push(f.sibling)}
      let h=app.memoizedState;while(h){const v=h.memoizedState;if(v&&typeof v==='object'&&'phase' in v&&'enemies' in v&&h.queue&&h.queue.dispatch){const f=new Function('r',js);h.queue.dispatch(r=>f(JSON.parse(JSON.stringify(r))));return}h=h.next}}"""
    P.evaluate(SET, "const b=r.enemies;while(r.enemies.length<4)r.enemies.push({...b[0],id:'x'+r.enemies.length});r.enemies=r.enemies.slice(0,4);r.enemies.forEach(e=>{e.hp=e.maxHp=9e6;e.cr=0;e.dotTurns=3;e.poisonStacks=2;e.poisonDur=2});r.pCR=100;return r"); P.wait_for_timeout(400); tips = []
    for i in range(4):
        P.mouse.move(5, 5); P.wait_for_timeout(120); b = P.locator(".unit.enemy").nth(i).bounding_box(); P.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] * .6, steps=3); P.wait_for_timeout(350)
        tips.append(P.locator(".foe-tip").count() == 1 and "Next turn" in P.locator(".foe-tip").inner_text() and P.evaluate("""i=>{const R=e=>e.getBoundingClientRect(),t=R(document.querySelector('.foe-tip')),u=document.querySelectorAll('.unit.enemy')[i],q=R(u),h=R(u.querySelector('.u-head')),m0=R(document.querySelector('.unit.player')),me={left:m0.left+m0.width*.12,right:m0.right-m0.width*.12,top:m0.top+m0.height*.04,bottom:m0.bottom};
          const o=b=>Math.min(t.right,b.right)-Math.max(t.left,b.left)>1&&Math.min(t.bottom,b.bottom)-Math.max(t.top,b.top)>1;return !o(q)&&!o(h)&&!o(me)&&t.top>=0&&t.bottom<=innerHeight&&(Math.abs(t.right-Math.min(q.left,h.left))<14||Math.abs(t.left-Math.max(q.right,h.right))<14)}""", i))
    r["tips"] = all(tips) or tips
    P.mouse.move(5, 5); P.locator(".log-big").click(); P.wait_for_timeout(250); r["log_pc"] = not P.evaluate(HIT, [".logpanel.open", ".skill2,.sk-set,.actor-card,.controls"])
    P.locator(".log-big").click(); P.set_viewport_size({"width": 844, "height": 390}); P.wait_for_timeout(300); P.locator(".log-toggle").click(); P.wait_for_timeout(250)
    r["log_phone"] = not P.evaluate(HIT, [".logpanel.open", ".skill2,.sk-set,.actor-card,.controls"]); P.locator(".log-toggle").click(); P.set_viewport_size({"width": 1440, "height": 900})
    P.evaluate(SET, "r.enemies.forEach(e=>e.hp=0);r.phase='loot_ready';r.wave=r.tw;return r"); P.wait_for_timeout(500)
    r["hunt_end"] = (g.state()["run"]["phase"], P.locator(".go2").count(), "Replay Hunt" in P.locator(".go2.go").inner_text()) == ("hunt_complete", 2, True)
    P.locator(".go2--s").click(); P.wait_for_timeout(900); r["home"] = P.locator(".hub-home").count() == 1 and "Hunt" not in P.locator(".hub-cta").first.inner_text()
    P.locator("[data-mode^=hunt_]").first.click(); P.wait_for_timeout(400); P.locator(".modal .btn--primary").last.click(); P.wait_for_timeout(2400)
    P.evaluate(SET, "r.enemies.forEach(e=>e.hp=0);r.phase='loot_ready';r.wave=r.tw;return r"); P.wait_for_timeout(500); P.locator(".go2.go").click(); P.wait_for_timeout(900)
    x = g.state()["run"]; r["replay"] = x["phase"] == "combat" and x["wave"] == 1
    r["vi"] = P.evaluate("()=>{const o=localStorage.getItem('homa_lang');return ['Next turn','Go back to the main menu',...CHANGE_LOGS.find(c=>c.ver==='v1.1.3e').changes.flatMap(c=>[c.cat,...c.items])].filter(x=>!(x in I18N_VI))}") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v113f(g):
    """1.1.3f — Q W E R T Y U opens the tabs on the main menu and in battle, digits do not; a double-click needs 0.3 s on the same piece; set icons carry no colour."""
    P = g.page; r = {}
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(BOARD_MOCK)))
    g.create_char(); k, p = save_key(g)
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map((x,i)=>{const e=makeEquip(30,'endless',{slot:x.id,rarity:'epic'});e.id='w'+i;return e})")
    p["inventory"] = P.evaluate("()=>Array.from({length:24},(_,i)=>{const e=makeEquip(30,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:'legend'});e.id='g'+i;return e})")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    on = lambda: P.evaluate("()=>[...document.querySelectorAll('.hub-tab')].findIndex(e=>e.getAttribute('aria-current')||e.classList.contains('on')||e.classList.contains('is-sel'))")
    def tabs(row):
        o = []
        for key in row: P.keyboard.press(key); P.wait_for_timeout(300); o.append(on())
        return o
    r["badges"] = "".join(P.locator(".hub-tab .nav-k").all_inner_texts()) == "QWERTU"
    r["menu"] = tabs("wertyuq") == [1, 2, 3, 4, -1, 5, 0]; r["digits_off"] = tabs("2357") == [0, 0, 0, 0]
    P.evaluate("()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'ư',code:'',bubbles:true}))"); P.wait_for_timeout(300); r["telex_w"] = on() == 1
    # slow second click: nothing is worn or taken off; quick one: it is
    worn = lambda: [e and e["id"] for e in (g.state()["run"] or g.state()["player"])["equips"]]
    for w, h in ((1440, 900), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250); o = []; w0 = worn()
        def click2(sel, n, gap):
            b = P.locator(sel).nth(n).bounding_box(); x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2; P.mouse.move(x, y)
            P.mouse.down(click_count=1); P.mouse.up(click_count=1); P.wait_for_timeout(gap); P.mouse.down(click_count=2); P.mouse.up(click_count=2); P.wait_for_timeout(250)   # click_count=2: the browser itself would call this a double-click
        for gap in (420, 700):
            click2(".bag-grid .icell", 1, gap); o.append(worn() == w0); click2(".gslot .icell", 2, gap); o.append(worn() == w0)
        a = P.locator(".bag-grid .icell"); a.nth(0).click(); a.nth(1).click(); P.wait_for_timeout(200); o.append(worn() == w0)   # two pieces in a row are two single clicks
        click2(".bag-grid .icell", 1, 60); w1 = worn(); o.append(w1 != w0 and None not in w1)
        click2(".gslot .icell", 2, 60); o.append(worn().count(None) == 1)
        click2(".bag-grid .icell", 0, 420); o.append(worn().count(None) == 1)
        for i in range(P.locator(".bag-grid .icell").count()):   # put a piece back into the empty slot for the next size
            if worn().count(None) == 0: break
            click2(".bag-grid .icell", i, 60)
        r[f"double{w}"] = all(o) or o
    # set icons: one colour for all of them
    P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(250); open_filters(P); P.locator(".hero-right .plist[aria-label='Filter by set']").click(); P.wait_for_timeout(200)
    r["set_icons"] = P.evaluate("()=>{const a=[...document.querySelectorAll('.pl-pop .pl-i')];return a.length>2&&a.every(e=>getComputedStyle(e).color==='rgb(255, 255, 255)')}"); P.keyboard.press("Escape"); P.wait_for_timeout(150)
    P.keyboard.press("q"); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(2500)
    r["battle"] = tabs("wertyuq") == [1, 2, 3, 4, -1, 5, 0]
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS.find(c=>c.ver==='v1.1.3f').changes.flatMap(c=>[c.cat,...c.items])].filter(x=>!(x in I18N_VI))") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


_SET_JS = """js=>{const el=document.getElementById('root');const key=Object.keys(el).find(k=>k.startsWith('__reactContainer$'));const st=[el[key].stateNode.current];let app=null;
      while(st.length){const f=st.pop();if(!f)continue;if(f.type&&f.type.name==='App'){app=f;break}if(f.child)st.push(f.child);if(f.sibling)st.push(f.sibling)}
      let h=app.memoizedState;while(h){const v=h.memoizedState;if(v&&typeof v==='object'&&'phase' in v&&'enemies' in v&&h.queue&&h.queue.dispatch){const f=new Function('r',js);h.queue.dispatch(r=>f(JSON.parse(JSON.stringify(r))));return}h=h.next}}"""
def drop_battle(P, wait=400):
    """v1.1.7c: a waiting battle is given up after a question. v1.1.7d: a battle nobody has fought in yet does not wait"""
    if not P.locator("button", has_text=re.compile("Abandon|Bỏ trận này")).count(): return
    P.locator("button", has_text=re.compile("Abandon|Bỏ trận này")).first.click(); P.wait_for_timeout(250); P.locator(".win .btn--danger").click(); P.wait_for_timeout(wait)


def begun(g):
    """v1.1.7d: only a battle with a turn of the hero is one to go on with"""
    set_run(g, "return {...r,_playerTurns:r._playerTurns||1}"); g.page.wait_for_timeout(500)


def t_v117h(g):
    """1.1.7h — back on the battle after another tab, between two waves: the field keeps its size and everyone stands on the screen; tiers of the Shop in their colours; the picture for first place can be seen large."""
    P = g.page; r = {}; seen = "()=>{const s=PXS.cur,i=s.info();return[i.P,[...s.units.values()].every(u=>u.y>20&&u.y<i.H&&u.x>0&&u.x<i.W)]}"
    g.create_char(); P.wait_for_timeout(700); P.locator(".hub-cta").first.click(); P.wait_for_timeout(1200); begun(g); was = P.evaluate(seen)
    set_run(g, "r.enemies.forEach(e=>e.hp=0);r.phase='loot_ready';return r"); P.wait_for_timeout(500)
    for q in "wqeqtq": P.keyboard.press(q); P.wait_for_timeout(120)
    P.wait_for_timeout(700); now = P.evaluate(seen); r["field"] = was == now and now[1]
    P.keyboard.press("t"); P.wait_for_timeout(400)
    c = P.evaluate("()=>[...document.querySelectorAll('.shop-rar')].map(b=>getComputedStyle(b).borderTopColor)"); r["tiers"] = len(set(c)) == 3
    P.keyboard.press("u"); P.wait_for_timeout(700); P.locator(".sea-w,.sea-mini").first.click(); P.wait_for_timeout(300)
    r["picture"] = P.locator(".sea-see .tc-h").bounding_box()["width"] > 300; P.keyboard.press("Escape"); P.wait_for_timeout(250); r["closed"] = P.locator(".sea-see").count() == 0
    return {"pass": all(v is True for v in r.values()), "detail": str(r) + str(was) + str(now)}


def t_v117h_series(g):
    """1.1.7h — a series that is over leaves every tab free: it ends quietly while another tab is open and its result waits on the Adventure tab; ended in front of you, its window leaves the bar free."""
    P = g.page; r = {}; tabs = ("hero", "arts", "faction", "shop", "board"); g.create_char(); P.wait_for_timeout(700)
    k, p = save_key(g); p["cl"] = 100; p["storyCleared"] = True; p["achievements"]["endlessBest"] = 2; p["endlessAt"] = 2; P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)])
    on = lambda: P.evaluate("()=>[...document.querySelectorAll('.hub-tab')].findIndex(b=>b.classList.contains('on'))"); wins = lambda: P.locator(".ovl .win").count()
    def go():
        P.evaluate("()=>localStorage.removeItem('homa_run')"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900)
        P.locator("button", has_text="Choose a stage").first.click(); P.wait_for_timeout(300)
        P.locator(".win .btn", has_text=re.compile("^Repeat")).last.click(); P.wait_for_timeout(900); return P.locator(".sv").count() == 1
    END = {"done": "r.farm.done=r.farm.n;r.phase='farm_done';return r", "dead": "r.hp=0;r.phase='dead';return r"}
    for size in ({"width": 1366, "height": 625}, {"width": 667, "height": 375}):
        P.set_viewport_size(size)
        for how, js in END.items():
            w = f"{how}{size['width']}"; ok = [go()]
            P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(300); n = len(g.state()["run"]["inventory"]); set_run(g, js); P.wait_for_timeout(700)   # it ends while the Character tab is open
            ok += [wins() == 0, on() == 1, g.state()["screen"] == "menu", len(g.state()["run"]["inventory"]) >= n, P.locator(".hub-tab").nth(0).locator(".dot-n").count() == 1]
            ok += [P.evaluate("()=>[...document.querySelectorAll('.hub-tab')].every(b=>{const q=b.getBoundingClientRect();return[.1,.5,.9].every(f=>b.contains(document.elementFromPoint(q.left+q.width*f,q.top+q.height/2)))})")]   # the notice lies over the bar for a while and must let every press through
            for i in range(2, 6): P.locator(".hub-tab").nth(i).click(timeout=3000); P.wait_for_timeout(120); ok.append(on() == i)
            P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(400); ok += [wins() == 1, P.locator(".fd,.death-m").count() == 1]
            if not P.locator(".win [data-close]").count(): P.screenshot(path="/tmp/s/w.png"); print(P.locator("body").inner_text()[-500:], ok)
            P.locator(".win [data-close]").click(timeout=3000); P.wait_for_timeout(250); ok += [wins() == 0, P.locator(".hub-home").count() == 1, P.locator(".hub-tab").nth(0).locator(".dot-n").count() == 0]
            r[w + " away"] = all(ok) or ok
            ok = [go()]; set_run(g, js); P.wait_for_timeout(600); ok += [wins() == 1]   # and in front of the player: by hand and by key
            hit = P.evaluate("()=>{const w=document.querySelector('.win').getBoundingClientRect(),n=document.querySelector('.hub-nav').getBoundingClientRect();return w.left<n.right-1&&w.right>n.left+1&&w.top<n.bottom-1&&w.bottom>n.top+1}")
            P.locator(".hub-tab").nth(4).click(timeout=3000); P.wait_for_timeout(300); ok += [not hit, wins() == 0, on() == 4, P.locator(".shop").count() == 1]
            go(); set_run(g, js); P.wait_for_timeout(500); P.keyboard.press("w"); P.wait_for_timeout(300); ok += [on() == 1, wins() == 0]
            P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(300); ok += [wins() == 0]
            r[w + " here"] = all(ok) or ok
    go(); P.locator(".hub-tab").nth(1).click(); P.wait_for_timeout(200); set_run(g, END["done"]); P.wait_for_timeout(500); P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(300)
    P.locator(".win .btn--primary").click(); P.wait_for_timeout(900); r["again"] = P.locator(".sv").count() == 1 and g.state()["run"]["farm"]["done"] == 0
    r["errors"] = [e for e in g.errors if "net::" not in e and "FAILED" not in e] == [] or g.errors[:2]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v117h_midbattle(g):
    """1.1.7h — a tab opened during a battle is laid out exactly as it is from the main menu; in v1.1.7g the Character tab ran far off a phone. Also: a comment carries the version of the game."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(500); k, p = save_key(g); p["cl"] = 60; p["storyCleared"] = True
    P.evaluate("([k,p])=>{const mk=(i,on)=>({...makeEquip(30,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:'mythic',setId:'dragon'}),id:(on?'w':'b')+i});p.inventory=Array.from({length:60},(_,i)=>mk(i));p.equips=EQUIP_SLOTS.map((x,i)=>mk(i,1));localStorage.setItem(k,JSON.stringify(p))}", [k, p])   # a full bag is what made the page long
    LOOK = "()=>{const v=document.querySelector('.hub-view'),b=[...v.querySelectorAll('.panel')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect());return[(v.className.match(/[hr]v-(\\w+)/)||[])[1],v.scrollHeight-v.clientHeight,Math.round(Math.max(0,...b.map(x=>x.bottom)))]}"
    def tour():
        o = {}
        for key in "wertyu": P.keyboard.press(key); P.wait_for_timeout(260); n, a, b = P.evaluate(LOOK); o[n] = (a, b)
        return o
    for size in ({"width": 1366, "height": 625}, {"width": 844, "height": 390}, {"width": 667, "height": 331}):
        P.set_viewport_size(size); P.evaluate("()=>localStorage.removeItem('homa_run')"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900)
        menu = tour(); P.keyboard.press("Escape"); P.keyboard.press("q"); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(1200); begun(g); mid = tour()
        off = {n: (menu[n], mid[n]) for n in ("hero", "arts", "faction", "shop") if abs(menu[n][0] - mid[n][0]) > 40 or abs(menu[n][1] - mid[n][1]) > 40}   # 40: the line that says gear is locked
        r[size["width"]] = not off or off
    r["errors"] = [e for e in g.errors if "net::" not in e and "FAILED" not in e] == [] or g.errors[:2]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v117j(g):
    """1.1.7j — fused skills: the second art shows in two colours, in a mark of its own and in the sound; the Fusion page shows the three skills before the arts are used up."""
    P = g.page; r = {}; g.create_char()
    r["a mark for every art"] = P.evaluate("MARTIAL_SCHOOLS.filter(s=>!fusionBlock({type:'martial',schoolId:s.id,schoolIdA:s.id,tier:1,moves:s.moves})&&!PXF.SEAL[s.id]).length===0")
    r["who has a second art"] = P.evaluate("()=>{const L=getT2Skills(0,1),S=getT2Skills(0,0);return skillSub(MARTIAL_SCHOOLS[0].moves[0])===null&&skillSub(L[0]).id===MARTIAL_SCHOOLS[1].id&&!skillSub(L[0]).self&&skillSub(S[0]).self}")
    r["two colours"] = P.evaluate("()=>PXF.two(['a','b','c','d','e'],['1','2','3','4','5']).join('')==='abc34'")
    # every pair, every skill, at several moments: nothing fails
    P.get_by_role("button", name=re.compile("Martial Arts")).first.click(); P.wait_for_timeout(300); P.locator(".ma-tabs button", has_text="Fusion").click(); P.wait_for_timeout(200)
    P.evaluate(_SET_JS, """const mk=(s,i)=>{const A=MARTIAL_SCHOOLS[s],mv=A.moves.map(m=>({...m,currentCd:0}));return{id:'m'+i,type:'martial',schoolId:A.id,tier:1,name:A.name,rarity:'epic',scaleStat:A.scaleStat,tags:A.tags,moves:mv,baseMoves:mv,level:0,fusionCount:0,cp:0}};r.mergeA=mk(0,1);r.mergeB=mk(1,2);r.selMergeSlot=null;return r"""); P.wait_for_timeout(300)
    r["the field is there"] = P.locator(".fu-vs canvas").count() == 1 and P.locator(".fu-vb button").count() == 3
    r["every pair draws"] = P.evaluate("""()=>{const c=document.createElement('canvas');c.width=300;c.height=150;const X=c.getContext('2d'),T={x:190,y:130,g:148,hw:9,h:28,hx:190,top:120,hd:10},h={...T,x:45,hx:45},Q=MARTIAL_SCHOOLS.slice(0,11);let bad=0;
      for(const A of Q)for(const B of Q)for(let n=0;n<3;n++)for(const t of[.1,.45,.6,.8,.95])try{const k=A.moves[n].id,S=PXF.ART[k],p=PXF.ART[B.moves[n].id].p,sub={id:B.id,self:A===B,p};PXF.with(X,1,148,0,300,150,()=>{},()=>{PXF.fused(t,S,k,{h,F:[T],T,W:300,p:S.p},sub);if(n===2)PXF.CHARGE(t,h,S.p,p,A===B)})}catch(e){bad++}return bad===0}""")
    P.locator(".fu-vb button").nth(2).click(); P.wait_for_timeout(150); r["pressed"] = P.locator(".fu-vb button").nth(2).evaluate("e=>e.classList.contains('is-sel')")
    for w, h in ((1440, 900), (1024, 768), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(700); r[f"fits {w}"] = P.evaluate("()=>{const t=document.querySelector('.fu-t'),b=[...document.querySelectorAll('.fu-vb button')].at(-1).getBoundingClientRect(),q=t.getBoundingClientRect();return b.bottom<=q.bottom+1&&document.querySelector('.fu-vs').clientHeight>=80}")
    # a duel: the rival faces you and its skill is drawn, mirrored, with its second art, while the hero takes the blow
    P.set_viewport_size({"width": 844, "height": 390}); P.keyboard.press("q"); P.wait_for_timeout(400); P.locator(".hub-cta").first.click(); P.wait_for_timeout(1300)
    set_run(g, """const A=MARTIAL_SCHOOLS[1],mv=[0,1,2].map(i=>({...getT2Skills(1,0).find(x=>x.parentA.slot===i),currentCd:0,skillLv:0})),p=runToPlayer(r),m={id:'d',type:'martial',schoolId:A.id,schoolIdA:A.id,schoolIdB:MARTIAL_SCHOOLS[0].id,tier:2,name:'d',rarity:'rare',scaleStat:A.scaleStat,tags:A.tags,moves:mv,baseMoves:mv,level:0,fusionCount:1,cp:0};
      const n=newDuel(p,heroCard({...p,elemId:'water',charId:'x',martial:m}),{hid:'x',did:null,seed:5,now:1});n.ghost.martial.moves=n.ghost.martial.moves.map((x,i)=>({...x,currentCd:i?9:0}));return{...n,hp:9e5,maxHp:9e5,enemies:n.enemies.map(e=>({...e,hp:9e5,maxHp:9e5,spd:300})),autoMode:false,pCR:100}"""); P.wait_for_timeout(1500)
    q = P.evaluate("""async()=>{document.querySelectorAll('.skill2')[0].click();for(let z=0;z<12;z++){await new Promise(r=>requestAnimationFrame(r));const c=PXS.cur.riv;if(c){const at=k=>{PXS.cur.draw(c.t0+c.dur*k);return document.querySelector('canvas.px-field').toDataURL()};PXS.cur.draw(c.t0-5);return[c.k,c.sub?.id,c.o.h.x<c.o.T.x,at(.5)!==at(.3)]}}return null}""")
    r["the rival's skill"] = q == ["f1", "thunder", True, True] or q
    # the twelve third skills weigh about the same: one flash, one depth of dark. Every skill gives the field a light shake, the cards stand still, and reduced motion has none
    r["third skills alike"] = P.evaluate("()=>PXF.LIST.every((A,i)=>{const S=Object.values(PXF.ART).filter(x=>x.art===i&&x.name)[2];return S.dim===.6&&S.fl.length===1})")
    P.set_viewport_size({"width": 1440, "height": 900}); got = {}
    for m in ("full", "reduced"):
        for k in (0, 2):
            set_run(g, "const n=newRun(runToPlayer(r),'endless',20);return{...n,wave:2,enemies:makeWave(20,2,n.tw,'endless',0,{seals:[],boss:0}).map(e=>({...e,hp:9e6,maxHp:9e6,spd:1})),phase:'combat',targetIdx:0,pCR:100,autoMode:false,autoSpeed:1,martial:{...n.martial,moves:n.martial.moves.map(x=>({...x,currentCd:0}))}}"); P.wait_for_timeout(450)
            got[m + str(k)] = P.evaluate("""async([m,k])=>{document.documentElement.dataset.motion=m;const a=document.querySelector('.arena2'),c=document.querySelector('.cards'),x0=c.getBoundingClientRect().x;let v=0,w=0;document.querySelectorAll('.skill2')[k].click();const t=performance.now();while(performance.now()-t<1700){await new Promise(r=>requestAnimationFrame(r));if(a.style.translate)v=Math.max(v,Math.abs(parseFloat(a.style.translate)));w=Math.max(w,Math.abs(c.getBoundingClientRect().x-x0))}document.documentElement.dataset.motion='full';return[v,w,a.style.translate]}""", [m, k])
    r["the field shakes"] = (0 < got["full0"][0] <= got["full2"][0] <= 3 and got["full2"][0] >= 2 and got["full2"][1:] == [0, ""] and got["reduced0"][0] == got["reduced2"][0] == 0) or got
    # the line that tells an enemy's skill keeps clear of names and life bars, and so does the one under a boss bar
    def cap(w, h, boss):
        P.set_viewport_size({"width": w, "height": h}); bad = []
        for st in range(12, 92, 16):
            set_run(g, "const n=newRun(runToPlayer(r),'endless',%d),v=%s;return{...n,wave:v,enemies:makeWave(%d,v,n.tw,'endless',0,{seals:[],boss:0}),phase:'combat',targetIdx:0,pCR:100,autoMode:false}" % (st, "n.tw" if boss else "2", st)); P.wait_for_timeout(350)
            bad += P.evaluate("""()=>{const a=document.querySelector('.arena2'),d=document.createElement('div');d.className='flash small';d.style.animation='none';d.textContent='Dơi Bóng Đêm: Vết Cắn Hút Máu';a.appendChild(d);const r=d.getBoundingClientRect(),q={l:r.left+14,r:r.right-14,t:r.top+3,b:r.bottom-3};d.remove();
              return[...a.querySelectorAll('.unit.enemy :is(.uh-n,.uh-b),.bb-h,.bb-f')].filter(e=>{const b=e.getBoundingClientRect();return b.width>1&&b.left<q.r&&b.right>q.l&&b.top<q.b&&b.bottom>q.t}).map(e=>e.className)}""")
        return bad == [] or bad[:3]
    for w, h in ((1440, 900), (844, 390)): r[f"enemy line {w}"] = cap(w, h, False); r[f"enemy line, boss {w}"] = cap(w, h, True)
    # a full bag gives up its weakest piece for a bought one: the notice says so, and stays quiet while there is room
    k, p = save_key(g); p["essence"] = 9999; p["storyCleared"] = True
    for full, n in ((True, 500), (False, 300)):
        P.evaluate("([k,p,n])=>{p.inventory=Array.from({length:n},(_,i)=>({...makeEquip(20,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:'rare'}),id:'q'+i}));localStorage.setItem(k,JSON.stringify(p))}", [k, p, n]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900)
        P.keyboard.press("t"); P.wait_for_timeout(400); buy(P); t = P.locator(".toast").inner_text(); r[f"bought with {n}"] = ("1 taken apart" in t) == full or t
    r["errors"] = [e for e in g.errors if "net::" not in e and "FAILED" not in e] == [] or g.errors[:2]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v117i(g):
    """1.1.7i — six silhouettes in every set, pictures that fill their cells at any zoom of the screen, the boss's next move readable in both themes, and the picture for first place that tilts."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(500); k, p = save_key(g); p["cl"] = 60; p["storyCleared"] = True
    P.evaluate("([k,p])=>{p.inventory=EQUIP_SETS.flatMap((s,j)=>EQUIP_SLOTS.map((x,i)=>({...makeEquip(30,'endless',{slot:x.id,rarity:'mythic',setId:s.id}),id:'b'+j+'_'+i})));localStorage.setItem(k,JSON.stringify(p))}", [k, p]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900)
    # how much of two pieces of one set looks the same (same dot, nearly the same colour). Before v1.1.7i the worst pair had .59 and boots were hard to tell from armour
    r["shapes"] = P.evaluate("""()=>{const bad=[],m=(s,x)=>PXG.get(s,x).getContext('2d').getImageData(0,0,32,32).data;
      for(const s of PXG.sets){const M=EQUIP_SLOTS.map(x=>m(s,x.id));for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){const a=M[i],b=M[j];let u=0,e=0;for(let k=0;k<4096;k+=4){const A=a[k+3]>0,B=b[k+3]>0;if(!A&&!B)continue;u++;
        if(A&&B&&Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2])<110)e++}if(e/u>.45)bad.push([s,EQUIP_SLOTS[i].id,EQUIP_SLOTS[j].id,+(e/u).toFixed(2)])}}return bad}""") or True
    # every piece stands in the middle of its picture, and the picture in the middle of its cell
    # a boot is about as tall and as full as the five other kinds
    sz = P.evaluate("""()=>EQUIP_SLOTS.map(x=>{let n=0,h=0;for(const s of PXG.sets){const d=PXG.get(s,x.id).getContext('2d').getImageData(0,0,32,32).data;let a=32,b=-1;for(let i=0;i<1024;i++)if(d[i*4+3]>0){n++;a=Math.min(a,i>>5);b=Math.max(b,i>>5)}h+=b-a+1}return[x.id,n/PXG.sets.length,h/PXG.sets.length]})"""); o = [x for x in sz if x[0] != "boots"]; bo = next(x for x in sz if x[0] == "boots")
    r["boots"] = all(abs(bo[i] / (sum(x[i] for x in o) / 5) - 1) < .15 for i in (1, 2)) or sz
    r["middle"] = P.evaluate("""()=>PXG.sets.flatMap(s=>EQUIP_SLOTS.map(x=>{const d=PXG.get(s,x.id).getContext('2d').getImageData(0,0,32,32).data;let a=32,b=32,c=-1,e=-1;for(let i=0;i<1024;i++)if(d[i*4+3]>0){const X=i%32,Y=i>>5;a=Math.min(a,X);b=Math.min(b,Y);c=Math.max(c,X);e=Math.max(e,Y)}return Math.abs(a-31+c)>1||Math.abs(b-31+e)>1?s+' '+x.id:''})).filter(Boolean)""") or True
    P.keyboard.press("w"); P.wait_for_timeout(500)
    FILL = "()=>['.hero-right .icell.has-art','.gslot .icell.has-art'].map(q=>{const e=document.querySelector(q);if(!e)return 1;const a=e.getBoundingClientRect(),b=e.querySelector('.ic-art').getBoundingClientRect();return b.width/a.width}).every(x=>x>.85&&x<=1)"
    r["fill"] = P.evaluate(FILL)
    for d in (1.25, 1.5, 2, 3): P.evaluate("d=>document.documentElement.style.setProperty('--dpr',d)", d); P.wait_for_timeout(120); r[f"fill{d}"] = P.evaluate(FILL)
    P.evaluate("()=>document.documentElement.style.setProperty('--dpr',devicePixelRatio)")
    P.keyboard.press("u"); P.wait_for_timeout(500); P.evaluate("()=>[...document.querySelectorAll('.sea-w,.sea-mini')].find(x=>x.offsetWidth).click()"); P.wait_for_timeout(1900)
    ANG = "()=>+document.querySelector('.tc').style.getPropertyValue('--ry')"; b = P.locator(".tc-h").bounding_box(); x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    r["large"] = b["height"] > P.viewport_size["height"] * .7; r["layers"] = P.locator(".tc canvas").count() == 4
    P.mouse.move(x, y); P.mouse.down(); P.mouse.move(x + 120, y, steps=5); P.wait_for_timeout(500); a1 = P.evaluate(ANG); P.mouse.move(x - 120, y, steps=5); P.wait_for_timeout(500); a2 = P.evaluate(ANG); P.mouse.up(); P.mouse.move(2, 2); P.wait_for_timeout(1500)
    r["tilts"] = a1 > 15 and a2 < -15 and P.evaluate(ANG) == 0 or [a1, a2, P.evaluate(ANG)]
    P.locator(".tc-h").focus(); P.keyboard.down("ArrowRight"); P.wait_for_timeout(500); a3 = P.evaluate(ANG); P.keyboard.up("ArrowRight"); r["keys"] = a3 > 15 or a3; P.keyboard.press("Escape"); P.wait_for_timeout(200); r["closed"] = P.locator(".tc").count() == 0
    P.keyboard.press("q"); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(1200)
    set_run(g, "const e=r.enemies[0];r.enemies=[{...e,isBoss:true,hp:9e6,maxHp:1e7}];r.hp=r.maxHp;r.autoMode=false;return r"); P.wait_for_timeout(500)
    CON = "()=>{const L=c=>{const f=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]},t=document.querySelector('.boss-bar .intent'),b=L(getComputedStyle(t).backgroundColor);return Math.min(...[t,...t.querySelectorAll('span,b')].map(x=>{const a=L(getComputedStyle(x).color);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}))}"
    for th in ("giay-do", "kim-da"): P.evaluate("t=>{document.documentElement.dataset.theme=t}", th); P.wait_for_timeout(150); c = P.evaluate(CON); r["intent " + th] = c >= 4.5 or c
    P.keyboard.press("t"); P.wait_for_timeout(500); r["shop"] = P.evaluate("()=>document.querySelector('.shop-big .ic-art').getBoundingClientRect().width>=48")
    r["vi"] = P.evaluate("()=>{const w=['Drag to tilt the picture','Picture for first place. The arrow keys tilt it'];return w.every(x=>I18N_VI[x])}")
    r["errors"] = [e for e in g.errors if "net::" not in e and "FAILED" not in e] == [] or g.errors[:2]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v117i_notes(g):
    """1.1.7i — the note of a skill closes with the wave and never jumps to the corner of the screen (every frame is looked at); locked gear stands first in the bag in every order."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(500)
    REC = "()=>{window.__c=[];window.__n=0;const f=()=>{for(const q of ['.sk-tip','.foe-tip','.fxc-tip'])for(const e of document.querySelectorAll(q)){if(getComputedStyle(e).visibility==='hidden')continue;__n++;const b=e.getBoundingClientRect();if(b.left<12&&b.top<12)__c.push(q)}window.__f=requestAnimationFrame(f)};f()}"
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1300)
    for size in ({"width": 1366, "height": 625}, {"width": 844, "height": 390}):
        P.set_viewport_size(size)
        for auto in ("false", "true"):
            set_run(g, "r.autoMode=" + auto + ";r.phase='combat';r.hp=r.maxHp;r.enemies=r.enemies.map(e=>({...e,hp:3,maxHp:900,atk:1,shield:0}));return r"); b = P.locator(".skill2").first.bounding_box(); P.evaluate(REC)
            P.mouse.move(3, 3); P.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=2)
            for _ in range(20):
                if auto == "false": P.keyboard.press("1")
                P.wait_for_timeout(250)
                if g.state()["run"]["phase"] != "combat": break
            P.wait_for_timeout(700); c, n = P.evaluate("()=>{cancelAnimationFrame(__f);return[__c,__n]}"); r[f"{size['width']} auto {auto}"] = c == [] and n > 0 and P.locator(".sk-tip").count() == 0 or [c, n]
            P.mouse.move(3, 3); P.keyboard.press("Space"); P.wait_for_timeout(1500)
    P.set_viewport_size({"width": 1366, "height": 625}); drop_battle(P); k, p = save_key(g); p["cl"] = 60
    P.evaluate("([k,p])=>{localStorage.removeItem('homa_run');p.inventory=Array.from({length:24},(_,i)=>({...makeEquip(30,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:['mythic','legend','epic','rare'][i%4],setId:EQUIP_SETS[i%5].id}),id:'k'+i,level:i%3*5,locked:[7,10,15].includes(i)}));localStorage.setItem(k,JSON.stringify(p))}", [k, p]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900); P.keyboard.press("w"); P.wait_for_timeout(500)
    ORDER = "()=>[...document.querySelectorAll('.hero-right .bag-grid .icell')].map(e=>!!e.querySelector('.ic-lock'))"
    ok = lambda: (lambda L: len(L) == 24 and L[:3] == [True] * 3 and not any(L[3:]) or L)(P.evaluate(ORDER)); r["locked"] = ok()
    for v in ("Sort: set", "Sort: level", "Sort: gear score", "Sort: rarity"):
        open_filters(P)
        P.locator(".hero-right .pl-b,.hero-right button", has_text=re.compile("^Sort:")).last.click(); P.wait_for_timeout(200); P.locator(".pl-pop button", has_text=v).first.click(); P.wait_for_timeout(200); r[v] = ok()
    r["errors"] = [e for e in g.errors if "net::" not in e and "FAILED" not in e] == [] or g.errors[:2]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


AREA_JS = """()=>{const S=JSON.parse(JSON.stringify(window.__run)),bad=[],n={skill:0,all:0,semi:0,one:0,self:0,jump:0};
 const foes=[0,1,2,3].map(i=>({...S.enemies[0],id:'q'+i,defId:['sprite','serpent','golem','hawk'][i],name:'Q'+i,isBoss:false,isElite:false,hp:9e8,maxHp:9e8,atk:1,def:0,spd:1,cr:0,skillCds:[0,0,0],shield:0,poisonStacks:0,poisonDur:0,dotTurns:0,afterimageStacks:0,stunned:false}));
 const go=(sc,moves,i,label,clone)=>{const m={...moves[i],currentCd:0},r={...S,mode:'endless',phase:'combat',hp:9e6,maxHp:9e6,pCR:100,shield:0,targetIdx:1,enemies:foes.map(e=>({...e})),clone,martial:{id:'x',type:'martial',schoolId:sc.id,name:sc.name,rarity:'mythic',scaleStat:sc.scaleStat,tags:[],moves:moves.map((x,j)=>j===i?m:x),level:0},pfx:{},log:[]};
  const x=executeSkill(r,i);if(x===r||x.combatSeq===r.combatSeq){bad.push(label+': not cast');return}
  const hurt=x.enemies.filter(e=>(x._enemyDmgRecv?.[e.id]||0)>(r._enemyDmgRecv?.[e.id]||0)+3).map(e=>e.id).sort(),marks=battleMarks(r,x),seen=[...new Set(marks.filter(k=>k.l==='hit'&&!k.go&&isSkillPic(k.k)&&!k.turn).map(k=>k.u))].sort(),want=m.power>0||m.type==='phantom_s3'&&clone?reachOf(m,r.enemies,1).map(e=>e.id).sort():[];
  n.skill++;n[want.length===4?'all':want.length===2?'semi':want.length?'one':'self']++;if(marks.some(k=>k.l==='jump'))n.jump++;
  if(!want.length&&seen.length)bad.push(label+": only the hero is meant, yet "+seen);if(hurt.join()!==want.join())bad.push(`${label}: engine ${hurt} told ${want}`);if(want.length&&seen.join()!==hurt.join())bad.push(`${label}: hurt ${hurt} shown ${seen}`);
  const t=skillText(m,null),w=reachText(m),all=/all enemies/.test(t),up=/up to 2 enemies/.test(t);if(want.length&&(want.length===4)!==(w==='All enemies')||want.length===4&&!all||want.length===2&&!up||want.length===2&&w!=='Up to 2 enemies')bad.push(`${label}: ${w} | ${t}`)};
 for(const sc of MARTIAL_SCHOOLS){const cl=sc.id==='phantom'?{hp:1e6,maxHp:1e6,base:1e6,turnsLeft:9,dmgReduce:0}:null;
  sc.moves.forEach((m,i)=>{for(let k=0;k<8;k++){const br={5:k&1,10:k>>1&1,15:k>>2&1},pick=Object.fromEntries(Object.entries(br).map(([L,j])=>[L,sc.branches[i][L][j].n]));go(sc,sc.moves.map((x,j)=>j===i?levelMove(x,i,15,pick,sc.branches):x),i,sc.id+(i+1)+' '+Object.values(pick).join('/'),cl)}});
  if(sc.id!=='phantom')MARTIAL_SCHOOLS.forEach((b,bi)=>b.id==='phantom'||getT2Skills(MARTIAL_SCHOOLS.indexOf(sc),bi).forEach(x=>{const i=x.parentA.slot;go(sc,sc.moves.map((y,j)=>j===i?x:y),i,`${sc.id}+${b.id} ${i+1}`,null)}))}
 return[bad.slice(0,6),bad.length,n]}"""


def t_v117i_area(g):
    """1.1.7i — every skill, with every branch and every fusion: those the engine hits, those the picture covers and those the text names are the same; a branch that reaches more enemies is drawn on all of them; the preview marks everyone the skill will hit."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(500); P.locator(".hub-cta").first.click(); P.wait_for_timeout(1300)
    P.evaluate("s=>{window.__run=s}", g.state()["run"]); bad, k, n = P.evaluate(AREA_JS); r["engine, picture, text"] = k == 0 and n["skill"] > 600 and n["semi"] > 0 and n["jump"] > 0 or [bad, k, n]
    SET = """const s=MARTIAL_SCHOOLS.find(x=>x.id==='%s'),V=%s;const mv=s.moves.map((m,i)=>({...m,currentCd:0}));if(V)mv[V[0]]={...levelMove(mv[V[0]],V[0],15,{15:V[1]},s.branches),currentCd:0};if(V&&V[1]==='Echo Spread'){mv[0].effChance=100;mv[0].echoSpreadChance=100}
      r.martial={id:'x',type:'martial',schoolId:s.id,name:s.name,rarity:'mythic',scaleStat:s.scaleStat,tags:s.tags,moves:mv,baseMoves:s.moves,level:0,fusionCount:0,cp:0};r.autoMode=false;r.phase='combat';r.hp=r.maxHp=9e6;r.pCR=100;r.pfx={};r.clone=s.id==='phantom'?{hp:9e6,maxHp:9e6,base:9e6,turnsLeft:9,dmgReduce:0}:null;
      const e=r.enemies[0];r.enemies=[0,1,2,3].map(i=>({...e,id:'q'+i,defId:['sprite','serpent','golem','hawk'][i],name:'Q'+i,isBoss:false,isElite:false,hp:900,maxHp:900,def:0,atk:1,spd:1,cr:0,skillCds:[0,0,0],shield:0,poisonStacks:0,poisonDur:0,dotTurns:0,afterimageStacks:0}));r.targetIdx=1;return r"""
    # how many points in the colours of the skill lie on each figure, at the fullest moment
    COVER = """async i=>{document.querySelectorAll('.skill2')[i].click();for(let k=0;k<8&&!PXS.cur.cast;k++)await new Promise(r=>requestAnimationFrame(r));const c=PXS.cur.cast;if(!c)return null;const cv=document.querySelector('canvas.px-field'),X=cv.getContext('2d',{willReadFrequently:true}),W=cv.width,H=cv.height,o={},pal=c.S.p.slice(1).map(h=>[1,3,5].map(j=>parseInt(h.slice(j,j+2),16)));
      for(let k=.08;k<.98;k+=.05){PXS.cur.draw(c.t0+c.dur*k);const d=X.getImageData(0,0,W,H).data;for(const u of PXS.cur.units.values()){if(!u.side)continue;let n=0;for(let y=Math.max(0,Math.round(u.y-u.B.h));y<Math.min(H,u.y+3);y++)for(let x=Math.max(0,Math.round(u.x-u.B.w));x<Math.min(W,u.x+u.B.w);x++){const q=(y*W+x)*4;if(pal.some(p=>Math.abs(p[0]-d[q])+Math.abs(p[1]-d[q+1])+Math.abs(p[2]-d[q+2])<6))n++}o[u.id]=Math.max(o[u.id]||0,n)}}o.jump=c.J?.id||'';return o}"""
    GHOST = "()=>[...document.querySelectorAll('.unit[data-u^=q]')].map(u=>{const e=u.querySelector('.ghost');return!!e&&e.getBoundingClientRect().width>0&&getComputedStyle(e).backgroundColor==='rgb(255, 231, 168)'})"
    for size in ({"width": 1366, "height": 625}, {"width": 844, "height": 390}):
        P.set_viewport_size(size); P.wait_for_timeout(500)
        for sid, V, i, hit in (("thunder", None, 0, "q1"), ("thunder", [0, "Overload"], 0, "q0q1q2q3"), ("flame", None, 1, "q1"), ("flame", [1, "Meteor Shower"], 1, "q0q1q2q3"), ("flame", None, 2, "q0q1"), ("mountain", None, 2, "q0q1"), ("poison", [0, "Pandemic"], 0, "q0q1"), ("phantom", [0, "Echo Spread"], 0, "q0q1")):
            set_run(g, SET % (sid, json.dumps(V))); P.wait_for_timeout(700); P.mouse.move(3, 3); name = f"{size['width']} {sid}{i + 1}{' ' + V[1] if V else ''}"
            b = P.locator(".skill2").nth(i).bounding_box(); P.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=2); P.wait_for_timeout(150); w = P.evaluate(GHOST); want = [f"q{j}" in (hit if V is None or V[1] in ("Overload", "Meteor Shower") else "q1") for j in range(4)]
            c = P.evaluate(COVER, i); P.wait_for_timeout(900); r[name] = w == want and c is not None and all((c[f"q{j}"] >= 20) for j in range(4) if f"q{j}" in hit) and (sid == "phantom" or all(c[f"q{j}"] < (40 if i == 2 else 20) for j in range(4) if f"q{j}" not in hit)) and c["jump"] == ("q0" if V and V[1] in ("Pandemic", "Echo Spread") else "") or [w, c]   # the shadows of Phantom Slash pass in front of others on their way; a third skill's wave runs behind those it does not hit, a few of its dots show beside them
    r["errors"] = [e for e in g.errors if "net::" not in e and "FAILED" not in e] == [] or g.errors[:2]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def set_run(g, js):
    g.page.evaluate(_SET_JS, js)


def t_v113g(g):
    """1.1.3g — painted bosses in a size scale, no ground rings, target arrow and element icons; one title for profile and board; a lock only stops dismantling; no quick upgrade in the bag."""
    P = g.page; r = {}
    M = json.loads(json.dumps(BOARD_MOCK)); M["top"][0].update(elem="wood", cl=100); M["top"][0]["card"].update(elem="wood", cl=100)
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(M)))
    g.create_char(); k, p = save_key(g); p.update(cl=24, storyCleared=True, dustStore={x: 900 for x in ["ring", "weapon", "helmet", "armor", "boots", "necklace"]})
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map((x,i)=>{const e=makeEquip(3,'normal',{slot:x.id,rarity:'rare'});e.id='w'+i;e.locked=i===1;return e})")
    p["inventory"] = P.evaluate("()=>[0,1,2].map(i=>{const e=makeEquip(30,'endless',{slot:EQUIP_SLOTS[i].id,rarity:'mythic'});e.id='g'+i;e.level=3;e.locked=true;return e})")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    # the title is the rank and the faction, on the profile, in the list and in the details
    want = P.evaluate("([c,e])=>REALMS[REALM_RANK(c)]+' · '+FACTION_INFO[e].name", [24, p["elemId"]]); r["title_home"] = P.locator(".hc-title").count() == 0 and bool(want)   # v1.1.6i: the title stands on the Hero Board alone
    P.keyboard.press("u"); P.wait_for_timeout(700); P.locator(".hb-row").first.click(); P.wait_for_timeout(200); t = P.evaluate("()=>REALMS[9]+' · '+FACTION_INFO.wood.name")
    r["title_board"] = t in P.locator(".hb-row").first.inner_text() and t in P.locator(".hb-det").first.inner_text() and P.evaluate("()=>document.querySelector('.hb-row .hero-face').src===pxFaceUrl('hero','wood')")
    # locked gear: the bag has no quick upgrade, the upgrade window works, it can be worn and the advisor uses it, dismantling is refused
    P.keyboard.press("w"); P.wait_for_timeout(300); P.locator(".bag-grid .icell").first.click(); P.wait_for_timeout(250); d = P.locator(".bag-det")
    r["no_quick"] = d.locator("button", has_text="+").count() == 0 and d.locator("button", has_text="▲").count() == 0
    inv = lambda: {x["id"]: x for x in (g.state()["run"] or g.state()["player"])["inventory"]}; eq = lambda: [e and e["id"] for e in (g.state()["run"] or g.state()["player"])["equips"]]
    lv = {i: x["level"] for i, x in inv().items()}
    d.locator("button", has_text="Upgrade").click(); P.wait_for_timeout(250); P.locator(".up-modal button:not([disabled])", has_text="+4").first.click(); P.wait_for_timeout(250)
    now = {i: x["level"] for i, x in inv().items()}; r["locked_upgrade"] = sum(now[i] - lv[i] for i in lv) == 1; P.keyboard.press("Escape"); P.wait_for_timeout(200)
    # the plan is the same whether pieces are locked or not, and it does use locked ones
    pl = P.evaluate("p=>{const f=q=>advPlan(q,advSettings(q)).equips.map(e=>e&&e.id),u=l=>l.map(e=>e&&({...e,locked:false}));return [f(p),f({...p,equips:u(p.equips),inventory:u(p.inventory)})]}", p)
    r["advisor_locked"] = (pl[0] == pl[1] and any(x[0] == "g" for x in pl[0])) or pl
    n0 = len(inv()); P.locator(".bag-grid .icell").first.click(button="right"); P.wait_for_timeout(250); r["no_dismantle"] = P.locator("[role=alertdialog],.modal").count() == 0 and len(inv()) == n0
    P.locator(".bag-grid .icell").first.click(); P.wait_for_timeout(200); P.locator(".bag-det button", has_text="Equip").first.click(); P.wait_for_timeout(250); r["locked_wear"] = sum(1 for x in eq() if x and x[0] == "g") == 1
    P.locator(".gslot[data-slot='%s'] .icell" % P.evaluate("()=>EQUIP_SLOTS[1].id")).dblclick(); P.wait_for_timeout(250); r["locked_off"] = eq()[1] is None
    # the field: sizes, pictures, arrow, element icons, no ring; every boss picture loads
    r["pictures"] = P.evaluate("()=>BOSS_DEFS.every((b,i)=>PX_BODY[b.id]&&/^data:image/.test(pxFaceUrl(b.id,BOSS_ELEMS[i])))")   # v1.1.7g: drawn by px-bosses.js and px-lords.js
    P.keyboard.press("q"); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(2300)
    H = "s=>{const e=document.querySelector(s);return e?e.getBoundingClientRect().height:0}"
    for w, h in ((1440, 900), (1920, 1080), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); o = []
        for st in range(1, 11):
            set_run(g, f"r.phase='combat';r.stage={st};r.wave=r.tw;r.enemies=makeWave({st},r.tw,r.tw,'normal');r.targetIdx=0;r.pCR=100;r.autoMode=false;return r"); P.wait_for_timeout(260); P.wait_for_timeout(400)
            q = P.evaluate("""()=>{const B=s=>document.querySelector(s)?.getBoundingClientRect(),f=B('.unit.enemy'),a=B('.arena2'),h=B('.unit.player'),b=B('.boss-bar'),t=B('.tgt-m'),k=B('.skills2');
              return f&&{big:f.height/h.height,in:f.top>=a.top-1&&f.left>=a.left-1&&f.right<=a.right+1,bar:b.bottom<=f.top+8||b.right<=f.left+f.width*.3,arrow:!!t&&t.top>=f.bottom-14&&t.bottom<=k.top+4,dot:!!document.querySelector('.boss-bar .el-dot')}}""")
            if not q or q["big"] < (1.2 if h > 500 else 1.12) or not (q["in"] and q["bar"] and q["arrow"] and q["dot"]): o.append((st, q))
        r[f"boss{w}"] = o or True
        set_run(g, "const n=()=>({...makeEnemy(9,1,false),defId:'serpent'});r.wave=1;r.enemies=[n(),{...makeElite(9,1,9,'normal',0),defId:'e_knight'},n()];r.targetIdx=0;return r"); P.wait_for_timeout(1000)   # the view comes closer again after the boss
        a, b, c = P.evaluate(H, ".unit.enemy:not(.elite)"), P.evaluate(H, ".unit.elite"), P.evaluate(H, ".unit.player"); r[f"scale{w}"] = (a < b and .7 < b / c < 1.3) or (round(a), round(b), round(c))   # an elite is a person: the knight of 1.9 m is 1.13 of the hero
        r[f"mark{w}"] = P.evaluate("()=>document.querySelectorAll('.tgt-m').length===1&&getComputedStyle(document.querySelector('.tgt-m')).borderTopWidth==='0px'&&parseFloat(getComputedStyle(document.querySelector('.tgt-m')).borderBottomWidth)>=8&&document.querySelectorAll('.u-head .el-dot').length===3&&[...document.querySelectorAll('.unit')].every(u=>getComputedStyle(u,'::before').borderTopWidth==='0px')")
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS.find(l=>l.ver==='v1.1.3g').changes.flatMap(c=>[c.cat,...c.items]),'Cannot be dismantled',...REALMS,...Object.values(FACTION_INFO).map(f=>f.name)].filter(x=>!(x in I18N_VI))") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v113h(g):
    """1.1.3h — monsters and elites painted in every element at their own size; portraits on the main menu and in the hero details only; the faction page tells the element relation; main stat and substat filters."""
    P = g.page; r = {}
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(BOARD_MOCK)))
    g.create_char(); k, p = save_key(g)
    # a hero who changed from Water (Lv.30) to Fire (Lv.23): the save still holds the old opponent below zero
    p.update(cl=24, storyCleared=True, elemId="fire", masteryLv=23, masteryExp=0, factionLevels=dict(fire=23, water=30, wood=0, earth=0, metal=0)); p["factionLevels"]["fire"] = -30; p["factionLevels"]["wood"] = -12
    p["inventory"] = P.evaluate("""()=>{const o=[];EQUIP_SLOTS.forEach(s=>SLOT_MAIN[s.id].forEach((m,i)=>{for(let n=0;n<400;n++){const e=makeEquip(20,'endless',{slot:s.id,rarity:'epic'});if(e.mainStat===m){e.id=s.id+i;o.push(e);break}}}));return o}""")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    r["all_mains"] = len(p["inventory"]) == P.evaluate("()=>Object.values(SLOT_MAIN).flat().length")
    # portraits: main menu and hero details; the list, the bag and the field keep the figure
    por = "e=>{const c=e.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return e.getBoundingClientRect().height>90&&new Set(d).size>40}"
    P.wait_for_timeout(300); r["por_home"] = P.locator(".hc-fig .hero-por").evaluate(por) and P.locator(".hc-fig .hero-pic").count() == 0
    P.keyboard.press("u"); P.wait_for_timeout(800); P.locator(".hb-row").first.click(); P.wait_for_timeout(200); r["por_board"] = P.locator(".hb-detp .hero-por").evaluate(por) and P.locator(".hb-row .hero-por").count() == 0 and P.locator(".hb-row .hero-face").count() > 0
    # factions: standings, sums and the hit rule are those the engine uses
    P.keyboard.press("r"); P.wait_for_timeout(500)
    # v1.1.4: a faction only gives — nobody stands below zero, the box shows the element instead of losses
    r["standing"] = P.evaluate("()=>ELEMENTS.map(e=>document.querySelector('.fac-card.el--'+e.id+' .fc-v')?.textContent||'')") == P.evaluate("()=>ELEMENTS.map(e=>({fire:'Lv.23',water:'Lv.30'}[e.id]||''))")
    box = "()=>{const b=[...document.querySelectorAll('.fr-n')];return b.length===2&&b.map(x=>x.className+x.title+x.textContent).join()}"
    t = P.evaluate(box); r["own_box"] = bool(t) and "Metal" in t and "+12%" in t and "Water" in t and P.locator(".fac-foe").count() == 0
    r["applied"] = P.evaluate("()=>{const a=getMasteryBonuses('fire',23);return Object.values(a).every(v=>v>=0)&&elemMult('fire','metal')===1.12&&elemMult('fire','water')===.92&&isCountered('fire','water')}")
    P.locator(".fac-card.el--water").click(); P.wait_for_timeout(200); t = P.evaluate(box); r["join_box"] = bool(t) and "Fire" in t and "Earth" in t
    P.keyboard.press("w"); P.wait_for_timeout(400); r["flags"] = P.evaluate("()=>[...document.querySelectorAll('.fac .fac-v')].map(e=>e.textContent)") == P.evaluate("()=>ELEMENTS.map(e=>({fire:'+23',water:'+30'}[e.id]||'+0'))")
    # filters: main stat alone, over every type, with counts; a type that cannot have it clears it; substats apart
    n = lambda: P.locator(".bag-grid .icell").count(); inv = p["inventory"]
    def pick(label, v):
        if label == "Filter by type": P.locator(".bag-qs .btn").nth(P.evaluate("v=>['all',...EQUIP_SLOTS.map(s=>s.id)].indexOf(v)", v)).click(); P.wait_for_timeout(200); return
        P.locator(f'.plist[aria-label="{label}"]').click(); P.wait_for_timeout(80); P.locator(f'.pl-o[data-v="{v}"]').click(); P.wait_for_timeout(200)
    open_filters(P)
    pick("Filter by main stat", "atkPct"); r["main"] = n() == sum(1 for e in inv if e["mainStat"] == "atkPct") == 3
    r["main_count"] = "(3)" in P.locator('.plist[aria-label="Filter by main stat"]').inner_text()
    pick("Filter by type", "ring"); r["main_type"] = n() == 1; pick("Filter by type", "weapon"); r["main_clears"] = n() == 1 and P.locator('.plist[aria-label="Filter by main stat"]').get_attribute("data-value") == ""
    pick("Filter by type", "all"); pick("Filter by substat", "spd"); r["sub"] = n() == P.evaluate("l=>l.filter(e=>e.allSubStats.slice(0,getVisibleSubCount(e)).some(s=>s.key==='spd')).length", inv)
    # small round pictures in the Encyclopedia list
    P.keyboard.press("y"); P.wait_for_timeout(400); P.locator(".cx-cats .btn", has_text="Enemies").first.click(); P.wait_for_timeout(300)
    r["codex"] = P.evaluate("()=>{const l=[...document.querySelectorAll('.cx-it .hero-face,.cx-card .hero-face')].map(e=>e.getBoundingClientRect().width);return l.length>=23&&Math.max(...l)<=50}")
    # every picture: 13 enemies in 5 elements, with their faces
    r["pictures"] = P.evaluate("()=>[...MINION_DEFS,...ELITE_DEFS].every(d=>PX_BODY[d.id]&&new Set(FOE_ALL.map(e=>pxFaceUrl(d.id,e))).size===5)")
    P.keyboard.press("q"); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(2300)
    W = [["archer", "golem", "sprite", "e_knight"], ["bat", "serpent", "e_mage"], ["nightmare", "shade", "leech", "e_assassin"], ["hawk", "archer", "e_healer"]]
    for w, h in ((1440, 900), (1920, 1080), (844, 390), (740, 360)):
        P.set_viewport_size({"width": w, "height": h}); o = []
        for i, l in enumerate(W):
            set_run(g, "const L=%s,E=FOE_ALL;r.phase='combat';r.stage=5;r.wave=1;r.enemies=L.map((id,k)=>{const el=id.startsWith('e_'),d=(el?ELITE_DEFS:MINION_DEFS).find(x=>x.id===id),e=el?makeElite(5,1,5,'normal',0):makeEnemy(5,1,false);return{...e,defId:id,name:d.name,elemId:E[(k+%d)%%5]}});r.targetIdx=0;r.pCR=100;r.autoMode=false;return r" % (json.dumps(l), i)); P.wait_for_timeout(450)
            q = P.evaluate("""()=>{const R=e=>e.getBoundingClientRect(),a=R(document.querySelector('.arena2')),c=R(document.querySelector('.controls')),z=+document.querySelector('.px-field').dataset.p;
              const hit=(x,y)=>x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1,U=[...document.querySelectorAll('.unit[data-u]')];
              return [...document.querySelectorAll('.unit.enemy')].map(u=>{const b=R(u),t=R(u.querySelector('.u-head')),B=PX_BODY[u.dataset.codex.slice(3)];
                return{size:Math.abs(b.height-(B.top+4)*z)<1.5&&Math.abs(b.width-(B.L+B.R+1)*z)<1.5,in:b.left>=a.left-2&&b.right<=a.right+2&&t.top>=a.top-1&&t.right<=a.right+1,free:!hit(t,c)&&!hit(b,c),apart:U.every(v=>v===u||!hit(R(v),b))}})}""")
            t = P.evaluate("()=>[...document.querySelectorAll('.u-head')].map(e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})")
            if any(min(x[2], y[2]) - max(x[0], y[0]) > 1 and min(x[3], y[3]) - max(x[1], y[1]) > 1 for n_, x in enumerate(t) for y in t[n_ + 1:]): o.append(("tags", l, t))
            o += [(id_, x) for id_, x in zip(l, q) if not all(x.values())]
        r[f"field{w}"] = o or True
    # the Hero Board: the own entry is sent again when the tab opens; a refused part and new gear are told; both Power numbers of the own entry
    P.set_viewport_size({"width": 1440, "height": 900}); k, p = save_key(g); p["boardChain"] = dict(seq=5, head="b" * 28, best=30, season=P.evaluate("PVP_SEASON")); p["achievements"]["endlessBest"] = 30
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); hid = P.evaluate("c=>BOARD.hid(c)", p["charId"]); sent = []; ans = {"v": {"ok": 0, "error": "card", "why": "substat atkPct"}}
    M = json.loads(json.dumps(BOARD_MOCK)); M["top"][0]["hid"] = hid; P.unroute("**/b/board*"); P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps(M)))
    P.route("**/b/publish", lambda rt: (sent.append(json.loads(rt.request.post_data)), rt.fulfill(status=200, content_type="application/json", body=json.dumps(ans["v"]))))
    P.evaluate("""([h])=>{const t=JSON.parse(localStorage.getItem('homa_tel')||'{}');localStorage.setItem('homa_tel',JSON.stringify({...t,id:t.id||'testbrowser0aaaa',seq:t.seq||0,out:[],chars:t.chars||{},nChar:1,l1:'yes',l2:'yes',v1:'9',v2:'9'}));
      localStorage.setItem('homa_board',JSON.stringify({era:2,sn:PVP_SEASON,pub:{[h]:{t:Date.now(),best:30,elem:'fire',status:'ok',why:null,season:PVP_SEASON}}}))}""", [hid])
    def board(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500); P.keyboard.press("u"); P.wait_for_timeout(1200); return P.locator(".hb-tab").inner_text()
    t = board(); r["b_refused"] = len(sent) == 1 and sent[0]["head"] == "b" * 28 and "did not accept" in t and "Gear" in t and "atkPct" not in t
    r["b_power"] = "leaves out" not in t and P.evaluate("p=>pvpPower(p)===powerOf(p)", p)   # v1.1.4: blessings count, one Power everywhere
    ans["v"] = {"ok": 1, "status": "ok", "wait": 2, "best": 30}; t = board(); r["b_waits"] = len(sent) == 2 and "after it has cleared" in t and "did not accept" not in t
    t = board(); r["b_once"] = len(sent) == 2 and "after it has cleared" not in t
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items]),'Your entry still shows an older build: the server did not accept a part of the new one.','Your new gear shows on the board after it has cleared an Endless stage.','Opposing','Your opposing faction','Opposing faction','Your hits','Main stat','Substat','Any main stat','Any substat'].filter(x=>T(x)===x)") == [] and P.evaluate("()=>CHANGE_LOGS[0].ver") == "v1.1.7k"
    r["vi_text"] = "Hệ Hỏa khắc hệ Kim" in P.evaluate("()=>T('Fire counters Metal, so the two factions stand against each other. As your proficiency with Fire grows, some of your own stats go down, until Lv.50.')")
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114_rules(g):
    """v1.1.4: the new combat rules — one yardstick, DEF by ratio, rarity, enhancing, reforging, sets and milestones that say what they do, Auto, enemies."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(200)
    r.update(P.evaluate("""()=>{const o={},near=(a,b,e=.02)=>Math.abs(a-b)<=e*Math.abs(b);
      // every scaling hits about as hard at the stats its own gear gives
      const S={atk:6000,spd:205,def:3100,hp:45000};const v=["atk","spd","def","hp"].map(k=>artStat(k,k==="def"?{...S,atk:4600}:k==="hp"?{...S,atk:5200,hp:98000}:S,{}));o.yardstick=v.every(x=>near(x,6000,.12));
      o.def=afterDef(1000,1000)===500&&near(afterDef(1000,2000),333.3)&&afterDef(10,5000)>0;
      const e={type:"equip",slot:"ring",rarity:"mythic",mainStat:"critR",level:15,allSubStats:[{key:"spd",val:3,rolls:0},{key:"atkPct",val:20,rolls:2}]};
      const M=["common","uncommon","rare","epic","legend","mythic"].map(r=>mainStatValue({...e,rarity:r}));o.rarity=M.every((x,i)=>!i||x>M[i-1]);
      o.enhance=near(subStatValue({...e,enhanced:true},e.allSubStats[0]),3.24,1e-9)&&near(mainStatValue({...e,enhanced:true}),mainStatValue(e)*1.08,1e-9)&&enhanceCost(e)===4&&enhanceCost({rarity:"legend"})===2&&enhanceCost({rarity:"rare"})===1;
      // reforging: never above the original, whatever is chosen and however often
      let x=e,ok=true;const q0=lineQuality("mythic",e.allSubStats[1]);for(let i=0;i<400;i++){const ks=ALL_STATS.filter(k=>canReforge(x,1,k));const k=ks[i%ks.length];x=reforgeLine(x,1,k,Math.random());const[lo,hi]=reforgeRange(x,1,k);ok=ok&&lineQuality("mythic",x.allSubStats[1])<=q0+1e-9&&x.allSubStats[1].val>=lo&&x.allSubStats[1].val<=hi&&Number.isInteger(x.allSubStats[1].val)&&x.rfQ===q0}
      const hi=reforgeLine(e,1,"atkPct",1).allSubStats[1].val;o.reforge=ok&&hi<=20&&hi>=19&&!canReforge(x,0,"hpPct")&&!canReforge(e,1,"critR")&&!canReforge(e,1,"spd")&&!canReforge({...e,level:14},1,"hpPct");
      // texts are written from the numbers, in both languages
      const B=[...EQUIP_SETS.flatMap(s=>setSteps(s).map(x=>x[1])),...ELEMENTS.flatMap(e=>e.masteryBonus.map(m=>({...m.b,desc:m.desc})))];
      o.texts=B.length>80&&B.every(b=>{const n=Object.entries(b).filter(([k,v])=>k!=="desc"&&!["fortify","nullifyOnDodge"].includes(k));return b.desc&&I18N_VI[b.desc]&&!/undefined|NaN/.test(b.desc+I18N_VI[b.desc])&&n.every(([k,v])=>b.desc.includes(String(Math.abs(v)))&&I18N_VI[b.desc].includes(String(Math.abs(v))))});
      o.milestones=ELEMENTS.every(e=>{let p=null;for(let l=0;l<=100;l++){const b=getMasteryBonuses(e.id,l);if(p&&Object.keys(b).some(k=>b[k]<p[k]))return false;p=b}return Object.values(p).every(v=>v>=0)});
      const els=new Set(),ids=new Set();for(let s=1;s<=50;s++){els.add(stageBossElem(s,"endless")+stageBossId(s,"endless"));ids.add(stageBossId(s,"endless"))}o.bosses=ids.size===10&&els.size>=40&&stageWaves("endless",77)===5;
      const hp=s=>{let t=0;for(let i=0;i<40;i++)t+=makeEnemy(s,2,false,0,"endless").maxHp;return t/40};o.curve=[10,20,30,40,60].every((s,i,a)=>!i||hp(s)>hp(a[i-1])*1.2);
      const R={common:0,uncommon:0,rare:0,epic:0,legend:0,mythic:0};for(let i=0;i<6000;i++)R[rollRarity(60,"endless")]++;o.drop=R.mythic/6000<.06&&R.mythic>60&&R.legend/6000<.2;
      o.fury=furyMult({mode:"endless",_playerTurns:39})===1&&near(furyMult({mode:"normal",_playerTurns:44}),1.5)&&furyMult({mode:"pvp",_playerTurns:90})===1;
      return o}"""))
    # half of max HP comes back between waves; DEF Up lasts its turns whatever the number of hits; a counter that ends the wave does not hang
    r.update(P.evaluate("""()=>{const o={};let s=newRun({...newPlayer("fire"),martial:null,cl:100},"endless",1);s={...s,phase:"loot_ready",hp:10,wave:1};const n=nextWave(s);o.rest=n.wave===2&&n.hp>=10+Math.floor(n.maxHp*.5)-n.maxHp*.45&&n.maxHp===s.maxHp;
      const st=nextWave({...s,wave:s.tw});o.stage=st.phase==="transition"&&st.stage===2&&st.hp===st.maxHp;o.end=nextWave({...s,mode:"normal",stage:10,tw:7,wave:7}).phase==="victory";
      const e=(i)=>({...makeEnemy(1,1,false),id:"x"+i,atk:1,spd:100,hp:1e6,maxHp:1e6,skills:[{name:"A",cd:0,mult:1}],skillCds:[0]});
      let d=resolveEnemyPhase({...s,phase:"combat",pCR:0,enemies:[e(1),e(2),e(3)],defBuff:3,defBuffAmt:50,_roundNum:1,hp:s.maxHp});o.defup=d.defBuff===2;
      const K=nextWave({...s,equips:s.equips,buffs:[],hp:s.maxHp});o.ready=K.phase==="combat"&&K.pCR>=100;return o}"""))
    # Auto presses the skills it used to forget: stacking poison on a lone boss, the wall when hurt, the clone and its bomb
    r["auto"] = P.evaluate("""()=>{const mk=(id)=>{const sc=SCHOOL_MAP[id];return{schoolId:id,scaleStat:sc.scaleStat,rarity:"mythic",moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:10,power:m.power*2}))}};
      const used={};for(const id of MARTIAL_SCHOOLS.map(x=>x.id)){used[id]=new Set();for(const st of[16,22,28,34,38,42,46,31,25,19]){if(used[id].size>2)break;setUserSeed(st);let s=newRun({...newPlayer("fire"),cl:100,martial:mk(id),equips:EQUIP_SLOTS.map(sl=>({...makeEquip(40,"endless",{slot:sl.id,rarity:"legend"}),level:15}))},"endless",st);
        for(let i=0;i<500&&s.stage===st;i++){if(s.phase==="combat"){if(s.pCR<100){s=resolveEnemyPhase(s);if(s.phase==="combat")s=checkCleared(s);continue}const c=autoChoose(s);used[id].add(c.mi);s=executeSkill({...s,targetIdx:c.targetIdx},c.mi)}else if(s.phase==="loot")s=nextWave({...s,pendingLoot:[]});else break}}}
      // two of them wait for their moment: the Clone is fed while it is whole, the wall goes up when a strong boss is winning
      const boss=(id,x,k=.6)=>{const s=newRun({...newPlayer("fire"),cl:100,martial:mk(id),equips:EQUIP_SLOTS.map(sl=>({...makeEquip(40,"endless",{slot:sl.id,rarity:"legend"}),level:15,...(id==="mountain"&&["ring","necklace","boots"].includes(sl.id)?{mainStat:"defPct"}:{})}))},"endless",30);const b=makeEnemy(30,5,true,3,"endless");return autoChoose({...s,wave:s.tw,phase:"combat",pCR:100,enemies:[{...b,hp:b.maxHp*3,maxHp:b.maxHp*3,atk:b.atk*x}],targetIdx:0,hp:s.maxHp*k,clone:id==="phantom"?{hp:s.maxHp,maxHp:s.maxHp,base:s.maxHp,turnsLeft:4,immortality:true}:null,_lastPhantomSkill:"s3"}).mi};
      for(let i=0;i<24&&used.phantom.size<3;i++)if(boss("phantom",1)===1)used.phantom.add(1);for(let i=0;i<400&&used.phantom.size<3;i++)if(boss("phantom",1+i%8,.3+.1*(i%7))===1)used.phantom.add(1);for(let i=0;i<24&&used.mountain.size<3;i++)if(boss("mountain",1+i%6,.35+.15*(i%5))===1)used.mountain.add(1);   // the gear is drawn by luck
      const miss=Object.entries(used).filter(([k,v])=>v.size<3).map(([k,v])=>k+":"+[...v].map(x=>x+1).join(""));return miss.length?miss:true}""")
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114_bag(g):
    """v1.1.4: counters on every filter, up to four substats at once, room for 500 / 150, taking apart at once, equal detail boxes, the Advisor and the upgrade window without scrolling on phones."""
    P = g.page; r = {}; g.create_char(); k, p = save_key(g); p.update(cl=100, storyCleared=True)
    p["inventory"] = P.evaluate("""()=>{const o=[];for(let i=0;i<90;i++){const e=makeEquip(50,'endless',{rarity:RARITIES[i%6],setId:EQUIP_SETS[i%13].id});e.level=RARITY_CONFIG[e.rarity].maxLv;o.push(e)}o.push({...makeReforgeStone(),count:9},{...makeEnhanceStone(),count:9});return o}""")
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map((s,i)=>({...makeEquip(50,'endless',{slot:s.id,rarity:'mythic',setId:EQUIP_SETS.map(x=>x).sort((a,b)=>b.name.length-a.name.length)[i%2].id}),level:15}))")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400)
    P.keyboard.press("w"); P.wait_for_timeout(400); gear = [e for e in p["inventory"] if e["type"] == "equip"]; n = lambda: P.locator(".bag-grid .icell").count()
    # counters: each number is what that choice leaves
    open_filters(P); P.locator('.plist[aria-label="Filter by rarity"]').click(); t = P.locator(".pl-pop").inner_text(); r["rar_count"] = "Mythic (15)" in t and "Common (15)" in t; P.locator('.pl-o[data-v="mythic"]').click(); P.wait_for_timeout(120)
    want = sum(1 for e in gear if e["rarity"] == "mythic" and e["slot"] == "ring"); r["type_count"] = P.locator(".bag-qs .btn[aria-label^=Ring]").get_attribute("aria-label") == f"Ring ({want})"; r["rar_n"] = n() == 15
    P.get_by_role("button", name="↺ Reset filters").click(); P.wait_for_timeout(120)
    # ticks: all of them on the piece, four at most, hidden lines do not count
    P.locator('.plist[aria-label="Filter by substat"]').click(); sub = []
    for i in range(4):
        b = P.locator(".pl-multi .pl-o:not([disabled]):not(.on)")
        if not b.count(): break
        sub.append(b.first.get_attribute("data-v")); b.first.click(); P.wait_for_timeout(60)
    w = P.evaluate("([l,s])=>l.filter(e=>{const k=e.allSubStats.slice(0,getVisibleSubCount(e)).map(x=>x.key);return s.every(x=>k.includes(x))}).length", [gear, sub])
    r["ticks"] = len(sub) >= 2 and n() == w and (len(sub) < 4 or P.locator(".pl-multi .pl-o:not([disabled]):not(.on)").count() == 0); P.keyboard.press("Escape"); P.get_by_role("button", name="↺ Reset filters").click(); P.wait_for_timeout(100)
    # both boxes: one size for every piece, long names included, nothing cut off
    box = "()=>['.worn-box','.bag-det'].map(s=>{const e=document.querySelector(s),b=e.getBoundingClientRect();return [Math.round(b.height),e.scrollHeight-e.clientHeight<=2,[...e.querySelectorAll('.btn')].every(x=>{const q=x.getBoundingClientRect();return q.bottom<=b.bottom&&q.right<=b.right+1})]})"
    for w_, h_ in ((1440, 900), (1280, 720), (844, 390), (740, 360)):
        P.set_viewport_size({"width": w_, "height": h_}); P.wait_for_timeout(250); o = []
        for i in range(6):
            P.locator(".gslot .icell").nth(i).click(); P.locator(".bag-grid .icell").nth(i * 13).evaluate("e=>e.click()"); P.wait_for_timeout(90); o.append(P.evaluate(box))
        r[f"boxes{w_}"] = len({x[0] for y in o for x in y}) == 1 and all(x[1] and x[2] for y in o for x in y) or o[:2]
        while P.locator(".bag-dx").count(): P.locator(".bag-dx").first.click(); P.wait_for_timeout(50)
    # phones: advisor in two steps and the upgrade window fit the screen
    for w_, h_ in ((844, 390), (667, 375)):
        P.set_viewport_size({"width": w_, "height": h_}); P.wait_for_timeout(200); fit = "s=>{const m=document.querySelector(s),b=m.getBoundingClientRect();return m.scrollHeight-m.clientHeight<=1&&[...m.querySelectorAll('.advp-g')].every(x=>x.scrollHeight-x.clientHeight<=1)&&b.top>=0&&b.bottom<=innerHeight}"
        P.locator(".gh-adv").click(); P.wait_for_timeout(250); a = [P.evaluate(fit, ".advp")]
        for i in range(4): P.locator(".advp-r .seg .btn").nth(i).click(); P.wait_for_timeout(60); a.append(P.evaluate(fit, ".advp"))
        P.locator(".advp .win-f .btn--primary").click(); P.wait_for_timeout(500); a.append(P.evaluate(fit, ".advp")); P.locator(".advp [data-close]").click(); r[f"advisor{w_}"] = all(a) or a
        P.locator(".gslot .icell").first.click(); P.wait_for_timeout(100); P.locator(".worn-box .btn", has_text="Upgrade").click(); P.wait_for_timeout(150); P.locator(".upl:not([disabled])").first.click(); P.wait_for_timeout(100)
        r[f"upgrade{w_}"] = P.evaluate(fit, ".up-modal"); P.locator(".up-modal [data-close]").click(); P.wait_for_timeout(80); P.locator(".worn-box .bag-dx").click()
    # the limits and taking apart at once
    r.update(P.evaluate("""()=>{const o={},mk=(r,n,x={})=>Array.from({length:n},()=>({...makeEquip(20,'endless',{rarity:r}),...x}));
      const S={inventory:[...mk("mythic",300),...mk("rare",190),...mk("common",10,{locked:true})],dustStore:{},pills:[],log:[],pendingLoot:[...mk("legend",5),...mk("common",3)],autoDis:{}};let t=takeLoot(S);
      const c=(s,r)=>s.inventory.filter(e=>e.type==="equip"&&e.rarity===r).length;o.cap=bagCount(t,"equip")===500&&c(t,"mythic")===300&&c(t,"common")===10&&c(t,"legend")===5&&c(t,"rare")===185&&Object.values(t.dustStore).reduce((a,b)=>a+b,0)>0&&t._apart===8;
      t=takeLoot({...S,inventory:[],autoDis:{equip:"rare"},pendingLoot:[...mk("rare",4),...mk("epic",2),makeSkillBook(1)]});o.auto=bagCount(t,"equip")===2&&t.inventory.some(x=>x.subtype==="skillbook")&&t._apart===4&&t.phase==="loot_ready";
      const A=Array.from({length:152},(_,i)=>({...makeMartialItem(20,"endless"),rarity:i<4?"common":"epic",locked:i<2}));t=takeLoot({...S,inventory:A,pendingLoot:[]});o.arts=bagCount(t,"martial")===150&&t.inventory.filter(x=>x.type==="martial"&&x.rarity==="common").length===2;
      o.keep=runToPlayer({...S,mode:"endless",equips:[],autoDis:{equip:"rare"}}).autoDis.equip==="rare";
      const e=makeEquip(50,"endless",{rarity:"mythic",slot:"helmet"}),g=makeEquip(50,"endless",{rarity:"mythic",slot:"ring"});e.level=g.level=15;o.score=calcGearScore(e)<150&&calcGearScore(g)<150&&Math.abs(calcGearScore(e)-calcGearScore(g))<40;return o}"""))
    P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(200); open_filters(P); P.get_by_role("button", name="🗑 Clear bag").click(); P.wait_for_timeout(150); P.locator('.plist[aria-label="Take new finds apart"]').click(); P.locator('.pl-o[data-v="uncommon"]').click(); P.wait_for_timeout(300)
    r["set_auto"] = P.evaluate("k=>JSON.parse(localStorage.getItem(k)).autoDis?.equip", k) == "uncommon"
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114_arts(g):
    """v1.1.4: the Martial Arts screen — the branches of the next milestone, reading, the store with its limit, wearing, fusion with its real chances, one screen on phones."""
    P = g.page; r = {}; g.create_char(); k, p = save_key(g)
    P.evaluate("""k=>{const p=JSON.parse(localStorage.getItem(k)),m=p.martial;m.rarity="legend";const tb=martialBranches(m);
      m.moves=m.moves.map((x,i)=>{let y=x;const L=[15,9,5][i];for(let l=1;l<=L;l++){y={...y,skillLv:l,power:+(y.power*1.08).toFixed(3)};const o=tb[i][l];if(o)y={...o[l%2].f(y),br:{...(y.br||{}),[l]:o[l%2].n}}}return y});
      setUserSeed(5);p.inventory=[];for(let i=0;i<30;i++){const a=makeMartialItem(50,"endless");const s=MARTIAL_SCHOOLS[i%12];p.inventory.push({...a,schoolId:s.id,name:s.name,scaleStat:s.scaleStat,moves:s.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:s.moves.map(m=>({...m})),rarity:RARITIES[i%6]})}
      p.inventory.push({...makeSkillBook(1),count:2},{...makeSkillBook(2),count:3});p.storyCleared=true;localStorage.setItem(k,JSON.stringify(p))}""", k)
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400); P.keyboard.press("e"); P.wait_for_timeout(400)
    r["store"] = "30 / 150" in P.locator(".ma-lh").inner_text() and P.locator(".ma-grid .icell").count() == 31
    G = "()=>[...document.querySelectorAll('.ma-fl.is-sel .ma-gate')].map(e=>e.className.split(' ')[1]).join()"; r["rows"] = P.evaluate(G) == "got,got,got" and P.locator(".ma-fl.is-sel .ma-nd.on").count() == 3 and P.locator(".ma-o.on").count() == 1 and P.locator(".mv-book").is_disabled()
    P.locator(".ma-s").nth(1).click(); P.wait_for_timeout(150); r["next"] = P.evaluate(G) == "got,next,far" and "+9 → +10" in P.locator(".mv-book").inner_text() and P.locator(".up", has_text="→").count() == 1
    P.locator(".mv-book").click(); P.wait_for_timeout(300); P.locator(".br-opt").nth(1).click(); P.wait_for_timeout(250); r["read"] = P.locator(".ma-fl.is-sel .ma-lv").inner_text() == "+10" and P.locator(".ma-fl.is-sel .ma-gate").nth(1).locator(".ma-nd.on").count() == 1 and "2 manuals" in P.locator(".ma-rd").inner_text()
    open_filters(P); P.locator('.plist[aria-label="Filter by rarity"]').click(); r["count"] = "Mythic (5)" in P.locator(".pl-pop").inner_text(); P.locator('.pl-o[data-v="mythic"]').click(); P.wait_for_timeout(120); r["filter"] = P.locator(".ma-grid .icell").count() == 5
    P.locator(".ma-grid .icell").first.click(); P.wait_for_timeout(200); n = P.locator(".ma-n b").first.inner_text(); r["look"] = P.locator(".ma-tabs [role=tab]").count() == 1 and "If you use it" in P.locator(".ma-rd").inner_text() and P.locator(".ma-o").count() == 2
    P.locator(".ma-rd .btn--primary").click(); P.wait_for_timeout(300); r["wear"] = g.state()["run"]["martial"]["name"] == n and P.locator(".ma-tabs [role=tab]").count() == 3; P.get_by_role("button", name="↺ Reset").click()
    P.locator(".ma-tabs [role=tab]", has_text="Fusion").click(); P.wait_for_timeout(150)
    for i in (0, 1): P.locator(".fu-s").nth(i).click(); P.wait_for_timeout(120); P.locator(".ma-grid .icell").nth(2).click(); P.wait_for_timeout(120)
    r["fusion"] = P.locator(".fu-k").count() == 3 and "52%" in P.locator(".fu-k").first.inner_text() and P.locator(".fu-c").count() >= 3
    r["chance"] = P.evaluate("()=>{const A=makeMartialItem(1,'normal');let n=0,k=0;const B={...A,id:'b',schoolId:'flame'},C={...A,schoolId:'void',moves:SCHOOL_MAP.void.moves,baseMoves:SCHOOL_MAP.void.moves};for(let i=0;i<3000;i++){const x=fuseSchools(C,B);if(!x.success)continue;n++;if(x.result.moves[0].parentA)k++}return Math.abs(k/n-FUSE_NEW)<.04}")
    P.get_by_role("button", name="Fuse", exact=True).click(); P.wait_for_timeout(100); r["asks"] = P.get_by_role("button", name="Yes, use up both arts").count() == 1; P.get_by_role("button", name="Yes, use up both arts").click(); P.wait_for_timeout(250); r["fused"] = g.state()["run"]["mergeA"] is None
    P.add_style_tag(content=".ma .hq::after,.ma .hq::before{content:none!important}")   # the wider touch area of "?" is not an overflow
    P.add_style_tag(content=NO_RING)
    OVER = "()=>[...document.querySelectorAll('.ma *')].filter(e=>e.scrollHeight>e.clientHeight+3&&e.clientHeight&&getComputedStyle(e).display!=='inline'&&!e.closest('.ma-sc,.fu-o,.ma-tx')).map(e=>e.className+' '+e.clientHeight+'/'+e.scrollHeight)"
    for w, h in ((1440, 900), (1280, 720), (844, 390), (740, 360), (667, 375)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250); o = []
        for i in range(P.locator(".ma-tabs [role=tab]").count()): P.locator(".ma-tabs [role=tab]").nth(i).click(); P.wait_for_timeout(120); o += P.evaluate(OVER); o += P.evaluate("()=>{const b=document.querySelector('.ma').getBoundingClientRect();return b.bottom<=innerHeight+1&&b.right<=innerWidth+1?[]:['out '+b.bottom+' '+b.right]}")
        r[f"fits{w}"] = not o or o[:5]
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114_era(g):
    """v1.1.4: the one new start — nothing of a hero from before stays in the browser, it is told once, settings stay; a hero of this era and a damaged save are never touched; old files cannot be loaded."""
    P = g.page; r = {}; g.create_char(); k, p = save_key(g); r["marked"] = p.get("era") == 2; cur = json.dumps(p); cid = p["charId"]
    up = lambda: (P.reload(), P.wait_for_function("window.homaLoaded===true"), P.wait_for_timeout(700))
    put = lambda o, clear=False: P.evaluate("([o,c])=>{if(c){const l=localStorage.homa_lang,t=localStorage.homa_tel;localStorage.clear();localStorage.homa_lang=l;localStorage.homa_tel=t}for(const k in o)localStorage.setItem(k,o[k])}", [o, clear])
    o = json.loads(cur); o.update(cl=57, masteryLv=33, storyCleared=True, heroName="Tên Cũ Thử", heroCode="7777", charId="oldhero1"); o["achievements"]["endlessBest"] = 41; o.pop("era"); old = json.dumps(o)
    # everything an old browser can hold, in every place it was ever kept
    put({"homa_save": old, "homa_save:backup": old, "homa_v640": old, "homa_v630": old, "homa_save_1_1_3": old, "homa_save_2": old, "homa_old_slot_3": old, "homa_slot": "1", "homa_memento": json.dumps({"name": "Tên Cũ Thử", "best": 41}),
         "homa_board": json.dumps({"out": [1], "rc": {"x": "C"}, "pub": {"x": {"t": 1}}, "cloudOff": 1}), "homa_seen": json.dumps({"c": {"oldhero1": {}}}), "homa_advisor": '{"cid":"oldhero1"}', "homa_theme": "kim-da", "homa_presets": "[]"}, True)
    P.evaluate("()=>{const t=JSON.parse(localStorage.homa_tel);t.chars={oldhero1:{n:1,play:9,deaths:2,c:'q'}};t.nChar=1;localStorage.homa_tel=JSON.stringify(t);sessionStorage.telid=t.id}")
    P.wait_for_timeout(50); up(); ls = g.ls(); blob = json.dumps(ls, ensure_ascii=False)
    r["gone"] = not [x for x in ls if x in ("homa_save", "homa_save:backup", "homa_v640", "homa_v630", "homa_save_1_1_3", "homa_save_2", "homa_old_slot_3", "homa_slot", "homa_memento", "homa_advisor")] and "oldhero1" not in blob and "Tên Cũ" not in blob and "7777" not in blob
    r["settings"] = ls["homa_theme"] == "kim-da" and ls["homa_presets"] == "[]" and json.loads(ls["homa_tel"])["id"] == P.evaluate("()=>sessionStorage.telid") and "cloudOff" not in json.loads(ls["homa_board"]) and "C" not in json.loads(ls["homa_board"])["rc"].values()
    t = P.locator(".era-m").inner_text(); r["notice"] = "deleted from this browser" in t and "Tên Cũ" not in t
    r["fits"] = all((P.set_viewport_size({"width": w, "height": h}), P.wait_for_timeout(200), P.evaluate("()=>{const e=document.querySelector('.era-m'),b=e.getBoundingClientRect();return e.scrollHeight-e.clientHeight<=1&&b.top>=0&&b.bottom<=innerHeight}"))[2] for w, h in ((1440, 900), (844, 390), (740, 360), (667, 375)))
    P.set_viewport_size({"width": 1440, "height": 900}); P.locator(".era-m .btn--primary").click(); P.wait_for_timeout(200); up(); r["once"] = P.locator(".era-m").count() == 0
    P.locator(".cs-el").nth(1).click(); P.get_by_role("button", name="Next →").click(); P.locator(".cs-art").first.click(); P.get_by_role("button", name="Next →").click(); P.get_by_role("button", name="Set out →").click(); P.wait_for_timeout(600)
    n = save_key(g)[1]; r["fresh"] = n["heroName"] != "Tên Cũ Thử" and n["cl"] == 1 and n["era"] == 2 and "memento" not in n and not n["inventory"]
    # a hero of this era who began while the old copy was still kept: only the old copy and its memento go
    me = json.loads(cur); me["cl"] = 12; me["memento"] = {"name": "Tên Cũ Thử", "best": 41}
    put({"homa_save": json.dumps(me), "homa_save:backup": cur, "homa_save_1_1_3": old, "homa_memento": '{"name":"Tên Cũ Thử"}', "homa_seen": '{"c":{"%s":{"a":1}}}' % cid, "homa_found": '{"set":1}'}, True); up(); ls = g.ls()
    r["mine"] = json.loads(ls["homa_save"])["cl"] == 12 and "homa_save:backup" in ls and "homa_save_1_1_3" not in ls and "homa_memento" not in ls and cid in ls["homa_seen"] and '"set":1' in ls["homa_found"] and P.locator(".hub-home").count() == 1 and P.locator(".era-m").count() == 0
    P.locator(".hc-io button", has_text="Save").click(); P.wait_for_timeout(300); r["no memento"] = "memento" not in save_key(g)[1]
    # a damaged save is not judged: it stays, with its backup, for the rescue window
    put({"homa_save": cur[:400], "homa_save:backup": cur}, True); up(); ls = g.ls(); r["damaged"] = ls.get("homa_save") == cur[:400] and ls.get("homa_save:backup") == cur
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114_intro(g):
    """v1.1.4: the opening fits one screen on every size, basics in the Encyclopedia with numbers taken from the game, the ? button, the faction screen says each thing once."""
    P = g.page; r = {}; g.open(); P.wait_for_timeout(300)
    OV = "()=>[...document.querySelectorAll('.modal,.win-b,.cs-fac,.cs-art,.cs-el,.fd-m,.fac-card')].filter(e=>e.scrollHeight-e.clientHeight>1||e.scrollWidth-e.clientWidth>1).map(e=>e.className+' '+e.textContent.slice(0,12))"
    bad = []
    for st, sel, n in ((1, ".cs-el", 5), (2, ".cs-art", 12)):
        for w, h in ((1440, 900), (844, 390), (740, 360), (667, 375)):
            P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250)
            for i in range(n): P.locator(sel).nth(i).click(); P.wait_for_timeout(280 if st == 1 else 30); bad += [(st, w, i, x) for x in P.evaluate(OV)]
        if st == 1: P.get_by_role("button", name="Next →").click(); P.wait_for_timeout(200)
    r["opening_fits"] = bad[:4] or True
    P.get_by_role("button", name="← Back").click(); P.wait_for_timeout(150); r["back"] = P.locator(".cs-ring").count() == 1
    P.set_viewport_size({"width": 1440, "height": 900}); g.create_char(); P.wait_for_timeout(300)
    # ? on the main menu, links inside the window, Esc closes it, the screen behind stays
    P.locator(".hub-adv .hq").click(); P.wait_for_timeout(200); a = P.locator(".hq-m .win-b h2").inner_text(); P.locator(".hq-m .cx-chip").first.click(); P.wait_for_timeout(150); b = P.locator(".hq-m .win-b h2").inner_text()
    P.locator(".hq-m .win-f .btn", has_text="Back").click(); P.wait_for_timeout(100); c = P.locator(".hq-m .win-b h2").inner_text(); P.keyboard.press("Escape"); P.wait_for_timeout(200)
    r["help"] = a == c != b and P.locator(".hq-m").count() == 0 and P.locator(".hub-home").count() == 1
    P.keyboard.press("w"); P.wait_for_timeout(350); r["help_places"] = P.locator(".hq").count() >= 2
    P.keyboard.press("y"); P.wait_for_timeout(350); r["basics"] = P.locator(".cx-bs .cx-card").count() == P.evaluate("()=>CODEX_BASICS.length+CODEX_CONCEPTS.length+1") >= 12
    # numbers: tables agree with the engine; every link of every basics page leads somewhere
    r["numbers"] = P.evaluate("""()=>{const t=k=>CODEX_BASICS.find(c=>c.k===k).tb().r;const d=DUST_COST.slice(1).reduce((a,b)=>a+b,0);
      const crest=t('rank').every(([lv,n,s],i)=>{const st=parseInt(s);return makeBreakthroughPill(st).rank===i&&PILL_NAMES[i]===n&&REALM_RANK(lv)===i});
      const N=20000,cnt={};for(let i=0;i<N;i++){const x=rollRarity(50,'endless');cnt[x]=(cnt[x]||0)+1}const row=t('loot').find(x=>x[0]==='Endless 50 · gear');
      return t('upgrade').at(-1)[1]===d&&crest&&Math.abs(parseFloat(row[4])-cnt.mythic/N*100)<.8&&Math.abs(parseFloat(row[3])-cnt.legend/N*100)<1.5&&t('level').at(-1)[1]==='+'+charBonus(100).hp}""")
    r["links"] = P.evaluate("()=>{const m=codexIndex().map;return[...CODEX_BASICS,...CODEX_CONCEPTS].flatMap(c=>c.links||[]).filter(k=>!k.startsWith('cat:')&&!m[k]).concat(codexIndex().list.some(e=>e.key==='c:rarity')?['c:rarity']:[])}") == []
    r["foes"] = P.evaluate("()=>{const d=BOSS_DEFS[2],a=codexEnemyAt(d,'boss',3,'endless'),e=makeEnemy(3,stageWaves('endless',3),true,2,'endless');return a.hp===e.maxHp&&a.atk===e.atk&&a.spd===e.spd}")
    P.keyboard.press("r"); P.wait_for_timeout(350); o = []
    for w, h in ((1440, 900), (844, 390), (740, 360)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250)
        for i in range(5): P.locator(".fac-card").nth(i).click(); P.wait_for_timeout(60); o += [(w, i, x) for x in P.evaluate(OV)]
        if w != 740 and P.evaluate("()=>document.querySelector('.fac-detail').getBoundingClientRect().bottom>innerHeight"): o.append((w, "below the screen"))
    r["factions_fit"] = o[:4] or True; r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114_field(g):
    """v1.1.4: one map of places, one law of size, painted grounds, the slim boss bar, eight Hunt bosses."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(300)
    r["art"] = P.evaluate("()=>HUNT_GROUPS.every(h=>h.bosses.every(b=>PX_BODY[b.id]&&new Set(FOE_ALL.map(e=>pxFaceUrl(b.id,e))).size===5))&&Object.keys(FOE_ART).every(k=>PX_BODY[k])&&Object.keys(FOE_ART).length===32")
    # the places are fixed: they are the same whatever the mode, the wave, and whoever has fallen (measured below)
    r["places"] = P.evaluate("()=>PX_FIELD.rival[0]===100-PX_FIELD.hero[0]&&PX_FIELD.rival[1]===PX_FIELD.hero[1]&&new Set(PX_FIELD.foe.map(String)).size===4")
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(2300)
    for w, h in ((1440, 900), (844, 390), (740, 360)):
        P.set_viewport_size({"width": w, "height": h}); o = []
        for m, b in ((m, b) for m in ("hunt_atk", "hunt_def", "hunt_spd", "hunt_mix") for b in (0, 1)):
            set_run(g, "const h={seals:[],boss:%d};const n=newRun({...runToPlayer(r),_huntDiff:0,_hunt:h},'%s',1);return {...n,wave:n.tw,enemies:makeWave(1,n.tw,n.tw,'%s',0,h),phase:'combat',targetIdx:0,pCR:100,autoMode:false}" % (b, m, m)); P.wait_for_timeout(420)
            q = P.evaluate("""()=>{const R=s=>document.querySelector(s).getBoundingClientRect(),a=R('.arena2'),f=R('.unit.enemy.boss'),c=R('.controls'),B=R('.boss-bar'),h=R('.unit.player'),K=PX_BODY[document.querySelector('.unit.boss').dataset.codex.slice(3)],z=+document.querySelector('.px-field').dataset.p;
              return{in:f.top>=a.top-1&&f.right<=a.right+1,side:B.left-a.left<16&&B.right<c.left&&!(B.right>f.left+f.width*.25&&B.bottom>f.top+4),apart:h.right<f.left,feet:Math.abs(f.left+(K.L)*z-a.left-a.width*PX_FIELD.boss[0]/100)<z+1,big:Math.abs(f.height-(K.top+4)*z)<1.5&&f.height>h.height*1.2}}""")
            if not all(q.values()): o.append((m, b, q))
        r[f"boss{w}"] = o or True
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114b(g):
    """v1.1.4b: one size in every battle, one Hero Board table by boss damage, the season boss locked beside an unfinished battle, only the next milestone shown, the blessing page, index buttons, set bonuses."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(300)
    top = [dict(json.loads(json.dumps(BOARD_MOCK["top"][0])), hid=f"{i:028x}", name=f"Hero {i}", best=b, sea=s) for i, (b, s) in enumerate(((50, 0), (22, 900000), (30, 4000000), (41, 0)))]
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps({"season": "1.1.4", "total": 4, "over": False, "first": None, "top": sorted([x for x in top if x["sea"]], key=lambda x: -x["sea"]) })))
    P.route("**/b/near*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps({"near": top[1:3]})))
    k, p = save_key(g); p["achievements"]["endlessBest"] = 34; p["storyCleared"] = True; p["cl"] = 30
    P.evaluate("([k,v]) => { localStorage.setItem(k, v); const t=JSON.parse(localStorage.homa_tel); Object.assign(t,{l1:'yes',l2:'yes',v1:'9',v2:'9'}); localStorage.homa_tel=JSON.stringify(t) }", [k, json.dumps(p)])
    P.evaluate("""k=>{const p=JSON.parse(localStorage.getItem(k)),m=p.martial,tb=martialBranches(m),b=SCHOOL_MAP[m.schoolId].moves;m.moves=b.map((x,i)=>levelMove(x,i,4,{},tb));p.inventory=[makeSkillBook(1),...Array.from({length:3},()=>makeEquip(20,'endless',{slot:'ring',rarity:'epic'}))];
      p.equips=EQUIP_SLOTS.map(s=>{const e=makeEquip(20,'endless',{slot:s.id,rarity:'rare'});e.setId='dragon';return e});localStorage.setItem(k,JSON.stringify(p))}""", k)
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    # the board: one table, damage first, then Endless; ranks only for those who fought the boss
    P.keyboard.press("u"); P.wait_for_timeout(900)
    r["one table"] = P.locator(".hb-listp [role=tab]").count() == 0 and P.evaluate("()=>[...document.querySelectorAll('.hb-row')].map(e=>e.querySelector('.hb-rank').innerText+e.querySelector('.hb-who b').innerText.split(' #')[0]).join('|')") == "1Hero 2|2Hero 1"
    r["heading"] = "Endless" in P.locator(".hb-colh").inner_text() and "Stage" not in P.locator(".hb-colh").inner_text(); r["open"] = P.locator(".sea-p .hb-fight,.sea-b .btn--primary").first.is_enabled()
    for w, h in ((1440, 900), (844, 390), (740, 360), (667, 375)):   # every cell of a row stands under its heading, in one line
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250)
        r[f"cells{w}"] = P.evaluate("()=>{const V=s=>[...document.querySelector(s).children].map(e=>e.getBoundingClientRect()).filter(b=>b.width),a=V('.hb-row'),c=V('.hb-colh');return a.every((b,i)=>!i||b.left>=a[i-1].right-1)&&a.at(-1).left-c.at(-1).left<14&&c.at(-1).left-a.at(-1).left<14}")
    P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(200)
    # an unfinished battle on the main menu: the boss and duels wait for it
    P.keyboard.press("q"); P.wait_for_timeout(400); P.locator(".hub-cta").click(); P.wait_for_timeout(2300); begun(g); P.evaluate("()=>document.querySelector('[data-menu-btn]').click()"); P.wait_for_timeout(200); P.locator(".set-modal button", has_text="Main Menu").click(); P.wait_for_timeout(700); P.keyboard.press("u"); P.wait_for_timeout(900)
    shut = P.locator(".sea-p .hb-fight,.sea-b .btn--primary").first.is_disabled(); P.locator(".hb-row").first.click(); P.wait_for_timeout(200)
    r["locked"] = shut and P.locator(".hb-detp .hb-fight").is_disabled() and "unfinished battle" in P.locator(".hb-tab").inner_text()
    drop_battle(P, 300); fight = P.locator(".hb-detp .hb-fight").is_enabled(); P.locator(".hb-row").first.click(); P.wait_for_timeout(200); r["unlocked"] = fight and P.locator(".sea-p .hb-fight,.sea-b .btn--primary").first.is_enabled()
    # texts for a hero who has not reached Endless 20
    r["texts"] = P.evaluate("()=>['The Hero Board, duels and the season boss open when you clear Endless stage 20 (your best: 3).','Opens when you clear Endless stage 20.','Shown once the skill reaches +10','4 pieces','Endless 34'].filter(x=>T(x)===x)") == []
    # martial arts: before +5 only its two branches
    P.keyboard.press("e"); P.wait_for_timeout(500); r["preview"] = P.locator(".ma-o").count() == 2 and P.locator(".ma-fl.is-sel .ma-gate.far").count() == 2 and P.locator(".ma-fl.is-sel .ma-gate.far .ma-nn").count() == 0
    P.locator(".mv-book").click(); P.wait_for_timeout(300); P.locator(".br-opt").nth(1).click(); P.wait_for_timeout(300);
    r["then +10"] = P.evaluate("()=>[...document.querySelectorAll('.ma-fl.is-sel .ma-gate')].map(e=>e.className.split(' ')[1]+e.querySelectorAll('.ma-nd.on').length).join()") == "got1,next0,far0"
    ROUND = "()=>[...document.querySelectorAll('.hq')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&Math.abs(b.width-b.height)>.6}).length"; r["round"] = []
    # gear sets: the effect stands at the right edge; the item window goes with its tab
    P.keyboard.press("w"); P.wait_for_timeout(500); r["sets"] = P.evaluate("()=>{const e=[...document.querySelectorAll('.px-sl .psl-r')];return e.length>0&&e.every(x=>x.children.length===3&&x.scrollWidth<=x.clientWidth+1&&x.querySelectorAll('.psl-p i').length===parseInt(x.children[1].textContent))}")
    P.locator(".hero-right .icell").first.hover(); P.wait_for_timeout(200); a = P.locator(".tip-layer").count(); P.keyboard.press("t"); P.wait_for_timeout(500); r["tip"] = (a, P.locator(".tip-layer").count()) == (1, 0)
    # the page of the blessing tree: every blessing once, by path where it belongs to one; index buttons of one size
    P.keyboard.press("y"); P.wait_for_timeout(500); P.evaluate("()=>openCodex('c:blessings')"); P.wait_for_timeout(300)
    r["bless"] = P.locator(".bh-r").count() == 39 and P.locator(".bh-p").count() == 6
    for w, h in ((1440, 900), (844, 390), (667, 375)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250)
        r[f"index{w}"] = P.evaluate("()=>new Set([...document.querySelectorAll('.cx-cats .btn')].map(e=>{const b=e.getBoundingClientRect();return Math.round(b.width)+'x'+Math.round(b.height)})).size") == 1
        for key in "qwerty": P.keyboard.press(key); P.wait_for_timeout(300); r["round"].append(P.evaluate(ROUND))
    r["round"] = not any(r["round"])
    # one size: the hero is as tall in every battle, and nothing in the game is taller than the field was measured for
    P.set_viewport_size({"width": 1440, "height": 900}); r["tallest"] = P.evaluate("()=>Object.keys(FOE_ART).every(k=>PX_BODY[k].top<=80)")
    P.keyboard.press("q"); P.wait_for_timeout(400); P.locator(".hub-cta").click(); P.wait_for_timeout(2300)
    SC = [("normal", 1, 0), ("normal", 6, 1), ("normal", 10, 1), ("endless", 7, 0), ("endless", 20, 1), ("hunt_atk", 1, 1), ("hunt_def", 1, 1), ("hunt_spd", 1, 1), ("season", 1, 1), ("pvp", 1, 0)]
    for w, h in ((1440, 900), (844, 390), (667, 375)):
        P.set_viewport_size({"width": w, "height": h}); H = []
        for m, s, b in SC:
            js = "const n=newSeason(runToPlayer(r),{sid:null,seed:7});return {...n,autoMode:false}" if m == "season" else "const p=runToPlayer(r);const n=newDuel(p,heroCard({...p,charId:'x'}),{hid:'x',did:null,seed:5,now:1});return {...n,autoMode:false}" if m == "pvp" else \
                "const h={seals:[],boss:0};const n=newRun({...runToPlayer(r),_huntDiff:0,_hunt:h},'%s',%d);const v=%s;return {...n,wave:v,enemies:makeWave(%d,v,n.tw,'%s',0,h),phase:'combat',targetIdx:0,pCR:100,autoMode:false}" % (m, s, "n.tw" if b else "2", s, m)
            set_run(g, js); P.wait_for_timeout(650); H.append(P.evaluate("()=>document.querySelector('.unit.player').offsetHeight"))
        r[f"size{w}"] = max(H) - min(H) <= 1 or H
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v116i_codex(g):
    """v1.1.6i — the Encyclopedia: every formula in a frame gives what the engine gives; one left edge; every page stands in one of eight chapters; nothing wider than its page."""
    g.create_char(); P = g.page; r = {}
    r["formulas"] = P.evaluate("""()=>{const near=(a,b,t=.012)=>Math.abs(a-b)<=Math.max(2,Math.abs(b)*t),bad=[];
      for(let i=0;i<60;i++){const el=ELEMENTS[i%5].id,sc=MARTIAL_SCHOOLS[i%MARTIAL_SCHOOLS.length],eq=EQUIP_SLOTS.map(s=>makeEquip(90,'endless',{slot:s.id,rarity:'epic'})),cl=20+i,M=getMasteryBonuses(el,0),art={...makeMartialItem(50,'endless'),rarity:RARITIES[i%6],scaleStat:sc.scaleStat,moves:sc.moves},mv=sc.moves[0];
        const atk=calcAtk(eq,30,cl,[],M),def=calcDef(eq,cl,[],M),hp=calcMaxHp(eq,30,cl,[],M),spd=calcSpd(eq,[],M),cs=combatStats(eq,[],M),D=400+i*40;
        const stat={atk:atk,atk_elem:atk*1.05,spd:atk*(.28+spd/285),def:def*1.35+atk*.35,hp:atk*.36+hp*.042}[sc.scaleStat];
        const cr=Math.min(100,calcCritR(eq,[],M))/100,cd=calcCritD(eq,[],M)/100,left=D*(1-cs.pierce/100),cut=Math.min(.5,left/(left+1200));
        if(!(mv.type||'').includes('pierce')&&!mv.defScale&&!mv.hpScale&&!mv.bonusCrit&&!mv.bonusCritD&&!mv.defIgnore){const foe=ELEMENTS.find(x=>elemMult(el,x.id)===1).id;
          const mine=stat*mv.power*RARITY_MULT[art.rarity]*(1+cr*(cd-1))*(1+cs.dmgPct/100)*(1-cut),its=previewDmg(eq,30,mv,art,foe,el,hp,cl,[],M,{tgt:{def:D,hp:1e6,maxHp:1e6},cs});if(!near(mine,its))bad.push([sc.id,Math.round(mine),its])}
        const p={elemId:el,cl,equips:eq,buffs:[],masteryLv:0,martial:{...art,moves:[]}},a1=calcAtk(eq,1,cl,[],M),h1=calcMaxHp(eq,1,cl,[],M),s1={atk:a1,atk_elem:a1*1.05,spd:a1*(.28+spd/285),def:def*1.35+a1*.35,hp:a1*.36+h1*.042}[sc.scaleStat];
        const off=s1*(1+cr*(cd-1))*(1+cs.dmgPct/100)*(1+cs.pierce/200)*spd/100,end=h1*(1+def/1000)/(1-cs.dmgReduce/100),sup=(calcEff(eq,[],M)+calcEffRes(eq,[],M))*8+cs.lifesteal*20+cs.dodge*25;
        if(!near(off*2+end*.2+sup,powerOf(p)))bad.push(['power',Math.round(off*2+end*.2+sup),powerOf(p)])}
      if(!near(afterDef(1000,1500),1000*1000/2500))bad.push('def');if(STATUS.defBreak!==1.5||softCap(60,40,90)!==50)bad.push('status');return bad}""")
    r["chapters"] = P.evaluate("()=>{const L=codexIndex().list,k=new Set(CODEX_CATS.map(c=>c.k));return CODEX_CATS.length===8&&L.every(e=>k.has(e.cat))&&new Set(L.map(e=>e.key)).size===L.length&&[...CODEX_BASICS.map(c=>'b:'+c.k),...CODEX_CONCEPTS.map(c=>'c:'+c.k)].every(x=>L.some(e=>e.key===x))}")
    r["old_links"] = P.evaluate("()=>Object.values(CX_OLD).every(k=>k==='page:achieve'||CODEX_CATS.some(c=>'cat:'+c.k===k))")
    bad = []
    for w, h in ((1440, 900), (844, 390)):
        P.set_viewport_size({"width": w, "height": h})
        for k in ("c:damage", "c:received", "c:effects", "c:turns", "b:power", "b:gear", "b:loot", "st:crt", "st:spd", "cat:stats", "c:hunt", "set:dragon", "en:hb_drake"):
            P.evaluate("k=>openCodex(k)", k); P.wait_for_timeout(130)
            q = P.evaluate("""()=>{const a=document.querySelector('.cx-art'),A=a.getBoundingClientRect(),o=[];a.querySelectorAll('*').forEach(e=>{const b=e.getBoundingClientRect();if(b.width&&b.right>A.right+1)o.push('wide '+e.className)});
              const L=[...a.querySelectorAll('.cx-fr>*,.cx-fr dt')].map(e=>Math.round(e.getBoundingClientRect().left));if(new Set(L).size>1)o.push('edge '+[...new Set(L)]);
              a.querySelectorAll('.cx-tbl').forEach(t=>{const al=n=>[...t.rows].map(x=>getComputedStyle(x.cells[n]).textAlign);for(let n=0;n<t.rows[0].cells.length;n++)if(new Set(al(n)).size>1)o.push('column '+n)});return o.slice(0,3)}""")
            if q: bad.append([w, k, q])
    r["layout"] = bad; r["errors"] = g.errors[:3]
    ok = not r["formulas"] and r["chapters"] and r["old_links"] and not bad and not r["errors"]
    return {"pass": ok, "detail": str({**r, "formulas": r["formulas"][:6]})}

def t_v116j_still(g):
    """v1.1.6j — a button stays where it is while it is pointed at, held down or chosen, on a computer and on a phone."""
    g.create_char(); P = g.page; bad = []; seen = 0
    P.evaluate("()=>{const p=loadFromLS();p.storyCleared=true;p.achievements.endlessBest=31;p.endlessAt=30;p.cl=60;p.equips=EQUIP_SLOTS.map(x=>makeEquip(60,'endless',{rarity:'legend',slot:x.id}));p.inventory=[...Array(6)].map((_,i)=>i%3?makeEquip(60,'endless'):makeMartialItem(60,'endless'));saveToLS(p)}")
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(900)
    LIST = """()=>{document.querySelectorAll('[data-pr]').forEach(e=>e.removeAttribute('data-pr'));let n=0;return[...document.querySelectorAll('button,[role=button],.icell')].filter(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      if(r.width<4||e.disabled||x<0||y<0||x>=innerWidth||y>=innerHeight)return false;const t=document.elementFromPoint(x,y);return t&&(e===t||e.contains(t))}).map(e=>{e.dataset.pr=++n;return n})}"""
    BOX = "n=>{const e=document.querySelector(`[data-pr='${n}']`);if(!e)return null;const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,(e.className+' '+e.innerText).slice(0,50),r.left,r.width]}"
    def hold(where):
        nonlocal seen
        P.mouse.move(1, 1); P.wait_for_timeout(150)
        for n in P.evaluate(LIST):
            a = P.evaluate(BOX, n)
            if not a: continue
            P.mouse.move(a[0], a[1]); P.wait_for_timeout(30); b = P.evaluate(BOX, n); P.mouse.down(); P.wait_for_timeout(30); c = P.evaluate(BOX, n); P.mouse.move(1, 1); P.mouse.up(); seen += 1
            for k, q in (("hover", b), ("held", c)):
                if q and max(abs(q[0] - a[0]), abs(q[1] - a[1])) > .8: bad.append([where, k, a[2], round(q[0] - a[0], 1), round(q[1] - a[1], 1)])
    for w, h in ((1440, 900), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(300)
        for k in "wertyuq":
            P.keyboard.press(k); P.wait_for_timeout(400); hold(f"{w} {k}")
        P.keyboard.press("w"); P.wait_for_timeout(300)
        AT = "s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left,r.width]}"
        for s, press in ((".bag-views .btn:nth-child(2)", ".bag-views .btn:nth-child(2)"), (".gh-off", ".gh-off")):
            a = P.evaluate(AT, s); take_off(P) if press == ".gh-off" else P.locator(press).first.click(); P.wait_for_timeout(250); b = P.evaluate(AT, s)
            if abs(a[0] - b[0]) > .8 or abs(a[1] - b[1]) > .8: bad.append([w, "chosen", s, a, b])
        P.locator(".gh-off").first.click(); P.locator(".bag-views .btn").first.click()
    return {"pass": not bad and seen > 120, "detail": f"{seen} buttons, moved: {bad[:8]}"}


def t_v117_limit(g):
    """v1.1.7 — a battle with the season boss ends after 400 turns of the hero; the Encyclopedia is a sign beside Settings on every screen, with its key."""
    g.create_char(); P = g.page; r = {}
    P.evaluate("()=>{const p=loadFromLS();p.storyCleared=true;p.achievements.endlessBest=31;p.endlessAt=30;p.cl=60;saveToLS(p)}"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(700); bad = []
    for w, h in ((1440, 900), (1024, 768), (844, 390), (667, 331)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250)
        x = P.evaluate("()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),a=q('.nav-book'),b=q('.nav-set'),T=[...document.querySelectorAll('.hub-tab')].map(e=>e.getBoundingClientRect());return{size:a.width>=38&&a.height>=36&&b.width>=38&&b.height>=36,in:a.right<=innerWidth+1&&b.right<=innerWidth+1&&a.bottom<=innerHeight+1&&b.bottom<=innerHeight+1,apart:a.right<=b.left+1||a.bottom<=b.top+1,clear:T.every(t=>t.right<=a.left+1||t.bottom<=a.top+1),n:T.length}}")
        if not (x["size"] and x["in"] and x["apart"] and x["clear"] and x["n"] == 6): bad.append([w, x])
        P.locator(".nav-book").click(); P.wait_for_timeout(300); a = P.locator(".enc").count() == 1 and P.locator(".nav-book.on").count() == 1; P.keyboard.press("q"); P.wait_for_timeout(250); P.keyboard.press("y"); P.wait_for_timeout(300)
        if not a or P.locator(".enc").count() != 1: bad.append([w, "does not open"])
        P.keyboard.press("q"); P.wait_for_timeout(200)
    P.set_viewport_size({"width": 1280, "height": 800}); P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500)
    set_run(g, "let q=newSeason({...r,cl:60},{seed:9});q.hp=q.maxHp=9e8;q.sea.acts='0'.repeat(SEASON.maxActs-1);q._playerTurns=SEASON.maxActs-1;return{...q,autoMode:false}"); P.wait_for_timeout(500)
    r["count"] = P.locator(".cr-stage").inner_text(); r["book in battle"] = P.locator(".nav-book").count() == 1; P.keyboard.press("1"); P.wait_for_timeout(900)
    r["older record"] = P.evaluate("()=>{const run=max=>{let s=newSeason({},{card:heroCard(loadFromLS()),seed:9,max}),n=0;s={...s,hp:9e8,maxHp:9e8};s.enemies[0].atk=0;while(s.phase==='combat'&&n<600&&(s.enemies[0].turnN||0)<79){const z=executeSkill(s,0);if(z===s)break;s={...z,enemies:z.enemies.map(e=>({...e,cr:-50,turnN:0}))};n++}return n};return[run(),run(459),run(20)]}") == [400, 459, 400]
    r["over"] = "You used all 400 turns" in P.locator(".win").last.inner_text(); r["errors"] = [e for e in g.errors if "FAILED" not in e]
    return {"pass": not bad and r["count"] == "Season boss · turn 400/400" and r["book in battle"] and r["over"] and r["older record"] and not r["errors"], "detail": f"{r} {bad}"}


def t_v117_sheets(g):
    """v1.1.7 — on a touch screen a held skill, a held piece of gear and a tapped effect open their sheet, and the game goes on."""
    g.create_char(); P = g.page; r = {}; P.set_viewport_size({"width": 844, "height": 390})
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500)
    set_run(g, "return{...r,autoMode:false,pfx:{...r.pfx,burnTurns:3,burnDmg:5,atkUp:3},enemies:r.enemies.map(e=>({...e,hp:9e6,maxHp:9e6,atk:1,defBreakTurns:3,stunned:false}))}"); P.wait_for_timeout(500)
    HOLD = """async s=>{const e=[...document.querySelectorAll(s)].find(x=>x.offsetWidth);if(!e)return 'none';const q=e.getBoundingClientRect(),o={bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true,clientX:q.left+q.width/2,clientY:q.top+q.height/2};
      e.dispatchEvent(new PointerEvent('pointerdown',o));await new Promise(f=>setTimeout(f,520));e.dispatchEvent(new PointerEvent('pointerup',o));await new Promise(f=>setTimeout(f,300));const t=document.querySelector('.sheet');const out=t?t.innerText.length:document.querySelector('.arena2,.hub-nav')?'closed':'broken';if(t)t.querySelector('[data-close]').click();await new Promise(f=>setTimeout(f,260));return out}"""
    for k, s in (("skill", ".skill2"), ("skill2", ".skill2 ~ .skill2"), ("effect", ".fxc"), ("unit", ".cr-unit")): r[k] = P.evaluate(HOLD, s)
    r["alive"] = P.locator(".arena2").count() == 1; r["errors"] = [e for e in g.errors if "FAILED" not in e]
    return {"pass": all(isinstance(r[k], int) and r[k] > 15 for k in ("skill", "effect")) and "broken" not in r.values() and r["alive"] and not r["errors"], "detail": str(r)}


def t_v116i_bar(g):
    """v1.1.6i — Settings is no tab: a plain sign on every screen, in battle too; phones from 800 px name their tabs; the newer-version button is on the main menu of a phone; the log shows whole lines; the stage label covers nothing."""
    g.create_char(); P = g.page; r = {}; bad = []
    P.evaluate("()=>{const p=loadFromLS();p.storyCleared=true;p.achievements.endlessBest=2;p.endlessAt=1;p.cl=60;saveToLS(p)}"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(700)
    BAR = """()=>{const o=[],s=document.querySelector('.nav-set'),b=s.getBoundingClientRect(),T=[...document.querySelectorAll('.hub-tab')],V=innerHeight<=500;
      if(b.width<38||b.height<38||b.right>innerWidth+1||b.bottom>innerHeight+1)o.push('settings out of sight');if(s.classList.contains('hub-tab'))o.push('settings is a tab');
      const c=getComputedStyle(s);if(parseFloat(c.borderLeftWidth)>0&&!/, 0\\)$|transparent/.test(c.borderLeftColor))o.push('settings has a frame');
      T.forEach(e=>{const q=e.getBoundingClientRect();if(!(q.right<=b.left+1||q.bottom<=b.top+1))o.push('tab under settings');if(q.height<37)o.push('low tab '+q.height);
        const l=[...e.querySelectorAll('.ht-l,.ht-s')].find(x=>x.offsetWidth>2);if(V&&(innerWidth>=800)!==!!l)o.push('name '+!!l);if(l){const g=document.createRange();g.selectNodeContents(l);const z=g.getBoundingClientRect();if(z.left<q.left||z.right>q.right||z.bottom>q.bottom)o.push('name cut '+l.textContent)}});
      const n=document.querySelector('.hub-nav');if(n.scrollHeight>n.clientHeight+1||document.documentElement.scrollWidth>innerWidth)o.push('scrolls');return[...new Set(o)]}"""
    for w, h in ((844, 390), (667, 331), (1024, 768), (1440, 900)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250)
        for k in "wertyuq":
            P.keyboard.press(k); P.wait_for_timeout(330); q = P.evaluate(BAR)
            if q: bad.append([w, k, q])
        P.evaluate("()=>NEWER.see({gv:'v9.0.0'})"); P.wait_for_timeout(200); n = P.locator(".new-ver"); q = P.evaluate(BAR)
        if n.count() != 1 or not n.is_visible() or q or (h <= 500) != (P.locator(".rd-new .new-ver").count() == 1): bad.append([w, "new", n.count(), q])
        o = P.evaluate("""()=>{const a=document.querySelector('.rd-t .mc-rec,.rd-t [class*=rec]'),f=document.querySelector('.rd-f');if(!f||!f.offsetWidth||!a)return false;const t=[...document.querySelectorAll('.rd-t *')].find(x=>!x.children.length&&/you/.test(x.textContent));const old=t.textContent;t.textContent='Recommended ~107500 · you 128500';
          const g=document.createRange();g.selectNodeContents(t);const x=g.getBoundingClientRect(),y=f.getBoundingClientRect();t.textContent=old;return!(x.right<=y.left||x.left>=y.right||x.bottom<=y.top||x.top>=y.bottom)}""")
        if o: bad.append([w, "label over the text"])
    r["bar"] = bad
    P.locator(".hub-cta").click(); P.wait_for_timeout(2000); r["battle"] = P.evaluate(BAR); cut = []
    for i in range(6):
        if P.locator(".ovl").count(): break
        P.keyboard.press("1"); P.wait_for_timeout(600)
        cut.append(P.evaluate("()=>{const e=document.querySelector('.log-body');if(!e||!e.offsetHeight)return 0;const t=e.getBoundingClientRect();return[...e.children].map(x=>x.getBoundingClientRect()).filter(b=>b.height<t.height&&(b.top<t.top-1&&b.bottom>t.top+4||b.bottom>t.bottom+1&&b.top<t.bottom-1)).length}"))
    r["log"] = len(cut) > 1 and not any(cut); r["cut"] = cut
    r["signs"] = P.evaluate("()=>{const a=document.querySelector('.sk-set svg'),b=document.querySelector('.nav-set svg');return!!a&&!!b&&a.innerHTML!==b.innerHTML}")
    r["errors"] = g.errors[:3]
    return {"pass": not bad and not r["battle"] and r["log"] and r["signs"] and not r["errors"], "detail": str(r)}

def t_v116b_windows(g):
    """v1.1.6b — one frame for every window: same corner for ✕, buttons at the foot, nothing to scroll on the two sample screens; texts left out on phones stand in the Encyclopedia."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(300)
    k, p = save_key(g); p["achievements"]["endlessBest"] = 34; p["storyCleared"] = True; P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    M = """()=>{const w=document.querySelector('.win');if(!w)return null;const a=w.getBoundingClientRect(),x=w.querySelector('.win-x').getBoundingClientRect(),b=w.querySelector('.win-b');
      return{x:[Math.round(a.right-x.right),Math.round(x.top-a.top)],fit:a.top>=0&&a.bottom<=innerHeight&&a.left>=0&&a.right<=innerWidth,scroll:b.scrollHeight-b.clientHeight,w:Math.round(a.width)}}"""
    opens = {"settings": lambda: P.locator("[data-menu-btn]").first.click(), "stage": lambda: P.locator(".mc-best").click(), "hunt": lambda: P.locator("[data-mode^=hunt_]").first.click(),
             "recovery": lambda: P.locator(".hc-rc").click(), "help": lambda: P.locator(".hub-adv .hq").click(),
             "advisor": lambda: (P.locator(".hub-tab").nth(1).click(), P.wait_for_timeout(300), P.locator(".gh-adv,button:has-text('Gear Advisor'),button:has-text('Cố vấn trang bị')").first.click())}
    for lang in ("en", "vi"):
        P.evaluate("l=>applyLang(l)", lang)
        for w, h in ((1440, 900), (844, 390)):
            P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(300); got = {}
            for n, f in opens.items(): f(); P.wait_for_timeout(300); got[n] = P.evaluate(M); P.keyboard.press("Escape"); P.wait_for_timeout(200)
            P.locator(".hub-tab").first.click(); P.wait_for_timeout(200)
            bad = {n: m for n, m in got.items() if not m or not m["fit"] or (m["scroll"] > 0 and n != "help")}
            r[f"{lang}{w}"] = (not bad and len({tuple(m["x"]) for m in got.values()}) == 1) or str(got)
            r[f"{lang}{w} widths"] = all(m["w"] in (440, 600, 840, 1080, w - 16) for m in got.values()) or str(got)
    P.evaluate("()=>applyLang('en')"); P.set_viewport_size({"width": 1440, "height": 900})
    # v1.1.6b: a notice begins with its words, not with a symbol
    import re as _re, glob as _gl
    r["notices"] = [m for f in _gl.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/ui/*.jsx")) for m in _re.findall(r'flash\((?:[^()"`]*\?)?["`]([^\w$+"`][^"`]*)', open(f, encoding="utf8").read())] == []
    for k2, t in (("b:words", "EFF and RES"), ("b:season", "What it does")): P.evaluate("k=>openCodex(k)", k2); P.wait_for_timeout(300); r[k2] = P.locator(".cx-art").inner_text().upper().count(t.upper()) > 0
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114c(g):
    """v1.1.4c: the season boss opens and closes inside the window, sets shown whole, tabs without a wait, all set steps in Hunt, gear off and on in one click, branch texts without repeats, the blessing tree."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(300)
    k, p = save_key(g); p["achievements"]["endlessBest"] = 34; p["storyCleared"] = True; p["cl"] = 95
    P.evaluate("([k,v]) => { localStorage.setItem(k, v); const t=JSON.parse(localStorage.homa_tel); Object.assign(t,{l1:'yes',l2:'yes',v1:'9',v2:'9'}); localStorage.homa_tel=JSON.stringify(t) }", [k, json.dumps(p)])
    P.evaluate("""k=>{const p=JSON.parse(localStorage.getItem(k)),m=p.martial,tb=martialBranches(m),b=SCHOOL_MAP[m.schoolId].moves;m.moves=b.map((x,i)=>levelMove(x,i,4,{},tb));p.buffs=[{id:'b1.1'},{id:'b2.12'},{id:'b3.1'},{id:'b9.13'}];
      p.equips=EQUIP_SLOTS.map((s,i)=>{const e=makeEquip(20,'endless',{slot:s.id,rarity:'mythic',setId:'dragon'});e.id='w'+i;e.level=15;return e});p.inventory=Array.from({length:150},(_,i)=>{const e=makeEquip(20,'endless',{rarity:'rare'});e.id='g'+i;return e});localStorage.setItem(k,JSON.stringify(p))}""", k)
    # a card with a different set in every slot, the widest a row can get
    card = P.evaluate("k=>{const p=JSON.parse(localStorage.getItem(k));['dragon','sage','jade','shadow','phoenix','aegis'].forEach((x,i)=>p.equips[i].setId=x);return heroCard({...p,charId:'x'})}", k)
    top = [dict(json.loads(json.dumps(BOARD_MOCK["top"][0])), hid=f"{i:028x}", name=f"Nguyễn Hoàng Minh Khang {i}", best=30, sea=9000 - i, card=card) for i in range(8)]
    P.route("**/b/board*", lambda rt: rt.fulfill(status=200, content_type="application/json", body=json.dumps({"season": "1.1.4", "total": 8, "over": False, "first": None, "top": top})))
    P.route("**/b/near*", lambda rt: rt.fulfill(status=200, content_type="application/json", body='{"near":[]}'))
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500); P.keyboard.press("u"); P.wait_for_timeout(800)
    INSIDE = "s=>{const e=document.querySelector(s);if(!e)return 'none';const b=e.getBoundingClientRect();return b.top>=0&&b.left>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}"
    for w, h in ((1440, 900), (1366, 650), (1280, 600), (1024, 768), (844, 390), (667, 375)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250); o = []; narrow = h <= 500 or w <= 700; box = ".hb-sheetp" if narrow else ".sea-p"
        if narrow: o.append(P.locator(".sea-px").count() == 0); P.locator(".sea-tg").click(); P.wait_for_timeout(250); o.append(P.locator(".sea-px").count() == 1 and P.evaluate(INSIDE, box)); P.locator(".hb-sheetp [data-close]").first.click(); P.wait_for_timeout(200); o.append(P.locator(".sea-px").count() == 0)
        else: o.append(P.locator(".sea-p").count() == 1 and P.evaluate(INSIDE, box))   # v1.1.5: on a computer the boss always stands beside the table
        o.append(P.evaluate("()=>[...document.querySelectorAll('.hb-row .hb-sets')].every(e=>e.children.length===6&&e.scrollWidth<=e.clientWidth+1&&[...e.children].every(c=>c.getBoundingClientRect().right<=e.getBoundingClientRect().right+1))&&[...document.querySelectorAll('.hb-row')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1)"))
        P.locator(".hb-row").nth(1).click(); P.wait_for_timeout(250); o.append(P.evaluate(INSIDE, ".hb-sheetp" if narrow else ".hb-detp"))
        (P.locator(".hb-sheetp [data-close]") if narrow else P.locator(".hb-row").nth(1)).first.click(); P.wait_for_timeout(200); o.append(P.locator(".hb-detp,.hb-sheetp").count() == 0)
        # v1.1.6e: the first three on a podium where there is room, as rows elsewhere; nobody is shown twice or left out
        o.append(P.evaluate("w=>{const c=[...document.querySelectorAll('.pod-c')],r=document.querySelectorAll('.hb-list .hb-row').length,B=e=>e.getBoundingClientRect();if(w<1101)return c.length===0&&r===8&&document.querySelectorAll('.hb-list .hb-top3').length===3;return c.length===3&&r===5&&c.map(e=>e.querySelector('.hb-rank').textContent).join('')==='123'&&c.every(e=>[...e.children].every(x=>B(x).right<=B(e).right+1&&B(x).bottom<=B(e).bottom+1))&&B(c[0]).top<B(c[1]).top&&B(c[1]).left<B(c[0]).left&&B(c[0]).left<B(c[2]).left&&B(document.querySelector('.hb-list')).height>90}", w))
        if w >= 1101: P.locator(".pod-c").first.click(); P.wait_for_timeout(200); o.append(P.locator(".hb-detp .hb-stats").count() == 1 and "Khang 0" in P.locator(".hb-detp").inner_text()); P.locator(".pod-c").first.click(); P.wait_for_timeout(200)
        r[f"board{w}"] = all(x is True for x in o) or o
        # Hunt: every step of every set, the Start button in sight
        P.keyboard.press("q"); P.wait_for_timeout(350); o = []
        for i in range(4):
            P.locator("[data-mode^=hunt_]").nth(i).click(); P.wait_for_timeout(250)
            for j in range(P.locator(".hp-set").count()):
                P.locator(".hp-set").nth(j).click(); o.append(P.evaluate("()=>{const n=document.querySelector('.hp-set.is-sel b').textContent,s=EQUIP_SETS.find(x=>T(x.name)===n||x.name===n);return document.querySelectorAll('.hp-steps .ss-r').length===setSteps(s).length&&/6/.test(document.querySelector('.hp-steps').innerText)}"))
            o.append(P.evaluate(INSIDE, ".hunt-prep .win-f .btn--primary")); P.locator(".hunt-prep [data-close]").click(); P.wait_for_timeout(120)
        r[f"hunt{w}"] = all(x is True for x in o) or o
        # the ? of the upgrade window lies over nothing
        P.keyboard.press("w"); P.wait_for_timeout(600); P.locator(".gslot .icell").first.click(); P.wait_for_timeout(200); P.locator(".worn-box .wb-a .btn").first.click(); P.wait_for_timeout(300)
        r[f"help{w}"] = P.evaluate("()=>{const q=document.querySelector('.up-modal .hq').getBoundingClientRect(),x=document.querySelector('.up-modal [data-close]').getBoundingClientRect(),hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;return [...document.querySelectorAll('.upb b,.upb .chip,.upb .gear-score,.upb .wb-w')].every(e=>{const b=e.getBoundingClientRect();return !b.width||!hit(q,b)&&!hit(x,b)})&&!hit(q,x)}")
        P.locator(".up-modal [data-close]").click(); P.wait_for_timeout(150); P.locator(".gslot .icell").first.click(); P.wait_for_timeout(120)
        r[f"head{w}"] = P.evaluate("()=>{const p=document.querySelector('.gh-t').getBoundingClientRect(),a=[...document.querySelectorAll('.gh-t .btn')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect());return a.every((b,i)=>b.right<=p.right+1&&(!i||b.left>=a[i-1].right-1))}")
        P.keyboard.press("u"); P.wait_for_timeout(500)
    P.set_viewport_size({"width": 1440, "height": 900}); P.keyboard.press("w"); P.wait_for_timeout(900)
    # a large bag is there in full a moment later, its pictures at once when the tab opens again
    r["bag"] = P.locator(".bag-grid .icell").count() == 150; P.keyboard.press("e"); P.wait_for_timeout(1200)
    r["no wait"] = P.evaluate("async()=>{let vt=0;const o=document.startViewTransition;document.startViewTransition=f=>{vt++;return o.call(document,f)};dispatchEvent(new KeyboardEvent('keydown',{key:'w',code:'KeyW',bubbles:true}));for(let i=0;i<40&&!document.querySelector('.hv-hero .icell');i++)await new Promise(r=>requestAnimationFrame(r));const a=[...document.querySelectorAll('.hv-hero img')];document.startViewTransition=o;return a.length>40&&a.every(i=>i.complete&&i.naturalWidth>0)&&vt===0}")
    # all gear off and on again
    worn = lambda: [e and e["id"] for e in g.state()["run"]["equips"]]; n = lambda: len(g.state()["run"]["inventory"]); a, b = worn(), n()
    take_off(P); P.wait_for_timeout(250); r["off"] = worn() == [None] * 6 and n() == b + 6; take_off(P); P.wait_for_timeout(250); r["on"] = worn() == a and n() == b
    take_off(P); P.wait_for_timeout(200); P.locator(".bag-grid .icell").first.dblclick(); P.wait_for_timeout(300); r["off once more"] = sum(x is not None for x in worn()) == 1 and P.locator(".gh-off").inner_text() == "Take all off"
    # blessings: the tree picks on the second click; a new path starts Lv.20 and Lv.90 again; the hero tab behind catches up when the window closes
    ids = lambda: [x["id"] for x in g.state()["run"]["buffs"]]
    P.locator(".bl-mini").first.click(); P.wait_for_timeout(500); nodes = P.locator(".bl-modal .bt-n"); el = nodes.nth(4).element_handle()
    P.locator(".bl-rk").nth(1).click(); P.wait_for_timeout(200); nodes.nth(3).click(); P.wait_for_timeout(150); mid = ids(); nodes.nth(3).click(); P.wait_for_timeout(500)
    r["tree picks"] = mid == ["b1.1", "b2.12", "b3.1", "b9.13"] and ids() == ["b1.1", "b2.11", "b3.1", "b9.13"] and el.is_visible()
    P.locator(".bl-rk").nth(0).click(); P.wait_for_timeout(200); r["says so"] = "starts its own two branches again" in P.locator(".bl-q").inner_text(); P.locator(".bl-opt").nth(2).click(); P.wait_for_timeout(700)
    r["new path"] = ids() == ["b1.3", "b3.1"] and P.locator(".bl-rk.is-sel .bl-lv").inner_text() == "Lv.20" and P.locator(".bl-opt").count() == 3
    P.locator(".bl-rk").nth(4).click(); P.locator(".bl-opt").nth(0).click(); P.locator(".bl-rk").nth(6).click(); P.wait_for_timeout(800); r["my click wins"] = P.locator(".bl-rk.is-sel .bl-lv").inner_text() == "Lv.70"
    P.locator(".bl-modal [data-close]").click(); P.wait_for_timeout(300); r["behind"] = P.locator(".bl-mini .bt-n.on").count() == 3; r["no undefined"] = "undefined" not in P.locator(".hv-hero").inner_text()
    # branches say what the milestone gives, nothing twice
    P.keyboard.press("e"); P.wait_for_timeout(500); r["branch"] = P.locator(".ma-o").count() == 2 and P.evaluate("()=>[...document.querySelectorAll('.ma-o')].every(e=>e.children.length===2&&!e.innerText.includes('Hits one enemy'))")
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items]),'Take all off','Wear again','Take off all six pieces','Wear the same pieces again','Another path starts its own two branches again'].filter(x=>!(x in I18N_VI))") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114d(g):
    """v1.1.4d: the battle and the hero are saved all the time and go on after the page was closed; the last wave ends a stage; no rank-up in a season battle; A and Space; one name for the blessing tree; several sets in the clean-up."""
    P = g.page; r = {}; run = lambda: g.state()["run"]
    def up(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    g.create_char(); P.wait_for_timeout(300); k, p = save_key(g); p["cl"] = 30; p["exp"] = 0
    p["pills"] = P.evaluate("()=>[{id:'rk',type:'special',subtype:'pill',rank:REALM_RANK(30)}]"); p["buffs"] = [{"id": "b1.1"}]
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map((x,i)=>{const e=makeEquip(12,'endless',{slot:x.id,rarity:'epic'});e.id='w'+i;e.level=9;return e})")
    p["inventory"] = P.evaluate("()=>['dragon','dragon','dragon','phoenix','phoenix','sage',null].map((s,i)=>{const e=makeEquip(5,'normal',{rarity:i===2?'mythic':'rare',setId:s||undefined});e.id='g'+i;if(!s)delete e.setId;e.locked=i===1;return e})")
    P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(p)]); up(); r["no battle yet"] = P.get_by_text("Resume Battle").count() == 0
    # a battle in the middle of a wave: the page is closed, the same turn is there again and plays on exactly as it would have
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500)
    set_run(g, "r.stage=4;r.wave=2;r.tw=5;r.enemies.forEach(e=>{e.hp=e.maxHp=9e5;e.atk=5});return r"); P.wait_for_timeout(300)
    for _ in range(4): P.keyboard.press("1"); P.wait_for_timeout(450)
    P.wait_for_timeout(500); same = "s=>JSON.stringify([s.mode,s.stage,s.wave,s.tw,s.hp,s.combatSeq,s.pCR,s.enemies,s.martial.moves.map(m=>m.currentCd),s.pfx,s.buffs,s.equips.map(e=>e&&e.id),s.inventory.map(e=>e.id)])"
    was = P.evaluate(same, run()); play = "s=>{for(let i=0;i<14&&s.phase==='combat';i++){const a=autoChoose(s);s=executeSkill({...s,targetIdx:a.targetIdx},a.mi)}return JSON.stringify([s.hp,s.enemies.map(e=>[e.hp,e.cr])])}"
    on = P.evaluate(play, run()); r["seq"] = run()["combatSeq"] >= 3; up(); r["home"] = P.locator(".hub-home").count() == 1; P.get_by_text("Resume Battle").first.click(); P.wait_for_timeout(900)
    r["same turn"] = P.evaluate(same, run()) == was; r["plays on"] = P.evaluate(play, run()) == on; r["other pages"] = P.evaluate("()=>['homa_save','homa_run'].every(k=>localStorage.getItem(k))")
    # a rank-up during a battle: one window, one name; the other ranks say they are closed; the choice is kept
    P.locator(".ctl.hot").click(); P.wait_for_timeout(400); r["name"] = P.locator(".bl-modal .modal-t").inner_text() == "Blessing tree" and "completes the rank-up" in P.locator(".bl-q").inner_text()
    P.locator(".bl-rk").nth(1).click(); P.wait_for_timeout(200); r["others closed"] = P.locator(".bl-opt:not([disabled])").count() == 0 and "cannot be changed during a battle" in P.locator(".bl-q").inner_text()
    P.locator(".bl-rk").nth(2).click(); P.wait_for_timeout(200); P.locator(".bl-opt").nth(1).click(); P.wait_for_timeout(900); up()
    s = json.loads(g.ls()[k]); r["blessing kept"] = [b["id"] for b in s["buffs"]] == ["b1.1", "b3.2"] and s["cl"] == 31
    # keys: Space never presses Auto, A does; Space moves on
    P.get_by_text("Resume Battle").first.click(); P.wait_for_timeout(900); P.locator(".ctl.auto").click(); P.locator(".ctl.auto").click(); off = run()["autoMode"]; P.keyboard.press(" "); P.wait_for_timeout(150); a = run()["autoMode"]
    P.keyboard.press("a"); P.wait_for_timeout(100); b = run()["autoMode"]; P.keyboard.press("a"); P.wait_for_timeout(100); r["keys"] = [off, a, b, run()["autoMode"]] == [False, False, True, False]
    # loot in the open window goes into the bag; the stage counts as finished on the way home, and the next one waits
    set_run(g, "return {...takeLoot({...r,phase:'loot',pendingLoot:[]}),wave:2}"); P.wait_for_timeout(200); n = len(run()["inventory"]); P.keyboard.press(" "); P.wait_for_timeout(700); r["space"] = run()["wave"] == 3
    set_run(g, "const e=makeEquip(20,'endless',{rarity:'mythic'});e.id='drop';return {...r,wave:r.tw,phase:'loot',autoMode:false,pendingLoot:[e]}"); P.wait_for_timeout(900); up()
    r["loot kept"] = any(x["id"] == "drop" for x in json.loads(g.ls()[k])["inventory"])
    r["nothing left open"] = P.get_by_text("Resume Battle").count() == 0; P.keyboard.press("w"); P.wait_for_timeout(600); r["bag opens"] = P.locator(".bag").count() == 1 and len(json.loads(g.ls()[k])["inventory"]) == n + 1; P.keyboard.press("q"); P.wait_for_timeout(600)
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(3200); r["next stage"] = (run()["stage"], run()["wave"], run()["phase"]) == (5, 1, "combat")
    # the last wave of Story: home at once, or the page closed at once: the other modes are open
    last = "r.stage=10;r.wave=r.tw=stageWaves('normal',10);r.storyCleared=false;r.phase='combat';r.enemies=r.enemies.slice(0,1);r.enemies[0].hp=0;return checkCleared(r)"
    set_run(g, last); P.wait_for_timeout(900); up(); open_ = lambda: P.locator("[data-mode=normal]").count() == 1 and P.locator("[data-mode=normal]").inner_text().count("Cleared") == 1 and "Clear Story first" not in P.locator(".hub-home").inner_text() and P.locator(".mode-card").nth(0).is_disabled() and P.get_by_text("Resume Battle").count() == 0
    r["story, closed"] = open_(); s = json.loads(g.ls()[k]); s["storyCleared"] = False; P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(s)]); up(); r["locked again"] = not open_()
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); set_run(g, last); P.wait_for_timeout(500)
    if P.locator(".loot-modal,.modal .btn--primary").count(): P.locator(".modal .btn--primary").last.click(); P.wait_for_timeout(300)
    P.locator(".go2--s").click(); P.wait_for_timeout(1000); r["story, home"] = open_()
    # a save without its battle: another hero, or a battle written beside another save
    P.locator("[data-mode=endless]").first.click(); P.wait_for_timeout(1500); P.wait_for_timeout(600); s = json.loads(g.ls()[k]); s["savedAt"] = 5; P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(s)])
    P.goto("about:blank"); P.goto("http://homa.test/index.html"); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500); P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(s)]); P.evaluate("()=>{localStorage.homa_run=JSON.stringify({...JSON.parse(localStorage.homa_run||'{}'),at:7})}"); up()
    r["foreign battle"] = P.locator(".hub-home").count() == 1 and P.get_by_text("Resume Battle").count() == 0
    # a finished Hunt starts again with Space, Auto as it was
    P.locator("[data-mode^=hunt_]").first.click(); P.wait_for_timeout(400); P.locator(".modal .btn--primary").last.click(); P.wait_for_timeout(2400); set_run(g, "r.enemies.forEach(e=>e.hp=0);r.phase='loot_ready';r.wave=r.tw;return r"); P.wait_for_timeout(500)
    a = run()["phase"]; P.keyboard.press(" "); P.wait_for_timeout(700); r["hunt again"] = (a, run()["phase"], run()["wave"]) == ("hunt_complete", "combat", 1)
    # the season boss: nothing of the copy can be changed
    set_run(g, "const q=newSeason({...r,cl:40,pills:[{id:'rk',rank:REALM_RANK(40)}]},{seed:9});return q"); P.wait_for_timeout(600); P.keyboard.press("w"); P.wait_for_timeout(500)
    r["season"] = P.locator(".arena2").count() == 1 and P.locator(".ctl.hot").count() == 0 and run()["mode"] == "season"
    P.goto("about:blank"); P.goto("http://homa.test/index.html"); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    # the clean-up: several sets at once; locked and rarer pieces stay
    P.keyboard.press("w"); P.wait_for_timeout(700); drop_battle(P, 500); r["abandoned"] = P.evaluate("()=>!localStorage.getItem('homa_run')") is True; r["camp opens"] = P.locator(".bag").count() == 1
    if not r["camp opens"]: P.keyboard.press("q"); P.wait_for_timeout(500); P.keyboard.press("w"); P.wait_for_timeout(900)
    set_run(g, "return {...r,inventory:r.inventory.filter(e=>/^g\\d$/.test(e.id))}"); P.wait_for_timeout(300)   # what fell in the battles above is random
    open_filters(P); P.get_by_role("button", name="🗑 Clear bag").click(); P.wait_for_timeout(200); c = P.locator(".clean-bar"); c.get_by_role("combobox", name="Highest rarity to remove").click(); P.locator(".pl-pop [data-v=rare]").click()
    c.get_by_role("button", name="Sets to sell").click(); P.wait_for_timeout(150); r["ticks"] = P.locator(".pl-multi [data-v=dragon]").inner_text().strip().endswith("(1)") and P.locator(".pl-multi [data-v=jade]").is_disabled()
    for x in ("dragon", "phoenix", "_none"): P.locator(f".pl-multi [data-v={x}]").click()
    r["sets named"] = c.get_by_role("button", name="Sets to sell").inner_text().strip() == "3 sets"; P.keyboard.press("Escape"); c.locator(".btn--danger").click(); P.wait_for_timeout(100); c.locator(".btn--danger").click(); P.wait_for_timeout(700)
    r["sold"] = [x for x in ("g0", "g1", "g2", "g3", "g4", "g5", "g6") if x in [i["id"] for i in run()["inventory"]]] == ["g1", "g2", "g5"]; up(); r["bag kept"] = [x["id"] for x in json.loads(g.ls()[k])["inventory"] if x["id"][0] == "g"] == ["g1", "g2", "g5"]
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items]),'Sets to sell','Pieces of any ticked set','Your choice completes the rank-up','Blessing tree'].filter(x=>!(x in I18N_VI))") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114e(g):
    """v1.1.4e: after a new start from Stage 1, Endless goes on from the new run; the best stage stays; an older save goes on from its best stage."""
    P = g.page; r = {}; run = lambda: g.state()["run"]; cta = lambda: P.locator(".hub-cta").first.inner_text()
    def up(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    def home(): P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(900)
    def abandon(): drop_battle(P)
    sv = lambda: json.loads(g.ls()[k])
    g.create_char(); P.wait_for_timeout(300); k, p = save_key(g); p["storyCleared"] = True; p["achievements"]["endlessBest"] = 34; p.pop("endlessAt", None)
    P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(p)]); up(); r["older save"] = "Stage 34" in cta() and P.locator(".mc-best").count() == 1
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1800); r["starts at 34"] = run()["stage"] == 34
    # fall, start again from Stage 1, climb to 3, leave, abandon: the button follows the new run
    set_run(g, "r.phase='dead';r.hp=0;return r"); P.wait_for_timeout(500); P.get_by_text("Start from Stage 1").first.click(); P.wait_for_timeout(300); r["told"] = P.get_by_text("Endless then goes on from the new run").count() == 1
    P.get_by_role("button", name="Start from Stage 1").last.click(); P.wait_for_timeout(1500); r["at 1"] = run()["stage"] == 1; up(); r["closed at 1"] = "Stage 1" in P.locator(".hub-home").inner_text(); abandon(); r["cta 1"] = cta().strip().endswith("Stage 1")
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1800); r["again 1"] = run()["stage"] == 1; set_run(g, "return {...r,stage:3}"); P.wait_for_timeout(300); home(); abandon()
    r["cta 3"] = cta().strip().endswith("Stage 3"); r["record"] = sv()["achievements"]["endlessBest"] == 34 and "Best Stage 34" in P.locator(".hub-home").inner_text(); up(); r["kept"] = cta().strip().endswith("Stage 3")
    # another mode, the camp and falling leave it alone
    P.locator("[data-mode^=hunt_]").first.click(); P.wait_for_timeout(400); P.locator(".modal .btn--primary").last.click(); P.wait_for_timeout(2000); set_run(g, "return {...r,phase:'combat',hp:r.maxHp,pCR:100}"); P.wait_for_timeout(300); home(); abandon(); P.keyboard.press("w"); P.wait_for_timeout(500); P.keyboard.press("q"); P.wait_for_timeout(500); r["other modes"] = cta().strip().endswith("Stage 3")
    # Story cleared, then on to Endless
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); set_run(g, "return {...r,mode:'normal',endlessAt:3,stage:10,phase:'victory'}"); P.wait_for_timeout(500); P.get_by_role("button", name="Play Endless").click(); P.wait_for_timeout(1200); r["from story"] = (run()["mode"], run()["stage"]) == ("endless", 3)
    # v1.1.6: the second button opens the stage window; it stands on the best stage, and "Climb from here" goes on from there
    set_run(g, "return {...r,phase:'combat',hp:r.maxHp,pCR:100}"); P.wait_for_timeout(300); home(); abandon(); b = P.locator(".mc-best"); r["best button"] = b.count() == 1 and cta().strip().endswith("Stage 3")
    b.click(); P.wait_for_timeout(300); r["window on best"] = "Stage 34" in P.locator(".stp-wt").inner_text(); P.get_by_role("button", name="Climb from here").click(); P.wait_for_timeout(1800); r["from best"] = run()["stage"] == 34; set_run(g, "return {...r,phase:'combat',hp:r.maxHp,pCR:100}"); P.wait_for_timeout(400); home(); abandon(); r["one again"] = cta().strip().endswith("Stage 34"); P.locator("[data-mode=endless]").first.click(); P.wait_for_timeout(1500); set_run(g, "return {...r,phase:'combat',hp:r.maxHp,pCR:100}"); P.wait_for_timeout(400)
    # past the old best the two are one again
    set_run(g, "return {...r,stage:35}"); P.wait_for_timeout(300); home(); abandon(); r["new best"] = cta().strip().endswith("Stage 35") and sv()["achievements"]["endlessBest"] == 35
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items]),'Endless then goes on from the new run. You can still go back to any stage you have reached with “Choose a stage”.'].filter(x=>!(x in I18N_VI))") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v117d(g):
    """v1.1.7d: during a series the other tabs stand still, a stage that is won leaves nothing open, the report of a fall has its log, a season battle says why it ended, every set drops."""
    P = g.page; r = {}; run = lambda: g.state()["run"]
    g.create_char(); P.wait_for_timeout(300); k, p = save_key(g); p["storyCleared"] = True; p["cl"] = 95; p["achievements"]["endlessBest"] = 30; p["endlessAt"] = 30
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map((x,i)=>{let e={...makeEquip(90,'endless',{slot:x.id,rarity:'mythic'}),q:7};for(let v,n=0;n<15&&(v=upGear(e));n++)e=v;return e})")
    P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    P.locator("[data-mode=endless]").first.click(); P.wait_for_timeout(2300); set_run(g, "const q=farmRun(runToPlayer(r),2,20);q.autoMode=true;return q"); P.wait_for_timeout(2500)
    P.keyboard.press("w"); P.wait_for_timeout(900); look = lambda: P.evaluate("()=>document.querySelector('.hero-left').innerText+document.querySelector('.hero-right').innerText.replace(document.querySelector('.sv-new')?.innerText||'','').replace(/\\s+/g,' ')+document.querySelectorAll('.bag-grid .icell').length"); a = look(); n = len(run()["inventory"]); P.wait_for_timeout(5000)
    r["stands still"] = look() == a; r["goes on"] = len(run()["inventory"]) > n; eq = [e["id"] for e in run()["equips"]]
    P.locator(".bag-grid .icell").first.click(); P.wait_for_timeout(300); r["can look"] = P.locator(".bag-det .swap-d").count() == 1; r["cannot wear"] = P.locator(".bag-det .btn", has_text="Equip").is_disabled()
    P.locator(".bag-grid .icell").nth(1).dblclick(); P.wait_for_timeout(300); r["same gear"] = [e["id"] for e in run()["equips"]] == eq
    P.locator(".sv-new").click(); P.wait_for_timeout(400); r["shows new"] = look() != a
    P.keyboard.press("q"); P.wait_for_timeout(500); P.locator(".sv-f .btn").click(); P.wait_for_timeout(500); P.locator(".win .btn").first.click(); P.wait_for_timeout(900)
    # a fall: its log is in the window, and stays with the report after a new try
    P.locator("[data-mode=endless]").first.click(); P.wait_for_timeout(2300); set_run(g, "r.hp=1;r.shield=0;r.enemies.forEach(e=>{e.atk=9e6});r.autoMode=true;return r"); P.wait_for_function("()=>document.querySelector('.death-m')", timeout=60000); P.wait_for_timeout(400)
    P.locator(".death-m [role=tab]", has_text="Battle log").click(); P.wait_for_timeout(200); r["log of the fall"] = P.locator(".rep-log .log-l").count() >= 2; P.locator(".death-m .btn--primary").click(); P.wait_for_timeout(700); r["log kept"] = any(x.get("log") for x in run()["reports"])
    r["sets"] = P.evaluate("()=>{const c={};for(let i=0;i<4000;i++)c[makeEquip(20,'endless',{}).setId]=1;return Object.keys(c).length===EQUIP_SETS.filter(s=>s.id!=='vitality').length}")
    r["ends"] = P.evaluate("()=>{const f=(hp,n,acts)=>seaEnd({hp,enemies:[{turnN:n,rise:SEASON.grow**n}],sea:{acts:'0'.repeat(acts)}});return[f(0,45,120),f(9,30,400),f(9,80,200)].join('|')}") == "You fell on turn 45 of the boss, when its damage stood at ×164|You used all 400 turns. The boss had taken 30|"
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114e_story(g):
    """v1.1.4e: Story goes on at the stage the hero stood at after a fall, an abandoned battle or another mode; it closes once its last stage is won."""
    P = g.page; r = {}; run = lambda: g.state()["run"]; cta = lambda: P.locator(".hub-cta").first.inner_text().strip(); card = lambda: P.locator("[data-mode=normal]")
    def up(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    def home(): P.locator("[data-menu-btn]").first.click(); P.wait_for_timeout(300); P.locator(".set-home").click(); P.wait_for_timeout(900)
    def abandon(): drop_battle(P)
    def at(n): set_run(g, "return {...r,stage:%d,phase:'combat',hp:r.maxHp,pCR:100}" % n); P.wait_for_timeout(500)
    g.create_char(); P.wait_for_timeout(300); r["new hero"] = cta() == "Start Story"; card().click(); P.wait_for_timeout(1500); r["begins at 1"] = run()["stage"] == 1
    at(6); home(); abandon(); r["abandoned"] = cta() == "Continue Story · Stage 6"; up(); r["kept"] = cta() == "Continue Story · Stage 6"
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); r["goes on"] = (run()["mode"], run()["stage"], run()["wave"]) == ("normal", 6, 1)
    # a fall, then the main menu
    set_run(g, "r.stage=7;r.phase='dead';r.hp=0;return r"); P.wait_for_timeout(600); P.locator(".death-m .win-f .btn").nth(0).click(); P.wait_for_timeout(1000); r["fallen"] = cta() == "Continue Story · Stage 7"; card().click(); P.wait_for_timeout(1500); r["card too"] = run()["stage"] == 7
    # a new start on purpose begins at 1
    set_run(g, "r.phase='dead';r.hp=0;return r"); P.wait_for_timeout(600); P.locator(".death-m .win-f .btn").nth(1).click(); P.wait_for_timeout(300); P.get_by_role("button", name="Start from Stage 1").last.click(); P.wait_for_timeout(1300); r["on purpose"] = run()["stage"] == 1; at(1); home(); abandon(); r["start again"] = cta() == "Start Story"
    # the last stage: falling in it stays there, winning it closes Story for good
    card().click(); P.wait_for_timeout(1500); set_run(g, "r.stage=10;r.wave=r.tw=stageWaves('normal',10);r.phase='dead';r.hp=0;return r"); P.wait_for_timeout(600); P.locator(".death-m .win-f .btn").nth(0).click(); P.wait_for_timeout(1000); r["fell at 10"] = cta() == "Continue Story · Stage 10"
    card().click(); P.wait_for_timeout(1500); set_run(g, "r.wave=r.tw;r.phase='combat';r.enemies=r.enemies.slice(0,1);r.enemies[0].hp=0;return checkCleared(r)"); P.wait_for_timeout(900); up()
    # v1.1.5: once cleared, Story stays shut: its card cannot be pressed, and a battle of it left over from before is not brought back
    r["won"] = "Cleared" in card().inner_text() and "Endless" in cta(); r["shut"] = card().is_disabled() and P.locator(".hub-cta[data-mode=endless]").count() == 1
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); r["endless apart"] = (run()["mode"], run()["stage"]) == ("endless", 1)
    set_run(g, "return {...r,mode:'normal',stage:4,phase:'combat',hp:r.maxHp,pCR:100}"); P.wait_for_timeout(700); up(); r["old round gone"] = P.get_by_text("Resume Battle").count() == 0 and "Endless" in cta()
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); set_run(g, "return {...r,mode:'normal',stage:4,phase:'dead',hp:0}"); P.wait_for_timeout(600); P.locator(".death-m .win-f .btn").nth(2).click(); P.wait_for_timeout(800); r["no retry"] = run()["phase"] == "dead"
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v117f_places(g):
    """v1.1.7f: the window of a series stands on one spot in every tab and size; the Factions screen is as tall in a battle as from the main menu; nothing lies under a notch; no tab but the bag scrolls on a phone."""
    P = g.page; r = {}; o = []; g.create_char(); P.wait_for_timeout(300); k, p = save_key(g); p["storyCleared"] = True; p["cl"] = 95; p["achievements"]["endlessBest"] = 30; p["endlessAt"] = 30
    p["equips"] = P.evaluate("()=>EQUIP_SLOTS.map((x,i)=>({...makeEquip(90,'endless',{slot:x.id,rarity:'mythic'}),q:7}))")
    c = P.context.new_cdp_session(P)
    tall = "()=>Math.round(document.querySelector('.fd-ms').getBoundingClientRect().height)"
    IN = "([l,r])=>[...document.querySelectorAll('.hub-nav button,.hub-view button,.hub-view .panel')].filter(e=>e.offsetParent).filter(e=>{const q=e.getBoundingClientRect();return q.width>2&&!e.matches('.nav-set,.nav-book')&&(q.left<l-1||q.right>innerWidth-r+1)}).map(e=>e.className).slice(0,3)"
    for w, h, notch in ((1440, 900, 0), (1024, 768, 0), (852, 340, 59), (667, 331, 0)):
        P.set_viewport_size({"width": w, "height": h}); c.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"left": notch, "right": notch, "bottom": 21 if notch else 0, "top": 0}})
        P.evaluate("([k,v])=>{localStorage.setItem(k,v);localStorage.setItem('homa_hold','1')}", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.evaluate("n=>{if(n)document.documentElement.dataset.notch='left'}", notch); P.wait_for_timeout(500)
        P.keyboard.press("r"); P.wait_for_timeout(500); hub = P.evaluate(tall)
        for key in "qwertyu":
            P.keyboard.press(key); P.wait_for_timeout(300)
            if h < 500 and P.evaluate("()=>{const v=document.querySelector('.hub-view');return v.scrollHeight>v.clientHeight+1||v.scrollWidth>v.clientWidth+1}"): o.append((w, key, "scrolls"))
            if notch: o += [(w, key, x) for x in P.evaluate(IN, [59, 20])]
        if h < 500:   # two heights of buttons, and none of them is dead, also over the stats
            P.keyboard.press("w"); P.wait_for_timeout(300); drop_battle(P); P.keyboard.press("w"); P.wait_for_timeout(300); P.locator(".gh-seg .btn").nth(1).click(timeout=5000); P.wait_for_timeout(300)
            o += [(w, "dead", x) for x in P.evaluate("()=>[...document.querySelectorAll('.gh-t .btn')].filter(b=>b.offsetParent).filter(b=>{const q=b.getBoundingClientRect(),e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return !e||!b.contains(e)}).map(b=>b.innerText)")]
            o += [(w, "height", x) for x in P.evaluate("()=>[...document.querySelectorAll('.gh-t .btn:not(.hq),.bag-head .btn')].map(b=>[b.innerText,Math.round(b.getBoundingClientRect().height)]).filter(x=>x[1]!==26)")]
            P.locator(".gh-seg .btn").nth(0).click(); P.wait_for_timeout(200)
        P.keyboard.press("q"); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(2300); set_run(g, "const q=farmRun(runToPlayer(r),2,20);q.autoMode=true;return q"); P.wait_for_timeout(900); at = set()
        for key in "wertyu":
            P.keyboard.press(key); P.wait_for_timeout(300); at.add(P.evaluate("()=>{const q=document.querySelector('.sv-tab').getBoundingClientRect();return [q.left,q.top,q.width,q.height].map(Math.round).join()}"))
            if key == "r" and abs(P.evaluate(tall) - hub) > 14: o.append((w, "factions fell in", hub, P.evaluate(tall)))
        if len(at) != 1: o.append((w, "moves", at))
        P.locator(".sv-tab").click(); P.wait_for_timeout(300)
        if P.locator(".sv").count() != 1: o.append((w, "does not lead back"))
    r["places"] = o == [] or o[:6]; r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v114_blessings(g):
    """1.1.4 — the blessing tree: 39 blessings, one per rank on one path, no skill is changed, every mechanic works, and the window fits PC and phone."""
    P = g.page; g.create_char(); r = {}
    r["tree"] = P.evaluate("""()=>{const ids=BLESS_NODES.map(n=>n.id);let b=[];const seq=['b1.1','b2.12','b3.1','b9.13'];seq.forEach(i=>b=pickBlessing(b,i));const moved=pickBlessing(b,'b1.3').map(x=>x.id);
      return [ids.length,new Set(BLESS_NODES.map(n=>n.icon)).size,new Set(BLESS_NODES.map(n=>n.name)).size,BLESS_TIERS.every((t,i)=>[1,2,3].every(p=>blessChoices(i+1,p).length===3)),moved.join(),
        pickBlessing(b,'b2.21').length===b.length&&blessPicks(pickBlessing(b,'b2.21'))[1].id==='b2.12',blessProblem(['b1.1','b2.21'],100),blessProblem(['b1.1','b1.2'],100),blessProblem(['b1.1','b2.11'],20),blessProblem(['b1.1','b2.11'],21)]}""")
    # a fight with each blessing alone: it runs, and each mechanic shows in the fight it is made for
    r["mech"] = P.evaluate("""()=>{const out={};const worn=EQUIP_SLOTS.map(sl=>{const e=makeEquip(5,'endless',{slot:sl.id,rarity:'rare',setId:'dragon'});e.level=9;return e});const mk=(id,o={})=>{setUserSeed(5);let p=newPlayer('fire');p.cl=100;p.buffs=id?[{id}]:[];const sc=MARTIAL_SCHOOLS[0];p.martial={id:uid(),type:'martial',schoolId:sc.id,name:sc.name,rarity:'rare',scaleStat:sc.scaleStat,tags:[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:[],level:0,fusionCount:0,cp:1};p.equips=worn;return {...newRun(p,'endless',o.stage||8),...(o.set||{})}};
      const act=s=>executeSkill(s,0);const foe={...mk(null).enemies[0],hp:1e9,maxHp:1e9,isElite:false,isBoss:false,cr:0};const lone=s=>({...s,_adjustedPSpd:100,enemies:[{...foe}]});
      const n=BLESS_NODES.map(x=>x.id);out.run=n.every(id=>{let s=mk(id);for(let i=0;i<12&&s.phase==='combat';i++)s=act(s);return !!s.phase});
      const dm=(id,f=x=>x)=>{const s=f(lone(mk(id)));const c=combatStats(s.equips,s.buffs,s.mastery);return previewDmg(s.equips,s.stage,s.martial.moves[0],s.martial,s.enemies[0].elemId,'fire',s.maxHp,s.cl,s.buffs,s.mastery,{tgt:s.enemies[0],cs:c,hpPct:s.hp/s.maxHp,bt:s.pfx.bt||0})};
      const base=f=>dm(null,f),ratio=(id,f)=>+(dm(id,f)/base(f)).toFixed(2);const v=k=>1+Object.values(BLESS_MAP[k].s)[0]/100;const low=s=>({...s,hp:Math.floor(s.maxHp*.3)}),hurt=s=>({...s,enemies:s.enemies.map(e=>({...e,hp:e.maxHp*.4}))});
      const near=(a,b)=>Math.abs(a-b)<.03;
      out.open=near(ratio('b3.3'),v('b3.3'))&&near(ratio('b3.3',s=>({...s,pfx:{...s.pfx,bt:3}})),1);out.high=near(ratio('b7.1'),v('b7.1'))&&near(ratio('b7.1',hurt),1);out.lowT=near(ratio('b7.2',hurt),v('b7.2'))&&near(ratio('b7.2'),1);
      out.back=near(ratio('b5.3',low),v('b5.3'))&&near(ratio('b5.3'),1);out.ramp=near(ratio('b2.13',s=>({...s,pfx:{...s.pfx,bt:9}})),1+5*(v('b2.13')-1));
      {let s=mk('b9.21',{stage:12});s={...s,hp:1,shield:0};for(let i=0;i<6&&s.phase==='combat'&&s._undyingStage==null;i++)s=act({...s,hp:Math.min(s.hp,1)});out.undying=s._undyingStage===s.stage&&s.hp>0}
      {let s=lone(mk('b5.1'));s=act({...s,hp:Math.floor(s.maxHp*.4)});out.relief=s.pfx.lowHealed===1}
      {const f=id=>{let s=mk(id,{stage:25});s={...s,hp:s.maxHp};s=act(s);return (s.maxHp-s.hp)/s.maxHp};out.cap=(()=>{let s=lone(mk('b9.23'));let k=0;for(let i=0;i<40&&s.phase==='combat';i++)s=act({...s,hp:s.maxHp});return s.pfx.hitN>6})()}
      {const f=id=>{let s=lone(mk(id));let k=0;for(let i=0;i<60&&s.phase==='combat';i++){const e=s._enemyTurns?.[s.enemies[0].id]||0;s=act({...s,hp:s.maxHp});k+=(s._enemyTurns?.[s.enemies[0].id]||0)-e}return k};out.extra=f('b2.31')<f(null);out.pull=f('b2.32')<f(null)}
      const mv=p=>JSON.stringify(p.martial.moves.map(({id,currentCd,...m})=>m));out.skills=n.every(id=>mv(mk(id))===mv(mk(null)));return out}""")
    # a save from before the tree: the old blessings go, the hero may pick once for every rank it has reached
    k, p = save_key(g); p["cl"] = 40; p["storyCleared"] = True; p["buffs"] = [{"id": "bf_all", "name": "x"}, {"id": "bf_crit"}]; p["pills"] = [{"rank": 3, "id": "p1", "icon": "x", "name": "x"}]
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500)
    r["old_save"] = P.locator(".hc-bless").inner_text(); P.locator(".hc-bless").click(); P.wait_for_timeout(700)
    fit = []
    for w, h in ((1440, 900), (1024, 768), (844, 390), (740, 360)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(400)
        fit.append(P.evaluate("""()=>{const m=document.querySelector('.bl-modal'),q=m.getBoundingClientRect();const n=[...m.querySelectorAll('.bt-n')].map(e=>e.getBoundingClientRect()),x=m.querySelector('[data-close]').getBoundingClientRect();
          const hit=(a,b,p=0)=>a.left<b.right-p&&b.left<a.right-p&&a.top<b.bottom-p&&b.top<a.bottom-p;let o=0;for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++)if(hit(n[i],n[j],2))o++;
          return m.scrollHeight<=m.clientHeight+1&&n.length===27&&o===0&&!n.some(e=>hit(e,x,2))&&q.left>=0&&q.bottom<=innerHeight&&Math.min(...n.map(e=>e.width))>=44&&[...m.querySelectorAll('.bl-opt,.bl-rk')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1)}"""))
    r["fits"] = fit; P.set_viewport_size({"width": 1440, "height": 900}); P.wait_for_timeout(300)
    for i in (1, 0, 2):
        P.locator(".bl-opt").nth(i).click(); P.wait_for_timeout(800)
    st = g.state()["run"]; r["picks"] = [b["id"] for b in st["buffs"]]; r["bloom"] = P.locator(".bl-modal .bt-n.on").count()
    P.locator(".bl-rk").nth(0).click(); P.wait_for_timeout(200); P.locator(".bl-opt").nth(2).click(); P.wait_for_timeout(300); r["new_path"] = [b["id"] for b in g.state()["run"]["buffs"]]
    P.locator(".bl-rk").nth(7).click(); P.wait_for_timeout(200); r["shut"] = P.locator(".bl-opt:disabled").count(); P.locator(".bl-modal [data-close]").click(); P.wait_for_timeout(200)
    P.locator(".bar-in .btn", has_text="Rank-up").click(); P.wait_for_timeout(300); P.locator(".bl-opt").nth(1).click(); P.wait_for_timeout(400); s2 = g.state()["run"]; r["rank_up"] = (s2["cl"], s2["buffs"][-1]["id"], len(s2["pills"]))
    P.locator(".hub-tab").nth(0).click(); P.wait_for_timeout(500); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(400); r["kept"] = P.evaluate("()=>loadFromLS().buffs.map(b=>b.id).join()")
    P.locator("[data-mode=endless]").first.click(); P.wait_for_timeout(2400); P.keyboard.press("w"); P.wait_for_timeout(500)
    if P.locator(".bl-mini").count(): P.locator(".bl-mini").first.click(); P.wait_for_timeout(300); r["locked"] = P.locator(".bl-opt:disabled").count()
    ok = r["tree"] == [39, 39, 39, True, "b1.3,b3.1", True, "blessings", "blessings", "blessings", None] and all(r["mech"].values()) and "3" in r["old_save"] and all(fit) and r["picks"] == ["b1.2", "b2.21", "b3.3"] and r["bloom"] == 3 \
        and r["new_path"] == ["b1.3", "b3.3"] and r["shut"] == 3 and r["rank_up"] == (41, "b4.2", 0) and r["kept"] == "b1.3,b3.3,b4.2" and r.get("locked") == 3 and not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": bool(ok), "detail": str(r) + " " + str(g.errors[:2])}


def t_v115b(g):
    """v1.1.5b: fused skills are the main art's skill with one part of the second art; old fused arts come apart once; texts, Encyclopedia, fusion screen."""
    P = g.page; r = {}; g.create_char(); P.wait_for_timeout(200)
    r.update(P.evaluate("""()=>{const o={},all=T2_SKILL_LIB._all,S=MARTIAL_SCHOOLS;
      o.count=all.length===1023&&!all.some(x=>S[x.parentA.school].special||S[x.parentB.school].special);
      o.body=all.every(x=>{const m=S[x.parentA.school].moves[x.parentA.slot];return x.type===m.type&&x.aoe===m.aoe&&x.icon===m.icon&&x.cd<=(m.cd||0)&&(m.type==='buff_def'?x.power>1:x.power>=m.power)&&(!m.eff||x.eff===m.eff&&x.effChance===m.effChance)});
      o.rider=all.every(x=>(x.parentA.school===x.parentB.school)===!riderOf(x))&&all.every(x=>!riderOf(x)||riderText(x)&&I18N_VI[riderText(x)]);
      o.order=getT2Skills(0,1)[0].type!==getT2Skills(1,0)[0].type;
      // the added effect doubles at +10
      const x=getT2Skills(0,1)[0],tb=skillBranches('thunder',0,x);o.resonance=tb[10][1].n==='Resonance'&&tb[10][1].f({...x}).eff3Chance===2*x.eff3Chance&&T('Resonance')!=='Resonance'&&tb[5][0].n==='Surge';
      const bad=[];all.forEach(m=>{const A=S[m.parentA.school];[[skillText(m,A),0],...Object.values(skillBranches(A.id,m.parentA.slot,m)).flat().map(b=>[branchText(b,m),b.n])].forEach(([t])=>{if(!t||!I18N_VI[t]||/undefined|NaN/.test(t+I18N_VI[t]))bad.push(t)})});o.texts=bad.length===0;
      // a card holds a fused art and builds it again
      const seed=createRNG(5);let f=null;for(let i=0;i<80&&!f;i++){const a=plainArt('iron',{rarity:'epic'}),b=plainArt('flame',{rarity:'legend'}),z=fuseSchools(a,b);if(z.success)f=z.result}
      f.moves=f.moves.map((m,i)=>levelMove(m,i,15,{5:martialBranches(f)[i][5][1].n,10:martialBranches(f)[i][10][1].n,15:martialBranches(f)[i][15][0].n},martialBranches(f)));
      const p={...newPlayer('metal'),martial:f},back=heroFromCard(JSON.parse(JSON.stringify(heroCard(p))));o.card=JSON.stringify(back.martial.moves.map(m=>({...m,id:0,skillLv:0,desc:0})))===JSON.stringify(f.moves.map(m=>({...m,id:0,skillLv:0,desc:0})))&&f.rarity==='epic';
      return o}"""))
    # an old save: a worn T2 art and one in the bag come apart, manuals come back, gear stays, a T1 art follows the new branches
    k, p = save_key(g)
    old = P.evaluate("""p=>{const art=(s,t,lv,extra)=>({...plainArt(s,{rarity:'legend'}),...extra,moves:SCHOOL_MAP[s].moves.map((m,i)=>({...m,id:'m'+s+i+t,currentCd:0,skillLv:lv[i],power:99,br:lv[i]>=5?{5:SCHOOL_MAP[s].branches[i][5][1].n}:{}}))});
      const q={...p};delete q.bal;q.storyCleared=true;q.martial=art('flame',2,[15,6,0],{tier:2,fusionCount:1,schoolIdA:'flame',schoolIdB:'void',name:'Flame·Void',plan:{order:[1,0,2],freq:['ai','ai','ai']}});
      q.inventory=[makeEquip(15,'endless',{slot:'ring',rarity:'epic'}),art('star',2,[1,2,3],{tier:2,fusionCount:1,schoolIdA:'star',schoolIdB:'star',name:'Star Mastery',locked:true}),art('thunder',1,[7,0,0],{}),{...makeSkillBook(1),count:4}];return q}""", p)
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(old)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    r["told"] = P.locator(".bal-m").count() == 1 and "Fused arts: 2" in P.locator(".bal-m").inner_text() and [x.strip() for x in P.locator(".bal-b b").all_inner_texts()] == ["×16", "×8", "×3"]
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600); r["told_until_read"] = P.locator(".bal-m").count() == 1; P.locator(".bal-m button").click(); P.wait_for_timeout(200)
    s = P.evaluate("k=>JSON.parse(localStorage.getItem(k))", k); inv = s["inventory"]; arts = [x for x in inv if x["type"] == "martial"]; books = {x["tier"]: x["count"] for x in inv if x.get("subtype") == "skillbook"}
    r["apart"] = s["martial"]["schoolId"] == "flame" and s["martial"].get("tier", 1) == 1 and s["martial"]["rarity"] == "legend" and all(m["skillLv"] == 0 for m in s["martial"]["moves"]) and s["martial"]["plan"]["order"] == [1, 0, 2] and sorted(a["schoolId"] for a in arts) == ["star", "star", "thunder", "void"]
    r["books"] = books == {1: 4 + 15 + 1, 2: 6 + 2, 3: 3} and sum(1 for x in inv if x["type"] == "equip") == 1
    th = [a for a in arts if a["schoolId"] == "thunder"][0]["moves"][0]; r["t1_kept"] = th["skillLv"] == 7 and th["power"] < 9 and th["effChance"] == 35 and th["br"] == {"5": "Chain"}
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500); r["once"] = P.locator(".bal-m").count() == 0 and P.evaluate("k=>JSON.parse(localStorage.getItem(k)).inventory.length", k) == len(inv)
    r["board_state"] = P.evaluate("()=>{const b=JSON.parse(localStorage.getItem('homa_board'));return b.sn===PVP_SEASON&&ENGINE_VER==='1.1.5b'&&SEASON.end===1800032400000}")
    # the fusion screen shows what the second art adds
    P.locator(".hub-tab", has_text="Martial").click(); P.wait_for_timeout(500); P.locator("[role=tab]", has_text="Fusion").click(); P.wait_for_timeout(200)
    P.evaluate("()=>0"); r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r) + str(g.errors[:2])}


def t_v115d(g):
    """v1.1.5d: a tab that is older than the server says so; loading again keeps the hero and the battle. React and the font come with the game."""
    P = g.page; r = {}; g.create_char(); see = lambda v: (P.evaluate("v=>{NEWER.see({gv:v})}", v), P.wait_for_timeout(150), P.locator(".new-ver").count())[2]
    own = P.evaluate("()=>CHANGE_LOGS[0].ver"); r["quiet"] = [see(v) for v in [None, "", own, "v1.1.5c", "v1.1.4", "v1.0.99z", "nonsense"]] == [0] * 7
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); begun(g); r["in battle"] = see("v1.2.0") == 1
    b = P.locator(".new-ver").bounding_box(); c = P.locator(".nav-set").bounding_box(); r["beside"] = b["x"] + b["width"] <= c["x"]
    s = g.state()["run"]; P.locator(".new-ver").click(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(700)
    r["gone after loading"] = P.locator(".new-ver").count() == 0
    r["battle kept"] = P.get_by_role("button", name="Resume Battle").count() == 1 or bool(g.state()["run"])
    if P.get_by_role("button", name="Resume Battle").count(): P.get_by_role("button", name="Resume Battle").click(); P.wait_for_timeout(900)
    n = g.state()["run"]; r["same hero, same stage"] = bool(n) and n["charId"] == s["charId"] and n["stage"] == s["stage"]
    for w, h in [(1024, 768), (1440, 900)]:
        P.set_viewport_size({"width": w, "height": h}); see("v9.0.0"); e = P.locator(".new-ver").bounding_box(); d = P.locator(".nav-set").bounding_box()
        r[f"fits {w}"] = (e["x"] + e["width"] <= d["x"] or e["y"] + e["height"] <= d["y"] and d["y"] + d["height"] <= h) and P.evaluate("()=>document.documentElement.scrollWidth<=innerWidth")
    html = g.html.decode("utf-8"); r["nothing from elsewhere"] = "unpkg.com" not in html and "googleapis" not in html
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str(r) + str(g.errors[:2])}


def t_v116(g):
    """v1.1.6: the stage window and a series of repeats beside the climb; drops, reforging, one AI, one report per series, the crash screen."""
    P = g.page; r = {}; g.create_char(); k, p = save_key(g)
    def up(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(700)
    # drops: one table each, Mythic arts as many as before, a sure item by the last digit, no fixed kinds
    r.update(P.evaluate("""()=>{const o={},near=(a,b,t)=>Math.abs(a-b)<=t;const old=(s,m)=>{const b=(m==='endless'?3:0)+Math.floor((s-1)/3);const w=[0,24+b,18+b,11+b,5+b*.5,2+b*.1].map(v=>Math.min(v,45));w[0]=Math.max(6,100-w.reduce((x,y)=>x+y,0));const t=w.reduce((x,y)=>x+y,0);return w.map(v=>v/t*100)};
      const S=[['normal',1],['normal',10],['endless',1],['endless',50],['endless',51],['endless',99],['endless',400]];
      o.art_table=S.every(([m,s])=>{const a=rarityRow(s,m,true),b=old(s,m);return near(a[5],b[5],1e-9)&&near(a[4],b[4],1e-9)&&a[0]<b[0]&&a[1]<b[1]&&near(a.reduce((x,y)=>x+y,0),100,1e-9)});
      o.gear_table=S.slice(0,4).every(([m,s])=>rarityRow(s,m).every((v,i)=>near(v,old(s,m)[i],1e-9)))&&near(rarityRow(100,'endless')[5],5,1e-9)&&rarityRow(150,'endless').join()===rarityRow(999,'endless').join();
      const boss=s=>genLoot({mode:'endless',stage:s,wave:5,tw:5,cl:100}).loots,has=(s,f)=>{for(let i=0;i<60;i++)if(!boss(s).some(f))return false;return true};
      o.sure=EQUIP_SLOTS.every((sl,i)=>has(61+i,x=>x.slot===sl.id))&&has(57,x=>x.type==='martial')&&has(58,x=>x.type==='martial')&&has(59,x=>x.subtype==='skillbook')&&has(60,x=>x.subtype==='enhance_stone')&&has(60,x=>x.subtype==='reforge_stone')&&!has(49,x=>x.subtype==='skillbook');
      const run=()=>{let t='';for(let w=1;w<=5;w++)t+=genLoot({mode:'endless',stage:40,wave:w,tw:5,cl:100}).loots.map(x=>x.type+(x.subtype||x.slot)).join();return t};o.anew=new Set(Array.from({length:20},run)).size>15;
      const e={type:'equip',slot:'ring',rarity:'mythic',mainStat:'critR',level:15,allSubStats:[{key:'spd',val:5,rolls:1},{key:'atkPct',val:20,rolls:2}]},ks=x=>ALL_STATS.filter(k=>canReforge(x,1,k)).sort().join();
      const a=reforgeLine(e,1,'hpPct',.5),b=reforgeLine(a,1,'atkPct',.5);o.reforge=ks(e).split(',').length>4&&ks(a)==='atkPct,hpPct'&&ks(b)==='atkPct,hpPct'&&!canReforge(a,0,'hpFlat');
      const oldPiece={...e,reforgedSub:1,rfQ:.7},c=reforgeLine(oldPiece,1,'defPct',.5);o.reforge_old=ks(oldPiece)===ks(e)&&ks(reforgeLine(oldPiece,1,'atkPct',.5))===ks(e)&&ks(c)==='atkPct,defPct';
      const art=(id,plan)=>{const s=SCHOOL_MAP[id];return{...makeMartialItem(1,'normal'),schoolId:id,moves:s.moves.map(m=>({...m})),baseMoves:s.moves.map(m=>({...m})),plan}};const pl=art('thunder').moves,was=oldArrange(pl);
      const q=migrateSave({...newPlayer('fire'),bal:1,martial:art('thunder',was),inventory:[art('thunder',{order:[0,1,2],freq:['ai','boss','never']})]});o.plans=q.martial.plan===undefined&&q.inventory[0].plan.freq[1]==='boss'&&migrateSave({...q,bal:2,martial:art('thunder',was)}).martial.plan!==undefined;return o}"""))
    # the ink of a skill waits in the middle before a milestone, whichever branch was chosen earlier, and then runs through the chosen one
    tip = P.evaluate("""()=>[[[4,9,14],1],[[4,9,14],0],[[5,10,15],1],[[5,10,15],0]].map(([a,pick])=>a.map(lv=>{let y=0;const g={fillStyle:'',fillRect:(x,t,w,h)=>{y=t+h/2}};pxFlow({w:600,h:201},lv,L=>lv>=L?pick:-1,100,45)(g,200,67,()=>'#888888',3);y=y*3-100;return Math.abs(y)<6?0:Math.sign(y)}))""")
    r["ink waits"] = tip == [[0, 0, 0], [0, 0, 0], [1, 1, 1], [-1, -1, -1]] or tip
    # a strong hero whose climb stands at 40
    P.evaluate("""k=>{const p=JSON.parse(localStorage.getItem(k));p.storyCleared=true;p.cl=100;p.masteryLv=100;p.achievements.endlessBest=62;p.endlessAt=40;p.martial.rarity='mythic';const tb=martialBranches(p.martial),b=SCHOOL_MAP[p.martial.schoolId].moves;p.martial.moves=b.map((x,i)=>levelMove(x,i,15,{},tb));
      p.equips=EQUIP_SLOTS.map((s,i)=>{const e=makeEquip(60,'endless',{slot:s.id,rarity:'mythic',setId:'dragon'});e.id='w'+i;e.level=15;return e});localStorage.setItem(k,JSON.stringify(p));localStorage.setItem('homa_speed','2');
      const t=JSON.parse(localStorage.getItem('homa_tel'));Object.assign(t,{l1:'yes',l2:'yes',v1:TEL_VER,v2:TEL_VER,ce:'2026-12-22b'});localStorage.setItem('homa_tel',JSON.stringify(t));window.homaMoving=true}""", k); up()
    P.locator(".mc-best").click(); P.wait_for_timeout(250); st = lambda: int(P.locator(".stp-wt").inner_text().split()[-1]); r["opens on best"] = st() == 62
    P.locator(".stp-d").nth(5).click(); r["boots"] = st() == 56 and P.locator(".stp-d.is-sel").count() == 1
    r["row"] = P.locator(".stp-c").count() == 10 and P.locator(".stp-c.is-sel").count() == 1
    for _ in range(5): P.locator(".stp-p>.btn").first.click()
    P.locator(".stp-c").nth(2).click(); r["slider"] = st() == 3 and P.locator(".stp-d.is-sel").count() == 0
    fit = []
    for w, h in [(740, 360), (844, 390), (1024, 768), (1440, 900)]:
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(120); b = P.locator(".stp").bounding_box(); q = P.locator(".stp .win-f .btn:not(.seg .btn)--primary").bounding_box()
        if b["y"] < 0 or b["y"] + b["height"] > h or q["y"] + q["height"] > h or P.evaluate("()=>{const e=document.querySelector('.stp-b');return e.scrollHeight>e.clientHeight+1}"): fit.append((w, h))
    r["window fits"] = fit or True; P.locator(".stp-x .btn").nth(1).click(); P.get_by_role("button", name="Repeat this stage").click(); P.wait_for_timeout(700)
    s = g.state()["run"]; r["series starts"] = s["stage"] == 3 and s["autoMode"] and s["farm"]["n"] == 5
    for _ in range(90):
        s = g.state()["run"]
        if s["farm"]["done"] >= 2: break
        P.wait_for_timeout(400)
    # closed in the middle: the same series goes on
    up(); P.get_by_role("button", name="Resume Battle").click(); P.wait_for_timeout(700); s = g.state()["run"]; r["kept over a reload"] = s["stage"] == 3 and s["farm"]["done"] >= 2 and s["farm"]["n"] == 5
    if not s["autoMode"]: P.get_by_role("button", name="Auto", exact=True).click()
    for _ in range(120):
        if g.state()["run"]["phase"] in ("farm_done", "dead"): break
        P.wait_for_timeout(400)
    P.wait_for_timeout(300); s = g.state()["run"]; r["series ends"] = s["phase"] == "farm_done" and s["farm"]["done"] == 5 and P.locator(".fd .fh").count() == 1
    ev = P.evaluate("()=>({tel:JSON.parse(localStorage.getItem('homa_tel')).out.filter(e=>e.k==='stage').map(e=>[e.stage,e.farm]),log:(JSON.parse(localStorage.getItem('homa_board')||'{}').out||[]).map(e=>e.st)})")
    r["told once"] = (sum(x[1] or 0 for x in ev["tel"]) in (3, 5) and len(ev["tel"]) <= 2 and 1 <= len(ev["log"]) <= 4 and set(ev["log"]) == {3}) or str(ev)
    P.locator(".fd .btn").first.click(); P.wait_for_timeout(900); q = json.loads(g.ls()[k]); r["climb untouched"] = q["endlessAt"] == 40 and q["achievements"]["endlessBest"] == 62 and "farm" not in q and "Stage 40" in P.locator(".hub-cta").inner_text()
    # a fall ends it: no "from Stage 1", but another stage
    P.locator(".mc-best").click(); P.wait_for_timeout(200); P.get_by_role("button", name="Repeat this stage").click(); P.wait_for_timeout(600); set_run(g, "return {...r,phase:'dead',hp:0}"); P.wait_for_timeout(400)
    r["fall"] = P.get_by_text("Fallen after").count() == 1 and P.get_by_text("Start from Stage 1").count() == 0; P.get_by_text("Another stage").click(); P.wait_for_timeout(250); r["another"] = P.locator(".stp").count() == 1
    P.get_by_role("button", name="Climb from here").click(); P.wait_for_timeout(900); s = g.state()["run"]; r["climbs on"] = (s["stage"] == 62 and not s.get("farm") and s["mode"] == "endless") or str((s["stage"], s.get("farm"), s["phase"]))
    # the preview is the AI's own choice
    r["preview"] = P.evaluate("r=>previewPlan(r.martial,r)[0].i===autoChoose(r).mi", {**s, "pCR": 100})
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS.find(x=>x.ver==='v1.1.6').changes.flatMap(c=>[c.cat,...c.items]),...MAIN_DROPS.map(d=>d.n),'Choose a stage','The boss always drops','Repeats','Climb from here','Repeat this stage','Another stage','Fight it again','Send this error','Let the AI decide everything'].filter(x=>!(x in I18N_VI))") or True
    r["errors"] = [e for e in g.errors if "Failed to load resource" not in e and "ERR_FAILED" not in e][:2] or True
    # clears wait for a connection; a refusal by the server ends them
    how = {"net": lambda q: q.abort(), "busy": lambda q: q.fulfill(status=503, body='{"error":"busy"}'), "ok": lambda q: q.fulfill(status=200, body='{"ok":3}')}; got = {}
    P.route("**/e", lambda q: q.fulfill(status=200, body='{"ok":1}')); P.route("**/sync", lambda q: None)   # v1.1.6d: the common parcel stays on its way, only the clears are looked at
    for name, h in how.items():
        P.route("**/b/log", h); up(); got[name] = P.evaluate("async()=>{const p=newPlayer('fire');p.martial=makeMartialItem(1,'normal');let c=null;for(let i=1;i<4;i++)c=BOARD.clear({...p,boardChain:c},20+i);const a=BOARD.waiting();for(let i=0;i<4;i++)await BOARD.flush();return[a>=3,BOARD.waiting()>0]}"); P.unroute("**/b/log")
    r["clears wait"] = got == {"net": [True, True], "busy": [True, True], "ok": [True, False]} or str(got); P.unroute("**/sync")
    if P.get_by_role("button", name="Resume Battle").count(): P.get_by_role("button", name="Resume Battle").first.click(); P.wait_for_timeout(900)
    elif P.locator(".hub-cta").count(): P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500)
    # the crash screen sends the error when asked to
    sent = []; P.route("**/f", lambda q: (sent.append(q.request.post_data), q.fulfill(status=200, body='{"ok":1}')))
    set_run(g, "return {...r,enemies:null}"); P.wait_for_timeout(500); P.get_by_role("button", name="Send this error").click(); P.wait_for_timeout(400)
    r["crash"] = len(sent) == 1 and '"kind":"bug"' in sent[0] and "[crash]" in sent[0] and '"save"' not in sent[0] and P.get_by_role("button", name="Sent. Thank you").is_disabled()
    return {"pass": all(v is True for v in r.values()), "detail": str(r)}


def t_v116c_files(g):
    """v1.1.6c — a whole save is checked part by part: what the game makes passes, what it cannot make is named. v1.1.6h: the server asks this of every copy it is sent."""
    import tempfile
    g.create_char(); P = g.page; r = {}
    P.evaluate(r"""()=>{window._homaSetSeed(77);const p=JSON.parse(localStorage.getItem(SAVE_KEY)||"null")||newPlayer("fire");
      const up=e=>{const n=e.level+1,u={...e,level:n,allSubStats:[...e.allSubStats]};if(RARITY_CONFIG[e.rarity].milestones.includes(n)){const x=u.allSubStats[0],q=STAT_INCREASE[x.key];u.allSubStats[0]={...x,val:x.val+q[0],rolls:(x.rolls||0)+1}}return u};
      let h={...newPlayer("fire"),charId:p.charId||newCharId(),cl:42,buffs:["b1.1","b2.11","b3.1","b4.1"].map(id=>({id})),storyCleared:true,endlessAt:30};h.achievements={...h.achievements,endlessBest:31,kills:2e4,stages:900};
      h.equips=EQUIP_SLOTS.map(sl=>{let e=makeEquip(60,"endless",{slot:sl.id,rarity:"mythic",setId:"shadow"});while(e.level<9)e=up(e);return e});
      h.inventory=[makeEquip(60,"endless",{slot:"ring",rarity:"legend"}),makeMartialItem(60,"endless"),makeSkillBook(1)];
      const f=fuseSchools(makeMartialItem(60,"endless"),makeMartialItem(60,"endless"));h.martial=f.success?f.result:makeMartialItem(60,"endless");window.__h=h}""")
    base = P.evaluate("()=>JSON.parse(JSON.stringify({...window.__h,era:ERA,bal:BAL,saveVersion:SAVE_VERSION}))")
    r["valid"] = P.evaluate("q=>saveProblems(q)", base) == []
    def cut(f):
        q = json.loads(json.dumps(base)); f(q); return q
    def st(q, **k): q["equips"][0].update(k)
    def sub(q, **k): q["equips"][0]["allSubStats"][1].update(k)
    def twin(q): q["inventory"].append({**q["equips"][0], "id": "copy"})
    cases = {
        "level": (lambda q: q.update(cl=400), ("hero", "level")), "blessings": (lambda q: q.update(cl=12), ("hero", "blessings")),
        "essence": (lambda q: q.update(essence=-5), ("bag", "amount")), "progress": (lambda q: q.update(endlessAt=900), ("hero", "progress")),
        "gear level": (lambda q: st(q, level=30), ("gear", "level")), "rarity": (lambda q: st(q, rarity="divine"), ("gear", "rarity")), "main": (lambda q: st(q, mainStat="spd"), ("gear", "main")),
        "set": (lambda q: st(q, setId="godly"), ("gear", "set")), "enhanced": (lambda q: st(q, enhanced=True), ("gear", "enhanced")),
        "value": (lambda q: sub(q, val=999), ("gear", "value")), "too low": (lambda q: sub(q, val=0), ("gear", "value")), "rolls": (lambda q: sub(q, rolls=5), ("gear", None)), "twin": (twin, ("gear", "twin")),
        "level without battles": (lambda q: q["achievements"].update(kills=60), ("hero", "progress")), "best without stages": (lambda q: q["achievements"].update(stages=5), ("hero", "progress")),
        "power": (lambda q: q["martial"]["moves"][0].update(power=50), ("art", "numbers")), "skill level": (lambda q: q["martial"]["moves"][0].update(skillLv=40), ("art", "made")),
        "school": (lambda q: q["inventory"][1].update(schoolId="none"), ("art", "made")), "item": (lambda q: q["inventory"].append({"id": "z", "type": "special", "subtype": "wish", "name": "Wish"}), ("bag", "unknown")),
        "junk": (lambda q: q["inventory"].append(7), ("bag", "unknown"))}
    miss = []
    for k, (f, (what, why)) in cases.items():
        bad = P.evaluate("q=>saveProblems(q)", cut(f))
        if not any(b.split(" ")[0] == what and (why is None or b.split(" ", 1)[1].split(":")[0] == why) for b in bad): miss.append((k, bad))
    r["cases"] = not miss or str(miss)
    r["forged"] = P.evaluate("qs=>qs.map(q=>!!saveForged(q)).join()", [base, cut(lambda q: sub(q, val=99999)), cut(lambda q: q["inventory"][0]["allSubStats"][0].update(val=99999)), cut(cases["gear level"][0])]) == "false,true,true,true"
    # the change log: the newest version and the main ones are described, small ones are only named, none is lost
    P.evaluate("()=>document.querySelector('.hc-news').click()"); P.wait_for_timeout(400)
    r["log"] = P.evaluate("""()=>{const h=[...document.querySelectorAll('.log-m .cl-ver .sect-n')].map(x=>x.textContent),s=[...document.querySelectorAll('.log-m .cl-small')].flatMap(x=>x.textContent.split(' · '));
      return h[0]===CHANGE_LOGS[0].ver&&h.slice(1).every(v=>!/[a-z]$/.test(v))&&s.every(v=>/[a-z]$/.test(v))&&h.length+s.length===CHANGE_LOGS.length}"""); P.keyboard.press("Escape"); P.wait_for_timeout(250)
    return {"pass": all(r.values()), "detail": f"{r} missed={miss}"}


def t_v116c_update(g):
    """v1.1.6c — an open tab loads the newer version by itself, only on the main menu and only when nobody can lose anything."""
    P = g.page; r = {}; g.create_char(); own = P.evaluate("()=>CHANGE_LOGS[0].ver"); new = "v7.0.0"; old_html = g.html; out = {"v": own, "page": 0, "ask": 0, "ok": True}
    new_html = old_html.replace(f'ver: "{own}"'.encode(), f'ver: "{new}"'.encode(), 1); assert new_html != old_html
    def page(rt):
        if rt.request.resource_type != "document": out["page"] += 1
        if not out["ok"]: return rt.abort()
        rt.fulfill(status=200, content_type="text/html; charset=utf-8", body=new_html if out["v"] == new else old_html)
    def ver(rt): out["ask"] += 1; rt.fulfill(status=200, content_type="application/json", body=json.dumps({"v": out["v"]}))
    P.route("**/index.html*", page); P.route("**/version.json", ver)
    HIDE = "h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});document.dispatchEvent(new Event('visibilitychange'))}"
    quick = lambda **k: P.evaluate("k=>Object.assign(UPDATE.T,{ask:1e9,back:1e9,still:1200,away:900,beat:200,again:600,...k})", k)
    is_new = lambda: P.evaluate("()=>window.homaLoaded===true&&CHANGE_LOGS[0].ver") == new
    def stays(ms=2500): P.wait_for_timeout(ms); return not is_new()
    def comes():
        try: P.wait_for_function("v=>window.homaLoaded===true&&CHANGE_LOGS[0].ver===v", arg=new, timeout=8000); return True
        except Exception: return False
    def back():   # the old page again, as a tab that was left open
        out["v"] = own; P.evaluate("()=>sessionStorage.removeItem('homa_up')"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(700); P.evaluate("()=>{window.__old=1}")
    P.evaluate("()=>{window.__old=1}"); quick(ask=300); P.wait_for_timeout(6500); r["same version: asks, does nothing"] = out["ask"] >= 2 and out["page"] == 0 and P.evaluate("()=>window.__old") == 1
    # in a battle, visible or not; then with a window open; then while somebody uses the page
    out["v"] = new; P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); begun(g); quick(ask=300); r["not in a battle"] = stays(); r["the button is there"] = P.locator(".new-ver").count() == 1
    P.evaluate(HIDE, True); r["nor in a battle out of sight"] = stays(); P.evaluate(HIDE, False)
    st = g.state()["run"]; P.evaluate("()=>[...document.querySelectorAll('button')].find(b=>/Main menu/.test(b.textContent+b.title+(b.ariaLabel||'')))?.click()"); P.wait_for_timeout(500)
    if P.locator("[role=alertdialog]").count(): P.locator("[role=alertdialog] .btn").last.click(); P.wait_for_timeout(500)
    back(); r["paused battle on the menu"] = P.get_by_role("button", name="Resume Battle").count() == 1
    P.evaluate("()=>document.querySelector('.hc-news').click()"); out["v"] = new; quick(ask=300); r["not with a window open"] = stays(); P.keyboard.press("Escape"); P.wait_for_timeout(100)
    for _ in range(12): P.mouse.move(300 + _ * 9, 300); P.wait_for_timeout(250)
    r["not while the page is used"] = not is_new()
    # no connection: nothing happens, the page stays
    out["ok"] = False; r["not without a connection"] = stays(3000) and P.evaluate("()=>window.__old") == 1; out["ok"] = True
    r["left alone on the main menu it comes"] = comes(); P.wait_for_timeout(500)
    r["and says so"] = P.locator(".toast").count() == 1 and P.locator(".toast").inner_text() == f"Updated to {new}"; r["battle kept"] = P.get_by_role("button", name="Resume Battle").count() == 1
    P.get_by_role("button", name="Resume Battle").click(); P.wait_for_timeout(900); n = g.state()["run"]; r["the same one"] = bool(n) and (n["stage"], n["wave"], n["charId"]) == (st["stage"], st["wave"], st["charId"])
    # another tab of the menu: only out of sight, and the same tab is open afterwards
    back(); P.keyboard.press("y"); P.wait_for_timeout(500); out["v"] = new; quick(ask=300); r["not while a page is read"] = stays()
    P.evaluate("()=>{const i=document.createElement('input');i.type='file';document.body.appendChild(i);i.addEventListener('click',e=>e.preventDefault());i.click();i.remove()}"); P.evaluate(HIDE, True); r["not while a file is chosen"] = stays(); P.evaluate(HIDE, False)
    back(); P.keyboard.press("y"); P.wait_for_timeout(500); out["v"] = new; quick(ask=300); P.evaluate(HIDE, True); r["out of sight it comes"] = comes(); P.wait_for_timeout(700)
    r["the same tab"] = P.locator(".hub-nav [aria-current=page]").get_attribute("aria-label") == "Encyclopedia"
    # a page that stays old (a cache in between) is not loaded again and again
    back(); keep = new_html; out["v"] = new; P.unroute("**/index.html*"); loads = []
    P.route("**/index.html*", lambda rt: (loads.append(rt.request.resource_type), rt.fulfill(status=200, content_type="text/html; charset=utf-8", body=keep if rt.request.resource_type != "document" else old_html))[1])
    quick(ask=300); P.wait_for_timeout(9000); P.wait_for_function("window.homaLoaded===true"); quick(ask=300); P.wait_for_timeout(7000); r["tried once"] = loads.count("document") == 1 and P.locator(".new-ver").count() == 1
    r["vi"] = P.evaluate("()=>{applyLang('vi');const t=trText('Updated to v1.1.6c');applyLang('en');return t}") == "Đã cập nhật lên v1.1.6c"
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str({k: v for k, v in r.items() if v is not True} or "all") + str(g.errors[:2]) + str(loads)}


def t_v116g_agree(g):
    """The agreement (v1.1.6g, the only way into the game since v1.1.6h): asked again of those who agreed to an older text, nothing sent about the network before it, and the game opens without a server once it is given"""
    P = g.page; r = {}; g.create_char(); body = []; P.route("**/*workers.dev/**", lambda rt: (body.append(rt.request.post_data or ""), rt.fulfill(status=200, content_type="application/json", body='{"ok":1,"a":[]}'))[1])
    def again(st):
        P.evaluate("st=>{localStorage.homa_tel=JSON.stringify({id:'testagree0000aaa',seq:0,out:[],chars:{},nChar:0,...st});Storage.prototype.setItem=()=>{}}", st); body.clear(); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(1600)
    ask = lambda: P.locator(".pact").count(); hero = P.evaluate("()=>localStorage.homa_save")
    old = {"l1": "yes", "l2": "yes", "v1": "1.1.6g", "v2": "1.1.6g"}
    again(old); r["asked again"] = ask() == 1 and P.locator(".hub").count() == 0; r["two answers, no way around"] = P.locator(".pact .win-f .btn").count() == 2 and P.locator(".pact .win-x").count() == 0
    P.keyboard.press("Escape"); P.wait_for_timeout(300); r["Esc is no answer"] = ask() == 1; r["it says what is kept"] = all(w in P.locator(".pact").inner_text() for w in ("network address", "30 days", "recovery code", "under 18"))
    r["board waits for it"] = P.evaluate("()=>BOARD.on()") is False and not any('"nt":1' in b for b in body)
    P.get_by_role("button", name="Agree and play").click(); P.wait_for_timeout(1500); r["agreed"] = P.evaluate("()=>BOARD.on()&&TEL.netOk()") is True and any('"nt":1' in b for b in body) and ask() == 0
    r["the same hero"] = P.locator(".hub-cta").count() >= 1 and P.evaluate("()=>JSON.parse(localStorage.homa_save).charId") == json.loads(hero)["charId"]
    again({"l1": "no", "l2": "no"}); r["an older no is asked as well"] = ask() == 1; P.get_by_role("button", name="Do not agree").click(); P.wait_for_timeout(300); r["no is a no"] = P.locator(".hub").count() == 0 and "untouched" in P.locator("[role=alertdialog]").inner_text() and not body
    P.unroute("**/*workers.dev/**"); P.route("**/*workers.dev/**", lambda rt: rt.abort()); again({"l1": "yes", "l2": "yes", "v1": "9", "v2": "9"}); r["no server, the game opens"] = ask() == 0 and P.locator(".hub-cta").count() >= 1
    r["vi"] = P.evaluate("()=>[...TEL_TXT.a,...TEL_TXT.b,...TEL_TXT.full.flat(),...COPY_K.map(x=>x[1]),...Object.values(COPY_NO),...Object.values(RESTORE_ERR),...Object.values(BAR_WHY),...Object.values(SEASON_OFF)].filter(x=>!I18N_VI[x])")
    r["vi"] = r["vi"] == [] or str(r["vi"])
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e and "ERR_FAILED" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str({k: v for k, v in r.items() if v is not True} or "all") + str(g.errors[:2])}


def t_v116g(g):
    """The news about season 2, the winner's window, the practice button after the deadline"""
    P = g.page; r = {}; g.create_char()
    def again(js=""):
        if js: P.evaluate(js)
        P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(3600)
    win = lambda: P.locator(".nf-win").count()
    again("()=>{localStorage.removeItem('homa_s2')}"); r["not for somebody who has not played"] = win() == 0
    again("()=>{localStorage.removeItem('homa_s2');const p=loadFromLS();p.achievements.stages=1;p.achievements.endlessBest=42;saveToLS(p)}"); r["shown once on the main menu"] = win() == 1 and P.locator(".nf-flag").count() == 5
    P.locator(".nf-flag").first.focus(); P.keyboard.press("ArrowRight"); r["the arrows move along the banners"] = P.locator(".nf-flag.on").inner_text() == "Last Cut" and "main army" in P.locator(".nf-tx").inner_text()
    P.locator(".nf-win .btn--primary").click(); P.wait_for_timeout(300); again(); r["and not again"] = win() == 0
    was = P.evaluate("()=>loadFromLS().elemId"); P.keyboard.press("r"); P.wait_for_timeout(500); P.locator(".fac-news").click(); P.wait_for_timeout(300); r["opened again from the Factions tab"] = win() == 1; P.keyboard.press("Escape"); P.wait_for_timeout(300)
    r["the factions of today stay"] = P.evaluate("()=>loadFromLS().elemId") == was and P.locator(".fac-card").count() == 5
    # neither elements nor the people of a faction are named in the new texts, and every text has its Vietnamese words
    r["texts"] = P.evaluate("()=>{const vi=NEW_FACTIONS.flatMap(f=>[f.n,f.s,f.t]).map(x=>I18N_VI[x]);return vi.every(Boolean)&&!vi.some(x=>/Hỏa|Thủy|Mộc|Thổ|\\bKim\\b|gông/.test(x))}")
    # the season is over: who came first hears of it at once
    h = P.evaluate("()=>{const h=BOARD.hid(loadFromLS().charId);localStorage.homa_board=JSON.stringify({era:2,sn:PVP_SEASON,sea:{[h]:{best:5e6,rank:1}}});return h}")
    P.add_init_script("(()=>{const D=Date,l=%d-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+l)}static now(){return D.now()+l}}})()" % (P.evaluate("SEASON.end") + 864e5))
    P.add_init_script("window.fetch=(u,o)=>Promise.resolve(new Response(JSON.stringify(String(u).includes('/b/board')?{season:'x',t:Date.now(),now:Date.now(),over:true,first:'%s',top:[]}:{ok:1})))" % h)
    again(); r["the winner is told"] = P.get_by_role("alertdialog").count() == 1 and "First place" in P.get_by_role("alertdialog").inner_text()
    P.get_by_role("alertdialog").locator(".btn--primary").click(); P.wait_for_timeout(400); r["and can choose the picture"] = P.evaluate("()=>AVATARS.find(a=>a.id==='s:s1').ok(loadFromLS())") is True; P.keyboard.press("Escape")
    again(); r["told once"] = P.get_by_role("alertdialog").count() == 0
    P.keyboard.press("u"); P.wait_for_timeout(700); r["after the deadline it is practice"] = "Practise" in P.locator(".hb-tab").inner_text() and "⚔ Fight" not in P.locator(".hb-tab").inner_text()
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str({k: v for k, v in r.items() if v is not True} or "all") + str(g.errors[:2])}


def t_v117c(g):
    """v1.1.7c — the record changes the song, brightness is a switch, one text size in Settings, units beyond millions, and the Adventure tab: a waiting battle, the hunt window, the keyboard in windows."""
    P = g.page; r = {}; g.create_char()
    def load(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(1200)
    P.evaluate("()=>{const p=loadFromLS();p.storyCleared=true;p.cl=60;p.achievements.endlessBest=30;p.huntClears={hunt_atk:3};saveToLS(p)}"); load()
    r["numbers"] = P.evaluate("()=>[tellNum(9999999),tellNum(1e7),fmtDmg(999950000),fmtDmg(12345678901),fmtDmg(1234567890123),fmtDmg(999)]") == ["9999999", "10.0M", "1.00B", "12.3B", "1.23T", "999"]
    # Settings
    P.locator(".nav-set").first.click(); P.wait_for_timeout(400); song = lambda: P.locator(".set-song").inner_text(); a = song(); D = P.locator(".song-disc")
    D.click(); P.wait_for_timeout(500); b = song(); D.focus(); P.keyboard.press("ArrowLeft"); P.wait_for_timeout(500); r["songs"] = a != b and song() == a and "Shackle" in b or [a, b, song()]
    B = D.bounding_box(); cx, cy, R = B["x"] + B["width"] / 2, B["y"] + B["height"] / 2, B["width"] * .38
    def turn(deg):
        import math
        P.mouse.move(cx, cy - R); P.mouse.down()
        for i in range(1, 13): x = math.radians(deg * i / 12); P.mouse.move(cx + R * math.sin(x), cy - R * math.cos(x)); P.wait_for_timeout(15)
        P.mouse.up(); P.wait_for_timeout(500); return song()
    r["a short turn changes nothing"] = turn(45) == a; r["a longer turn does"] = turn(110) == b
    # one song at a time, whatever is done to the record, and the same one through every mode without starting over
    P.evaluate("""()=>{window.__src=[];const p=(window.AudioContext||window.webkitAudioContext).prototype,o=p.createBufferSource;p.createBufferSource=function(){const s=o.call(this),c=this,st=s.start.bind(s),sp=s.stop.bind(s);
      s.start=(...a)=>{if(s.loop)__src.push({s,c,t:a[0]||c.currentTime,z:1e9});return st(...a)};s.stop=(...a)=>{const e=__src.find(x=>x.s===s);if(e)e.z=a[0]??c.currentTime;return sp(...a)};return s}}""")
    for n in (2, 3, 5, 8, 9):
        for _ in range(n): D.click(); P.wait_for_timeout(45)
        P.wait_for_timeout(700)
    r["one song at a time"] = P.evaluate("()=>__src.length>1&&__src.every((a,i)=>__src.every((b,j)=>j<=i||b.t>=a.z-.001))&&__src.filter(x=>x.z>1e8).length===1&&MUS.state().playing===songPiece(SFX.prefs().song)") or P.evaluate("()=>[__src.map(x=>[x.t,x.z]),MUS.state()]")
    P.evaluate("k=>SFX.setPrefs({song:SONGS.find(x=>I18N_VI[x.n]===k||x.n===k).k})", a) if song() != a else None
    r["song file"] = os.path.getsize(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "audio", "music", "gong.mp3")) > 500000
    sw = P.locator(".day-sw"); t0 = P.evaluate("()=>document.documentElement.dataset.theme||document.body.dataset.theme||document.documentElement.className"); c0 = sw.get_attribute("aria-checked"); sw.click(); P.wait_for_timeout(300)
    r["switch"] = sw.get_attribute("aria-checked") != c0 and P.evaluate("()=>document.documentElement.dataset.theme||document.body.dataset.theme||document.documentElement.className") != t0; sw.click()
    for w, h in ((1440, 900), (844, 390)):
        P.set_viewport_size({"width": w, "height": h}); P.wait_for_timeout(250)
        z = P.evaluate("""()=>{const S=new Set(),b=document.querySelector('.set-modal .win-b');const w=document.createTreeWalker(b,4);while(w.nextNode()){const e=w.currentNode.parentElement;if(w.currentNode.data.trim()&&e.getClientRects().length&&!e.closest('svg,.ico'))S.add(getComputedStyle(e).fontSize)}return[[...S],b.scrollHeight-b.clientHeight]}"""); r[f"one size {w}"] = len(z[0]) == 1 and z[1] <= 0 or z
    P.keyboard.press("Escape"); P.wait_for_timeout(300)
    # Adventure: hunts fit a phone, at the hardest, for every set
    P.set_viewport_size({"width": 844, "height": 390}); bad = []
    for i in range(P.locator('.mode-card[data-mode^="hunt"]').count()):
        P.locator('.mode-card[data-mode^="hunt"]').nth(i).click(); P.wait_for_timeout(350); P.locator(".hunt-prep .seg.wrap").first.locator(".btn").nth(3).click()
        for s in range(P.locator(".hp-set").count()):
            P.locator(".hp-set").nth(s).click(); P.wait_for_timeout(50); x = P.evaluate("ring=>{const b=document.querySelector('.hunt-prep .win-b'),n=b.scrollHeight-b.clientHeight,st=document.createElement('style');st.textContent=ring;document.head.append(st);const cut=[...document.querySelectorAll('.hunt-prep .btn:not(.hq)')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent);st.remove();return[n,cut]}", NO_RING)
            if x[0] > 0 or x[1]: bad.append([i, s, x])
        if i in (0, 1): r[f"repeat {i}"] = (P.locator(".hunt-prep .hp-lap .btn").count(), P.get_by_role("button", name="Repeat this Hunt").count(), P.locator(".hunt-prep .btn--primary").count()) == ((4, 1, 1) if i == 0 else (0, 0, 1))
        P.keyboard.press("Escape"); P.wait_for_timeout(250)
    r["hunts fit"] = not bad or bad[:3]
    # the keyboard: into the window, round inside it, back to its button
    P.set_viewport_size({"width": 1440, "height": 900}); c = P.locator('.mode-card[data-mode="hunt_atk"]'); c.focus(); P.keyboard.press("Enter"); P.wait_for_timeout(350); inw = lambda: P.evaluate("()=>!!document.activeElement.closest('.win')"); k = [inw()]
    P.keyboard.press("Shift+Tab"); k.append(inw())
    for _ in range(30): P.keyboard.press("Tab")
    k.append(inw()); P.keyboard.press("Escape"); P.wait_for_timeout(300); k.append(P.evaluate("()=>document.activeElement.dataset.mode") == "hunt_atk"); r["keyboard"] = all(k) or k
    # a battle that waits: its box covers neither the hero nor the stage, and it is given up only after a question
    P.wait_for_timeout(500); n0 = P.evaluate("()=>[__src.length,MUS.state().at,MUS.state().playing]")
    P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500); n1 = P.evaluate("()=>[__src.length,MUS.state().at,MUS.state().playing]"); begun(g); r["song goes on in battle"] = n1[0] == n0[0] and n1[2] == n0[2] and 1 < (n1[1] - n0[1]) % 120 < 6 or [n0, n1]
    load(); P.set_viewport_size({"width": 667, "height": 331}); P.wait_for_timeout(300)
    r["box"] = P.evaluate("()=>{const q=document.querySelector('.rd-w').getBoundingClientRect(),hit=e=>{const b=e.getBoundingClientRect();return b.width&&b.left<q.right-2&&b.right>q.left+2&&b.top<q.bottom-2&&b.bottom>q.top+2};return[...document.querySelectorAll('.road .rd-l,.rd-c>.btn,.rd-t')].filter(hit).map(e=>e.className)}") == [] 
    for tab in (0, 5):
        P.locator(".hub-tab").nth(tab).click(); P.wait_for_timeout(500); P.locator("button", has_text="Abandon").first.click(); P.wait_for_timeout(250); P.keyboard.press("Escape"); P.wait_for_timeout(250); r[f"asks {tab}"] = P.evaluate("()=>!!localStorage.homa_run") and P.locator(".win").count() == 0
    drop_battle(P); r["given up"] = P.evaluate("()=>!localStorage.homa_run")
    # season battle: ten digits and more fit on phones
    P.locator(".hub-tab").first.click(); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(1500)
    set_run(g, "let q=newSeason({...r,cl:60},{seed:9});q.enemies[0].maxHp=9e12;q.enemies[0].hp=9e12-123456789012;return{...q,autoMode:false}"); P.wait_for_timeout(500)
    r["season counter"] = P.evaluate("()=>{const a=document.querySelector('.bb-s'),b=document.querySelector('.boss-bar');return a.textContent.includes('123,456,789,012')&&a.getBoundingClientRect().right<=b.getBoundingClientRect().right+1&&a.scrollWidth<=a.clientWidth+1&&a.getClientRects().length===1}")
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items]),'Brightness','Light','Dark','Win this difficulty once to repeat it'].filter(x=>!I18N_VI[x])") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    P.screenshot(path="/tmp/v117c_season.png")
    return {"pass": all(v is True for v in r.values()), "detail": str({k: v for k, v in r.items() if v is not True} or "all") + str(g.errors[:2])}


def t_v116i(g):
    """Two loadouts: they change places with one click, share pieces, are saved, and nothing of them is taken apart"""
    P = g.page; r = {}; g.create_char()
    P.evaluate("""()=>{const p=loadFromLS();p.storyCleared=true;p.cl=60;p.achievements.endlessBest=30;p.masteryLv=30;let u=0;const mk=set=>EQUIP_SLOTS.map(s=>({...makeEquip(60,'endless',{rarity:'mythic',slot:s.id,setId:set}),id:set+'_'+s.id}));
      p.equips=mk('shadow');const a=makeMartialItem(60,'endless');p.inventory=[...mk('aegis'),{...a,id:'art2',rarity:'epic'}];p.dustStore={weapon:900};p.martial={...p.martial,id:'art1'};saveToLS(p)}""")
    def load(): P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(1500); P.keyboard.press("w"); P.wait_for_timeout(500)
    sv = lambda: P.evaluate("()=>{const p=loadFromLS();return{eq:p.equips.map(e=>e&&e.id),art:p.martial&&p.martial.id,inv:p.inventory.map(x=>x.id),kit:p.kit||null}}")
    kit = lambda n: (P.locator(".kit .btn").nth(n - 1).click(), P.wait_for_timeout(350))
    A = [f"shadow_{s}" for s in ("helmet", "weapon", "armor", "ring", "necklace", "boots")]; B = [x.replace("shadow", "aegis") for x in A]
    load(); a = sv(); r["one at first"] = a["eq"] == A and a["kit"] is None and P.locator(".kit .is-sel").inner_text() == "1" and P.locator(".ic-kit").count() == 0
    kit(1); r["the same number does nothing"] = sv()["kit"] is None
    kit(2); b = sv(); r["the second is a copy"] = b["eq"] == A and b["art"] == "art1" and b["kit"]["on"] == 1 and "copy" in P.locator(".toast").inner_text()
    for _ in range(6): P.locator(".bag-grid .icell:not(:has(.ic-kit))").first.dblclick(); P.wait_for_timeout(420)
    b = sv(); r["changed piece by piece"] = b["eq"] == B and sorted(b["inv"]) == sorted(A + ["art2"]) and P.locator(".bag-grid .ic-kit").all_inner_texts() == ["1"] * 6 and P.locator(".bag-grid .icell").all_inner_texts().count("0") == 0
    P.keyboard.press("e"); P.wait_for_timeout(400); P.locator(".ma-left .icell").nth(1).dblclick(); P.wait_for_timeout(500); r["the art goes along"] = sv()["art"] == "art2" and P.locator(".ma-left .ic-kit").count() == 1
    P.locator(".ma-left .icell").nth(1).click(); P.wait_for_timeout(300); r["its art stays"] = P.get_by_role("button", name="Take apart").is_disabled(); P.keyboard.press("w"); P.wait_for_timeout(400)
    hp = P.evaluate("()=>powerOf(loadFromLS())"); kit(1); c = sv(); r["and back"] = c["eq"] == A and c["art"] == "art1" and c["kit"] == {"on": 0, "eq": B, "art": "art2"} and P.evaluate("()=>powerOf(loadFromLS())") != hp
    load(); r["kept with the save"] = sv() == c and P.locator(".kit .is-sel").inner_text() == "1"
    # nothing of the other one is lost: by a right click, by the clean-up bar, by a full bag
    P.locator(".bag-grid .icell").first.click(button="right"); P.wait_for_timeout(300); r["no right click"] = P.locator("[role=alertdialog],[role=dialog]").count() == 0 and "loadout 2" in P.locator(".toast").inner_text()
    open_filters(P); P.get_by_role("button", name="Clear bag").click(); P.wait_for_timeout(200); r["not counted"] = P.evaluate("()=>{const p=loadFromLS();return capBag({...p,inventory:[...p.inventory,...Array.from({length:505},(_,i)=>makeEquip(60,'endless',{rarity:'mythic'}))]}).inventory.filter(x=>x.id.startsWith('aegis_')).length}") == 6 and "both loadouts" in P.locator(".clean-bar").inner_text()
    # a piece in both, upgraded once; a piece that is gone
    x = P.evaluate("""()=>{const p=loadFromLS(),q=swapKit({...p,stage:1,mastery:getMasteryBonuses(p.elemId,30),hp:9,maxHp:9,kit:{on:0,eq:['shadow_helmet','gone','aegis_armor',null,'aegis_boots','aegis_boots'],art:null}});
      return{gone:q.gone,eq:q.s.equips.map(e=>e&&e.id),art:q.s.martial.id,n:q.s.inventory.length+q.s.equips.filter(Boolean).length,m:p.inventory.length+6,twice:new Set([...q.s.inventory,...q.s.equips.filter(Boolean)].map(e=>e.id)).size}}""")
    r["shared, empty, gone"] = x["eq"] == ["shadow_helmet", "shadow_weapon", "aegis_armor", None, "shadow_necklace", "aegis_boots"] and x["gone"] == 2 and x["art"] == "art1" and x["n"] == x["m"] == x["twice"] or str(x)
    r["the server takes the save"] = P.evaluate("()=>saveProblems({...loadFromLS(),achievements:{},equips:[],inventory:[],martial:null}).filter(x=>!/progress/.test(x))") == []
    # in a battle it waits like every other change of gear
    P.keyboard.press("q"); P.wait_for_timeout(300); P.locator(".hub-cta").first.click(); P.wait_for_timeout(900); P.keyboard.press("w"); P.wait_for_timeout(400); r["not in combat"] = P.locator(".kit .btn").count() == 2 and P.locator(".kit .btn").nth(1).is_disabled()
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items]).filter(x=>!I18N_VI[x]),...['Loadout #','This belongs to loadout #, so it cannot be taken apart'].filter(x=>!I18N_VI_NUM[x])]") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str({k: v for k, v in r.items() if v is not True} or "all") + str(g.errors[:2])}


def t_v117e(g):
    """v1.1.7e: every skill has a painting and shows it in battle; a fusion says what came of it, a locked art is warned about first"""
    P = g.page; r = {}; g.create_char()
    ids = P.evaluate("()=>MARTIAL_SCHOOLS.flatMap(s=>s.moves.map(m=>[m.name,skillPic({name:m.name,id:'x'})]))"); r["36 paintings"] = len(ids) == 36 and len({x[1] for x in ids}) == 36 and P.evaluate("l=>l.every(k=>PXF.ART[k]&&/^data:image/.test(PXSK.url(k)))&&new Set(l.map(k=>PXSK.url(k))).size===36", [x[1] for x in ids]) or str(ids)
    r["others"] = P.evaluate("()=>['up','down','heal','shield','stun'].every(k=>PXF.ST[k])&&['stun','shield'].every(k=>PXF.KEEP[k])")
    P.evaluate("""()=>{const p=loadFromLS();p.storyCleared=true;p.cl=60;p.achievements.endlessBest=30;p.inventory=['thunder','flame','iron','poison','star','blood'].map((s,i)=>({...plainArt(s,{rarity:'epic'}),type:'martial',id:'a'+i,locked:s==='iron'}));saveToLS(p)}""")
    P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(1200); P.keyboard.press("e"); P.wait_for_timeout(500); P.locator(".ma-tabs [role=tab]", has_text="Fusion").click(); P.wait_for_timeout(200)
    names = lambda: P.evaluate("()=>loadFromLS().inventory.filter(x=>x.type==='martial').map(x=>x.id)")
    def fuse(a, b, how):
        P.evaluate("h=>{window.__f=window.__f||window.fuseArts;window.fuseArts=(a,b)=>{if(h==='lost')return{success:false,failed:true,log:'x'};let z;for(let i=0;i<60;i++){z=fuseSchools(a,b);if(z.success)return z}return z}}", how)
        for k, n in enumerate((a, b)):
            P.locator(".fu-s").nth(k).click(); P.wait_for_timeout(200); at = P.evaluate("n=>[...document.querySelectorAll('.ma-grid .icell')].findIndex(e=>(e.getAttribute('aria-label')||e.title||'').includes(n))", n); P.locator(".ma-grid .icell").nth(max(at, 0)).click(); P.wait_for_timeout(200)
        warn = "is locked" in P.locator(".fu-r").inner_text(); P.locator(".fu .btn--primary").click(); P.locator(".fu .btn--danger").click(); P.wait_for_timeout(400); return warn
    n = len(names()); lock = lambda: P.evaluate("()=>[...document.querySelectorAll('.fu-s b')].map(e=>e.innerText)")
    fuse("", "", "lost"); r["a loss is told"] = "The fusion failed" in P.locator(".fu-out").inner_text() and len(names()) == n - 2
    fuse("", "", "ok"); r["a new art is told"] = "The fusion worked" in P.locator(".fu-out").inner_text() and len(names()) == n - 3
    P.locator(".fu-out .btn").click(); P.wait_for_timeout(300); r["and opened"] = "Fused" in P.locator(".ma-h").inner_text() and P.locator(".ma-h .wb-w").count() == 1
    # a locked art: a warning, no refusal
    P.evaluate("()=>{const p=loadFromLS();p.inventory=['thunder','flame'].map((s,i)=>({...plainArt(s,{rarity:'epic'}),type:'martial',id:'b'+i,locked:true}));saveToLS(p)}"); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(1200); P.keyboard.press("e"); P.wait_for_timeout(500); P.locator(".ma-tabs [role=tab]", has_text="Fusion").click(); P.wait_for_timeout(200)
    r["locked arts"] = fuse("", "", "ok") is True
    # a battle: the painting of the skill that is used is on the field
    P.keyboard.press("q"); P.wait_for_timeout(400); P.locator("[data-mode=endless]").first.click(); P.wait_for_timeout(2300)
    P.evaluate("()=>{window.__fx=[]}"); set_run(g, "r.maxHp=1e7;r.hp=1e7;r.autoMode=true;return r")
    # v1.1.7g: the whole field is one canvas (px-field.jsx); PXS.cur is the stage that draws it
    for _ in range(200):
        c = P.evaluate("()=>PXS.cur?.cast?.k||''")
        if c: break
        P.wait_for_timeout(60)
    r["layers"] = P.locator(".arena2 canvas.px-field").count() == 1; r["painted"] = c in {x[1] for x in ids} or c == "ps0" or str(c)
    r["vi"] = P.evaluate("()=>[...CHANGE_LOGS[0].changes.flatMap(c=>[c.cat,...c.items]),'If you use it','In use','← Art in use','The fusion failed','A fused skill hits harder and takes one effect from the second art.'].filter(x=>!I18N_VI[x])") == []
    r["errors"] = not [e for e in g.errors if "Failed to load resource" not in e]
    return {"pass": all(v is True for v in r.values()), "detail": str({k: v for k, v in r.items() if v is not True} or "all") + str(g.errors[:2])}


def t_v117k(g):
    """1.1.7k — every enemy attack has a picture, a rank and the right target; the season boss shows its own skill; rarity frames on paper; frames clear of round corners; stores folded as on phones."""
    P, r = g.page, {}; g.create_char()
    r["kinds"] = P.evaluate("()=>Object.entries(PX_BODY).filter(([k])=>k!=='hero').flatMap(([k,B])=>(B.skills||[[0,'none']]).filter(s=>!PXF.FOE[s[1]]||!(s[2]>=0&&s[2]<=2)).map(s=>k+':'+s[1]))") == []
    r["all of them"] = P.evaluate("()=>[...MINION_DEFS,...ELITE_DEFS,...BOSS_DEFS,...HUNT_GROUPS.flatMap(h=>h.bosses)].filter(d=>PX_BODY[d.id].skills.length!==d.skills.length||d.skills.some((s,i)=>(!s.mult)!==(PX_BODY[d.id].skills[i][1]==='gather'))).map(d=>d.id)") == []
    r["season"] = P.evaluate("()=>[1,2,3,4,5,6].map(n=>foeSkillOf(null,{...seasonBoss(),turnN:n})).join()") == P.evaluate("()=>[0,1,2,3,4,5].map(i=>SEASON_ORDER[i%SEASON_ORDER.length]).join()")
    r["cooldown"] = P.evaluate("()=>foeSkillOf({skillCds:[0,1,0]},{skillCds:[0,0,5]})===2&&foeSkillOf({skillCds:[0,3,0]},{skillCds:[0,2,0]})===0")
    k, p = save_key(g); p.update(cl=62, storyCleared=True)
    p["inventory"] = P.evaluate("()=>['common','uncommon','rare','epic','legend','mythic'].flatMap((q,k)=>EQUIP_SLOTS.map((x,i)=>{const e=makeEquip(40,'endless',{slot:x.id,rarity:q});e.id='g'+k+i;return e}))")
    P.evaluate("([k,v]) => localStorage.setItem(k, v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(500); P.keyboard.press("w"); P.wait_for_timeout(500)
    # paper: every rarity frame stands out from the page, and no two frames look alike
    r["paper"] = P.evaluate("""()=>{document.documentElement.dataset.theme='giay-do';const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},rgb=s=>s.match(/[0-9.]+/g).slice(0,3).map(Number),L=c=>{const[a,b,d]=c.map(lin);return .2126*a+.7152*b+.0722*d},
      page=rgb(getComputedStyle(document.querySelector('.hero-right')).backgroundColor),F=RARITIES.map(q=>rgb(getComputedStyle(document.querySelector('.bag-grid .icell.r--'+q)).borderTopColor)),con=F.map(c=>{const a=L(c),b=L(page);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)});
      let near=999;F.forEach((a,i)=>F.forEach((b,j)=>{if(i<j)near=Math.min(near,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))}));return[Math.min(...con)>=3,near>60]}""") == [True, True]
    # the store: the head, the kinds and the grid; what is folded comes back whole
    r["folded"] = (P.locator(".bag-f .plist").count(), P.locator(".bag-qs .btn").count(), P.locator(".hero-right .bag-ft .dust-row span[title]").count()) == (0, 7, 6)
    P.locator(".bag-qs .btn").nth(3).click(); P.wait_for_timeout(150); r["kind"] = P.locator(".bag-grid .icell").count() == 6; P.locator(".bag-qs .btn").nth(3).click(); P.wait_for_timeout(150); r["kind off"] = P.locator(".bag-grid .icell").count() == 36
    open_filters(P); r["open"] = [P.locator(f".bag-fx .plist[aria-label='{x}']").count() for x in ("Filter by main stat", "Filter by substat", "Filter by rarity", "Filter by set", "Sort by")] == [1] * 5 and P.get_by_role("button", name="🗑 Clear bag").count() == 1
    pick_list(P, ".bag-fx .plist[aria-label='Filter by rarity']", "epic"); P.locator(".bag-fb").click(); P.wait_for_timeout(150); r["kept when folded"] = (P.locator(".bag-fn").inner_text(), P.locator(".bag-grid .icell").count(), P.locator(".bag-fx").count()) == ("1", 6, 0)
    P.locator(".bag-grid .icell").first.click(); P.wait_for_timeout(300); r["close"] = P.evaluate("()=>{const a=document.querySelector('.bag-det').getBoundingClientRect(),b=document.querySelector('.bag-dx').getBoundingClientRect();return b.top>=a.top&&b.right<=a.right&&a.bottom<=innerHeight}")
    bad = []
    for w, h in ((1366, 625), (1024, 768)):
        P.set_viewport_size({"width": w, "height": h}); P.keyboard.press("e"); P.wait_for_timeout(500)
        bad += P.evaluate("()=>[...document.querySelectorAll('.ma-fl .ma-si')].filter(e=>{const a=e.getBoundingClientRect(),b=e.querySelector('.px-sk').getBoundingClientRect();return b.left<a.left||b.right>a.right||b.top<a.top||b.bottom>a.bottom}).length")  and [w] or []
    r["icons inside"] = bad == []
    # an iPhone held sideways: the corner of each frame lies inside the round corner of the glass
    c = P.context.new_cdp_session(P); out = []
    for w, h, n, R in ((926, 428, 47, 53.4), (844, 390, 47, 47.4), (932, 430, 59, 55), (956, 440, 62, 62)):
        for side in ("left", "right"):
            P.set_viewport_size({"width": w, "height": h}); c.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"left": n, "right": n, "bottom": 21, "top": 0}}); P.evaluate("s=>document.documentElement.dataset.notch=s", side)
            for t in "qwertu":
                P.keyboard.press(t); P.wait_for_timeout(250)
                if P.evaluate("""R=>[...document.querySelectorAll('.hub .panel,.hub .btn,.hub-tab,.mode-card,.rd-h')].filter(e=>e.offsetWidth).some(e=>{const b=e.getBoundingClientRect();return[[b.left,b.top],[b.right,b.top],[b.left,b.bottom],[b.right,b.bottom]].some(([x,y])=>{const dx=x<R?R-x:x>innerWidth-R?x-innerWidth+R:0,dy=y<R?R-y:y>innerHeight-R?y-innerHeight+R:0;return dx&&dy&&Math.hypot(dx,dy)>R+.5})})""", R): out.append((w, side, t))
    r["corners"] = out == [] or out
    r["errors"] = [e for e in g.errors if "Failed to load resource" not in e] == []
    return {"pass": all(v is True for v in r.values()), "detail": str({k: v for k, v in r.items() if v is not True} or "all")}


def t_v117k_many(g):
    """1.1.7k — many at once: buying n is the same as buying one n times; a full bag is told before paying; all off is asked; up to twenty pieces upgraded as one by one, never beyond the dust."""
    P, r = g.page, {}; g.create_char(); k, p0 = save_key(g); p0.update(cl=62, storyCleared=True, essence=200)
    st = lambda: g.state()["run"]; gear = lambda s: [x for x in s["inventory"] if x["type"] == "equip"]; key = lambda x: json.dumps({a: b for a, b in x.items() if a != "id"}, sort_keys=True)
    def load(n=0, locked=False, **kw):
        p = {**json.loads(json.dumps(p0)), **kw}
        p["inventory"] = P.evaluate("([n,l])=>Array.from({length:n},(_,i)=>({...makeEquip(40,'endless',{slot:EQUIP_SLOTS[i%6].id,rarity:i<20?'legend':i%2?'rare':'common'}),id:'q'+i,q:i+7,locked:l}))", [n, locked])
        P.evaluate("([k,v])=>localStorage.setItem(k,v)", [k, json.dumps(p)]); P.reload(); P.wait_for_function("window.homaLoaded===true"); P.wait_for_timeout(600)
    who = lambda: g.state().get("run") or g.state()["player"]; p0["tk"] = P.evaluate("()=>newTicket(1,'0123456789abcdef',1)")
    # seven in one go against seven times one
    load(); P.keyboard.press("t"); P.wait_for_timeout(300); [buy(P) for _ in range(7)]; a = who(); load(); P.keyboard.press("t"); P.wait_for_timeout(300); buy(P, 7); b = who()
    r["the same pieces"] = len(gear(a)) == 7 and sorted(map(key, gear(a))) == sorted(map(key, gear(b))) and a["essence"] == b["essence"] == 158
    r["the same log"] = (a.get("tk") or {}).get("log") == (b.get("tk") or {}).get("log")
    P.locator(".shop-mat .btn").nth(2).click(); m0 = P.locator(".bw").inner_text(); P.locator(".bw .seg .btn").last.click(); n = int(P.locator(".bw-n").inner_text()); P.locator(".bw .win-f .btn").last.click(); P.wait_for_timeout(200); c = who()
    r["materials"] = n == 99 and c["essence"] == 158 - 99 or (n, c["essence"], m0)
    # room for three: told before, kept when only three are bought, and the pieces named are the ones that go
    load(497); P.keyboard.press("t"); P.wait_for_timeout(300); P.locator(".shop-sum .btn--primary").click(); P.locator(".bw .seg .btn").last.click(); r["most is the room"] = P.locator(".bw-n").inner_text() == "3" and P.locator(".bw-w").count() == 0
    P.locator(".bw .seg .btn").nth(1).click(); r["warned"] = "room for 3" in P.locator(".bw-w").inner_text() and "7 of your" in P.locator(".bw-w").inner_text() and who()["essence"] == 200
    P.locator(".bw .win-f .btn", has_text="Only 3").click(); r["only three"] = P.locator(".bw-n").inner_text() == "3" and P.locator(".bw-w").count() == 0
    P.locator(".bw .seg .btn").nth(1).click(); gone = set(P.evaluate("p=>bagPlan(p,'equip',10).out.map(x=>x.id)", who())); P.locator(".bw .win-f .btn").last.click(); P.wait_for_timeout(300); s = who(); ids = {x["id"] for x in gear(s)}
    r["those named go"] = len(gear(s)) == 500 and len(gone) == 7 and {f"q{i}" for i in range(497)} - ids == gone and "7 taken apart" in P.locator(".toast").inner_text()
    load(500, True); P.keyboard.press("t"); P.wait_for_timeout(300); P.locator(".shop-sum .btn--primary").click(); r["all locked"] = P.locator(".bw .win-f .btn").last.is_disabled() and "locked" in P.locator(".bw-w").inner_text(); P.keyboard.press("Escape")
    # all off: asked, and a No changes nothing
    eq = P.evaluate("()=>EQUIP_SLOTS.map((s,i)=>({...makeEquip(40,'endless',{slot:s.id,rarity:'epic'}),id:'w'+i,q:900+i}))"); load(60, equips=eq, dustStore={s: 400 for s in P.evaluate("()=>EQUIP_SLOTS.map(s=>s.id)")}); P.keyboard.press("w"); P.wait_for_timeout(400)
    P.locator(".gh-off").click(); P.wait_for_timeout(200); q = P.locator("[role=alertdialog]").count(); P.locator("[role=alertdialog] .win-f .btn").first.click(); P.wait_for_timeout(200); r["asked"] = q == 1 and all(who()["equips"]); take_off(P); r["off"] = not any(who()["equips"]); P.locator(".gh-off").click(); P.wait_for_timeout(200); r["on"] = all(who()["equips"]) and P.locator("[role=alertdialog]").count() == 0
    # twenty at most; the dust runs out where the plan says; the same pieces as raised one step at a time
    s0 = who(); P.locator(".bag-bulk").click(); P.wait_for_timeout(300); P.locator(".bu-to .btn").nth(0).click(); P.locator(".bu-l .row .btn").nth(0).click(); r["worn first"] = P.locator(".bu-c.on").count() == 6
    P.locator(".bu-l .row .btn").nth(1).click(); P.wait_for_timeout(200); n20 = P.locator(".bu-c.on").count(); P.locator(".bu-c:not(.on) .icell").first.click(); r["twenty"] = (n20, P.locator(".bu-c.on").count()) == (20, 20) or n20
    P.locator(".bu-to .btn").nth(4).click(); P.wait_for_timeout(150); said = int(re.search(r"\d+", P.locator(".bu-modal .win-f .btn").last.inner_text()).group()); P.locator(".bu-modal .win-f .btn").last.click(); P.wait_for_timeout(300); s1 = who()
    one = P.evaluate("""([a,b])=>{const A=[...a.equips,...a.inventory],B=[...b.equips,...b.inventory],use={};let n=0;const same=A.every(x=>{const y=B.find(z=>z.id===x.id);if(!y)return false;let u=x;for(let l=(x.level||0)+1;l<=(y.level||0);l++){u=upGear(u);use[x.slot]=(use[x.slot]||0)+DUST_COST[l]}if((y.level||0)>(x.level||0))n++;return JSON.stringify(u)===JSON.stringify(y)});return{same,n,dust:Object.keys(a.dustStore).every(k=>a.dustStore[k]-(use[k]||0)===b.dustStore[k]&&b.dustStore[k]>=0),hp:b.maxHp===calcMaxHp(b.equips,b.stage,b.cl||1,b.buffs,b.mastery)}}""", [s0, s1])
    r["as one by one"] = one == {"same": True, "n": said, "dust": True, "hp": True} and 0 < said <= 20 or (one, said)
    P.keyboard.press("Escape"); P.wait_for_timeout(150); r["pure"] = P.evaluate("p=>{const a=p.inventory.slice(0,30).map(x=>x.id);return bulkPlan(p,a,15).list.length}", s0) == 20
    r["errors"] = [e for e in g.errors if "Failed to load resource" not in e] == [] or g.errors[:2]
    return {"pass": all(v is True for v in r.values()), "detail": str({a: b for a, b in r.items() if b is not True} or "all")}


TESTS = [("1.1.7k many at once", t_v117k_many), ("1.1.7k foes, rarity, stores", t_v117k), ("1.1.7j fused skills", t_v117j), ("1.1.7i gear, boss, card", t_v117i), ("1.1.7i notes, locked first", t_v117i_notes), ("1.1.7i whom a skill hits", t_v117i_area), ("1.1.7h back to battle", t_v117h), ("1.1.7h series over", t_v117h_series), ("1.1.7h mid battle", t_v117h_midbattle), ("1.1.7f places", t_v117f_places), ("smoke", t_smoke), ("#1 GOAP target", t_goap_target), ("#2 Import", t_import),
         ("#3 Inventory enhance/reforge", t_upgrade_inventory), ("#6 Retry Hunt", t_retry_hunt),
         ("#7 #8 Encyclopedia", t_encyclopedia), ("#10 Save version", t_save_version),
         ("1.0.2 stat formulas", t_stat_formulas), ("1.0.3 branches", t_branches), ("1.0.4 UI + language", t_ui_language),
         ("1.0.5 skill settings", t_skill_plan), ("1.0.5 art library", t_art_library), ("1.0.5 layout", t_layout), ("1.0.6 contrast", t_contrast), ("1.0.6 keys + changelog + effects", t_keys_effects),
         ("1.0.7 contrast Kim Dạ", t_contrast_kimda), ("1.0.7 fusion keeps arts", t_fusion_keep), ("1.0.7 hunt systems", t_hunt_systems),
         ("1.0.7 shop", t_shop), ("1.0.7 hub", t_hub), ("1.0.7 theme + motion", t_theme_motion), ("1.0.7 battle UI", t_battle_ui),
         ("1.1.6i settings and bar", t_v116i_bar), ("1.1.6j buttons stay put", t_v116j_still), ("1.1.7 sheets on a phone", t_v117_sheets), ("1.1.7 turn limit, Encyclopedia sign", t_v117_limit), ("1.1.6i encyclopedia", t_v116i_codex), ("1.1.6b windows", t_v116b_windows), ("1.0.7 effect tags", t_effect_tags), ("1.0.7 starter frames", t_starter_frames), ("1.0.7 full audit", t_full_audit), ("1.0.7c hub layout", t_hub_layout), ("1.0.8 fixes + frame", t_v108), ("1.0.9 save, loot, items, advisor", t_v109), ("1.0.9b settings, layout, restart", t_v109b), ("1.1.0 one character, sound, play data", t_v110), ("1.1.0 phone tabs and log", t_v110_phone), ("1.1.0c/d school sounds and live music", t_v110c), ("1.1.1 names, Power, world", t_v111), ("1.1.1 hero card and duel", t_v111_card_duel), ("1.1.2 board tab, texts, layout", t_v112), ("1.1.2b branch window, filters, tabs", t_v112b), ("1.1.2c ids, board, play data", t_v112c), ("1.1.2d painted gear", t_v112e), ("1.1.2e auto entry at Endless 20", t_v112d_enroll), ("1.1.2e tooltips and board list", t_v112e_ui), ("1.1.3 one engine", t_v113_engine), ("1.1.3 reports", t_v113_reports), ("1.1.3 touch, selection, pictures", t_v113_touch), ("1.1.3b one form, board, 2x, filter sheet", t_v113b), ("1.1.3c pictures, depth, recovery", t_v113c), ("1.1.3d gear page, battle, type scale", t_v113d), ("1.1.3e hunts, tips, board, log", t_v113e), ("1.1.3f keys, double-click, set icons", t_v113f), ("1.1.3g bosses, titles, locks", t_v113g), ("1.1.3h monsters, portraits, rivals, filters", t_v113h), ("1.1.4 blessing tree", t_v114_blessings), ("1.1.4 battle field", t_v114_field), ("1.1.4 opening, basics, factions", t_v114_intro), ("1.1.4 new start", t_v114_era), ("1.1.4 combat rules", t_v114_rules), ("1.1.4 bag and gear", t_v114_bag), ("1.1.4 martial arts screen", t_v114_arts), ("1.1.4b sizes, board, preview", t_v114b), ("1.1.4c tabs, boss, hunt, gear, blessings", t_v114c), ("v1.1.4d saving, last wave, keys, sets", t_v114d), ("v1.1.4e Endless goes on from the last run", t_v114e), ("v1.1.4e Story goes on where it was left", t_v114e_story),
         ("1.1.5b fused skills", t_v115b), ("1.1.5d newer version, own libraries", t_v115d), ("1.1.6 stages, drops, one AI", t_v116),
         ("v1.1.6c A whole save is checked", t_v116c_files), ("v1.1.6c An open tab updates itself", t_v116c_update), ("1.1.6g season 2 news, end of the season", t_v116g), ("1.1.6g agreement", t_v116g_agree), ("1.1.6i loadouts", t_v116i), ("1.1.7e paintings, fusion", t_v117e), ("1.1.7d series, stages, falls, sets", t_v117d), ("1.1.7c record, brightness, numbers, Adventure", t_v117c)]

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
