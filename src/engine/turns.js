function capEnemySpd(spd){return spd<=ENEMY_SPD_SOFT?spd:Math.floor(ENEMY_SPD_SOFT+(spd-ENEMY_SPD_SOFT)*ENEMY_SPD_OVER)}
function enemyEffSpd(e,dotSlow){
  let v=e.spd*((e.spdDown||0)>0?0.8:1);
  if(dotSlow&&((e.dotTurns||0)>0||(e.poisonStacks||0)>0))v*=1-dotSlow/100;
  return Math.max(1,Math.floor(v));
}
// v1.0.3: passive bonuses granted by the equipped martial art's upgrade branches
function martialPassives(martial){
  const out={spdBonus:0,counterChance:0,dmgReduce:0,revive:false,afterimageDmgReduce:0};
  (martial?.moves||[]).forEach(m=>{if(!m)return;out.spdBonus+=m.spdBonus||0;out.counterChance+=m.counterChance||0;
    out.dmgReduce+=m.dmgReduce||0;if(m.revive)out.revive=true;out.afterimageDmgReduce=Math.max(out.afterimageDmgReduce,m.afterimageDmgReduce||0)});
  return out;
}
function playerSpdOf(equips,buffs,mastery,martial){return calcSpd(equips,buffs,mastery)+martialPassives(martial).spdBonus}
// Starting CR: the fastest unit starts at 60, everyone else in proportion to SPD
function initCR(pSpd,enemies){
  const mx=Math.max(pSpd,...enemies.map(e=>enemyEffSpd(e)));
  return{pCR:Math.floor(60*pSpd/mx),enemies:enemies.map(e=>({...e,cr:Math.floor(60*enemyEffSpd(e)/mx)}))};
}
// Who acts next, without changing the game state (turn preview, AI)
function predictTurns(state,n=6){
  const cs=combatStats(state.equips,state.buffs,state.mastery);
  const pBase=state._adjustedPSpd||playerSpdOf(state.equips,state.buffs,state.mastery,state.martial);
  const pSpd=(state.pfx?.spdDown||0)>0?Math.floor(pBase*STATUS.spdDown):pBase;
  const units=[{key:"player",cr:Math.min(100,state.pCR||0),rate:crFillRate(pSpd),pl:true}];
  (state.enemies||[]).forEach(e=>{if(e.hp>0)units.push({key:e.id,cr:e.cr||0,rate:crFillRate(enemyEffSpd(e,cs.dotSlow)),pl:false})});
  const out=[];
  for(let k=0;k<n;k++){
    let pick=units.filter(u=>u.cr>=100).sort((a,b)=>(b.pl-a.pl)||(b.cr-a.cr))[0];
    if(!pick){let t=Infinity;units.forEach(u=>{const tt=(100-u.cr)/u.rate;if(tt<t-1e-9||(Math.abs(tt-t)<1e-9&&u.pl)){t=tt;pick=u}});
      units.forEach(u=>{u.cr+=u.rate*t});pick.cr=100}
    out.push(pick.key);pick.cr=0;
  }
  return out;
}
function applyWaveSpdVariance(entities,pSpd){
  const pVar=1.0+_globalRng.next()*0.05;
  const adjustedPSpd=Math.floor(pSpd*pVar);
  const adjusted=entities.map(e=>({...e,spd:Math.floor(e.spd*(1.0+_globalRng.next()*0.05))}));
  return{adjustedPSpd,enemies:adjusted};
}
// v1.0.2: an enemy effect on the player (chance already rolled)
function applyPlayerEffect(pfx,eff,hitRaw){
  switch(eff){
    case"stun":return{...pfx,stun:true};
    case"spd_down":return{...pfx,spdDown:2};
    case"atk_down":return{...pfx,atkDown:2};
    case"heal_block":return{...pfx,healBlock:2};
    case"cr_delay":return{...pfx,crDelay:true};
    case"burn":return{...pfx,burnTurns:3,burnDmg:Math.max(pfx.burnDmg||0,Math.max(1,Math.floor(hitRaw*0.18)))};
    case"poison":return{...pfx,poisonStacks:Math.min(5,(pfx.poisonStacks||0)+1),poisonDur:3,poisonDmg:Math.max(pfx.poisonDmg||0,Math.max(1,Math.floor(hitRaw*0.12)))};
  }
  return pfx;
}
// v1.0.3: enemy skill choice. Heal when low, raise buffs that are not active, prefer AoE/strong/effect skills.
function chooseEnemySkill(ne,skills,cds){
  const hpPct=ne.hp/ne.maxHp;const ready=j=>(cds[j]||0)<=0;
  for(let j=skills.length-1;j>=1;j--){const k=skills[j];if(ready(j)&&k.heal&&hpPct<0.4&&!((ne.healBlock||0)>0))return j}
  for(let j=skills.length-1;j>=1;j--){const k=skills[j];if(!ready(j)||!k.buff)continue;
    if(k.buff==="def_up"&&!((ne.defBuff||0)>0))return j;if(k.buff==="atk_up"&&!((ne.atkUp||0)>0))return j;if(k.buff==="cr_push")return j}
  for(let j=skills.length-1;j>=1;j--){const k=skills[j];if(ready(j)&&(k.mult||0)>0&&(k.aoe||k.mult>1.2||k.eff||k.drain))return j}
  return 0;
}
// v1.0.3: Hunt boss "revive" special — once per fight, at 30% HP
function reviveBosses(enemies,log){
  let changed=false;
  const out=enemies.map(e=>{if(e.hp<=0&&e.hasRevive&&!e.revived){changed=true;
    log.push({id:uid(),msg:`🔥 ${e.name} revives!`,cls:"boss"});
    return{...e,hp:Math.floor(e.maxHp*REVIVE_HP),revived:true,dotTurns:0,poisonStacks:0,stunned:false,cr:0}}return e});
  return changed?out:enemies;
}
// Runs everything between two player turns. Returns the state at the start of the player's next turn (pCR 100),
// or phase "dead". Called after the player acts (pCR 0) and at wave start (pCR from initCR).
// v1.0.8: keep the target on a living enemy (manual play kept hitting a dead slot)
// weakening effects on a hero run down at the start of his turn, like those on a monster
function heroDebTick(v){const r={...v};if(r.defBreakTurns)r.defBreakTurns--;if(r.defDownTurns){r.defDownTurns--;if(!r.defDownTurns)r.defDown=0}return r}
function retarget(s){if(!s||!s.enemies?.length)return s;if(s.enemies[s.targetIdx]?.hp>0)return s;const i=s.enemies.findIndex(e=>e.hp>0);return i>=0&&i!==s.targetIdx?{...s,targetIdx:i}:s}
function resolveEnemyPhase(state){if(state._mirror)return state;
  if(!_fx){if(state.pvp?.seed)_battleSeed=state.pvp.seed;else if(state.bt)_battleSeed=state.bt.sd;freezeCombatRng(`${state.combatSeq||0}:e`)}   // called on its own (start of a wave): its rolls depend on the state only
  return withFx(state,_enemyPhase)}
function _enemyPhase(state){
  if(state.mode==="pvp"){if(state.phase!=="combat")return state;
    const r=retarget(_resolveEnemyPhase(retarget(state)));return r.phase==="dead"?duelOver({...r,phase:"combat",hp:0},false,"you fall"):pvpCheckEnd(r)}
  return retarget(_resolveEnemyPhase(retarget(state)))}
function _resolveEnemyPhase(state){
  state={...state,_enemyTurns:{...(state._enemyTurns||{})},_entityStats:{...(state._entityStats||{})}};   // never write into the state that was passed in
  let{pCR,enemies,hp,equips,defBuff,defBuffAmt,log,dodge,reflectActive,martial,elem,buffs,mastery,shield}=state;
  log=[...log];
  const cl=state.cl||1;const maxHp=state.maxHp;const{bonuses}=getSetBonuses(equips);
  const mp=martialPassives(martial);
  const cs0=combatStats(equips,buffs,mastery);
  // v1.0.3: martial-art passives (Counter, Unbreakable) join the capped totals
  const cs={...cs0,counter:clamp(cs0.counter+mp.counterChance,0,100),dmgReduce:Math.min(50,cs0.dmgReduce+mp.dmgReduce)};
  const dmgReduce=cs.dmgReduce/100;
  let pfx={...(state.pfx||makePfx(cs))};
  const pSpdBase=state._adjustedPSpd||playerSpdOf(equips,buffs,mastery,martial);
  const curPSpd=()=>(pfx.spdDown||0)>0?Math.floor(pSpdBase*STATUS.spdDown):pSpdBase;
  const healAmt=a=>(pfx.healBlock||0)>0?0:Math.max(0,Math.floor(a*(1+cs.healPow/100)));
  let defLeft=defBuff||0,defAmt=defBuffAmt||0,ref=reflectActive||false;
  let dg=typeof dodge==="number"?dodge:(dodge?1:0);              // v1.0.3: dodge charges (Void Clone "2x dodge")
  let pShield=shield||0;
  let roundNum=state._roundNum||0;
  let pcr=Math.min(100,pCR||0);
  let reviveStage=state._reviveStage;
  let statDmgDealt=state._statDmgDealt||0,statHealed=state._statHealed||0;
  let lastActor=state._lastActor||null;let eFlash=state._eFlash||null;
  const deadState=()=>({...state,...(state.mode==="pvp"?null:{reports:[...(state.reports||[]).slice(-9),waveReport({...state,_statDmgDealt:statDmgDealt,_statHealed:statHealed},{lost:true})]}),pfx,hp:0,shield:0,enemies,log,phase:"dead",pCR:0,defBuff:0,defBuffAmt:0,reflectActive:false,dodge:0,_eFlash:eFlash,
    _roundNum:roundNum,_statDmgDealt:statDmgDealt,_statHealed:statHealed,_lastActor:lastActor});
  // v1.0.3: Rebirth / Phoenix Blood — revive once per stage at 30% HP
  const tryRevive=()=>{if(hp>0||!mp.revive||reviveStage===state.stage)return false;
    hp=Math.floor(maxHp*REVIVE_HP);reviveStage=state.stage;fxAdd(true,"revive");log.push({id:uid(),msg:`🔥 Rebirth! You revive with ${hp} HP`,cls:"merge"});return true};
  // v1.1.4: Undying (blessing) — once per stage or duel, before the art's own revive
  const saved=()=>{if(hp<=0&&cs.undying>0&&state._undyingStage!==state.stage){hp=Math.max(1,Math.floor(maxHp*cs.undying/100));state={...state,_undyingStage:state.stage};fxAdd(true,"revive");
    log.push({id:uid(),msg:`✦ Undying: you stay up with ${hp} HP`,cls:"merge"});return true}return tryRevive()};
  // v1.1.4: what blessings do when a battle starts
  if(roundNum===0&&!pfx.begun){pfx={...pfx,begun:1};if(cs.dodgeFirst>0)dg+=cs.dodgeFirst}

  // Helper: execute one enemy turn (extracted from old loop body)
  function doEnemyTurn(eidx){
    const e=enemies[eidx];if(!e||e.hp<=0)return;
    lastActor=e.id;
    let ne={...e,stunned:false,cr:0};
    if(ne.season){ne.turnN=(ne.turnN||0)+1;ne.rise=(ne.rise||1)*SEASON.grow;if(ne.turnN%SEASON_ORDER.length===0)ne.held={}}   // it grows with every turn, also when stunned
    if(ne.spdDown)ne.spdDown=Math.max(0,ne.spdDown-1);
    if(ne.defBreakTurns>0)ne.defBreakTurns=Math.max(0,ne.defBreakTurns-1);
    if(ne.defBuff>0)ne.defBuff--;                                   // v1.0.2: enemy DEF Up lasts 3 of its turns
    if(ne.atkDown>0)ne.atkDown--;if(ne.healBlock>0)ne.healBlock--;if(ne.atkUp>0)ne.atkUp--;
    if(ne.defDownTurns>0){ne.defDownTurns--;if(!ne.defDownTurns)ne.defDown=0}
    const provoked=(ne.provoked||0)>0;if(provoked)ne.provoked--;
    // DoT ticks
    if(ne.dotTurns>0){const dd=ne.dotDmg;fxDot(e.id,"burn",Math.min(ne.hp,dd));ne={...ne,hp:Math.max(0,ne.hp-dd),dotTurns:ne.dotTurns-1};
      log.push({id:uid(),msg:`🔥 ${e.name} burns ${dd}`,cls:"dot"})}
    if((ne.poisonStacks||0)>0&&(ne.poisonDur||0)>0){
      const pd=Math.max(1,Math.floor(ne.dotDmg||5)*ne.poisonStacks);fxDot(e.id,"poison",Math.min(ne.hp,pd));
      ne={...ne,hp:Math.max(0,ne.hp-pd),poisonDur:ne.poisonDur-1};
      if(ne.poisonDur<=0&&ne.poisonStacks>1){ne={...ne,poisonStacks:ne.poisonStacks-1,poisonDur:3}}
      else if(ne.poisonDur<=0){ne={...ne,poisonStacks:0}}
      log.push({id:uid(),msg:`☠ ${e.name} poison ${pd} (${ne.poisonStacks}x)`,cls:"dot"})}
    // Stunned units skip their action
    if(e.stunned){fxAdd(false,"skip");ne={...ne,stunned:false};enemies=enemies.map((en,j)=>j===eidx?ne:en);
      log.push({id:uid(),msg:`💫 ${e.name} is stunned — skip!`,cls:"boss"});return}
    if(ne.hp<=0){enemies=enemies.map((en,j)=>j===eidx?ne:en);return}
    // v1.1.1: a PvP ghost plays its owner's skills through the mirrored state
    if(ne.hero&&state.mode==="pvp"&&state.ghost){
      const curP={...state,hp,pfx,shield:pShield,defBuff:defLeft,defBuffAmt:defAmt,dodge:dg,reflectActive:ref,martial};
      const ga=ghostAct(state,curP,ne);
      hp=ga.cur.hp;pShield=ga.cur.shield;if(ga.cur.clone!==state.clone)state={...state,clone:ga.cur.clone};pfx=ga.cur.pfx;dg=ga.cur.dodge;ref=ga.cur.reflectActive;pcr=Math.max(-50,pcr+(ga.cur._crShift||0));
      
      state={...state,ghost:ga.ghost,pvp:{...(state.pvp||{}),first:state.pvp?.first||"def",...(state.pvp?.cmd?{cmd:null}:null)}};
      enemies=enemies.map((en,j)=>j===eidx?ga.gv:en);
      ga.log.forEach((l,i)=>log.push(i===0?{...l,msg:`${ne.name}: ${l.msg}`}:l));eFlash={id:e.id,by:e.name,name:ga.name,k:uid()};
      state._statDmgReceived=(state._statDmgReceived||0)+ga.dealt;
      if(hp<=0&&!saved())return"dead";
      return}
    // Enrage check
    if(ne.isBoss&&!ne.enraged&&ne.hp/ne.maxHp<ENRAGE.below){
      ne={...ne,enraged:true,atk:Math.floor(ne.atk*ENRAGE.atk)};
      log.push({id:uid(),msg:`🔥 ${ne.name} ENRAGED!`,cls:"boss"});sfx("enrage")}
    // Shield regen for bosses
    if(ne.regenShield&&ne.maxShield>0)ne.shield=Math.min(ne.maxShield,ne.shield+Math.floor(ne.maxShield*0.1));
    // v6.6.7: Count enemy turns
    state._enemyTurns[e.id]=(state._enemyTurns[e.id]||0)+1;
    // Enemy AI: pick skill (v1.0.3: provoked enemies may only use their basic attack)
    const skills=ne.skills||[{name:"Action",cd:0,mult:1.0,aoe:false}];
    const cds=ne.skillCds||skills.map(()=>0);
    const si=ne.season?SEASON_ORDER[(ne.turnN-1)%SEASON_ORDER.length]:provoked?0:chooseEnemySkill(ne,skills,cds);
    if(provoked)log.push({id:uid(),msg:`❗ ${ne.name} is provoked — basic attack only`,cls:"skill"});
    const sk=skills[si];const newCds=cds.map((c,j)=>j===si?(sk.cd||0):Math.max(0,c-1));
    const skName=sk.name||"Action";eFlash={id:e.id,by:e.name,name:skName,k:uid()};
    if(sk.open){ne.defBreakTurns=Math.max(ne.defBreakTurns||0,1);ne.skillCds=newCds;log.push({id:uid(),msg:`◯ ${ne.name} opens its ring: it takes 50% more damage until its next turn`,cls:"merge"});
      enemies=enemies.map((en,j)=>j===eidx?ne:en);return}
    // Buff skills
    if(sk.buff==="def_up"){ne.defBuff=3;ne.skillCds=newCds;
      log.push({id:uid(),msg:`🛡 ${ne.name} uses ${skName}! (DEF Up)`,cls:"boss"});
      enemies=enemies.map((en,j)=>j===eidx?ne:en);return}
    if(sk.heal){ne.skillCds=newCds;
      if((ne.healBlock||0)>0){enemies=enemies.map((en,j)=>j===eidx?ne:en);
        log.push({id:uid(),msg:`🚫 ${ne.name}'s heal is blocked`,cls:"skill"});return}
      const ha=Math.floor(ne.maxHp*(sk.heal/100));
      enemies=enemies.map((en,j)=>j===eidx?ne:en);
      enemies=enemies.map(x=>x.hp>0?{...x,hp:Math.min(x.maxHp,x.hp+ha)}:x);
      log.push({id:uid(),msg:`💚 ${ne.name} heals ${ha}HP!`,cls:"boss"});return}
    if(sk.buff==="atk_up"){ne={...ne,atkUp:2,skillCds:newCds};          // v1.0.3: ATK Up +10% for 2 turns (was a stacking ×1.3)
      log.push({id:uid(),msg:`⚔ ${ne.name} uses ${skName}! (ATK Up)`,cls:"boss"});
      enemies=enemies.map((en,j)=>j===eidx?ne:en);return}
    if(sk.buff==="cr_push"){ne={...ne,cr:30,skillCds:newCds};          // v1.0.3: CR Push → its next turn starts at 30 CR
      log.push({id:uid(),msg:`⏩ ${ne.name} uses ${skName}! (CR +30)`,cls:"boss"});
      enemies=enemies.map((en,j)=>j===eidx?ne:en);return}
    // Attack the player
    const attackOnce=scale=>{
      const baseDef=calcDef(equips,cl,buffs,mastery);
      const totalDef=sk.pierce?0:baseDef+(defLeft>0?defAmt:0);
      let rawA=Math.floor(ne.atk*(sk.mult||1.0)*scale*(ne.season?ne.rise:furyMult(state)));if(ne.enraged&&!ne.season)rawA=Math.floor(rawA*ENRAGE.hit);
      if((ne.atkUp||0)>0)rawA=Math.floor(rawA*STATUS.foeAtkUp);
      if((ne.atkDown||0)>0)rawA=Math.floor(rawA*(1-(ne.atkDownPct||STATUS.foeAtkDown)/100));          // ATK Down (branches can raise it)
      if(mp.afterimageDmgReduce&&(ne.afterimageStacks||0)>0)                          // Phantom: Residual Pressure
        rawA=Math.floor(rawA*(1-Math.min(15,ne.afterimageStacks*mp.afterimageDmgReduce)/100));
      const raw=Math.max(1,rawA+combatInt(-2,3));
      let dmg=Math.max(1,Math.floor(afterDef(raw,totalDef)*(1-dmgReduce)));
      if(cs.lowGuard>0&&hp<maxHp*.5)dmg=Math.max(1,Math.floor(dmg*(1-cs.lowGuard/100)));
      // v1.0.2: passive dodge chance (sets, mastery, buffs); Mirage 6pc: a dodge also evades the next hit
      if(dg>0){dg--;fxAdd(true,"dodge");log.push({id:uid(),msg:"💨 Dodged!",cls:"skill"});return}
      if(cs.dodge>0&&combatChance(cs.dodge)){fxAdd(true,"dodge");log.push({id:uid(),msg:`💨 Evaded ${skName}!`,cls:"skill"});
        if(cs.nullifyOnDodge>0){dg=Math.max(dg,1);log.push({id:uid(),msg:"🌀 Mirage: the next hit will also miss",cls:"skill"})}return}
      if(cs.nthHit>0&&!(state.clone?.hp>0)){pfx={...pfx,hitN:(pfx.hitN||0)+1};if(pfx.hitN%cs.nthHit===0){fxAdd(true,"dodge");log.push({id:uid(),msg:`🔷 Golden Body stops ${skName}`,cls:"skill"});return}}   // v1.1.4
      let fd=dmg;let cloneHit=false;
      let cloneState=state.clone||null;
      if(cloneState&&cloneState.hp>0){cloneHit=true;
        const cloneDR=cloneState.dmgReduce||0;
        const cloneDmg=Math.max(1,Math.floor(fd*(1-cloneDR/100)));fxAdd(true,"clone",cloneDmg);
        if(cloneState.immortality&&cloneDmg>=cloneState.hp){cloneState={...cloneState,hp:1,immortality:false};
          if(cloneState.immortalHealPct)cloneState.hp=Math.max(1,Math.floor(cloneState.maxHp*cloneState.immortalHealPct/100));
          log.push({id:uid(),msg:`👻 Clone Immortality triggered! Survived with ${cloneState.hp}HP`,cls:"skill"})}
        else{cloneState={...cloneState,hp:Math.max(0,cloneState.hp-cloneDmg)}}
        if(cloneState.cloneAtkDown){log.push({id:uid(),msg:`⬇ ${ne.name} ATK Down from Clone`,cls:"skill"});ne={...ne,atkDown:2}}
        log.push({id:uid(),msg:`${e.name} [${skName}] → 👻 Clone: ${cloneDmg} absorbed (${cloneState.hp}HP left)`,cls:"boss"});
        if(cloneState.hp<=0){log.push({id:uid(),msg:`💀 Clone destroyed!`,cls:"boss"});
          if(cloneState.deathBombPct){const bombDmg=Math.floor((cloneState.maxHp-0)*cloneState.deathBombPct/100*(cloneState.bombMult||1.6));
            enemies=enemies.map(en=>en.hp>0?{...en,hp:Math.max(0,en.hp-bombDmg)}:en);
            ne={...ne,hp:Math.max(0,ne.hp-bombDmg)};
            log.push({id:uid(),msg:`💥 Auto-bomb ${bombDmg} AoE!`,cls:"aoe"})}
          cloneState=null}
        state={...state,clone:cloneState,_pfocus:"clone"};fd=0}
      else state={...state,_pfocus:"player"};
      if(ref){const r=Math.floor(dmg*(state.reflectPct||28)/100);ne={...ne,hp:Math.max(0,ne.hp-r)};fd=Math.max(0,fd-r);ref=false;fxAdd(true,"reflect",r);
        log.push({id:uid(),msg:`\uE0A7 Reflect ${r}`,cls:"skill"})}
      if(cs.reflect>0){const rr=Math.floor((dmg+baseDef*REFLECT_DEF)*cs.reflect/100);fxAdd(true,"reflect",rr);ne={...ne,hp:Math.max(0,ne.hp-rr)}}
      if(pShield>0){const absorbed=Math.min(pShield,fd);pShield-=absorbed;fd-=absorbed;fxAdd(true,"shield",absorbed);
        if(absorbed>0)log.push({id:uid(),msg:`${e.name} → 🔷 Shield: -${absorbed}`,cls:"skill"})}
      hp=Math.max(0,hp-fd);if(cs.crHit>0&&!cloneHit)pcr=Math.min(100,pcr+cs.crHit);
      const es0=state._entityStats[e.id]||{dmg:0,name:e.name,defId:e.defId,spd:e.spd};
      state._entityStats[e.id]={...es0,dmg:es0.dmg+fd};
      state._statDmgReceived=(state._statDmgReceived||0)+fd;
      if(fd>0)log.push({id:uid(),msg:`${e.name} [${skName}]: ${fd}`,cls:"boss"});
      // v1.0.2: enemy effects land on the player. Chance = skill chance − RES, never below 15% (or the skill chance if lower).
      if(sk.eff&&!cloneHit){const res=calcEffRes(equips,buffs,mastery);const base=sk.effC||0;
        if(!combatChance(Math.max(Math.min(base,15),base-res)))fxAdd(false,"res:"+sk.eff);else{
          if((pfx.fortify||0)>0)fxAdd(true,"fortify");else fxAdd(false,"land:"+sk.eff);
          if((pfx.fortify||0)>0)log.push({id:uid(),msg:`🏛 Fortify blocks ${EFFECTS[sk.eff]?.name||sk.eff}`,cls:"skill"});
          else if(sk.eff==="cr_delay"){pcr=Math.max(-50,pcr-STATUS.crDelay);log.push({id:uid(),msg:`⏪ CR Delay from ${skName}! (CR −25)`,cls:"boss"})}
          else{pfx=applyPlayerEffect(pfx,sk.eff,raw);
            log.push({id:uid(),msg:`${EFFECTS[sk.eff]?.icon||"✦"} ${EFFECTS[sk.eff]?.name||sk.eff} from ${skName}!`,cls:"boss"})}}}
      if(sk.drain&&!((ne.healBlock||0)>0)){const h=Math.floor(fd*0.15);ne={...ne,hp:Math.min(ne.maxHp,ne.hp+h)}}
      if(hp<=0&&!saved())return"dead";
      // v1.0.2: counter-attack with the player's S1 (DMG × (1 − rate×0.2))
      if(!cloneHit&&cs.counter>0&&ne.hp>0&&combatChance(cs.counter)){
        const s1=(martial?.moves?.[0])||DEFAULT_S1;
        const{dmg:cd0}=calcMoveDmg(equips,state.stage,s1,martial,ne.elemId,elem?.id,maxHp,cl,buffs,mastery,{tgt:ne,cs,bt:Math.max(1,pfx.bt||0),hpPct:hp/maxHp,atkDown:(pfx.atkDown||0)>0});
        let cd=Math.max(1,Math.floor(cd0*(1-cs.counter/100*0.2)));
        if((ne.shield||0)>0){const ab=Math.min(ne.shield,cd);ne={...ne,shield:ne.shield-ab};cd-=ab}
        ne={...ne,hp:Math.max(0,ne.hp-cd)};statDmgDealt+=cd;fxAdd(true,"counterN");fxAdd(true,"counter",cd);
        log.push({id:uid(),msg:`↩ Counter → ${ne.name}: ${cd}`,cls:"skill"})}
    };
    if(attackOnce(1)==="dead"){ne.skillCds=newCds;enemies=enemies.map((en,j)=>j===eidx?ne:en);return"dead"}
    // v1.0.3: Hunt boss "dual_atk" special — 30% chance to strike again at 70%
    if(ne.hasDualAtk&&ne.hp>0&&hp>0&&combatChance(30)){log.push({id:uid(),msg:`⚔ ${ne.name} strikes again!`,cls:"boss"});
      if(attackOnce(0.7)==="dead"){ne.skillCds=newCds;enemies=enemies.map((en,j)=>j===eidx?ne:en);return"dead"}}
    ne.skillCds=newCds;
    enemies=enemies.map((en,j)=>j===eidx?ne:en);
  }

  const pack=o=>({...state,pfx,hp,shield:pShield,enemies,log:log.slice(-80),pCR:100,defBuff:defLeft,defBuffAmt:defAmt,reflectActive:ref,dodge:dg,martial,
    _roundNum:roundNum,_reviveStage:reviveStage,_lastActor:lastActor,_eFlash:eFlash,_statDmgReceived:state._statDmgReceived||0,_statDmgDealt:statDmgDealt,_statHealed:statHealed,...o});
  // v1.0.3: CR gauge loop — advance time until someone reaches 100 CR
  for(let guard=0;guard<400;guard++){
    const alive=enemies.map((e,i)=>({e,i})).filter(x=>x.e.hp>0);
    if(!alive.length)break;
    if(pcr<100){
      const pRate=crFillRate(curPSpd());
      let best={who:"p",t:(100-pcr)/pRate,spd:curPSpd()};
      alive.forEach(({e,i})=>{const sp=enemyEffSpd(e,cs.dotSlow);const t=(100-(e.cr||0))/crFillRate(sp);
        if(t<best.t-1e-9||(Math.abs(t-best.t)<1e-9&&best.who!=="p"&&sp>best.spd))best={who:i,t,spd:sp}});
      // v1.1.6e: two people play (engine/match.js) — the battle waits here for the word of the second one, before anything of that turn has happened
      if(best.who!=="p"&&state.pvp?.two&&!state.pvp.cmd&&enemies[best.who].hero&&!enemies[best.who].stunned)return pack({pCR:pcr,pvp:{...state.pvp,turn:"b"}});
      const dt=Math.max(0,best.t);
      pcr+=pRate*dt;
      enemies=enemies.map(e=>e.hp>0?{...e,cr:(e.cr||0)+crFillRate(enemyEffSpd(e,cs.dotSlow))*dt}:e);
      if(best.who!=="p"){
        if(doEnemyTurn(best.who)==="dead")return deadState();
        enemies=reviveBosses(enemies,log);
        continue;
      }
      pcr=100;
    }
    // ---- the player's turn begins: start-of-turn effects (not on the first turn of a wave)
    if(roundNum>0){
      if(martial)martial={...martial,moves:martial.moves.map(m=>({...m,currentCd:Math.max(0,(m.currentCd||0)-1)}))};
      defLeft=Math.max(0,defLeft-1);   // v1.1.4: DEF Up lasts its number of turns, as written. It used to lose one with every hit, so three enemies ended it at once
      let cl2=state.clone||null;
      if(cl2&&cl2.hp>0){cl2={...cl2,turnsLeft:(cl2.turnsLeft||0)-1};
        if(cl2.turnsLeft<=0){log.push({id:uid(),msg:`👻 Clone expired`,cls:"sys"});cl2=null}}
      state={...state,clone:cl2};
      enemies=enemies.map(e=>{if(e.hp<=0||!e.afterimageDur)return e;
        const newDur=(e.afterimageDur||0)-1;if(newDur<=0)return{...e,afterimageStacks:0,afterimageDur:0};
        return{...e,afterimageDur:newDur}});
      const regenPct=cs.hpRegen+((pfx.regenTurns||0)>0?(pfx.regenPct||0):0);
      if(regenPct>0&&hp<maxHp){const h=Math.min(maxHp-hp,healAmt(maxHp*regenPct/100));
        if(h>0){hp+=h;statHealed+=h;fxAdd(true,"regen",h);log.push({id:uid(),msg:`💚 Regen +${h}`,cls:"skill"})}}
      if(cs.lowHeal>0&&!pfx.lowHealed&&hp<maxHp*.5){const h=Math.min(maxHp-hp,healAmt(maxHp*cs.lowHeal/100));pfx={...pfx,lowHealed:1};
        if(h>0){hp+=h;statHealed+=h;fxAdd(true,"regen",h);log.push({id:uid(),msg:`💚 Relief +${h}`,cls:"skill"})}}
      if((pfx.burnTurns||0)>0){const d=Math.max(1,Math.floor(pfx.burnDmg*(1+cs.burnTaken/100)));fxAdd(false,"burn",Math.min(hp,d));hp=Math.max(0,hp-d);
        pfx={...pfx,burnTurns:pfx.burnTurns-1};log.push({id:uid(),msg:`🔥 You burn for ${d}`,cls:"dot"})}
      if((pfx.poisonStacks||0)>0&&(pfx.poisonDur||0)>0){const d=Math.max(1,pfx.poisonDmg*pfx.poisonStacks);fxAdd(false,"poison",Math.min(hp,d));hp=Math.max(0,hp-d);
        let st=pfx.poisonStacks,du=pfx.poisonDur-1;if(du<=0){st--;du=st>0?3:0}
        pfx={...pfx,poisonStacks:st,poisonDur:du};log.push({id:uid(),msg:`☠ Poison ${d} (${st}x)`,cls:"dot"})}
      const dec=k=>Math.max(0,(pfx[k]||0)-1);
      if(pfx.v)pfx={...pfx,v:heroDebTick(pfx.v)};
      pfx={...pfx,spdDown:dec("spdDown"),atkDown:dec("atkDown"),healBlock:dec("healBlock"),fortify:dec("fortify"),regenTurns:dec("regenTurns"),atkUp:dec("atkUp")};
      if(hp<=0&&!saved())return deadState();
    }
    roundNum++;
    if((state._playerTurns||0)===FURY_FROM-1)(state.mode!=="season"?log:[]).push({id:uid(),msg:state.mode==="pvp"?"🔥 Both heroes grow furious: damage +10% every turn":"🔥 The enemies grow furious: ATK +10% every turn",cls:"boss"});
    // v1.0.2: a stunned player loses this turn
    if(pfx.stun){pfx={...pfx,stun:false};pcr=0;fxAdd(true,"skip");log.push({id:uid(),msg:"💫 You are stunned — turn skipped",cls:"boss"});continue}
    break;
  }
  return pack(state.pvp?.two?{pvp:{...state.pvp,turn:"a"}}:null);
}

