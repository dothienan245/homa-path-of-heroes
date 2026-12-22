// v6.4.4.2: Wuxing cycle: Fire→Metal→Wood→Earth→Water→Fire
// ═══════════════════════════════════════════
// COMBAT ENGINE — Pure functions, no UI deps
// ═══════════════════════════════════════════
const CE={}; // CombatEngine namespace
function elemMult(p,b){
  if(!p||!b||p===b)return 1;
  const pe=ELEM_MAP[p];if(!pe)return 1;
  if(pe.counters===b)return 1.28;
  if(pe.weakTo===b)return 0.80;
  return 1;
}
function isCountered(p,b){if(!p||!b)return false;const e=ELEM_MAP[p];return e&&e.weakTo===b}

// v6.3: Element mastery system
const MAX_MASTERY=100;
const MASTERY_EXP_FOR=lv=>Math.floor(20+lv*15+lv*lv*0.8);
function getMasteryBonuses(elemId,masteryLv){
  const el=ELEM_MAP[elemId];if(!el)return{};
  // v1.0.2: every key a milestone can grant is listed here (missing keys used to be dropped silently)
  const b={atkPct:0,hpPct:0,defPct:0,critR:0,critD:0,eff:0,effRes:0,spd:0,pierce:0,dmgReduce:0,lifesteal:0,burnDmg:0,healPow:0,dotDmg:0,elemDmg:0,elemHeal:0,elemDot:0,elemCrit:0,defAtk:0,hpShield:0,
    counterChance:0,dodgeChance:0,hpRegen:0,highHpAtk:0,armorShred:0,dotSlow:0,dmgPct:0,burnTaken:0,debuffDur:0};
  (el.masteryBonus||[]).forEach(mb=>{
    if(masteryLv>=mb.lv){
      if(b[mb.stat]!==undefined)b[mb.stat]+=mb.val;
      if(mb.extra)Object.entries(mb.extra).forEach(([k,v])=>{if(b[k]!==undefined)b[k]+=v});
    }
  });
  // v6.4: Late mastery bonus (lv>50 gets 50% stronger bonuses)
  if(masteryLv>50){const boost=1+(masteryLv-50)*0.01;Object.keys(b).forEach(k=>{if(typeof b[k]==="number"&&b[k]>0)b[k]=Math.round(b[k]*boost)})}
  // v1.0.2: faction Hatred penalties (toward the element you counter) now apply
  Object.entries(getHatredPenalties(elemId,masteryLv)).forEach(([k,v])=>{b[k]=(b[k]||0)+v});
  return b;
}
// v6.4.4.2: Negative Elemental Path — picking an element weakens its counter target
// v6.6.5: Negative path does NOT affect element damage multiplier (elemMult stays 1.28/0.80)
// Negative penalties only affect flat stats (ATK%, DEF%, etc.) at milestone levels
const ELEM_COUNTER_MAP={fire:"metal",metal:"wood",wood:"earth",earth:"water",water:"fire"};
// v1.0.1: faction Hatred milestone text, keyed by the hated (countered) element. Display only for now.
const FACTION_HATRED={
        fire:{10:"ATK -3%, burn resist -10%",20:"SPD -3, CRT -3%",30:"CDM -8%, EFF -5%",40:"ATK -5%, pierce -5%",50:"All DMG -8%, SPD -5"},
        water:{10:"HP Regen -3%, heal -5%",20:"HP -3%, DEF -2%",30:"DMG reduce -4%, RES -5%",40:"HP -5%, lifesteal -3%",50:"Heal power -12%, SPD -3"},
        wood:{10:"EFF -4%, DoT DMG -5%",20:"ATK -3%, RES -3%",30:"EFF -8%, SPD -2",40:"DoT DMG -10%, CRT -3%",50:"EFF -12%, ATK -5%, debuff dur -1t"},
        metal:{10:"DEF -3%, pierce -3%",20:"DEF -5%, CRT -3%",30:"DEF→ATK -5%, RES -4%",40:"DEF -8%",50:"DEF -12%, pierce -8%, SPD -3"},
        earth:{10:"HP -3%, lifesteal -2%",20:"DEF -3%, counter -3%",30:"HP -5%, DMG reduce -3%",40:"HP -8%, lifesteal -5%",50:"HP -10%, DEF -6%, Regen -5%"}
      };
// v1.0.2: the same milestones as numbers. Keys are stats the game uses. Applied in getMasteryBonuses.
// (metal 40 "armor shred resist" was dropped: nothing in the game shreds the player's armor)
const HATRED_STATS={
  fire:{10:{atkPct:-3,burnTaken:10},20:{spd:-3,critR:-3},30:{critD:-8,eff:-5},40:{atkPct:-5,pierce:-5},50:{dmgPct:-8,spd:-5}},
  water:{10:{hpRegen:-3,healPow:-5},20:{hpPct:-3,defPct:-2},30:{dmgReduce:-4,effRes:-5},40:{hpPct:-5,lifesteal:-3},50:{healPow:-12,spd:-3}},
  wood:{10:{eff:-4,dotDmg:-5},20:{atkPct:-3,effRes:-3},30:{eff:-8,spd:-2},40:{dotDmg:-10,critR:-3},50:{eff:-12,atkPct:-5,debuffDur:-1}},
  metal:{10:{defPct:-3,pierce:-3},20:{defPct:-5,critR:-3},30:{defAtk:-5,effRes:-4},40:{defPct:-8},50:{defPct:-12,pierce:-8,spd:-3}},
  earth:{10:{hpPct:-3,lifesteal:-2},20:{defPct:-3,counterChance:-3},30:{hpPct:-5,dmgReduce:-3},40:{hpPct:-8,lifesteal:-5},50:{hpPct:-10,defPct:-6,hpRegen:-5}},
};
function getHatredPenalties(elemId,masteryLv){
  const hated=ELEM_COUNTER_MAP[elemId];const lv=Math.min(50,Math.max(0,masteryLv||0));const out={};
  Object.entries(HATRED_STATS[hated]||{}).forEach(([m,st])=>{if(lv>=+m)Object.entries(st).forEach(([k,v])=>{out[k]=(out[k]||0)+v})});
  return out;
}
const FACTION_HATRED_FALLBACK={10:"ATK -3%, DEF -2%",20:"HP -3%, SPD -2",30:"EFF -5%, RES -3%",40:"CRT -3%, ATK -4%",50:"HP -5%, DEF -4%, SPD -3"};
function getNegativeElemLevel(elemId,masteryLv){
  // Every 10 mastery levels = 10 levels of negative effect on countered element
  // Max negative level: 50 (at mastery 50+)
  return Math.min(50,Math.floor((masteryLv||0)/1)*1); // 1:1 ratio, cap 50
}
// v6.6.7: getNegativeElemBonuses removed — replaced by per-faction differentiated hatred

const BOSS_ELEMS=["fire","water","wood","metal","earth","fire","water","wood","metal","earth"];

// v6.3: Reset Pill (Element Reset Pill) — rare boss drop
function makeResetPill(){
  return{id:uid(),type:"special",subtype:"reset_pill",stackable:true,name:"Attunement Stone",icon:"\uE061",rarity:"legend",desc:"Change element path. Use outside combat.",cp:0};
}

