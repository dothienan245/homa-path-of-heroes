
const SLOT_ICON=Object.fromEntries(EQUIP_SLOTS.map(s=>[s.id,s.icon]));
const enhanceCost=e=>ENHANCE_COST[e?.rarity]||1;
const r1=v=>Math.round(v*10)/10;
function mainStatValue(e){
  if(!e)return 0;
  const v=Math.max(1,Math.floor(MAINSTAT_TABLE[e.mainStat]?MAINSTAT_TABLE[e.mainStat][Math.min(e.level||0,15)]*(MAIN_RAR[e.rarity]||1):e.mainVal));
  return e.enhanced?v*ENHANCE_K:v;
}
const subStatValue=(e,sub)=>e&&e.enhanced?sub.val*ENHANCE_K:sub.val;
// Legacy compat aliases
const MAIN_RANGE=BASE_MAIN;
const SUB_RANGE=BASE_SUB;
const BONUS_L=[["atkPct","% ATK"],["hpPct","% HP"],["defPct","% DEF"],["spd"," SPD"],["critR","% CRT"],["critD","% CDM"],["eff","% EFF"],["effRes","% RES"],["pierce","% Pierce"],["lifesteal","% Lifesteal"],["dmgReduce","% Damage Reduction"],
  ["hpRegen","% Regen"],["shieldPct","% Shield"],["hpShield","% Shield"],["counterChance","% Counter"],["dodgeChance","% Dodge"],["dualAtk","% Dual Attack"],["extraTurn","% Extra Turn"],
  ["burnDmg","% Burn damage"],["dotDmg","% damage over time"],["elemDot","% damage over time"],["healPow","% healing"],["elemHeal","% healing"],["elemDmg","% damage"],["dmgPct","% damage"],["elemCrit","% CRT against the faction you counter"],["highHpAtk","% ATK above 80% HP"],["defAtk","% of DEF added to ATK"]];
const BONUS_T={reflect:v=>`+${v}% Reflect (plus ${r1(REFLECT_DEF*v/100)} × your DEF)`,defBreak:v=>`hits cause DEF Break for ${v} turn${v>1?"s":""}`,fortify:()=>"debuff immunity on your first turn of each wave",nullifyOnDodge:()=>"a dodge also evades the next hit",armorShred:v=>`each hit lowers DEF by ${v}%, up to 5 times`,dotSlow:v=>`damage over time also slows by ${v}%`};
function bonusText(b){const o=BONUS_L.filter(([k])=>b[k]).map(([k,l])=>`${b[k]>0?"+":"−"}${Math.abs(b[k])}${l}`);Object.entries(BONUS_T).forEach(([k,f])=>{if(b[k])o.push(f(b[k]))});return o.join(", ")}
EQUIP_SETS.forEach(s=>["b2","b3","b4","b6"].forEach(k=>{if(s[k])s[k].desc=bonusText(s[k])}));
const setSteps=st=>[2,3,4,6].filter(n=>st?.["b"+n]).map(n=>[n,st["b"+n]]);   // Warlord starts at 3 pieces; the screens used to leave that step out
const SET_MAP=Object.fromEntries(EQUIP_SETS.map(s=>[s.id,s]));


