"""Progression and build simulation (v1.0.9): a bot plays a whole character from Lv.1 with the game's own engine.

It measures; it never changes a balance number.

  python sim_progress.py                 # every martial art, 3 characters each
  SIM_SEEDS=5 SIM_ACTIONS=6000 python sim_progress.py
  SIM_SCHOOLS=thunder,void python sim_progress.py
  SIM_PATCH="()=>{...}" python sim_progress.py   # try a change (override game functions) without editing the game

Between stages the bot does what a careful player does in camp:
  Gear Advisor with the default build for its art (the same advPlan the game uses), salvage the rest of the gear into dust,
  level the worn gear with that dust (cheapest first), read every skill book, salvage spare martial arts into books,
  break through when it holds the right pill (first blessing offered).
It plays Story (10 stages, 3 tries per stage), then Endless until it dies 3 times or runs out of actions.

Output: one table per art (median of its characters) plus a build table that runs every art with the same gear
on Endless 15 (each art wearing what the Gear Advisor picks for it from one shared pool of legendary +15 gear),
and sim_progress.json with every run. Minutes are estimated at Auto 1x (one tick every 0.4 s).
"""
import json, os, statistics, sys
from playwright.sync_api import sync_playwright
from harness import Game

HERE = os.path.dirname(os.path.abspath(__file__))

PROGRESS_JS = r"""
(cfg) => {
  window._homaSetSeed(cfg.seed);
  const sc = MARTIAL_SCHOOLS.find(x => x.id === cfg.school);
  let p = newPlayer(cfg.elem);
  p.martial = {id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"common",scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
    moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP.common*4};
  const M = {actions:0, ticks:0, deaths:0, storyAt:null, storyStuck:null, endlessBest:0, waves:0, stagesCleared:0,
             upgrades:0, booksRead:0, breakthroughs:0, salvaged:0, drops:{}, timeline:[]};
  // mirrors App.doUpgradeEquip (level, CP, substat roll at milestones)
  function upgradeOnce(e){const cfgR=RARITY_CONFIG[e.rarity];const nLv=e.level+1;const upd={...e,level:nLv,cp:Math.round(e.cp*1.07)};
    const vis=getVisibleSubCount(upd);
    if(e.rarity==="epic"&&nLv===12&&upd.allSubStats.length>=4){upd.allSubStats=[...upd.allSubStats];const sr=BASE_SUB[e.rarity][upd.allSubStats[3].key]||[5,9];upd.allSubStats[3]={...upd.allSubStats[3],val:rng(sr[0],sr[1]),rolls:0}}
    else if(cfgR.milestones.includes(nLv)&&vis>0&&upd.allSubStats.length>0){const bi=rng(0,Math.min(vis,upd.allSubStats.length)-1);const sr=STAT_INCREASE[upd.allSubStats[bi].key]||[5,9];
      upd.allSubStats=[...upd.allSubStats];upd.allSubStats[bi]={...upd.allSubStats[bi],val:upd.allSubStats[bi].val+rng(sr[0],sr[1]),rolls:(upd.allSubStats[bi].rolls||0)+1}}
    return upd}
  function camp(pl){
    // 1) Gear Advisor (default build for this art), same function as the game
    const plan = advPlan(pl, advSettings({...pl, martial:pl.martial}));
    const ids = new Set(plan.equips.filter(Boolean).map(x=>x.id));
    let inv = pl.inventory.filter(it=>!ids.has(it.id)); pl.equips.forEach(old=>{if(old&&!ids.has(old.id))inv.push(old)});
    pl = {...pl, equips:plan.equips.map(x=>x||null)};
    // 2) salvage spare gear into dust, spare arts into books (as App.doDismantle)
    const dust = {...pl.dustStore};
    inv = inv.filter(it=>{
      if(it.type==="equip"&&!it.locked){const ri=RARITIES.indexOf(it.rarity);dust[it.slot]=(dust[it.slot]||0)+Math.max(1,(ri+1)*3+(it.level||0)*2);M.salvaged++;return false}
      if(it.type==="martial"){const t=rng(1,3);inv=addToInv(inv,makeSkillBook(t));inv=addToInv(inv,makeSkillBook(t>1?t-1:1));M.salvaged++;return false}
      return true});
    // books may have been added while filtering: rebuild the stacks
    let stacks=[];inv.forEach(it=>{stacks=it.stackable?addToInv(stacks,it):[...stacks,it]});inv=stacks;
    // 3) level worn gear, cheapest step first
    let eq=[...pl.equips];
    for(let guard=0;guard<200;guard++){let bi=-1,bc=1e9;
      eq.forEach((e,i)=>{if(!e)return;const c=RARITY_CONFIG[e.rarity];if(e.level>=c.maxLv)return;const cost=DUST_COST[e.level+1];if((dust[e.slot]||0)>=cost&&cost<bc){bc=cost;bi=i}});
      if(bi<0)break;dust[eq[bi].slot]-=bc;eq[bi]=upgradeOnce(eq[bi]);M.upgrades++}
    // 4) read every skill book (as App.doEquip for skill books, branch choice = first option)
    let mart=pl.martial;
    inv=inv.filter(it=>{if(it.subtype!=="skillbook"||!mart)return true;let n=it.count||1;
      while(n>0){const ti=it.tier-1;const mv=mart.moves[ti];if(!mv||(mv.skillLv||0)>=15)break;const lv=(mv.skillLv||0)+1;let up={...mv,skillLv:lv,power:+(mv.power*1.08).toFixed(3)};
        const br=martialBranches(mart);if(br?.[ti]?.[lv]&&br[ti][lv][0])up=br[ti][lv][0].f(up);
        const nm=[...mart.moves];nm[ti]=up;mart={...mart,moves:nm};n--;M.booksRead++}
      return n>0});
    pl={...pl,equips:eq,inventory:inv,dustStore:dust,martial:mart};
    // 5) breakthrough with the right pill
    for(let g=0;g<3;g++){const cl=pl.cl||1;if(cl%10!==0||cl>=MAX_CHAR_LV)break;const rank=REALM_RANK(cl);const pi=(pl.pills||[]).findIndex(x=>x.rank===rank);if(pi<0)break;
      const pills=[...pl.pills];pills.splice(pi,1);const ch=blessChoices(REALM_RANK(cl)+1,blessPath(blessPicks(pl.buffs)));pl={...pl,buffs:pickBlessing(pl.buffs,ch[rng(0,2)].id),cl:cl+1,exp:0,pills};M.breakthroughs++}
    return pl}
  function next(s){let{stage,wave,tw,mode,cl}=s;wave++;
    const maxHp=calcMaxHp(s.equips,stage,cl||1,s.buffs,s.mastery);const enemies=makeWave(stage,wave,tw,mode,0);
    const v=applyWaveSpdVariance(enemies,playerSpdOf(s.equips,s.buffs,s.mastery,s.martial));const c=initCR(v.adjustedPSpd,v.enemies);
    const martial=s.martial?{...s.martial,moves:s.martial.moves.map(m=>({...m,currentCd:0}))}:s.martial;const cs=combatStats(s.equips,s.buffs,s.mastery);
    const sh=Math.floor(maxHp*(cs.shieldPct||0)/100);
    return resolveEnemyPhase({...s,wave,maxHp,hp:Math.min(s.hp,maxHp),martial,enemies:c.enemies,pCR:c.pCR,phase:"combat",shield:sh,maxShield:sh,
      _roundNum:0,_lastActor:null,pfx:makePfx(cs),combatSeq:0,clone:null,_adjustedPSpd:v.adjustedPSpd,defBuff:0,reflectActive:false,dodge:false,targetIdx:0,pendingLoot:[],
      _statDmgDealt:0,_statDmgReceived:0,_statHealed:0,_entityStats:{},_enemyDmgRecv:{},_playerTurns:0,_enemyTurns:{},_waveEnemies:c.enemies})}
  function collect(s){let inv=[...s.inventory],pills=[...(s.pills||[])],rp=s.resetPills||0;
    (s.pendingLoot||[]).forEach(it=>{M.drops[it.rarity||it.subtype]=(M.drops[it.rarity||it.subtype]||0)+1;
      if(it.subtype==="pill")pills.push(it);else if(it.subtype==="reset_pill")rp+=it.count||1;else if(it.stackable)inv=addToInv(inv,it);else inv.push(it)});
    return{...s,inventory:inv,pills,resetPills:rp,pendingLoot:[]}}
  // one stage: returns {p, cleared}
  function playStage(pl,mode,stage){let s=newRun(pl,mode,stage);M.ticks+=4;/* stage banner ~1.5 s */
    while(M.actions<cfg.maxActions){
      if(s.phase==="combat"){
        if(s.pCR<100){s=resolveEnemyPhase(s);M.ticks++;if(s.phase==="combat")s=checkCleared(s);continue}
        const moves=s.martial?.moves||[DEFAULT_S1];let mi=0,best=-1;
        moves.forEach((m,i)=>{if((m.currentCd||0)===0&&(m.power||0)*(m.aoe?Math.max(1,s.enemies.filter(e=>e.hp>0).length):1)>best){best=(m.power||0)*(m.aoe?Math.max(1,s.enemies.filter(e=>e.hp>0).length):1);mi=i}});
        const alive=s.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);const t=alive.reduce((a,b)=>s.enemies[b].hp<s.enemies[a].hp?b:a,alive[0]);
        s=executeSkill({...s,targetIdx:t},mi);M.actions++;M.ticks++;continue}
      if(s.phase==="loot"){M.waves++;M.ticks+=5;/* ~2 s between waves */s=collect(s);if(s.wave>=s.tw){M.stagesCleared++;return{p:runToPlayer(s),cleared:true}}s=next(s);continue}
      if(s.phase==="dead"){M.deaths++;return{p:runToPlayer({...s,hp:s.maxHp}),cleared:false}}
      return{p:runToPlayer(s),cleared:s.phase==="victory"}}
    return{p:runToPlayer(s),cleared:false,out:true}}
  const snap=(tag,pl)=>M.timeline.push({tag,actions:M.actions,min:+(M.ticks*0.4/60).toFixed(1),cl:pl.cl,cp:calcCP(pl.equips,pl.martial),pw:(typeof powerOf==="function"?powerOf(pl):0),
    gear:pl.equips.map(e=>e?e.rarity[0]+e.level:"-").join(" ")});
  // Story
  for(let st=1;st<=10&&M.actions<cfg.maxActions;st++){let ok=false;
    for(let tr=0;tr<3&&!ok&&M.actions<cfg.maxActions;tr++){const r=playStage(p,"normal",st);p=camp(r.p);ok=r.cleared}
    snap(`story ${st}${ok?"":" ✗"}`,p);if(!ok){M.storyStuck=st;break}}
  if(!M.storyStuck&&M.actions<cfg.maxActions){M.storyAt={actions:M.actions,min:+(M.ticks*0.4/60).toFixed(1),cl:p.cl};p={...p,storyCleared:true}}
  // Endless
  if(!M.storyStuck){let st=1,lives=3;
    while(lives>0&&M.actions<cfg.maxActions){const r=playStage(p,"endless",st);p=camp(r.p);
      if(r.cleared){M.endlessBest=Math.max(M.endlessBest,st);if(st%5===0)snap(`endless ${st}`,p);st++}else if(!r.out){lives--;snap(`endless ${st} ✗`,p)}}}
  M.final={cl:p.cl,cp:calcCP(p.equips,p.martial),min:+(M.ticks*0.4/60).toFixed(1),dust:Object.values(p.dustStore||{}).reduce((a,b)=>a+b,0),
    gear:p.equips.map(e=>e?e.rarity:"-"),books:(p.inventory||[]).filter(x=>x.subtype==="skillbook").reduce((a,x)=>a+(x.count||1),0)};
  return M;
}
"""

BUILD_JS = r"""
(cfg) => {
  // every art with the same gear and character on Endless `stage`; waves survived per seed
  const out = {};
  for (const sc of MARTIAL_SCHOOLS) {
    let pl = JSON.parse(JSON.stringify(cfg.player));
    pl.martial = {id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"epic",scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
      moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:5})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP.epic*4};
    // each art wears what the Gear Advisor picks for it (its default build) from the same pool of gear
    pl.equips = advPlan({...pl, equips: Array(6).fill(null), inventory: cfg.pool}, advSettings({martial: pl.martial})).equips;
    const w = [];
    for (let k = 0; k < cfg.seeds; k++) {
      window._homaSetSeed(9000 + k); let s = newRun(pl, "endless", cfg.stage); let waves = 0, a = 0;
      while (a < 1500) {
        if (s.phase === "combat") { if (s.pCR < 100) { s = resolveEnemyPhase(s); if (s.phase === "combat") s = checkCleared(s); continue; }
          const mv = s.martial.moves; let mi = 0, b = -1; mv.forEach((m, i) => { if ((m.currentCd || 0) === 0 && (m.power || 0) > b) { b = m.power || 0; mi = i; } });
          const al = s.enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0); s = executeSkill({...s, targetIdx: al[0]}, mi); a++; continue; }
        if (s.phase === "loot") { waves++; const ns = {...s, phase: "loot_ready", pendingLoot: []};
          let {stage, wave, tw} = ns; wave++; if (wave > tw) { stage++; wave = 1; tw = stageWaves("endless", stage); }
          const en = makeWave(stage, wave, tw, "endless", 0); const v = applyWaveSpdVariance(en, playerSpdOf(ns.equips, ns.buffs, ns.mastery, ns.martial)); const c = initCR(v.adjustedPSpd, v.enemies);
          s = resolveEnemyPhase({...ns, stage, wave, tw, enemies: c.enemies, pCR: c.pCR, phase: "combat", martial: {...ns.martial, moves: ns.martial.moves.map(m => ({...m, currentCd: 0}))}, _adjustedPSpd: v.adjustedPSpd, clone: null});
          continue; }
        break; }
      w.push(waves);
    }
    w.sort((x, y) => x - y); out[sc.id] = {name: sc.name, median: w[Math.floor(w.length / 2)], waves: w};
  }
  return out;
}
"""


def main():
    seeds = int(os.environ.get("SIM_SEEDS", "3"))
    max_actions = int(os.environ.get("SIM_ACTIONS", "5000"))
    only = [x for x in os.environ.get("SIM_SCHOOLS", "").split(",") if x]
    path = os.path.join(HERE, "..", "..", "index.html")
    with sync_playwright() as pw:
        g = Game(pw, path, "progress"); g.open(); p = g.page
        if os.environ.get("SIM_PATCH"): p.evaluate(os.environ["SIM_PATCH"])
        schools = only or p.evaluate("MARTIAL_SCHOOLS.map(s=>s.id)")
        res = {}
        for sid in schools:
            res[sid] = [p.evaluate(PROGRESS_JS, {"school": sid, "elem": "fire", "seed": 4100 + 17 * k, "maxActions": max_actions}) for k in range(seeds)]
        # build table: one fixed character (Lv.60, legendary +15 gear rolled once) for every art
        # build table: one Lv.60 character; a pool of 60 legendary +15 items (10 per slot) shared by every art
        player, pool = p.evaluate("""()=>{window._homaSetSeed(31);const pl=newPlayer("fire");pl.cl=60;pl.masteryLv=30;const pool=[];let guard=0;
          const per={};while(pool.length<60&&guard++<20000){const e=makeEquip(30,"endless");if(e.rarity!=="legend"||(per[e.slot]||0)>=10)continue;
            per[e.slot]=(per[e.slot]||0)+1;let x={...e};for(let l=0;l<15;l++)x={...x,level:x.level+1};pool.push(x)}
          return JSON.parse(JSON.stringify([pl,pool]))}""")
        build = p.evaluate(BUILD_JS, {"player": player, "pool": pool, "stage": 15, "seeds": max(4, seeds * 2)})
        errs = [e for e in g.errors if "favicon" not in e]
        if errs: print("page errors:", errs[:3])
        g.close()

    med = lambda xs: statistics.median(xs) if xs else 0
    print(f"\n=== Progression from Lv.1 — median of {seeds} characters per art, budget {max_actions} player actions ===")
    print(f"{'art':<20}{'Story':>14}{'min':>7}{'Lv':>5}{'Endless best':>14}{'deaths':>8}{'final CP':>10}{'min':>7}{'upgr':>6}{'books':>7}")
    for sid, runs in res.items():
        story = [r["storyAt"] for r in runs if r["storyAt"]]
        stuck = [r["storyStuck"] for r in runs if r["storyStuck"]]
        st = f"{len(story)}/{len(runs)} cleared" if story else f"stuck {min(stuck)}"
        print(f"{sid:<20}{st:>14}{med([s['min'] for s in story]):>7}{(int(med([s['cl'] for s in story])) if story else '-'):>5}"
              f"{med([r['endlessBest'] for r in runs]):>14}{med([r['deaths'] for r in runs]):>8}{med([r['final']['cp'] for r in runs]):>10}"
              f"{med([r['final']['min'] for r in runs]):>7}{med([r['upgrades'] for r in runs]):>6}{med([r['booksRead'] for r in runs]):>7}")
    allb = [v["median"] for v in build.values()]; mid = med(allb) or 1
    print(f"\n=== Builds: every art, same Lv.60 character, Advisor-picked legendary +15 gear from one pool, Endless 15 — waves survived ===")
    for sid, v in sorted(build.items(), key=lambda x: -x[1]["median"]):
        d = (v["median"] - mid) / mid * 100
        flag = "  ▲ strong" if d > 15 else "  ▼ weak" if d < -15 else ""
        print(f"{v['name']:<22}{v['median']:>5}  ({d:+.0f}% vs median {mid}){flag}   {v['waves']}")
    json.dump({"progress": res, "build": build}, open(os.path.join(HERE, "sim_progress.json"), "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
