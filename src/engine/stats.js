// Inside a battle step the gear and buffs do not change, so their sums are worked out once per list (outside a battle they are always fresh).
const _memo=[new WeakMap(),new WeakMap(),new WeakMap()];
function inBattle(i,list,fn){if(!_fx||!list)return fn(list);let r=_memo[i].get(list);if(!r){r=Object.freeze(fn(list));_memo[i].set(list,r)}return r}
function getSetBonuses(equips){return inBattle(0,equips,_setBonuses)}
function getEquipStats(equips){return inBattle(1,equips,_equipStats)}
function _setBonuses(equips){
  const counts={};equips.forEach(e=>{if(e&&e.setId)counts[e.setId]=(counts[e.setId]||0)+1});
  const bonuses={atkPct:0,hpPct:0,defFlat:0,defPct:0,spd:0,pierce:0,critR:0,critD:0,dmgReduce:0,extraTurn:0,lifesteal:0,reflect:0,eff:0,effRes:0,shieldPct:0,defBreak:0,dualAtk:0,fortify:0,counterChance:0,dodgeChance:0,hpRegen:0,nullifyOnDodge:0};
  const activeNames=[];
  Object.entries(counts).forEach(([sid,cnt])=>{
    const set=SET_MAP[sid];if(!set)return;
    const apply=b=>{if(!b)return;Object.entries(b).forEach(([k,v])=>{if(k!=="desc"&&bonuses[k]!==undefined)bonuses[k]+=v})};
    // v6.6.5: Support b2/b3/b4/b6 mixed formats
    if(cnt>=6&&set.b6){apply(set.b6);activeNames.push(`${set.icon}${set.name} 6`)}
    else if(cnt>=4&&set.b4){apply(set.b4);activeNames.push(`${set.icon}${set.name} 4`)}
    else if(cnt>=3&&set.b3){apply(set.b3);activeNames.push(`${set.icon}${set.name} 3`)}
    else if(cnt>=2&&set.b2){apply(set.b2);activeNames.push(`${set.icon}${set.name} 2`)}
  });
  return{bonuses,activeNames,counts};
}

function _equipStats(equips){
  let s={hpFlat:0,hpPct:0,atkFlat:0,atkPct:0,defFlat:0,defPct:0,critR:0,critD:0,spd:0,eff:0,effRes:0,hpRegen:0};
  equips.forEach(e=>{if(!e)return;
    // v6.6.5: Main stat uses rarity-scaled multiplier
    const add=(k,v)=>{if(s[k]!==undefined)s[k]+=v};
    const mainAtLv=mainStatValue(e);
    add(e.mainStat,mainAtLv);
    const vis=getVisibleSubCount(e);
    (e.allSubStats||[]).slice(0,vis).forEach(sub=>add(sub.key,subStatValue(e,sub)));
  });
  const{bonuses}=getSetBonuses(equips);
  s.atkPct+=bonuses.atkPct||0;s.hpPct+=bonuses.hpPct||0;s.defFlat+=bonuses.defFlat||0;s.defPct+=bonuses.defPct||0;
  s.spd+=bonuses.spd||0;s.critR+=bonuses.critR||0;s.critD+=bonuses.critD||0;s.eff+=bonuses.eff||0;s.effRes+=bonuses.effRes||0;
  return s;
}
function calcBaseAtk(stage,cl=1){return Math.floor(12+stage*3.5+charBonus(cl).atk)}
function calcBaseHp(stage,cl=1){return Math.floor(250+stage*18+charBonus(cl).hp)}
function calcBaseDef(cl=1){return Math.floor(charBonus(cl).def)}
function calcAtk(equips,stage,cl=1,buffs,mastery,negBonus){
  const b=calcBaseAtk(stage,cl);const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};const nb=negBonus||{};
  return Math.floor((b+es.atkFlat)*(1+(es.atkPct+bb.atkPct+(mb.atkPct||0)+(nb.atkPct||0))/100));
}
function calcMaxHp(equips,stage,cl=1,buffs,mastery){
  const b=calcBaseHp(stage,cl);const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};
  return Math.floor((b+es.hpFlat)*(1+(es.hpPct+bb.hpPct+(mb.hpPct||0))/100));
}
// v6.4.4.2: DEF% strengthened — multiplicative bonus increased
function calcDef(equips,cl=1,buffs,mastery){
  const b=calcBaseDef(cl);const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};
  return Math.floor((b+es.defFlat+bb.defFlat)*(1+(es.defPct+(mb.defPct||0))/100)*(1+(bb.defPct||0)/200));
}
// v6.6.7: SPD Tier round-based turn system
// Each round, every unit acts once. Order: higher tier first, same tier = higher SPD first, equal = seed
const SPD_BASE=1000;
function spdTier(spd){if(spd>=160)return 4;if(spd>=130)return 3;if(spd>=100)return 2;return 1}
function crFillRate(spd){return spd/SPD_BASE}
function calcSpd(equips,buffs,mastery){
  const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};
  return r1(100+es.spd+bb.spd+(mb.spd||0));
}
function calcEff(equips,buffs,mastery){const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};return r1(es.eff+(bb.eff||0)+(mb.eff||0))}
function calcEffRes(equips,buffs,mastery){const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};return r1(es.effRes+(bb.effRes||0)+(mb.effRes||0))}
function calcCritR(equips,buffs,mastery){const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};return r1(5+es.critR+(bb.critR||0)+(mb.critR||0))}
function calcCritD(equips,buffs,mastery){
  const es=getEquipStats(equips);const bb=getBuffBonuses(buffs);const mb=mastery||{};
  let cr=calcCritR(equips,buffs,mastery);let cd=150+es.critD+(bb.critD||0)+(mb.critD||0);
  if(cr>100)cd+=(cr-100)*2;return r1(cd);
}
// v1.0.2: caps documented in the Encyclopedia. Above the soft cap, extra points count half.
function softCap(v,soft,hard){v=Math.max(0,v);return Math.min(hard,v<=soft?v:soft+(v-soft)*0.5)}
// v1.0.2: secondary stats from sets + Breakthrough buffs + mastery/Hatred, in one place
function combatStats(equips,buffs,mastery){
  const{bonuses:sb}=getSetBonuses(equips||[]);const bb=getBuffBonuses(buffs);const mb=mastery||{};
  const t=k=>(sb[k]||0)+(bb[k]||0)+(mb[k]||0);
  return{
    pierce:clamp(t("pierce"),0,50),lifesteal:softCap(t("lifesteal"),20,25),dmgReduce:softCap(t("dmgReduce"),40,50),
    dodge:softCap(t("dodgeChance"),30,40),counter:clamp(t("counterChance"),0,100),hpRegen:Math.max(0,t("hpRegen")),
    shieldPct:Math.max(0,t("shieldPct"))+Math.max(0,t("hpShield")),healPow:t("healPow")+t("elemHeal"),
    dotDmg:t("dotDmg")+t("elemDot"),burnDmg:t("burnDmg"),dmgPct:t("elemDmg")+t("dmgPct"),elemCrit:t("elemCrit"),
    defAtk:Math.max(0,t("defAtk")),highHpAtk:t("highHpAtk"),armorShred:Math.max(0,t("armorShred")),dotSlow:Math.max(0,t("dotSlow")),
    burnTaken:t("burnTaken"),debuffDur:t("debuffDur"),fortify:Math.max(0,t("fortify")),   // v1.1.4: mechanics that only blessings give
    ...Object.fromEntries(["ramp","opener","crStart","lowHeal","lowGuard","lowPower","foeHigh","foeLow","foeStrong","crHit","crCrit","firstCrit","fury","leech","undying","nthHit","perSpd","crPull","dodgeFirst"].map(k=>[k,bb[k]||0])),
    nullifyOnDodge:Math.max(0,t("nullifyOnDodge")),
    defBreak:Math.max(0,t("defBreak")),dualAtk:Math.max(0,t("dualAtk")),extraTurn:Math.max(0,t("extraTurn")),reflect:Math.max(0,t("reflect")),
  };
}
function calcCP(equips,martial){let cp=0;equips.forEach(e=>e&&(cp+=e.cp*(1+e.level*0.05)));if(martial)cp+=martial.cp;return Math.round(cp)}

