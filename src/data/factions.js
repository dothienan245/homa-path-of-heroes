// v1.1.6e — the five factions: what counters what, and what each milestone of proficiency gives
// v6.3: PATH OF HEROES (Wu Xing) — replaces old element system
const ELEMENTS=[
  {id:"fire",name:"Fire",wuxing:"Fire",color:"#e0674a",icon:"\uE04C",counters:"metal",weakTo:"water",
    desc:"Counters Metal, weak to Water. +burn DMG.",
    masteryBonus:[
      {lv:10,b:{atkPct:6}},{lv:20,b:{burnDmg:12,atkPct:4}},{lv:30,b:{atkPct:10}},{lv:40,b:{elemCrit:10,critD:8}},{lv:50,b:{atkPct:12,critD:10}},{lv:60,b:{pierce:10,hpRegen:1}},{lv:70,b:{burnDmg:25,atkPct:6}},{lv:80,b:{atkPct:10,critD:12,dodgeChance:3}},{lv:90,b:{pierce:10}},{lv:100,b:{elemDmg:25}},
    ]},
  {id:"water",name:"Water",wuxing:"Water",color:"#4f8fe0",icon:"\uE04D",counters:"fire",weakTo:"earth",
    desc:"Counters Fire, weak to Earth. +heal.",
    masteryBonus:[
      {lv:10,b:{hpPct:5}},{lv:20,b:{healPow:8}},{lv:30,b:{hpPct:8}},{lv:40,b:{dmgReduce:3}},{lv:50,b:{hpPct:8,defPct:5}},{lv:60,b:{highHpAtk:8}},{lv:70,b:{spd:6,dodgeChance:2}},{lv:80,b:{hpPct:6,defPct:6}},{lv:90,b:{dmgReduce:3}},{lv:100,b:{elemHeal:25}},
    ]},
  {id:"wood",name:"Wood",wuxing:"Wood",color:"#5fb35a",icon:"\uE04E",counters:"earth",weakTo:"metal",
    desc:"Counters Earth, weak to Metal. +DoT & debuffs.",
    masteryBonus:[
      {lv:10,b:{eff:8,atkPct:4}},{lv:20,b:{dotDmg:15}},{lv:30,b:{eff:12,atkPct:8}},{lv:40,b:{effRes:10,hpPct:8}},{lv:50,b:{eff:15,atkPct:12}},{lv:60,b:{dotDmg:25,atkPct:6}},{lv:70,b:{effRes:10,spd:8,dotSlow:5}},{lv:80,b:{eff:12,atkPct:14}},{lv:90,b:{dotDmg:30,hpPct:8}},{lv:100,b:{elemDot:40,elemDmg:15}},
    ]},
  {id:"metal",name:"Metal",wuxing:"Metal",color:"#c9cdd3",icon:"\uE04F",counters:"wood",weakTo:"fire",
    desc:"Counters Wood, weak to Fire. +DEF penetration & DEF→ATK.",
    masteryBonus:[
      {lv:10,b:{defPct:8}},{lv:20,b:{pierce:8}},{lv:30,b:{defPct:10,atkPct:6}},{lv:40,b:{critD:14}},{lv:50,b:{defPct:12,atkPct:12}},{lv:60,b:{pierce:12}},{lv:70,b:{critD:16,armorShred:3}},{lv:80,b:{defPct:12,atkPct:12}},{lv:90,b:{pierce:14}},{lv:100,b:{defAtk:30,elemDmg:8}},
    ]},
  {id:"earth",name:"Earth",wuxing:"Earth",color:"#c99a4e",icon:"\uE050",counters:"water",weakTo:"wood",
    desc:"Counters Water, weak to Wood. +HP and sustain.",
    masteryBonus:[
      {lv:10,b:{hpPct:5}},{lv:20,b:{defPct:6}},{lv:30,b:{hpPct:7}},{lv:40,b:{lifesteal:2}},{lv:50,b:{hpPct:7,defPct:7}},{lv:60,b:{defAtk:6}},{lv:70,b:{counterChance:5}},{lv:80,b:{hpPct:6,defPct:6}},{lv:90,b:{dmgReduce:3}},{lv:100,b:{hpShield:5}},
    ]},
];
// v6.6.5: Cosmetic names for element path milestones
const ELEM_TITLES={
  fire:["Ember Novice","Flamekeeper","Pyre Knight","Blaze Commander","Sacred Flame"],
  water:["River Scout","Tide Runner","Wave Captain","Fleet Admiral","Riverbond Elder"],
  wood:["Sapling Scout","Trailwarden","Grove Ranger","High Warden","Heart of the Wood"],
  metal:["Apprentice Smith","Journeyman","Bladesmith","Forgemaster","Silver Hand"],
  earth:["Quarry Hand","Wallguard","Shieldbearer","Mountain Chief","Stone King"],
};
const ELEM_ICON={fire:"🔥",water:"🌊",wood:"🌿",metal:"⚔",earth:"🏔"};
const ELEM_UP=1.12,ELEM_DOWN=0.92;   // v1.1.4: smaller (it was 1.28 and 0.80 with 20% less crit chance), so the faction helps but does not decide a battle
const ELEM_COUNTER_MAP={fire:"metal",metal:"wood",wood:"earth",earth:"water",water:"fire"};
const BOSS_ELEMS=["fire","water","wood","metal","earth","fire","water","wood","metal","earth"];
