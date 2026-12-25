// v1.0.2: player status (debuffs from enemies, timed self-buffs). Reset at the start of every wave.
function makePfx(cs){return{stun:false,spdDown:0,atkDown:0,healBlock:0,burnTurns:0,burnDmg:0,poisonStacks:0,poisonDur:0,poisonDmg:0,
  crDelay:false,fortify:cs?.fortify||0,regenTurns:0,regenPct:0}}
function dotDur(base,cs){return Math.max(1,base+(cs?.debuffDur||0))}
// v1.0.2: one place that applies the player's effects to an enemy (single-target, AoE and semi-AoE all use it)
function applyEnemyEffect(ne,eff,chance,hitDmg,cs){
  if(ne&&ne.hero&&eff){if(ne.cHit)return ne;if(ne.fort){fxAdd(false,"fortify");return ne}chance=Math.max(Math.min(chance,15),chance-(ne.res||0))}   // a hero resists effects with RES, as against monsters
  if(!eff)return ne;
  if(ne.season&&SHACKLED.includes(eff)&&ne.held?.[eff]){fxAdd(true,"res:"+eff);return ne}   // the season boss: each kind of control once per round
  if(!combatChance(chance)){fxAdd(true,"res:"+eff);return ne}
  fxAdd(true,"land:"+eff);if(ne.season&&SHACKLED.includes(eff))ne={...ne,held:{...ne.held,[eff]:1}};
  const dotMul=k=>1+((cs?.dotDmg||0)+(k==="burn"?(cs?.burnDmg||0):0))/100;
  switch(eff){
    case"stun":return{...ne,stunned:true};
    case"burn":return{...ne,dotTurns:dotDur(cs?.burnDurBase||3,cs),dotDmg:Math.max(ne.dotDmg||0,Math.max(1,Math.floor(hitDmg*.18*dotMul("burn"))))};
    case"poison":return{...ne,poisonStacks:Math.min(5,(ne.poisonStacks||0)+1),poisonDur:dotDur(cs?.poisonDurBase||3,cs),dotDmg:Math.max(ne.dotDmg||0,Math.max(1,Math.floor(hitDmg*.18*dotMul("poison"))))};
    case"spd_down":return{...ne,spdDown:dotDur(2,cs)};
    case"cr_delay":return{...ne,cr:Math.max(-50,(ne.cr||0)-25)};   // v1.0.3: CR −25
    case"atk_down":return{...ne,atkDown:2};
    case"heal_block":return{...ne,healBlock:2};
    case"def_break":return{...ne,defBreakTurns:Math.max(ne.defBreakTurns||0,2)};
  }
  return ne;
}
const LS_CAP=0.35;          // Lifesteal and drain count at most this share of max HP per action (twice that for a drain that hits everyone)
const CLONE_BOMB_LV=1.1;    // Clone Bomb: +110% per skill level
const STACK_POISON=3;       // v1.1.4: the stacking skill of Poison Mist puts on three stacks at once (it put on one, like S1, with a third of the damage)
const CLONE_INFUSE=1.2;     // Spectral Infusion: max HP the Clone gains, as a share of ATK
// v1.1.4: Phantom branches of S1 and S2 that change the Clone or its bomb are read here. They were looked up on S3 only, so four of them did nothing.
const phantomMods=(mart,s3)=>({...s3,bonusCloneBombPct:mart?.moves?.[0]?.bonusCloneBombPct,overloadBombBonus:mart?.moves?.[1]?.overloadBombBonus,bonusCloneDur:mart?.moves?.[1]?.bonusCloneDur,immortalHealPct:mart?.moves?.[1]?.immortalHealPct});
// the bomb grows with the skill level and the art's rarity, like every other skill
const cloneBombMult=(mart,s3)=>(s3.bombMult||1.6)*(1+CLONE_BOMB_LV*(s3.skillLv||0))*(RARITY_MULT[mart?.rarity]||1);
// One action of the player and everything up to the player's next turn. The same state, skill and seed always give the same result.
function executeSkill(s,mi){
  if(s.mode==="season"){if(s.phase!=="combat")return s;_battleSeed=s.sea.seed;
    const r=withFx(s,s0=>{const y=retarget(s0),z=_executeSkill(y,mi);return z===y?s0:retarget(z)});return r===s?s:seasonStep({...r,sea:{...r.sea,acts:(s.sea.acts||"")+mi}})}
  if(s.mode!=="pvp"){if(!s.bt)return withFx(s,x=>retarget(_executeSkill(retarget(x),mi)));
    _battleSeed=s.bt.sd;const y0=retarget(s),y={...y0,bt:{...s.bt,a:s.bt.a+actKey(mi,Math.max(0,y0.targetIdx||0))}};   // the skill is noted first: the action itself may end the battle
    const r=withFx(s,s0=>{const z=_executeSkill(y,mi);return z===y?s0:retarget(z)});return r===s?s:r}
  if(s.phase!=="combat")return s;_battleSeed=s.pvp.seed;
  const r=withFx(s,s0=>{const x={...s0,pvp:{...s0.pvp,first:s0.pvp?.first||"atk"}};
    const y=retarget(x),z=_executeSkill(y,mi);return z===y?s0:retarget(z)});
  if(r===s)return s;const g=r.enemies?.[0];const part=(a,b)=>+(a/Math.max(1,b)).toFixed(3);
  return{...r,pvp:{...r.pvp,acts:(s.pvp.acts||"")+mi},_duelHp:[...(s._duelHp||[]),[part(r.hp,r.maxHp),part(g?.hp||0,g?.maxHp||1)]].slice(-80)}}
function _executeSkill(s,mi){
  const mart=s.martial;const move=mart?mart.moves[mi]:DEFAULT_S1;
  if(!move||(move.currentCd||0)>0)return s;
  fxUse(move.name);sfx("use",move);   // v1.1.0c: the next hit / skill sound follows this move's school
  // v6.6.7: Freeze combat RNG — deterministic per action
  const seq=(s.combatSeq||0);freezeCombatRng(seq);
  const{equips,maxHp,targetIdx,elem,buffs,mastery}=s,hk=hpK(s);const cl=s.cl||1;const pElem=elem?.id;
  let enemies=[...s.enemies],log=[...s.log],hp=s.hp;
  let dodge=s.dodge,reflectActive=s.reflectActive,defBuff=s.defBuff,defBuffAmt=s.defBuffAmt;
  let pShield=s.shield||0;
  // v6.6.7: Track combat stats
  let statDmg=s._statDmgDealt||0,statHeal=s._statHealed||0;
  const eRecv={...(s._enemyDmgRecv||{})}; // per-enemy DMG received
  let pTurns=(s._playerTurns||0)+1; // count player turns
  const type=move.type||"";const{bonuses}=getSetBonuses(equips);
  // v1.0.2: damage now accounts for the target's DEF, pierce and the player's mastery/debuff state
  const cs0=combatStats(equips,buffs,mastery);
  // v1.0.3: branch DoT durations (Inferno / Toxin branches)
  let pfx={...(s.pfx||makePfx(cs0))};let critted=false;const dmg0=statDmg;
  const cs={...cs0,burnDurBase:move.burnDur||3,poisonDurBase:move.poisonDur||3,bt:pfx.bt||0};
  const getDmg=tgt=>{const r=calcMoveDmg(equips,s.stage,move,mart,tgt?.elemId,pElem,maxHp/hk,cl,buffs,mastery,{tgt,cs,hpPct:hp/maxHp,atkDown:(pfx.atkDown||0)>0,atkUp:(pfx.atkUp||0)>0});if(r.isCrit)critted=true;return r};
  const healAmt=a=>(pfx.healBlock||0)>0?0:Math.max(0,Math.floor(a*(1+cs.healPow/100)));  // v1.0.2: Heal Block + heal power
  const eff=calcEff(equips,buffs,mastery);
  let kills=0,reflected=0,boom=false;
  // v1.0.3: upgrade-branch effects on every enemy this skill damages
  const branchOnHit=(ne,hd)=>{
    if(ne.hp<=0){if(move.healOnKill)kills++;return ne}
    const chance=c=>combatChance(Math.max(Math.min(c,15),c+eff-(ne.res||0)));
    const crHit=move.crDelay&&!ne.held?.cr_delay?chance(60):false;if(move.crDelay)fxAdd(true,(crHit?"land:":"res:")+"cr_delay");
    if(crHit){if(ne.season)ne={...ne,held:{...ne.held,cr_delay:1}};ne={...ne,cr:Math.max(-50,(ne.cr||0)-move.crDelay)};log=[...log.slice(-60),{id:uid(),msg:`⏪ ${ne.name} CR −${move.crDelay}`,cls:"skill"}]}
    if(move.defShred)ne={...ne,defDown:Math.max(ne.defDown||0,move.defShred),defDownTurns:2};
    if(move.atkDebuff&&!ne.held?.atk_down)ne=ne.season?{...ne,held:{...ne.held,atk_down:1},atkDown:2,atkDownPct:Math.max(ne.atkDownPct||12,move.atkDebuff)}:{...ne,atkDown:2,atkDownPct:Math.max(ne.atkDownPct||12,move.atkDebuff)};
    if(move.eff2&&move.eff2Chance)ne=applyEnemyEffect(ne,move.eff2,move.eff2Chance+eff,hd,cs);
    if(move.eff3&&move.eff3Chance)ne=applyEnemyEffect(ne,move.eff3,move.eff3Chance+(riderDot(move.eff3)?0:eff),riderDot(move.eff3)?hd*.5:hd,cs);   // v1.1.5b: the rider of a fused skill
    if(move.effChance2&&move.eff&&!move.effChance)ne=applyEnemyEffect(ne,move.eff,move.effChance2+eff,0,cs);
    if(move.multiDebuff){const pool=["spd_down","atk_down","def_break"];const pick=pool[combatInt(0,pool.length-1)];
      ne=applyEnemyEffect(ne,pick,35+eff,0,cs)}
    if(move.provoke&&!ne.season&&combatChance(move.provoke)){ne={...ne,provoked:1};log=[...log.slice(-60),{id:uid(),msg:`❗ ${ne.name} provoked`,cls:"skill"}]}
    if(move.detonates&&(ne.poisonStacks||0)>0){const dd=Math.floor((ne.dotDmg||5)*ne.poisonStacks);
      statDmg+=dd;fxDmg(dd);eRecv[ne.id]=(eRecv[ne.id]||0)+dd;
      log=[...log.slice(-60),{id:uid(),msg:`💀 Necrosis: ${ne.poisonStacks} poison → ${dd}`,cls:"aoe"}];
      ne={...ne,hp:Math.max(0,ne.hp-dd),poisonStacks:0,poisonDur:0}}
    // v1.1.2: Ignition (Flame Palm) — the target's Burn goes off at once for the damage it had left (v1.1.5b: it was twice that)
    if(move.detonates&&(ne.dotTurns||0)>0&&ne.hp>0){const dd=Math.floor((ne.dotDmg||5)*ne.dotTurns);
      statDmg+=dd;fxDmg(dd);eRecv[ne.id]=(eRecv[ne.id]||0)+dd;
      log=[...log.slice(-60),{id:uid(),msg:`💥 Ignition: Burn ${ne.dotTurns}t → ${dd}`,cls:"aoe"}];
      ne={...ne,hp:Math.max(0,ne.hp-dd),dotTurns:0}}
    if(ne.hp<=0&&move.healOnKill)kills++;
    return ne};
  const hitEnemy=(ne,d)=>{
    // v1.1.1 PvP: a hero target keeps its own dodge, damage reduction, reflect and counter
    if(ne.hero){
      const t=Math.max(s._pvpTurn||0,s._playerTurns||0,s.ghost?._playerTurns||0);if(t>=FURY_FROM)d=Math.floor(d*(1+FURY_STEP*(t-FURY_FROM+1)));   // fury, for both
      if((ne.dg||0)>0){fxAdd(false,"dodge");log=[...log.slice(-60),{id:uid(),msg:`💨 ${ne.name} dodges`,cls:"skill"}];return{...ne,dg:ne.dg-1}}
      if(ne.dodgeP>0&&combatChance(ne.dodgeP)){fxAdd(false,"dodge");log=[...log.slice(-60),{id:uid(),msg:`💨 ${ne.name} evades`,cls:"skill"}];return ne}
      if(ne.nthHit>0){ne={...ne,hitN:(ne.hitN||0)+1};if(ne.hitN%ne.nthHit===0){fxAdd(false,"dodge");log=[...log.slice(-60),{id:uid(),msg:`🔷 Golden Body stops ${move.name}`,cls:"skill"}];return ne}}
      d=Math.floor(d*(1-(ne.dr||0)/100));if(ne.lowGuard>0&&ne.hp<ne.maxHp*.5)d=Math.floor(d*(1-ne.lowGuard/100));if(ne.crHit>0)ne={...ne,cr:Math.min(100,(ne.cr||0)+ne.crHit)};
      if(ne.cOn){fxAdd(false,"clone",d);statDmg+=d;fxDmg(d);log=[...log.slice(-60),{id:uid(),msg:`👻 The Clone of ${ne.name} takes ${d}`,cls:"skill"}];return{...ne,cT:(ne.cT||0)+d,cHit:1}}
      if(ne.reflAct){const r0=Math.floor(d*(ne.reflPct||28)/100);reflected+=r0;fxAdd(false,"reflect",r0);d-=r0;ne={...ne,reflAct:false}}
      if(ne.refl>0){const r1=Math.floor(d*ne.refl/100);reflected+=r1;fxAdd(false,"reflect",r1)}
      const D=ne.id==="ghost"?s.ghost:s._defender;
      if(D&&ne.ctr>0&&ne.hp-d>0&&combatChance(ne.ctr)){const s1=D.martial?.moves?.[0]||DEFAULT_S1;
        const c0=previewDmg(D.equips,1,s1,D.martial,elem?.id,D.elemId,D.maxHp/hk,D.cl||1,D.buffs,D.mastery,{tgt:{def:calcDef(equips,cl,buffs,mastery)}});
        const c1=Math.max(1,Math.floor(c0*(1-ne.ctr/100*0.2)));reflected+=c1;fxAdd(false,"counterN");fxAdd(false,"counter",c1);log=[...log.slice(-60),{id:uid(),msg:`↩ ${ne.name} counters: ${c1}`,cls:"boss"}]}
    }
    // v1.0.7: boss specials "AoE Resist" (AoE and semi-AoE skills deal 50%) and "Reflect" (15% of the hit comes back)
    if(ne.hasAoeResist&&(move.aoe||move.semiAoe))d=Math.floor(d*0.5);
    if(ne.hasReflect&&d>0){const r2=Math.min(Math.floor(d*0.15),Math.floor(maxHp*0.05));reflected+=r2;fxAdd(false,"reflect",r2)}
    if((ne.shield||0)>0){const ab=Math.min(ne.shield,d);ne={...ne,shield:ne.shield-ab};d-=ab;fxAdd(false,"shield",ab)}
    if((ne.defBreakTurns||0)>0)d=Math.floor(d*1.5);
    if(cs.crPull>0&&d>0)ne={...ne,cr:Math.max(-50,(ne.cr||0)-cs.crPull)};   // v1.1.4: Pressure, Steal the Beat
    if(cs.armorShred>0)ne={...ne,shred:Math.min(5,(ne.shred||0)+1)};  // v1.0.2: Metal mastery armor shred
    statDmg+=d;fxDmg(d);
    eRecv[ne.id]=(eRecv[ne.id]||0)+d; // track per-enemy recv
    ne={...ne,hp:Math.max(0,ne.hp-d)};return branchOnHit(ne,d)};
  // v1.0.3: upgrade-branch effects on the player after the action, then the CR gauge runs
  const selfBranch=ns=>{
    let p={...(ns.pfx||pfx)},h=ns.hp,lg=ns.log,es=ns.enemies,sh=ns.shield||0;
    const heal=a=>{const v=(p.healBlock||0)>0?0:Math.max(0,Math.floor(a*(1+cs.healPow/100)));const g=Math.min(maxHp-h,v);h+=g;statHeal+=g;fxHeal(g);return g};
    p={...p,bt:(p.bt||0)+1};   // v1.1.4: turns taken in this battle
    // v1.1.4: Lifesteal counts all damage of the action, also on several enemies; the part above 35% of max HP does not count
    const lsp=cs.lifesteal+(move.lifestealBonus||0);if(lsp>0&&statDmg>dmg0)heal(Math.min(statDmg-dmg0,maxHp*LS_CAP)*lsp/100);
    if(cs.leech>0&&statDmg>dmg0){const g=heal(maxHp*cs.leech/100);if(g>0)lg=[...lg.slice(-60),{id:uid(),msg:`🩸 Life Drinker +${g}`,cls:"skill"}]}
    if(move.selfHeal){const g=heal(maxHp*move.selfHeal/100);lg=[...lg.slice(-60),{id:uid(),msg:`💚 ${move.name}: +${g}`,cls:"skill"}]}
    if(reflected>0){const r=Math.min(reflected,Math.max(0,h-1));h-=r;lg=[...lg.slice(-60),{id:uid(),msg:`\uE0A7 Reflect: −${r} HP`,cls:"boss"}]}
    if(move.healPct){const g=heal(maxHp*move.healPct/100);lg=[...lg.slice(-60),{id:uid(),msg:`💚 Absorb +${g}`,cls:"skill"}]}
    if(kills>0){const g=heal(maxHp*0.2*kills);lg=[...lg.slice(-60),{id:uid(),msg:`🩸 Vampiric +${g}`,cls:"skill"}]}
    if(move.regen)p={...p,regenTurns:3,regenPct:Math.max(p.regenTurns>0?p.regenPct||0:0,move.regen)};
    if(move.cleanse){p={...p,burnTurns:0,poisonStacks:0,poisonDur:0,spdDown:0,atkDown:0,healBlock:0,stun:false};
      lg=[...lg.slice(-60),{id:uid(),msg:`✨ Cleansed`,cls:"skill"}]}
    if(move.detonateAtkUp&&boom)p={...p,atkUp:3};
    if(move.taunt){es=es.map(e=>e.hp>0&&!e.season?{...e,provoked:1}:e);lg=[...lg.slice(-60),{id:uid(),msg:`❗ Taunt: enemies may only basic attack`,cls:"skill"}]}
    // v1.1.4: Extra Turn is decided before the CR gauge runs on. It used to be added after the next turn had already come, so it did nothing.
    let cr=Math.max(ns.pCR||0,move.crPush||0)+(critted?cs.crCrit:0)+((pfx.bt||0)===0?cs.crStart:0);
    if(cs.extraTurn>0&&combatChance(cs.extraTurn)){cr=100;fxAdd(true,"extra");lg=[...lg.slice(-60),{id:uid(),msg:"⚡ Extra Turn!",cls:"merge"}]}
    let db=ns.defBuff,dba=ns.defBuffAmt;
    if((move.type||"").startsWith("buff")||move.type==="def_shield"){
      if(move.buffMult&&db>0)dba=Math.floor((dba||0)*move.buffMult);
      if(move.buffDur&&db>0)db=Math.max(db,move.buffDur)}
    return{...ns,pfx:p,hp:h,log:lg,enemies:es,shield:sh,defBuff:db,defBuffAmt:dba,
      pCR:Math.min(100,cr),
      reflectPct:move.reflectPct||ns.reflectPct||28,
      dodge:(move.doubleDodge&&ns.dodge)?2:ns.dodge,_statHealed:statHeal};
  };
  // v6.6.5: Proactive Heal/Shield — triggers BEFORE attack, not based on damage
  if(move.proactiveHeal){const h=healAmt(maxHp*move.proactiveHeal/100);hp=Math.min(maxHp,hp+h);statHeal+=h;fxHeal(h);
    log=[...log.slice(-60),{id:uid(),msg:h>0?`💚 ${move.name} heals ${h}HP`:`🚫 ${move.name}: healing blocked`,cls:"skill"}]}
  // v6.6.5: Proactive Shield DR — diminish above 15% maxHP/turn
  if(move.proactiveShield){let shPct=move.proactiveShield;
    const totalShield=pShield/maxHp*100;if(totalShield+shPct>15){const excess=totalShield+shPct-15;shPct=Math.max(1,shPct-Math.floor(excess*0.5))}
    const shAmt=Math.floor(maxHp*shPct/100);pShield=Math.min(maxHp,pShield+shAmt);
    log=[...log.slice(-60),{id:uid(),msg:`🔷 ${move.name} shields ${shAmt}`,cls:"skill"}]}
  // v6.6.5: Phantom Severance S1 — single target + Afterimage stacking
  if(type==="phantom_s1"){
    const tgt=enemies[targetIdx];if(!tgt||tgt.hp<=0)return s;
    const{dmg:d,isCrit}=getDmg(tgt);let ne=hitEnemy({...tgt},d);
    const aiStacks=ne.afterimageStacks||0;
    const applyChance=(move.effChance||30)+(aiStacks>0?15:0)+(move.bonusEff||0);
    let newStacks=aiStacks;
    if(combatChance(applyChance)){newStacks=Math.min(3,aiStacks+1);ne={...ne,afterimageStacks:newStacks,afterimageDur:3+(move.bonusAiDur||0)};
      log=[...log.slice(-60),{id:uid(),msg:`👻 Afterimage applied (${newStacks} stacks)`,cls:"skill"}]}
    // Branch: Echo Accumulation — +25% crit if ≥2 stacks
    // Branch: Fractured Echo — at 3 stacks, bonus 50% ATK hit
    if(move.fracturedEchoBonus&&newStacks>=3){const bonus=Math.floor(calcAtk(equips,s.stage,cl,buffs,mastery)*move.fracturedEchoBonus/100);
      ne={...ne,hp:Math.max(0,ne.hp-bonus)};statDmg+=bonus;fxDmg(bonus);eRecv[ne.id]=(eRecv[ne.id]||0)+bonus;log=[...log.slice(-60),{id:uid(),msg:`💥 Fractured Echo +${bonus}`,cls:"skill"}]}
    // Branch: Echo Spread — 40% chance to spread
    if(move.echoSpreadChance&&newStacks>0){const others=enemies.filter((e,i)=>i!==targetIdx&&e.hp>0);
      if(others.length>0&&combatChance(move.echoSpreadChance)){const t2=others[0];
        enemies=enemies.map(e=>e.id===t2.id?{...e,afterimageStacks:Math.min(3,(e.afterimageStacks||0)+1),afterimageDur:3}:e);
        log=[...log.slice(-60),{id:uid(),msg:`👻 Echo spreads to ${t2.name}`,cls:"skill"}]}}
    enemies=enemies.map((e,i)=>i===targetIdx?ne:e);
    log=[...log.slice(-60),{id:uid(),msg:`${move.icon} ${move.name}: ${d}${isCrit?" CRIT!":""}`,cls:"skill"}];
    sfx("skill");const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:m.cd}:m)}:null;
    let ns={...s,enemies,hp,log,martial:newMart,pCR:0,shield:pShield,combatSeq:seq+1,_lastPhantomSkill:"s1",_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
    ns=checkCleared(ns);if(ns.phase==="loot")return ns;ns=resolveEnemyPhase(selfBranch(ns));if(ns.phase==="combat")ns=checkCleared(ns);return ns}
  // v6.6.5: Phantom Severance S2 — single target + charge Clone HP
  if(type==="phantom_s2"){
    const clone=s.clone;if(!clone||clone.hp<=0){log=[...log.slice(-60),{id:uid(),msg:`⚠ No active Clone!`,cls:"sys"}];return s}
    const tgt=enemies[targetIdx];if(!tgt||tgt.hp<=0)return s;
    const{dmg:d,isCrit}=getDmg(tgt);let ne=hitEnemy({...tgt},d);
    enemies=enemies.map((e,i)=>i===targetIdx?ne:e);
    // Charge Clone HP
    const atk=calcAtk(equips,s.stage,cl,buffs,mastery);const aiStacks=ne.afterimageStacks||0;
    let hpGain=Math.floor(CLONE_INFUSE*atk*hk*(1+0.25*aiStacks));
    if(aiStacks>=1)hpGain=Math.floor(hpGain*1.35);
    if(move.cloneHpMult)hpGain=Math.floor(hpGain*move.cloneHpMult);
    if(move.cloneMissingHpBonus){const missing=clone.maxHp-clone.hp;hpGain+=Math.floor(missing*move.cloneMissingHpBonus/100)}
    const newClone={...clone,maxHp:clone.maxHp+hpGain,hp:clone.hp+hpGain};
    if(move.cloneShieldPct)newClone.shield=(newClone.shield||0)+Math.floor(newClone.maxHp*move.cloneShieldPct/100);
    if(move.cloneHealPct){const healAmt=Math.floor(d*hk*move.cloneHealPct/100);newClone.hp=Math.min(newClone.maxHp,newClone.hp+healAmt)}
    log=[...log.slice(-60),{id:uid(),msg:`💠 Infusion: ${d} dmg, Clone +${hpGain}HP (${newClone.hp}/${newClone.maxHp})`,cls:"skill"}];
    sfx("skill");const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:m.cd}:m)}:null;
    let ns={...s,enemies,hp,log,martial:newMart,pCR:0,shield:pShield,clone:newClone,combatSeq:seq+1,_lastPhantomSkill:"s2",_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
    ns=checkCleared(ns);if(ns.phase==="loot")return ns;ns=resolveEnemyPhase(selfBranch(ns));if(ns.phase==="combat")ns=checkCleared(ns);return ns}
  // v6.6.5: Phantom Severance S3 — Dual-cast: Summon or Detonate
  if(type==="phantom_s3"){
    const clone=s.clone;const all=phantomMods(mart,move),bombMult=cloneBombMult(mart,move);
    if(!clone||clone.hp<=0){
      // SUMMON CLONE — no CD
      const atk=calcAtk(equips,s.stage,cl,buffs,mastery);
      const cloneMaxHp=Math.floor(0.6*maxHp+1.2*atk*hk);
      const dur=4+(all.bonusCloneDur||0);
      const newClone={hp:cloneMaxHp,maxHp:cloneMaxHp,base:cloneMaxHp,immortality:true,turnsLeft:dur,
        dmgReduce:move.cloneDmgReduce||0,deathBombPct:move.deathBombPct||0,bombMult,
        cloneAtkDown:move.cloneAtkDown||false,immortalHealPct:all.immortalHealPct||0};
      log=[...log.slice(-60),{id:uid(),msg:`👻 Phantom Clone summoned! ${cloneMaxHp}HP, ${dur} turns, Provoke+Immortality`,cls:"skill"}];
      sfx("skill");// No CD on summon
      let ns={...s,enemies,hp,log,pCR:0,shield:pShield,clone:newClone,combatSeq:seq+1,_lastPhantomSkill:"s3",_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
      ns=resolveEnemyPhase(selfBranch(ns));return ns}
    else{
      // DETONATE CLONE — AoE damage based on missing HP
      boom=true;
      const missingHp=Math.max(0,clone.maxHp-clone.hp);
      // v6.6.7: Minimum bomb damage = 20% of clone maxHp to prevent 0-damage detonations
      let baseBomb=Math.floor(bombMult*Math.max(clone.maxHp*0.5,missingHp)/hk);
      if(all.overloadBombBonus&&clone.maxHp>=(clone.base||clone.maxHp)*1.5)baseBomb=Math.floor(baseBomb*(1+all.overloadBombBonus/100));
      if(move.chainSplashBonus&&enemies.filter(e=>e.hp>0).length>=3)baseBomb=Math.floor(baseBomb*(1+move.chainSplashBonus/100));
      // v6.6.7: Ensure AoE hits ALL alive enemies
      const aliveEnemies=enemies.map((e,i)=>({e,i})).filter(x=>x.e.hp>0);
      enemies=enemies.map((e,idx)=>{if(e.hp<=0)return e;
        let d=baseBomb;const aiStacks=e.afterimageStacks||0;
        if(idx===targetIdx){d=Math.floor(d*(1+0.08*aiStacks))}
        if(all.bonusCloneBombPct)d=Math.floor(d*(1+all.bonusCloneBombPct*aiStacks/100));   // v1.0.3: Phantom Mark
        statDmg+=d;fxDmg(d);
        eRecv[e.id]=(eRecv[e.id]||0)+d; // track per-enemy recv
        return{...e,hp:Math.max(0,e.hp-d),afterimageStacks:0,afterimageDur:0}});
      log=[...log.slice(-60),{id:uid(),msg:`💥 Clone Bomb! ${baseBomb} AoE (missing HP: ${missingHp})`,cls:"aoe"}];
      let postShield=pShield;
      if(move.detonateShieldPct){const sh=Math.min(Math.floor(baseBomb*hk*move.detonateShieldPct/100),Math.floor(maxHp*(move.detonateShieldCap||100)/100));postShield=Math.min(maxHp,postShield+sh);
        log=[...log.slice(-60),{id:uid(),msg:`🔷 Phantom Inheritance: shield +${sh}`,cls:"skill"}]}
      sfx("skill");const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:5}:m)}:null;
      let ns={...s,enemies,hp,log,martial:newMart,pCR:0,shield:postShield,clone:null,combatSeq:seq+1,_lastPhantomSkill:"s3",_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
      ns=checkCleared(ns);if(ns.phase==="loot")return ns;ns=resolveEnemyPhase(selfBranch(ns));if(ns.phase==="combat")ns=checkCleared(ns);return ns}}
  // v6.6.5: Mountain Wall S2 "def_shield" — shield based on DEF
  if(type==="def_shield"&&move.defShieldPct){
    const defVal=calcDef(equips,cl,buffs,mastery);const shAmt=Math.floor(defVal*hk*move.defShieldPct/100);
    pShield=Math.min(maxHp,pShield+shAmt);if(move.reflectPct)reflectActive=true;defBuff=2;defBuffAmt=Math.floor(defVal*1.5);
    log=[...log.slice(-60),{id:uid(),msg:`⛰ Fortify: shield +${shAmt}, DEF Up`,cls:"skill"}];sfx("skill");
    const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:m.cd}:m)}:null;
    let ns={...s,enemies,hp,log,dodge,reflectActive,defBuff,defBuffAmt,martial:newMart,pCR:0,shield:pShield,combatSeq:seq+1,_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
    ns=resolveEnemyPhase(selfBranch(ns));return ns}
  // v6.6.5: Mountain Wall S3 "semi_aoe_stun" — hit up to N targets, stun→shield
  if(type==="semi_aoe_stun"&&move.semiAoe){
    const maxTargets=move.semiAoe||2;const alive=enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);
    const targets=[targetIdx,...alive.filter(i=>i!==targetIdx)].slice(0,maxTargets);
    let stunLanded=false;
    targets.forEach(ti=>{if(!enemies[ti]||enemies[ti].hp<=0)return;
      const{dmg:d,isCrit}=getDmg(enemies[ti]);let ne=hitEnemy({...enemies[ti]},d);
      if(move.eff==="stun"&&move.effChance&&ne.hp>0){const b=ne;ne=applyEnemyEffect(ne,"stun",move.effChance+(move.bonusEff||0)+eff,d,cs);if(ne!==b)stunLanded=true}
      enemies=enemies.map((e,j)=>j===ti?ne:e);
      log=[...log.slice(-60),{id:uid(),msg:`🏔 ${move.name} → ${ne.name}: ${d}${isCrit?" CRIT!":""}${ne.stunned?" 💫":""}`,cls:"skill"}]});
    if(stunLanded&&move.stunShieldPct){const defVal=calcDef(equips,cl,buffs,mastery);
      const shAmt=Math.floor(defVal*hk*move.stunShieldPct/100);pShield=Math.min(maxHp,pShield+shAmt);
      log=[...log.slice(-60),{id:uid(),msg:`🔷 Stun landed! Shield +${shAmt}`,cls:"skill"}]}
    sfx("skill");const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:m.cd}:m)}:null;
    let ns={...s,enemies,hp,log,dodge,reflectActive,defBuff,defBuffAmt,martial:newMart,pCR:0,shield:pShield,combatSeq:seq+1,_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
    ns=checkCleared(ns);if(ns.phase==="loot")return ns;ns=resolveEnemyPhase(selfBranch(ns));if(ns.phase==="combat")ns=checkCleared(ns);return ns}
  // v6.6.5: Flame Palm S3 semi_aoe_burn — hit up to N targets with burn
  if(type==="semi_aoe_burn"&&move.semiAoe){
    const maxT=move.semiAoe||2;const alive=enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);
    const targets=[targetIdx,...alive.filter(i=>i!==targetIdx)].slice(0,maxT);
    targets.forEach(ti=>{if(!enemies[ti]||enemies[ti].hp<=0)return;
      const{dmg:d,isCrit}=getDmg(enemies[ti]);let ne=hitEnemy({...enemies[ti]},d);
      if(move.eff==="burn"&&move.effChance)ne=applyEnemyEffect(ne,"burn",move.effChance+(move.bonusEff||0)+eff,d,cs);
      enemies=enemies.map((e,j)=>j===ti?ne:e);
      log=[...log.slice(-60),{id:uid(),msg:`🌋 ${move.name} → ${ne.name}: ${d}${isCrit?" CRIT!":""}`,cls:"skill"}]});
    sfx("skill");const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:m.cd}:m)}:null;
    let ns={...s,enemies,hp,log,dodge,reflectActive,defBuff,defBuffAmt,martial:newMart,pCR:0,shield:pShield,combatSeq:seq+1,_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
    ns=checkCleared(ns);if(ns.phase==="loot")return ns;ns=resolveEnemyPhase(selfBranch(ns));if(ns.phase==="combat")ns=checkCleared(ns);return ns}
  // v6.6.5: Poison Mist S3 "detonate" — TRUE DAMAGE based on debuff count
  if(type==="detonate"&&move.detonateAll){
    let totalDet=0;
    enemies=enemies.map(e=>{if(e.hp<=0)return e;
      let debuffCount=0;if(e.dotTurns>0)debuffCount+=e.dotTurns;if((e.poisonStacks||0)>0)debuffCount+=e.poisonStacks;if(e.spdDown>0)debuffCount++;if(e.stunned)debuffCount++;if(e.defBreakTurns>0)debuffCount++;
      const baseDmg=calcAtk(equips,s.stage,cl,buffs,mastery)*move.power;
      const trueDmg=Math.floor(baseDmg*(1+debuffCount*(move.debuffMult||0.35)));
      statDmg+=trueDmg;fxDmg(trueDmg);
      eRecv[e.id]=(eRecv[e.id]||0)+trueDmg;
      const ne={...e,hp:Math.max(0,e.hp-trueDmg),dotTurns:0,...(move.keepPoison&&(e.poisonStacks||0)>1?{poisonStacks:Math.floor(e.poisonStacks/2)}:{dotDmg:0,poisonStacks:0,poisonDur:0})};
      totalDet+=trueDmg;
      log=[...log.slice(-60),{id:uid(),msg:`💀 Detonate ${e.name}: ${trueDmg} TRUE (${debuffCount} debuffs)`,cls:"aoe"}];
      return ne});
    sfx("skill");const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:m.cd}:m)}:null;
    let ns={...s,enemies,hp,log,dodge,reflectActive,defBuff,defBuffAmt,martial:newMart,pCR:0,shield:pShield,combatSeq:seq+1,_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
    ns=checkCleared(ns);if(ns.phase==="loot")return ns;ns=resolveEnemyPhase(selfBranch(ns));if(ns.phase==="combat")ns=checkCleared(ns);return ns}
  // v1.1.4: also for a fused buff skill that has been turned into an area skill (it used to lose its buff)
  const selfBuff=()=>{
    if(type==="buff_def"){defBuff=3;if(move.reflectPct)reflectActive=true;   // v1.1.4: the Reflect branch of Iron Skin works
      defBuffAmt=Math.floor(calcDef(equips,cl,buffs,mastery)*1.3);
      if(move.hpRegen)pfx={...pfx,regenTurns:3,regenPct:move.hpRegen}}  // v1.0.2: Iron Skin regen
    // v6.4.4.2: buff_reflect_shield grants shield + reflect
    if(type==="buff_reflect_shield"){defBuff=3;reflectActive=true;defBuffAmt=Math.floor(calcDef(equips,cl,buffs,mastery)*1.2);
      const shAmt=Math.floor(maxHp*0.20);pShield=Math.min(maxHp,pShield+shAmt);
      log=[...log.slice(-60),{id:uid(),msg:`🔷 Shield +${shAmt}`,cls:"skill"}]}
    else if(type==="buff_reflect"){defBuff=3;reflectActive=true;defBuffAmt=Math.floor(calcDef(equips,cl,buffs,mastery)*1.2)}
  };
  if(move.aoe){
    let tot=0;enemies=enemies.map(e=>{if(e.hp<=0)return e;let{dmg:d,isCrit}=getDmg(e);d=Math.floor(d*0.7);
      let ne=hitEnemy({...e},d);tot+=d;
      // v1.0.2: shared effect helper; the player's own RES used to be subtracted from this chance by mistake
      if(move.eff&&move.effChance)ne=applyEnemyEffect(ne,move.eff,move.effChance+(move.bonusEff||0)+eff,d,cs);
      // v6.4.4.2: DEF break from Dragon set
      if(bonuses.defBreak>0&&!ne.held?.def_break)ne={...ne,...(ne.season?{held:{...ne.held,def_break:1}}:null),defBreakTurns:Math.max(ne.defBreakTurns||0,bonuses.defBreak)};
      return ne});
    selfBuff();if(type==="dodge_pierce")dodge=true;
    log=[...log.slice(-60),{id:uid(),msg:`⊕ ${move.name} ALL ~${Math.floor(tot/(enemies.filter(e=>e.hp>0).length||1))}`,cls:"aoe"}];
    if(type.includes("drain")||type.includes("true_drain")){const h=healAmt(Math.min(tot,maxHp*LS_CAP*2)*(move.drainPct||12)/100);statHeal+=h;fxHeal(h);hp=Math.min(maxHp,hp+h);log=[...log.slice(-60),{id:uid(),msg:`💚 Drain +${h}`,cls:"skill"}]}
    sfx("skill");
  }else{
    const tgt=enemies[targetIdx];if(!tgt||tgt.hp<=0)return s;
    if(type==="sacrifice"){const totalPool=hp+(pShield||0);const cost=Math.floor(maxHp*(0.20-(move.hpCostReduce||0)/100));if(pShield>0){const shieldCost=Math.min(pShield,Math.floor(cost*0.5));pShield-=shieldCost;hp=Math.max(1,hp-(cost-shieldCost))}else{hp=Math.max(1,hp-cost)};log=[...log.slice(-60),{id:uid(),msg:`🩸 Sacrifice -${cost} HP`,cls:"boss"}]}
    const{dmg:d,isCrit}=getDmg(tgt);let ne=hitEnemy({...tgt},d);
    const eM=elemMult(pElem,tgt.elemId);const eSym=eM>1?"▲":eM<1?"▼":"";
    const critTag=isCrit?" CRIT!":"";
    log=[...log.slice(-60),{id:uid(),msg:`${move.icon} ${move.name}: ${d}${eSym}${critTag}`,cls:"skill"}];
    // v6.6.5: Damage breakdown in log
    log=[...log.slice(-60),{id:uid(),msg:`  ↳ Elem:×${eM.toFixed(2)} ${isCrit?`Crit:×${(calcCritD(equips,buffs,mastery)/100).toFixed(1)}`:"NoCrit"}${move.proactiveHeal?` Pre-heal:${move.proactiveHeal}%`:""}${move.proactiveShield?` Pre-shield:${move.proactiveShield}%`:""}`,cls:"sys"}];
    // burn-type and poison-type skills always apply their DoT (poison stacks to 5)
    if(type.includes("burn"))ne=applyEnemyEffect(ne,"burn",100,d,cs);
    if(type.includes("poison"))for(let k=type==="stack_poison"?STACK_POISON:1;k>0;k--)ne=applyEnemyEffect(ne,"poison",100,d,cs);
    if(move.spreadPoison&&(ne.poisonStacks||0)>0){const o=enemies.findIndex((e,i)=>i!==targetIdx&&e.hp>0);
      if(o>=0){enemies=enemies.map((e,i)=>i===o?applyEnemyEffect(e,"poison",100,d,cs):e);log=[...log.slice(-60),{id:uid(),msg:`☠ Pandemic → ${enemies[o].name}`,cls:"skill"}]}}
    // v1.0.2: every other effect on a single-target skill now applies (it used to be stun only)
    if(move.eff&&move.eff!=="burn"&&move.eff!=="poison"&&move.effChance){const before=ne;
      ne=applyEnemyEffect(ne,move.eff,move.effChance+(move.bonusEff||0)+eff,d,cs);
      if(ne!==before)log=[...log.slice(-60),{id:uid(),msg:`${EFFECTS[move.eff]?.icon||"✦"} ${EFFECTS[move.eff]?.name||move.eff} → ${ne.name}`,cls:"skill"}]}
    if(type.includes("drain")){const h=healAmt(Math.min(d,maxHp*LS_CAP)*(move.drainPct||18)/100);statHeal+=h;fxHeal(h);const overflow=Math.max(0,(hp+h)-maxHp);hp=Math.min(maxHp,hp+h);if(overflow>0)pShield=Math.min(maxHp,pShield+Math.floor(overflow*0.5));log=[...log.slice(-60),{id:uid(),msg:`💚 +${h}`,cls:"skill"}]}
    selfBuff();
    if(type==="dodge_pierce"){dodge=true;log=[...log.slice(-60),{id:uid(),msg:"💨 Dodge ready",cls:"skill"}]}
    // v6.4.4.2: DEF break from Dragon set on single target
    if(bonuses.defBreak>0&&!ne.held?.def_break)ne={...ne,...(ne.season?{held:{...ne.held,def_break:1}}:null),defBreakTurns:Math.max(ne.defBreakTurns||0,bonuses.defBreak)};
    enemies=enemies.map((e,i)=>i===targetIdx?ne:e);
    if(isCrit)sfx("crit");else sfx("hit");
  }
  // v6.3: Fix — Reset CD properly (S1 always 0, others use their CD value)
  const newMart=mart?{...mart,moves:mart.moves.map((m,i)=>i===mi?{...m,currentCd:i===0?0:m.cd}:m)}:null;
  let ns={...s,pfx,enemies,hp,log,dodge,reflectActive,defBuff,defBuffAmt,martial:newMart,pCR:0,shield:pShield,combatSeq:seq+1,_statDmgDealt:statDmg,_statHealed:statHeal,_enemyDmgRecv:eRecv,_playerTurns:pTurns};
  ns=checkCleared(ns);if(ns.phase==="loot")return ns;
  ns=resolveEnemyPhase(selfBranch(ns));if(ns.phase==="combat")ns=checkCleared(ns);if(ns.phase==="loot")return ns;
  // v6.4.4.2: Dual attack from Immortal set (only on basic attack S1)
  if(_fx)_fxSkill=_fx.sk[fxSide(true)][move.name]||null;
  const dualCh=(bonuses.dualAtk||0)+(move.dualAtkBonus||0);   // v1.0.3: Dual Nature branch
  if(dualCh>0&&(mi===0||move.dualAtkBonus)&&combatChance(dualCh)&&ns.phase==="combat"){
    fxAdd(true,"dual");ns.log=[...ns.log.slice(-60),{id:uid(),msg:"⚔ Dual Attack!",cls:"merge"}];
    const aliveIdx=ns.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);
    if(aliveIdx.length>0){
      const tgt=ns.enemies[ns.targetIdx]?.hp>0?ns.targetIdx:aliveIdx[0];
      const{dmg:d2,isCrit:ic2}=calcMoveDmg(equips,s.stage,move,mart,ns.enemies[tgt]?.elemId,pElem,maxHp,cl,buffs,mastery,{tgt:ns.enemies[tgt],cs,hpPct:ns.hp/maxHp,atkDown:(pfx.atkDown||0)>0,atkUp:(pfx.atkUp||0)>0});
      let ne2=hitEnemy({...ns.enemies[tgt]},Math.floor(d2*0.7));
      ns.enemies=ns.enemies.map((e,i)=>i===tgt?ne2:e);
      ns.log=[...ns.log.slice(-60),{id:uid(),msg:`⚔ Dual: ${Math.floor(d2*0.7)}${ic2?" CRIT!":""}`,cls:"skill"}];
      ns=checkCleared(ns);if(ns.phase==="loot")return ns;
    }}
  return ns;
}

