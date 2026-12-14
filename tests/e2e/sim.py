"""Headless combat simulation: plays whole runs with the game's own engine functions (no UI timers).

Usage:
  python sim.py                         # current ../../index.html
  HOMA_COMPARE=old.html python sim.py   # also run an older build with the same characters and seeds
The policy is deliberately simple (highest-power ready skill, lowest-HP target) so builds can be compared fairly.
"""
import json, os, statistics, sys
from playwright.sync_api import sync_playwright
from harness import Game

HERE = os.path.dirname(os.path.abspath(__file__))

GEN_PLAYER_JS = r"""
(cfg) => {
  window._homaSetSeed(cfg.genSeed);
  const p = newPlayer(cfg.elem);
  const sc = MARTIAL_SCHOOLS.find(x => x.id === cfg.school);
  p.martial = {id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:cfg.rarity,scaleStat:sc.scaleStat,
    desc:sc.desc,tags:sc.tags||[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),
    level:0,fusionCount:0,cp:R_CP[cfg.rarity]*4};
  const want = RARITIES.indexOf(cfg.rarity);
  let guard = 0;
  while (p.equips.some(e => !e) && guard++ < 5000) {
    const e = makeEquip(cfg.stage, "endless");
    const si = EQUIP_SLOTS.findIndex(sl => sl.id === e.slot);
    if (!p.equips[si] && RARITIES.indexOf(e.rarity) >= want) { e.level = cfg.level; p.equips[si] = e; }
  }
  p.cl = cfg.cl; p.masteryLv = cfg.mastery;
  if (cfg.buffs) p.buffs = BUFF_POOL.filter(b => cfg.buffs.includes(b.id));
  return JSON.parse(JSON.stringify(p));
}
"""

SIM_JS = r"""
(cfg) => {
  const PAT = {evaded:/Evaded|Dodged/, counter:/Counter →/, regen:/Regen \+/, enemyEffect:/ from /, stunSkip:/turn skipped/,
    fortify:/Fortify blocks/, defUp:/DEF Up\)/, crPush:/acts first next round|CR \+(30|50)/, playerDot:/You burn|^☠️ Poison/};
  const hasNew = typeof combatStats === "function";
  function next(s) {
    let {stage, wave, tw, mode, cl} = s; wave++; const newStage = wave > tw;
    if (newStage) { if (mode === "normal" && stage >= 10) return {...s, phase: "victory"}; stage++; wave = 1; tw = stageWaves(mode, stage); }
    const maxHp = calcMaxHp(s.equips, stage, cl || 1, s.buffs, s.mastery);
    const enemies = makeWave(stage, wave, tw, mode, 0); const pSpd = typeof playerSpdOf === "function" ? playerSpdOf(s.equips, s.buffs, s.mastery, s.martial) : calcSpd(s.equips, s.buffs, s.mastery);
    const v = applyWaveSpdVariance(enemies, pSpd); const c = initCR(v.adjustedPSpd, v.enemies);
    const martial = s.martial ? {...s.martial, moves: s.martial.moves.map(m => ({...m, currentCd: 0}))} : s.martial;
    let shieldPct = 0, pfx;
    if (hasNew) { const cs = combatStats(s.equips, s.buffs, s.mastery); shieldPct = cs.shieldPct; pfx = makePfx(cs); }
    else shieldPct = getSetBonuses(s.equips).bonuses.shieldPct || 0;
    const sh = Math.floor(maxHp * shieldPct / 100);
    const ns = {...s, stage, wave, tw, hp: newStage ? maxHp : Math.min(s.hp, maxHp), maxHp, martial, enemies: c.enemies, pCR: c.pCR,
      phase: "combat", shield: sh, maxShield: sh, _roundNum: 0, _roundAfter: null, pfx, combatSeq: 0, clone: null,
      _adjustedPSpd: v.adjustedPSpd, defBuff: 0, reflectActive: false, dodge: false, targetIdx: 0, pendingLoot: []};
    if (typeof buildRoundOrder !== "function") return resolveEnemyPhase(ns);   // 1.0.3+: CR gauge
    const fo = buildRoundOrder(v.adjustedPSpd, c.enemies, 0);
    if (fo[0].type !== "player") { const r = resolveEnemyPhase(ns); return {...r, pCR: 100}; }
    return {...ns, pCR: 100};
  }
  const runs = [];
  for (let k = 0; k < cfg.seeds; k++) {
    window._homaSetSeed(cfg.seedBase + k);
    let s = newRun(JSON.parse(JSON.stringify(cfg.player)), cfg.mode, cfg.stage);
    let waves = 0, actions = 0, doubleActs = 0, errors = 0; const seen = new Set(); const counts = {};
    Object.keys(PAT).forEach(k2 => counts[k2] = 0);
    const scan = () => { for (const l of s.log) { if (seen.has(l.id)) continue; seen.add(l.id);
      for (const [k2, re] of Object.entries(PAT)) if (re.test(l.msg)) counts[k2]++; } };
    try {
      while (actions < cfg.maxActions) {
        if (s.phase === "combat") {
          if (s.pCR < 100) { s = resolveEnemyPhase(s); if (s.phase === "combat") s = checkCleared(s); scan(); continue; }
          const moves = s.martial?.moves || [DEFAULT_S1];
          let mi = 0, best = -1;
          moves.forEach((m, i) => { if ((m.currentCd || 0) === 0 && (m.power || 0) > best) { best = m.power || 0; mi = i; } });
          const alive = s.enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);
          const t = alive.reduce((a, b) => s.enemies[b].hp < s.enemies[a].hp ? b : a, alive[0]);
          s = executeSkill({...s, targetIdx: t}, mi); actions++; scan(); continue;
        }
        if (s.phase === "loot") {
          waves++;
          // invariant: no enemy acted more often than the number of rounds played in the wave (+1 for the opening round)
          const et = s._enemyTurns || {};
          if (typeof buildRoundOrder === "function") s.enemies.forEach(e => { if ((et[e.id] || 0) > (s._roundNum || 0) + 1) doubleActs++; });
          s = next({...s, phase: "loot_ready"}); scan(); continue;
        }
        break; // dead or victory
      }
    } catch (e) { errors++; counts.error = String(e).slice(0, 120); }
    const eTurns = Object.values(s._enemyTurns || {}).reduce((a, b) => a + b, 0);
    runs.push({seed: cfg.seedBase + k, waves, stage: s.stage, wave: s.wave, phase: s.phase, actions, doubleActs, errors, counts,
      eRatio: actions ? eTurns / actions : 0});
  }
  return runs;
}
"""

SCENARIOS = [
    {"name": "Story, early gear", "mode": "normal", "stage": 1, "player": dict(elem="fire", school="thunder", rarity="rare", stage=3, level=6, cl=10, mastery=10)},
    {"name": "Endless 15, epic gear", "mode": "endless", "stage": 15, "player": dict(elem="water", school="flame", rarity="epic", stage=15, level=12, cl=35, mastery=35)},
    {"name": "Endless 22, legend gear (pierce skills)", "mode": "endless", "stage": 22, "player": dict(elem="metal", school="star", rarity="legend", stage=30, level=15, cl=60, mastery=60)},
    {"name": "Endless 22, legend gear (no pierce)", "mode": "endless", "stage": 22, "player": dict(elem="fire", school="thunder", rarity="legend", stage=30, level=15, cl=60, mastery=60)},
    {"name": "Endless 15, dodge/counter/regen buffs", "mode": "endless", "stage": 15,
     "player": dict(elem="earth", school="iron", rarity="epic", stage=15, level=12, cl=35, mastery=35, buffs=["bf_dodge", "bf_counter", "bf_regen"])},
]


PLAYERS_PER_SCENARIO = 4


def main():
    seeds = int(os.environ.get("SIM_SEEDS", "6"))   # per character
    only = os.environ.get("SIM_ONLY")   # comma-separated scenario indexes
    versions = [("current", os.path.join(HERE, "..", "..", "index.html"))]
    if os.environ.get("HOMA_COMPARE"):
        versions.insert(0, ("compare", os.environ["HOMA_COMPARE"]))
    out = {}
    with sync_playwright() as pw:
        # Gear rolls are not seeded, so characters are generated once and stored (sim_players.json, not committed):
        # every version and every later run fights with identical gear. SIM_REGEN=1 rolls new ones.
        pfile = os.path.join(HERE, "sim_players.json")
        if os.path.exists(pfile) and not os.environ.get("SIM_REGEN"):
            players = json.load(open(pfile))
        else:
            g = Game(pw, versions[0][1], "gen"); g.open()
            players = [[g.page.evaluate(GEN_PLAYER_JS, {**sc["player"], "genSeed": 777 + i * 10 + k}) for k in range(PLAYERS_PER_SCENARIO)]
                       for i, sc in enumerate(SCENARIOS)]
            g.close(); json.dump(players, open(pfile, "w"))
        for label, path in versions:
            g = Game(pw, path, label); g.open()
            if os.environ.get("SIM_PATCH"): g.page.evaluate(os.environ["SIM_PATCH"])   # experiments: override game functions
            out[label] = []
            for si, (sc, pl) in enumerate(zip(SCENARIOS, players)):
                if only and str(si) not in only.split(","): continue
                runs = []
                for k, one in enumerate(pl):   # several characters per scenario, `seeds` fights each
                    runs += g.page.evaluate(SIM_JS, {"player": one, "mode": sc["mode"], "stage": sc["stage"], "seeds": seeds,
                                                     "seedBase": 5000 + 100 * k, "maxActions": 600})
                out[label].append({"scenario": sc["name"], "runs": runs})
            if g.errors: print(f"[{label}] page errors: {g.errors[:3]}")
            g.close()
    for label, scs in out.items():
        print(f"\n=== {label} ===")
        for sc in scs:
            r = sc["runs"]; w = [x["waves"] for x in r]
            dead = sum(1 for x in r if x["phase"] == "dead"); dbl = sum(x["doubleActs"] for x in r); err = sum(x["errors"] for x in r)
            tot = {}
            for x in r:
                for k, v in x["counts"].items():
                    if isinstance(v, int): tot[k] = tot.get(k, 0) + v
            print(f"{sc['scenario']:<38} waves median {statistics.median(w):>5}  mean {statistics.mean(w):6.1f}  "
                  f"died {dead}/{len(r)}  double-acts {dbl}  enemy-turns/action {statistics.mean(x.get('eRatio',0) for x in r):.2f}  errors {err}")
            print("    events:", {k: v for k, v in tot.items() if v})
            errs = [x["counts"].get("error") for x in r if x["counts"].get("error")]
            if errs: print("    first error:", errs[0])
    json.dump(out, open(os.path.join(HERE, "sim_results.json"), "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
