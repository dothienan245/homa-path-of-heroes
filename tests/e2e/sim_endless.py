"""Endless balance simulation (v1.0.9): plays like a player who leaves Auto on at 2x and presses Next after every wave.

Measurement only — nothing in the game is changed (SIM_PATCH can override game functions for a what-if run).

  python sim_endless.py                     # 12 arts x 2 characters, Story then Endless, up to 8 game hours each
  SIM_SEEDS=3 SIM_HOURS=12 python sim_endless.py
  SIM_SCHOOLS=thunder,void python sim_endless.py

Decisions in battle are taken by the game's own Auto code (GOAP + skill plan), copied out of the built index.html at
start-up, so the bot plays exactly like Auto. Between stages the bot manages its character like a careful player
(level Epic+ bag gear with the plentiful dust, Gear Advisor default build, salvage, level worn gear, read books, break through).
On death it restarts Endless at its best stage (the main menu's "Continue Endless" button). It stops at a wall:
3 deaths in a row on the same stage.

Time model at Auto 2x: one Auto tick every 0.18 s (one player action or one enemy phase), +1.0 s per wave
(loot note, pressing Next) and +1.5 s per stage (banner).

Writes sim_endless.json: per run the stage-by-stage journey, plus the enemy curve and a build table.
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright
from harness import Game

HERE = os.path.dirname(os.path.abspath(__file__))
INDEX = os.path.join(HERE, "..", "..", "index.html")


def auto_policy_source():
    """The Auto decision block of App (built file), returning {mi, t} instead of casting."""
    s = open(INDEX, encoding="utf-8").read()
    i = s.index("const aliveIdx = s.enemies.map")
    j = s.index("return executeSkill(", i)
    body = s[i:j]
    body = body.replace("if (aliveIdx.length === 0) return checkCleared(s);", "if (aliveIdx.length === 0) return null;")
    return body + "\nreturn {mi: chosenMi, t: bestIdx};"


JOURNEY_JS = r"""
(cfg) => {
  window._homaSetSeed(cfg.seed);
  const sc = MARTIAL_SCHOOLS.find(x => x.id === cfg.school);
  let p = newPlayer(cfg.elem);
  p.martial = {id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"common",scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
    moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP.common*4};
  const TICK=0.18, WAVE=1.0, STAGE=1.5, LIMIT=cfg.hours*3600;
  const M={sec:0,ticks:0,actions:0,enemyPhases:0,deaths:0,storySec:null,storyStuck:null,best:0,wall:null,stages:[],deathsAt:{},
           drops:{},dustIn:0,dustSpent:0,upgrades:0,books:0,breaks:0,policyErrors:0};
  const tick=()=>{M.ticks++;M.sec+=TICK};
  function upgradeOnce(e){const c=RARITY_CONFIG[e.rarity];const nLv=e.level+1;const u={...e,level:nLv,cp:Math.round(e.cp*1.07)};const vis=getVisibleSubCount(u);
    if(e.rarity==="epic"&&nLv===12&&u.allSubStats.length>=4){u.allSubStats=[...u.allSubStats];const sr=BASE_SUB[e.rarity][u.allSubStats[3].key]||[5,9];u.allSubStats[3]={...u.allSubStats[3],val:rng(sr[0],sr[1]),rolls:0}}
    else if(c.milestones.includes(nLv)&&vis>0&&u.allSubStats.length>0){const bi=rng(0,Math.min(vis,u.allSubStats.length)-1);const sr=STAT_INCREASE[u.allSubStats[bi].key]||[5,9];
      u.allSubStats=[...u.allSubStats];u.allSubStats[bi]={...u.allSubStats[bi],val:u.allSubStats[bi].val+rng(sr[0],sr[1]),rolls:(u.allSubStats[bi].rolls||0)+1}}
    return u}
  function camp(pl){
    // 0) dust is plentiful: level every Epic+ piece in the bag to its cap first, so the Advisor compares finished items
    {const dust={...pl.dustStore};const inv=pl.inventory.map(it=>{if(it.type!=="equip"||RARITIES.indexOf(it.rarity)<RARITIES.indexOf("epic"))return it;let e=it;
        while(e.level<RARITY_CONFIG[e.rarity].maxLv&&(dust[e.slot]||0)>=DUST_COST[e.level+1]){dust[e.slot]-=DUST_COST[e.level+1];M.dustSpent+=DUST_COST[e.level+1];e=upgradeOnce(e);M.upgrades++}return e});
      pl={...pl,inventory:inv,dustStore:dust}}
    const plan=advPlan(pl,advSettings({martial:pl.martial}));const ids=new Set(plan.equips.filter(Boolean).map(x=>x.id));
    let inv=pl.inventory.filter(it=>!ids.has(it.id));pl.equips.forEach(o=>{if(o&&!ids.has(o.id))inv.push(o)});
    pl={...pl,equips:plan.equips.map(x=>x||null)};const dust={...pl.dustStore};let extra=[];
    inv=inv.filter(it=>{if(it.type==="equip"&&!it.locked){const ri=RARITIES.indexOf(it.rarity);const d=Math.max(1,(ri+1)*3+(it.level||0)*2);dust[it.slot]=(dust[it.slot]||0)+d;M.dustIn+=d;return false}
      if(it.type==="martial"){const t=rng(1,3);extra.push(makeSkillBook(t),makeSkillBook(t>1?t-1:1));return false}return true});
    let st=[];[...inv,...extra].forEach(it=>{st=it.stackable?addToInv(st,it):[...st,it]});inv=st;
    let eq=[...pl.equips];
    for(let g=0;g<300;g++){let bi=-1,bc=1e9;eq.forEach((e,i)=>{if(!e)return;const c=RARITY_CONFIG[e.rarity];if(e.level>=c.maxLv)return;const cost=DUST_COST[e.level+1];if((dust[e.slot]||0)>=cost&&cost<bc){bc=cost;bi=i}});
      if(bi<0)break;dust[eq[bi].slot]-=bc;M.dustSpent+=bc;eq[bi]=upgradeOnce(eq[bi]);M.upgrades++}
    let mart=pl.martial;
    inv=inv.filter(it=>{if(it.subtype!=="skillbook"||!mart)return true;let n=it.count||1;
      while(n>0){const ti=it.tier-1;const mv=mart.moves[ti];if(!mv||(mv.skillLv||0)>=15)break;const lv=(mv.skillLv||0)+1;let up={...mv,skillLv:lv,power:+(mv.power*1.08).toFixed(3)};
        const br=martialBranches(mart);if(br?.[ti]?.[lv]&&br[ti][lv][0])up=br[ti][lv][0].f(up);const nm=[...mart.moves];nm[ti]=up;mart={...mart,moves:nm};n--;M.books++}
      return n>0});
    pl={...pl,equips:eq,inventory:inv,dustStore:dust,martial:mart};
    for(let g=0;g<3;g++){const cl=pl.cl||1;if(cl%10!==0||cl>=MAX_CHAR_LV)break;const rank=REALM_RANK(cl);const pi=(pl.pills||[]).findIndex(x=>x.rank===rank);if(pi<0)break;
      const pills=[...pl.pills];pills.splice(pi,1);pl={...pl,buffs:pickBlessing(pl.buffs,blessChoices(REALM_RANK(cl)+1,blessPath(blessPicks(pl.buffs)))[rng(0,2)].id),cl:cl+1,exp:0,pills};M.breaks++}
    return pl}
  function nextWave(s){let{stage,wave,tw,mode,cl}=s;wave++;let newStage=false;
    if(wave>tw){if(mode==="normal"&&stage>=10)return{...s,phase:"victory"};stage++;wave=1;tw=stageWaves(mode,stage);newStage=true}
    const maxHp=calcMaxHp(s.equips,stage,cl||1,s.buffs,s.mastery);const en=makeWave(stage,wave,tw,mode,0);
    const v=applyWaveSpdVariance(en,playerSpdOf(s.equips,s.buffs,s.mastery,s.martial));const c=initCR(v.adjustedPSpd,v.enemies);
    const martial=s.martial?{...s.martial,moves:s.martial.moves.map(m=>({...m,currentCd:0}))}:s.martial;const cs=combatStats(s.equips,s.buffs,s.mastery);const sh=Math.floor(maxHp*(cs.shieldPct||0)/100);
    return resolveEnemyPhase({...s,stage,wave,tw,maxHp,hp:newStage?maxHp:Math.min(s.hp,maxHp),martial,enemies:c.enemies,pCR:c.pCR,phase:"combat",shield:sh,maxShield:sh,
      _roundNum:0,_lastActor:null,pfx:makePfx(cs),combatSeq:0,clone:null,_adjustedPSpd:v.adjustedPSpd,defBuff:0,reflectActive:false,dodge:false,targetIdx:0,pendingLoot:[],
      _statDmgDealt:0,_statDmgReceived:0,_statHealed:0,_entityStats:{},_enemyDmgRecv:{},_playerTurns:0,_enemyTurns:{},_waveEnemies:c.enemies})}
  function collect(s){let inv=[...s.inventory],pills=[...(s.pills||[])],rp=s.resetPills||0;
    (s.pendingLoot||[]).forEach(it=>{const k=it.type==="equip"?it.rarity:it.subtype||it.type;M.drops[k]=(M.drops[k]||0)+1;
      if(it.subtype==="pill")pills.push(it);else if(it.subtype==="reset_pill")rp+=it.count||1;else if(it.stackable)inv=addToInv(inv,it);else inv.push(it)});
    return{...s,inventory:inv,pills,resetPills:rp,pendingLoot:[]}}
  // play one run from `stage` until death, victory or the time limit; camp at each stage boundary
  function play(pl,mode,stage){let s=newRun(pl,mode,stage);M.sec+=STAGE;let stageStart=M.sec,stTicks=0,stEnemy=0,stAct=0,hpLost=0,bossSec=0,bossT0=null;
    while(M.sec<LIMIT){
      if(s.phase==="combat"){
        if(s.wave===s.tw&&bossT0==null)bossT0=M.sec;
        if(s.pCR<100){s=resolveEnemyPhase(s);tick();M.enemyPhases++;if(s.phase==="combat")s=checkCleared(s);continue}
        let pick=null;try{pick=window.__autoPick(s)}catch(e){M.policyErrors++}
        if(!pick){const al=s.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);if(!al.length){s=checkCleared(s);continue}pick={mi:0,t:al[0]}}
        s=executeSkill({...s,targetIdx:pick.t},pick.mi);tick();M.actions++;continue}
      if(s.phase==="loot"){stEnemy+=Object.values(s._enemyTurns||{}).reduce((a,b)=>a+b,0);stAct+=s._playerTurns||0;hpLost+=s._statDmgReceived||0;
        if(s.wave===s.tw&&bossT0!=null){bossSec=M.sec-bossT0;bossT0=null}
        s=collect(s);M.sec+=WAVE;
        if(s.wave>=s.tw){ // stage cleared
          if(mode==="endless"&&s.stage>M.best){M.stages.push({stage:s.stage,min:+(M.sec/60).toFixed(1),cl:s.cl,cp:calcCP(s.equips,s.martial),stageSec:+(M.sec-stageStart).toFixed(0),
            ePerAct:+(stEnemy/Math.max(1,stAct)).toFixed(2),bossSec:+bossSec.toFixed(0),hpLostPct:+(100*hpLost/Math.max(1,s.maxHp)).toFixed(0),
            atk:calcAtk(s.equips,s.stage,s.cl,s.buffs,s.mastery),hp:s.maxHp,def:calcDef(s.equips,s.cl,s.buffs,s.mastery),spd:playerSpdOf(s.equips,s.buffs,s.mastery,s.martial),
            gear:s.equips.map(e=>e?e.rarity[0]+(e.level||0):"-").join(" ")});M.best=Math.max(M.best,s.stage)}
          const pl2=camp(runToPlayer(s));
          if(mode==="normal"&&s.stage>=10)return{p:pl2,end:"victory"};
          // keep playing in the same run with the managed character (the run continues, like pressing Next)
          s=nextWave({...newRun(pl2,mode,s.stage),stage:s.stage,wave:s.tw,tw:s.tw,hp:s.hp,phase:"loot_ready"});
          M.sec+=STAGE;stageStart=M.sec;stTicks=0;stEnemy=0;stAct=0;hpLost=0;bossSec=0;bossT0=null;continue}
        s=nextWave(s);continue}
      if(s.phase==="dead"){M.deaths++;M.sec+=3;M.deathsAt[s.stage]=(M.deathsAt[s.stage]||0)+1;const dk=s.wave===s.tw?"boss":"minion";M.deathsBy=M.deathsBy||{boss:0,minion:0};M.deathsBy[dk]++;return{p:camp(runToPlayer({...s,hp:s.maxHp})),end:"dead",stage:s.stage}}
      return{p:runToPlayer(s),end:s.phase}}
    return{p:runToPlayer(s),end:"time"}}
  // Story: "Retry Stage" after a death (up to 10 deaths)
  let sst=1;M.storyDeaths=0;
  for(let tr=0;tr<11;tr++){const r=play(p,"normal",sst);p=r.p;if(r.end==="victory"){M.storySec=M.sec;break}if(r.end!=="dead")break;M.storyDeaths++;sst=r.stage}
  if(M.storySec==null){M.storyStuck=sst;return M}
  p={...p,storyCleared:true};
  // Endless: after a death, continue from the best stage; when stuck there (3 deaths in a row), farm from 5 stages lower,
  // as an idle player does, until the time cap. bestAt records when each new best stage was first cleared.
  let start=1,streak=0,last=0;M.bestAt=[];let prevBest=0;M.attempts=0;
  while(M.sec<LIMIT){const r=play(p,"endless",start);p=r.p;M.attempts++;
    if(M.best>prevBest){for(let b=prevBest+1;b<=M.best;b++)M.bestAt.push([b,+(M.sec/60).toFixed(1)]);prevBest=M.best}
    if(r.end!=="dead")break;
    streak=r.stage===last?streak+1:1;last=r.stage;if(streak>=3&&M.wall==null)M.wall=r.stage;
    start=streak>=3?Math.max(1,M.best-4):Math.max(1,M.best)}
  M.final={min:+(M.sec/60).toFixed(0),cl:p.cl,cp:calcCP(p.equips,p.martial),gear:p.equips.map(e=>e?e.rarity[0]+(e.level||0):"-").join(" "),
    skills:(p.martial?.moves||[]).map(m=>m.skillLv||0)};
  return M;
}
"""

CURVE_JS = r"""
(cfg) => {
  window._homaSetSeed(77); const rows = [];
  for (let st = 1; st <= cfg.max; st++) {
    const tw = stageWaves("endless", st); const acc = {hp:0,atk:0,def:0,spd:0,n:0}; let boss = null;
    for (let k = 0; k < cfg.samples; k++) for (let w = 1; w <= tw; w++) {
      const en = makeWave(st, w, tw, "endless", 0);
      en.forEach(e => { if (e.isBoss) { if (!boss) boss = {hp:e.maxHp, atk:e.atk, def:e.def, spd:e.spd, ms:!!e.isMilestone}; }
        else { acc.hp += e.maxHp; acc.atk += e.atk; acc.def += e.def; acc.spd += e.spd; acc.n++; } });
    }
    const n = Math.max(1, acc.n);
    rows.push({stage: st, waves: tw, minion: {hp: Math.round(acc.hp/n), atk: Math.round(acc.atk/n), def: Math.round(acc.def/n), spd: Math.round(acc.spd/n)}, boss});
  }
  return rows;
}
"""

BUILD_JS = r"""
(cfg) => {
  const out = {};
  for (const sc of MARTIAL_SCHOOLS) {
    let pl = JSON.parse(JSON.stringify(cfg.player));
    pl.martial = {id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:cfg.artRarity,scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
      moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:cfg.skillLv})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP[cfg.artRarity]*4};
    pl.equips = advPlan({...pl, equips:Array(6).fill(null), inventory:cfg.pool}, advSettings({martial:pl.martial})).equips;
    const w = [];
    for (let k = 0; k < cfg.seeds; k++) {
      window._homaSetSeed(9100 + k); let s = newRun(pl, "endless", cfg.stage); let waves = 0, a = 0;
      while (a < 4000) {
        if (s.phase === "combat") { if (s.pCR < 100) { s = resolveEnemyPhase(s); if (s.phase === "combat") s = checkCleared(s); continue; }
          let pk = null; try { pk = window.__autoPick(s); } catch (e) {}
          if (!pk) { const al = s.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0); if (!al.length) { s = checkCleared(s); continue; } pk = {mi:0, t:al[0]}; }
          s = executeSkill({...s, targetIdx: pk.t}, pk.mi); a++; continue; }
        if (s.phase === "loot") { waves++; let {stage, wave, tw} = s; wave++; if (wave > tw) { stage++; wave = 1; tw = stageWaves("endless", stage); }
          const en = makeWave(stage, wave, tw, "endless", 0); const v = applyWaveSpdVariance(en, playerSpdOf(s.equips, s.buffs, s.mastery, s.martial)); const c = initCR(v.adjustedPSpd, v.enemies);
          s = resolveEnemyPhase({...s, phase:"combat", pendingLoot:[], stage, wave, tw, enemies:c.enemies, pCR:c.pCR, clone:null, _adjustedPSpd:v.adjustedPSpd,
            martial:{...s.martial, moves:s.martial.moves.map(m=>({...m,currentCd:0}))}}); continue; }
        break; }
      w.push(waves);
    }
    w.sort((x,y)=>x-y); out[sc.id] = {name: sc.name, median: w[Math.floor(w.length/2)], waves: w};
  }
  return out;
}
"""

POOL_JS = r"""
(cfg) => { window._homaSetSeed(cfg.seed); const pl = newPlayer("fire"); pl.cl = cfg.cl; pl.masteryLv = cfg.mastery; const pool = []; const per = {}; let g = 0;
  while (pool.length < 60 && g++ < 40000) { const e = makeEquip(cfg.dropStage, "endless"); if (!cfg.rar.includes(e.rarity) || (per[e.slot]||0) >= 10) continue;
    per[e.slot] = (per[e.slot]||0) + 1; pool.push({...e, level: cfg.level}); }
  return JSON.parse(JSON.stringify([pl, pool])); }
"""


def main():
    seeds = int(os.environ.get("SIM_SEEDS", "2"))
    hours = float(os.environ.get("SIM_HOURS", "6"))
    only = [x for x in os.environ.get("SIM_SCHOOLS", "").split(",") if x]
    out = {"model": {"auto": "2x", "tick_s": 0.18, "wave_s": 1.0, "stage_s": 1.5, "hours_cap": hours, "seeds": seeds}}
    with sync_playwright() as pw:
        g = Game(pw, INDEX, "endless"); g.open(); p = g.page
        p.evaluate("src => { window.__autoPick = new Function('s', src); }", auto_policy_source())
        if os.environ.get("SIM_PATCH"): p.evaluate(os.environ["SIM_PATCH"])
        schools = only or p.evaluate("MARTIAL_SCHOOLS.map(s=>s.id)")
        out["journey"] = {}
        for sid in schools:
            out["journey"][sid] = []
            for k in range(seeds):
                r = p.evaluate(JOURNEY_JS, {"school": sid, "elem": "fire", "seed": 5200 + 31 * k, "hours": hours})
                out["journey"][sid].append(r)
                print(f"{sid:<10} seed{k}: story {'ok' if r.get('storySec') else 'STUCK'}  best {r['best']:>3}  wall {r['wall']}  "
                      f"deaths {r['deaths']:>3}  {r.get('final',{}).get('min','-')} min  CP {r.get('final',{}).get('cp','-')}  policyErr {r['policyErrors']}", flush=True)
        out["curve"] = p.evaluate(CURVE_JS, {"max": 60, "samples": 6})
        out["build"] = {}
        for tag, cfg in {"E10": dict(seed=41, cl=30, mastery=10, dropStage=12, rar=["epic"], level=12, stage=10, art="rare", sl=5),
                         "E20": dict(seed=42, cl=50, mastery=25, dropStage=24, rar=["legend"], level=15, stage=20, art="epic", sl=10),
                         "E30": dict(seed=43, cl=70, mastery=40, dropStage=36, rar=["mythic"], level=15, stage=30, art="legend", sl=15)}.items():
            pl, pool = p.evaluate(POOL_JS, cfg)
            out["build"][tag] = p.evaluate(BUILD_JS, {"player": pl, "pool": pool, "stage": cfg["stage"], "seeds": 6, "artRarity": cfg["art"], "skillLv": cfg["sl"]})
            print(tag, {k: v["median"] for k, v in out["build"][tag].items()}, flush=True)
        errs = [e for e in g.errors if "favicon" not in e]
        if errs: print("page errors:", errs[:3])
        g.close()
    json.dump(out, open(os.path.join(HERE, "sim_endless.json"), "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
