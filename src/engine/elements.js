// v6.4.4.2: Wuxing cycle: Fire→Metal→Wood→Earth→Water→Fire
// ═══════════════════════════════════════════
// COMBAT ENGINE — Pure functions, no UI deps
// ═══════════════════════════════════════════
const CE={}; // CombatEngine namespace
const ELEM_UP=1.12,ELEM_DOWN=0.92;   // v1.1.4: smaller (it was 1.28 and 0.80 with 20% less crit chance), so the faction helps but does not decide a battle
function elemMult(p,b){
  if(!p||!b||p===b)return 1;
  const pe=ELEM_MAP[p];if(!pe)return 1;
  if(pe.counters===b)return ELEM_UP;
  if(pe.weakTo===b)return ELEM_DOWN;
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
    if(masteryLv>=mb.lv)Object.entries(mb.b).forEach(([k,v])=>{if(b[k]!==undefined)b[k]+=v});
  });
  return b;
}
const ELEM_COUNTER_MAP={fire:"metal",metal:"wood",wood:"earth",earth:"water",water:"fire"};
const BOSS_ELEMS=["fire","water","wood","metal","earth","fire","water","wood","metal","earth"];

// v6.3: Reset Pill (Element Reset Pill) — rare boss drop
function makeResetPill(){
  return{id:uid(),type:"special",subtype:"reset_pill",stackable:true,name:"Attunement Stone",icon:"\uE061",rarity:"legend",desc:"Change element path. Use outside combat.",cp:0};
}

