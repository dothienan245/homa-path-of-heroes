// v1.1.4: one yardstick for every art. What an art scales from is a mix of ATK and its own stat, so each kind of hero hits about equally hard for the same
// effort in gear (SPD, DEF and HP arts used to be far off). HP is the hero's own max HP, not the doubled HP of a duel.
const ART_K={spd0:.28,spdPer:285,def:1.35,defAtk:.35,hpAtk:.36,hp:.042,elem:1.05};
function artStat(ss,st,move){const{atk,spd,def,hp}=st;
  if(ss==="spd")return atk*(ART_K.spd0+spd/ART_K.spdPer);
  if(ss==="def")return def*ART_K.def*(move?.defScale||1)+atk*ART_K.defAtk+(move?.hpScale?hp*move.hpScale/100:0);
  if(ss==="hp")return atk*ART_K.hpAtk+hp*ART_K.hp;
  return ss==="atk_elem"?atk*ART_K.elem:atk}
// v1.1.4: DEF works the same way for both sides: the damage that passes is K / (K + DEF). It used to be taken off as a flat number, so weak hits did nothing.
const HERO_DEF_K=1000;
const afterDef=(raw,def)=>raw*HERO_DEF_K/(HERO_DEF_K+Math.max(0,def));
// v1.0.2: enemy DEF now reduces player damage: DMG × (1 − DEF/(DEF+DEF_K)), at most −50%.
// Pierce ignores part of DEF (max 50%). Skills whose type contains "pierce" ignore all of it.
const DEF_K=1200;
function enemyDefMult(tgt,move,cs){
  if(!tgt||!tgt.def)return 1;
  if((move?.type||"").includes("pierce"))return 1;
  let d=tgt.def;
  if((tgt.defBuff||0)>0)d*=1.5;                                             // enemy DEF Up
  if((tgt.shred||0)>0)d*=Math.max(0,1-tgt.shred*(cs?.armorShred||0)/100);    // Metal mastery armor shred
  if((tgt.defDown||0)>0)d*=1-tgt.defDown/100;                               // v1.0.3: Melt / Ash branches
  d*=1-Math.min(50,(cs?.pierce||0)+(move?.defIgnore||0))/100;               // v1.0.3: Crush adds DEF ignore
  return 1-Math.min(0.5,d/(d+DEF_K));
}
// Shared base for calcMoveDmg and previewDmg (scale stat × power × rarity), plus mastery ATK effects
function moveBaseDmg(equips,stage,move,school,tElem,pElem,maxHp,cl,buffs,mastery,cs,hpPct){
  let atk=calcAtk(equips,stage,cl,buffs,mastery);const spd=calcSpd(equips,buffs,mastery)+martialPassives(school).spdBonus;const def=calcDef(equips,cl,buffs,mastery);
  if(cs.defAtk>0)atk=Math.floor(atk+def*cs.defAtk/100);                          // v1.0.2: DEF→ATK conversion
  if(cs.highHpAtk>0&&(hpPct??1)>0.8)atk=Math.floor(atk*(1+cs.highHpAtk/100));    // v1.0.2: Water 60
  const rm=RARITY_MULT[school?.rarity]||1.0;
  return Math.floor(artStat(school?.scaleStat||"atk",{atk,spd,def,hp:calcMaxHp(equips,stage,cl,buffs,mastery)},move)*move.power*rm);
}
// v1.0.3: per-skill crit from branches (+CRT; Echo Accumulation when the target has 2+ Afterimage)
function branchCritBonus(move,tgt){return(move.bonusCrit||0)+((move.echoCritBonus&&(tgt?.afterimageStacks||0)>=2)?move.echoCritBonus:0)}
// v1.0.3: Execute branch — bonus damage against targets under 30% HP
function executeMult(move,tgt){return(move.execute&&tgt&&tgt.maxHp&&tgt.hp/tgt.maxHp<0.3)?1+move.execute/100:1}
// opts: {tgt: enemy object, cs: combatStats, hpPct: player HP ratio, atkDown: true if the player has ATK Down}
function calcMoveDmg(equips,stage,move,school,tElem,pElem,maxHp,cl=1,buffs,mastery,opts={}){
  const cs=opts.cs||combatStats(equips,buffs,mastery);
  let base=moveBaseDmg(equips,stage,move,school,tElem,pElem,maxHp,cl,buffs,mastery,cs,opts.hpPct);
  const critR=Math.min(calcCritR(equips,buffs,mastery),100);const critD=calcCritD(equips,buffs,mastery);
  let effCritR=critR;
  if(elemMult(pElem,tElem)>1)effCritR+=cs.elemCrit;                               // v1.0.2: Fire 40
  effCritR+=branchCritBonus(move,opts.tgt);                                        // v1.0.3: +CRT branches, Echo Accumulation
  // v6.6.7: Use combat-frozen RNG for crit
  const rolled=combatChance(effCritR);const isCrit=rolled||(cs.firstCrit>0&&(opts.bt??cs.bt)===0);   // v1.1.4: First Blood
  fxAdd(true,"hit");if(isCrit)fxAdd(true,"crit");if(isCrit)base=Math.floor(base*(critD+(move.bonusCritD||0))/100);
  const em2=elemMult(pElem,tElem);base=Math.floor(base*em2);
  base=Math.floor(base*(1+cs.dmgPct/100)*(opts.atkDown?0.88:1)*(opts.atkUp?1.1:1)*executeMult(move,opts.tgt)*enemyDefMult(opts.tgt,move,cs)*blessDmgMult(cs,opts,calcSpd(equips,buffs,mastery)+martialPassives(school).spdBonus));
  return{dmg:Math.max(1,base+combatInt(-2,3)),isCrit};
}

// v6.6.7: Preview damage — does NOT mutate combat RNG (uses average crit, no variance)
function previewDmg(equips,stage,move,school,tElem,pElem,maxHp,cl=1,buffs,mastery,opts={}){
  const cs=opts.cs||combatStats(equips,buffs,mastery);
  let base=moveBaseDmg(equips,stage,move,school,tElem,pElem,maxHp,cl,buffs,mastery,cs,opts.hpPct);
  let critR=Math.min(calcCritR(equips,buffs,mastery),100);
  if(elemMult(pElem,tElem)>1)critR+=cs.elemCrit;
  critR+=branchCritBonus(move,opts.tgt);
  if(cs.firstCrit>0&&(opts.bt??cs.bt)===0)critR=100;
  critR=Math.min(critR,100)/100;const critD=(calcCritD(equips,buffs,mastery)+(move.bonusCritD||0))/100;
  base=Math.floor(base*(1+critR*(critD-1)));
  base=Math.floor(base*elemMult(pElem,tElem)*(1+cs.dmgPct/100)*(opts.atkDown?0.88:1)*(opts.atkUp?1.1:1)*executeMult(move,opts.tgt)*enemyDefMult(opts.tgt,move,cs)*blessDmgMult(cs,opts,calcSpd(equips,buffs,mastery)+martialPassives(school).spdBonus));
  return Math.max(1,base);
}

