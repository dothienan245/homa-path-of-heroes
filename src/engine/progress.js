const MAX_CHAR_LV=100;
const EXP_FOR=lv=>Math.floor(50+lv*42+lv*lv*1.6);
const HP_PER_LV=lv=>Math.floor(35+Math.sqrt(Math.max(1,lv))*8);
const ATK_PER_LV=lv=>Math.floor(4+Math.sqrt(Math.max(1,lv))*.7);
const DEF_PER_LV=lv=>Math.floor(1.2+Math.sqrt(Math.max(1,lv))*.35);
const _charBonus=[{hp:0,atk:0,def:0}];   // running totals per level, filled once
for(let i=1;i<=MAX_CHAR_LV;i++){const p=_charBonus[i-1];_charBonus.push({hp:p.hp+HP_PER_LV(i),atk:p.atk+ATK_PER_LV(i),def:p.def+DEF_PER_LV(i)})}
function charBonus(lv){return _charBonus[Math.max(0,Math.min(lv|0,MAX_CHAR_LV))]}
const REALM_RANK=lv=>Math.floor((Math.max(1,lv)-1)/10);
const REALMS=["Novice","Wayfarer","Warrior","Valiant","Stalwart","Paragon","Hero","Grandmaster","Fabled","Everlasting"];
const PILL_NAMES=["Wayfarer Crest","Warrior Crest","Valiant Crest","Stalwart Crest","Paragon Crest","Hero Crest","Grandmaster Crest","Fabled Crest","Everlasting Crest"];
const SKILLBOOK_ICONS=["\uE08E","\uE08F","\uE090"];
const PILL_ICONS=["\uE085","\uE086","\uE087","\uE088","\uE089","\uE08A","\uE08B","\uE08C","\uE08D"];

// v6.3: PATH OF HEROES (Wu Xing) — replaces old element system
const ELEMENTS=[
  {id:"fire",name:"Fire",wuxing:"Fire",color:"#e0674a",icon:"\uE04C",counters:"metal",weakTo:"water",
    desc:"Counters Metal, weak to Water. +burn DMG.",
    masteryBonus:[
      {lv:10,desc:"+5% ATK",stat:"atkPct",val:5},
      {lv:20,desc:"+8% burn DMG",stat:"burnDmg",val:8},
      {lv:30,desc:"+8% ATK, +5% counter",stat:"atkPct",val:8,extra:{counterChance:5}},
      {lv:40,desc:"+10% CRT vs countered",stat:"elemCrit",val:10},
      {lv:50,desc:"+10% ATK, +5% CDM",stat:"atkPct",val:10,extra:{critD:5}},
      {lv:60,desc:"+10% pierce, 3% Regen",stat:"pierce",val:10,extra:{hpRegen:3}},
      {lv:70,desc:"+18% burn DMG",stat:"burnDmg",val:18},
      {lv:80,desc:"+8% ATK, +8% CDM, 5% dodge",stat:"atkPct",val:8,extra:{critD:8,dodgeChance:5}},
      {lv:90,desc:"+12% pierce",stat:"pierce",val:12},
      {lv:100,desc:"Blaze Commander: +25% all fire DMG",stat:"elemDmg",val:25},
    ]},
  {id:"water",name:"Water",wuxing:"Water",color:"#4f8fe0",icon:"\uE04D",counters:"fire",weakTo:"earth",
    desc:"Counters Fire, weak to Earth. +heal.",
    masteryBonus:[
      {lv:10,desc:"+5% HP",stat:"hpPct",val:5},
      {lv:20,desc:"+8% heal power",stat:"healPow",val:8},
      {lv:30,desc:"+10% HP",stat:"hpPct",val:10},
      {lv:40,desc:"+8% DMG reduce",stat:"dmgReduce",val:8},
      {lv:50,desc:"+12% HP, +5% DEF, 3% Regen",stat:"hpPct",val:12,extra:{defPct:5,hpRegen:3}},
      {lv:60,desc:"+10% ATK when HP>80%",stat:"highHpAtk",val:10},
      {lv:70,desc:"+10 SPD, +5% dodge",stat:"spd",val:10,extra:{dodgeChance:5}},
      {lv:80,desc:"+10% HP, +10% DEF",stat:"hpPct",val:10,extra:{defPct:10}},
      {lv:90,desc:"+12% DMG reduce",stat:"dmgReduce",val:12},
      {lv:100,desc:"Fleet Admiral: +25% all water heal",stat:"elemHeal",val:25},
    ]},
  {id:"wood",name:"Wood",wuxing:"Wood",color:"#5fb35a",icon:"\uE04E",counters:"earth",weakTo:"metal",
    desc:"Counters Earth, weak to Metal. +DoT & debuffs.",
    masteryBonus:[
      {lv:10,desc:"+8% EFF",stat:"eff",val:8},
      {lv:20,desc:"+10% DoT DMG",stat:"dotDmg",val:10},
      {lv:30,desc:"+12% EFF, +5% ATK",stat:"eff",val:12,extra:{atkPct:5}},
      {lv:40,desc:"+10% RES",stat:"effRes",val:10},
      {lv:50,desc:"+15% EFF, +8% ATK",stat:"eff",val:15,extra:{atkPct:8}},
      {lv:60,desc:"+16% DoT DMG",stat:"dotDmg",val:16},
      {lv:70,desc:"+10% RES, +5 SPD, DoTs slow 5%",stat:"effRes",val:10,extra:{spd:5,dotSlow:5}},
      {lv:80,desc:"+12% EFF, +12% ATK",stat:"eff",val:12,extra:{atkPct:12}},
      {lv:90,desc:"+20% DoT DMG",stat:"dotDmg",val:20},
      {lv:100,desc:"High Warden: +30% all DoT DMG, +15% EFF",stat:"elemDot",val:30,extra:{eff:15}},
    ]},
  {id:"metal",name:"Metal",wuxing:"Metal",color:"#c9cdd3",icon:"\uE04F",counters:"wood",weakTo:"fire",
    desc:"Counters Wood, weak to Fire. +DEF penetration & DEF→ATK.",
    masteryBonus:[
      {lv:10,desc:"+8% DEF",stat:"defPct",val:8},
      {lv:20,desc:"+8% pierce",stat:"pierce",val:8},
      {lv:30,desc:"+12% DEF, +5% ATK",stat:"defPct",val:12,extra:{atkPct:5}},
      {lv:40,desc:"+10% CRT",stat:"critR",val:10},
      {lv:50,desc:"+15% DEF, +10% ATK",stat:"defPct",val:15,extra:{atkPct:10}},
      {lv:60,desc:"+14% pierce",stat:"pierce",val:14},
      {lv:70,desc:"+12% CDM, shred 3%DEF/hit (5x)",stat:"critD",val:12,extra:{armorShred:3}},
      {lv:80,desc:"+12% DEF, +12% CRT",stat:"defPct",val:12,extra:{critR:12}},
      {lv:90,desc:"+18% pierce",stat:"pierce",val:18},
      {lv:100,desc:"Forgemaster: +30% DEF scaling ATK",stat:"defAtk",val:30},
    ]},
  {id:"earth",name:"Earth",wuxing:"Earth",color:"#c99a4e",icon:"\uE050",counters:"water",weakTo:"wood",
    desc:"Counters Water, weak to Wood. +HP and sustain.",
    masteryBonus:[
      {lv:10,desc:"+5% HP",stat:"hpPct",val:5},
      {lv:20,desc:"+5% DEF",stat:"defPct",val:5},
      {lv:30,desc:"+10% HP",stat:"hpPct",val:10},
      {lv:40,desc:"+5% lifesteal",stat:"lifesteal",val:5},
      {lv:50,desc:"+12% HP, +8% DEF, 5% counter",stat:"hpPct",val:12,extra:{defPct:8,counterChance:5}},
      {lv:60,desc:"+8% DEF→ATK conversion",stat:"defAtk",val:8},
      {lv:70,desc:"+8% lifesteal, 3% Regen",stat:"lifesteal",val:8,extra:{hpRegen:3}},
      {lv:80,desc:"+10% HP, +10% DEF",stat:"hpPct",val:10,extra:{defPct:10}},
      {lv:90,desc:"+12% DMG reduce",stat:"dmgReduce",val:12},
      {lv:100,desc:"Mountain Chief: +25% max HP shield",stat:"hpShield",val:25},
    ]},
];
const ELEM_MAP=Object.fromEntries(ELEMENTS.map(e=>[e.id,e]));

// v6.6.5: Cosmetic names for element path milestones
const ELEM_TITLES={
  fire:["Ember Novice","Flamekeeper","Pyre Knight","Blaze Commander","Sacred Flame"],
  water:["River Scout","Tide Runner","Wave Captain","Fleet Admiral","Riverbond Elder"],
  wood:["Sapling Scout","Trailwarden","Grove Ranger","High Warden","Heart of the Wood"],
  metal:["Apprentice Smith","Journeyman","Bladesmith","Forgemaster","Silver Hand"],
  earth:["Quarry Hand","Wallguard","Shieldbearer","Mountain Chief","Stone King"],
};
function getElemTitle(elemId,mlv){
  const titles=ELEM_TITLES[elemId];if(!titles)return"";
  if(mlv>=100)return titles[4];if(mlv>=70)return titles[3];if(mlv>=40)return titles[2];if(mlv>=20)return titles[1];if(mlv>=10)return titles[0];return"";
}

const ELEM_ICON={fire:"🔥",water:"🌊",wood:"🌿",metal:"⚔",earth:"🏔"};

