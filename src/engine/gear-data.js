// v6.6.5: hpRegen removed from equipment stats (only from sets/arts/mastery)
const ALL_STATS=["hpFlat","hpPct","atkFlat","atkPct","defFlat","defPct","critR","critD","spd","eff","effRes"];
const STAT_LABEL={hpFlat:"HP+",hpPct:"HP%",atkFlat:"ATK+",atkPct:"ATK%",defFlat:"DEF+",defPct:"DEF%",critR:"CRT%",critD:"CDM%",spd:"SPD+",eff:"EFF%",effRes:"RES%",cp:"CP"};
const STAT_TAG={hpFlat:"tag-hp",hpPct:"tag-hp",atkFlat:"tag-atk",atkPct:"tag-atk",defFlat:"tag-def",defPct:"tag-def",critR:"tag-crt",critD:"tag-crt",spd:"tag-spd",eff:"tag-eff",effRes:"tag-eff"};

// v6.6.5: Updated rarity config per design doc
const RARITY_CONFIG={
  common:{maxLv:3,subCount:1,milestones:[3]},
  uncommon:{maxLv:6,subCount:2,milestones:[3,6]},
  rare:{maxLv:9,subCount:3,milestones:[3,6,9]},
  epic:{maxLv:15,subCount:3,hiddenAt:12,milestones:[3,6,9,12,15]},
  legend:{maxLv:15,subCount:4,milestones:[3,6,9,12,15]},
  mythic:{maxLv:15,subCount:4,milestones:[3,6,9,12,15]},
};
// v6.3: Reduced dust cost at high levels (>+10)
const DUST_COST=[0,2,3,5,7,10,13,17,22,26,30,34,38,42,48,55];
const EQUIP_SLOTS=[
  {id:"helmet",name:"Helmet",icon:"\uE026"},{id:"weapon",name:"Sword",icon:"\uE027"},{id:"armor",name:"Armor",icon:"\uE028"},
  {id:"ring",name:"Ring",icon:"\uE029"},{id:"necklace",name:"Amulet",icon:"\uE02A"},{id:"boots",name:"Boots",icon:"\uE02B"},
];
const SLOT_ICON=Object.fromEntries(EQUIP_SLOTS.map(s=>[s.id,s.icon]));
// v6.6.5: Mainstat types per equipment slot (Table 2)
const SLOT_MAIN={
  weapon:["atkFlat"],
  helmet:["hpFlat"],
  armor:["defFlat"],
  boots:["hpPct","defPct","atkPct","spd"],
  necklace:["hpPct","defPct","atkPct","critR","critD","effRes","eff"],
  ring:["hpPct","defPct","atkPct","critR","critD","effRes","eff"],
};
// v6.6.5: Substats per equipment slot (Table 2) — no overlap with mainstat
const SLOT_SUBS={
  weapon:["hpFlat","hpPct","atkPct","spd","critR","critD","effRes","eff"],
  helmet:["hpPct","atkFlat","atkPct","defFlat","defPct","critR","critD","effRes","eff"],
  armor:["hpFlat","hpPct","defPct","spd","critR","critD","effRes","eff"],
  boots:["hpFlat","hpPct","defFlat","defPct","atkFlat","atkPct","spd","critR","critD","effRes","eff"],
  necklace:["hpFlat","hpPct","defFlat","defPct","atkFlat","atkPct","spd","critR","critD","effRes","eff"],
  ring:["hpFlat","hpPct","defFlat","defPct","atkFlat","atkPct","spd","critR","critD","effRes","eff"],
};
// v6.3: % substats scaled up to match flat stat value
// v6.6.5: Flat increase range per level (Table 3) — same for mainstat and substats
// Rarity only affects level 0 base roll. Levels 1-15 use universal increase ranges.
// v6.6.5: Fixed mainstat scaling table
const MAINSTAT_TABLE={
  hpPct:[8,10,12,14,16,19,21,23,25,27,29,31,34,36,38,40],
  defPct:[8,10,12,14,16,19,21,23,25,27,29,31,34,36,38,40],
  atkPct:[8,10,12,14,16,19,21,23,25,27,29,31,34,36,38,40],
  eff:[8,10,12,14,16,19,21,23,25,27,29,31,34,36,38,40],
  effRes:[8,10,12,14,16,19,21,23,25,27,29,31,34,36,38,40],
  spd:[8,10,12,14,16,19,21,23,25,27,29,31,34,36,38,40],
  critD:[13,16,20,23,27,30,34,37,40,44,47,51,54,58,61,65],
  critR:[11,14,17,20,23,26,29,31,34,37,40,43,46,49,52,55],
  atkFlat:[100,127,153,180,207,233,260,287,313,340,367,393,420,447,473,500],
  hpFlat:[540,684,828,972,1116,1260,1404,1548,1692,1836,1980,2124,2268,2412,2556,2700],
  defFlat:[60,76,92,108,124,140,156,172,188,204,220,236,252,268,284,300],
};
// v1.0.2: single source for an item's main stat. Enhanced (+15) gear gets +8% main stat, as the Enhance stone promises.
function mainStatValue(e){
  if(!e)return 0;
  const base=MAINSTAT_TABLE[e.mainStat]?MAINSTAT_TABLE[e.mainStat][Math.min(e.level||0,15)]:e.mainVal;
  return e.enhanced?Math.floor(base*1.08):base;
}
const STAT_INCREASE={hpFlat:[160,229],hpPct:[5,9],atkFlat:[34,53],atkPct:[5,9],defFlat:[28,40],defPct:[5,9],critR:[3,6],critD:[4,8],spd:[1,5],eff:[5,9],effRes:[5,9]};
// Level 0 base ranges per rarity (initial roll when equipment is generated)
const BASE_MAIN={
  common:{hpFlat:[160,229],hpPct:[5,9],atkFlat:[34,53],atkPct:[5,9],defFlat:[28,40],defPct:[5,9],critR:[3,6],critD:[4,8],spd:[1,5],eff:[5,9],effRes:[5,9]},
  uncommon:{hpFlat:[200,290],hpPct:[6,11],atkFlat:[42,66],atkPct:[6,11],defFlat:[35,50],defPct:[6,11],critR:[4,7],critD:[5,10],spd:[2,6],eff:[6,11],effRes:[6,11]},
  rare:{hpFlat:[260,370],hpPct:[8,14],atkFlat:[54,85],atkPct:[8,14],defFlat:[44,64],defPct:[8,14],critR:[5,9],critD:[7,13],spd:[3,8],eff:[8,14],effRes:[8,14]},
  epic:{hpFlat:[340,480],hpPct:[10,18],atkFlat:[70,110],atkPct:[10,18],defFlat:[56,82],defPct:[10,18],critR:[6,11],critD:[9,16],spd:[4,10],eff:[10,18],effRes:[10,18]},
  legend:{hpFlat:[440,620],hpPct:[13,23],atkFlat:[90,142],atkPct:[13,23],defFlat:[72,106],defPct:[13,23],critR:[8,14],critD:[12,20],spd:[5,12],eff:[13,23],effRes:[13,23]},
  mythic:{hpFlat:[560,800],hpPct:[16,28],atkFlat:[114,180],atkPct:[16,28],defFlat:[92,136],defPct:[16,28],critR:[10,17],critD:[15,25],spd:[6,15],eff:[16,28],effRes:[16,28]},
};
const BASE_SUB={
  common:{hpFlat:[80,115],hpPct:[3,5],atkFlat:[17,27],atkPct:[3,5],defFlat:[14,20],defPct:[3,5],critR:[2,3],critD:[2,4],spd:[1,3],eff:[3,5],effRes:[3,5]},
  uncommon:{hpFlat:[96,138],hpPct:[3,6],atkFlat:[20,32],atkPct:[3,6],defFlat:[17,24],defPct:[3,6],critR:[2,4],critD:[3,5],spd:[1,3],eff:[3,6],effRes:[3,6]},
  rare:{hpFlat:[112,161],hpPct:[4,7],atkFlat:[24,37],atkPct:[4,7],defFlat:[20,28],defPct:[4,7],critR:[2,4],critD:[3,6],spd:[1,4],eff:[4,7],effRes:[4,7]},
  epic:{hpFlat:[128,184],hpPct:[4,8],atkFlat:[27,42],atkPct:[4,8],defFlat:[22,32],defPct:[4,8],critR:[3,5],critD:[3,7],spd:[1,4],eff:[4,8],effRes:[4,8]},
  legend:{hpFlat:[144,207],hpPct:[5,9],atkFlat:[30,47],atkPct:[5,9],defFlat:[25,36],defPct:[5,9],critR:[3,6],critD:[4,8],spd:[1,5],eff:[5,9],effRes:[5,9]},
  mythic:{hpFlat:[160,229],hpPct:[5,9],atkFlat:[34,53],atkPct:[5,9],defFlat:[28,40],defPct:[5,9],critR:[3,6],critD:[4,8],spd:[1,5],eff:[5,9],effRes:[5,9]},
};
// Legacy compat aliases
const MAIN_RANGE=BASE_MAIN;
const SUB_RANGE=BASE_SUB;
const EQUIP_SETS=[
  {id:"dragon",name:"Dragon",color:"#ff6633",icon:"\uE02C",tags:["tag-atk"],
    b2:{desc:"+15% ATK",atkPct:15},b4:{desc:"+25% ATK, 8% pierce, DEF break 1t",atkPct:25,pierce:8,defBreak:1},b6:{desc:"+40% ATK, 15% CRT, DEF break 2t",atkPct:40,critR:15,defBreak:2}},
  // v6.6.5: Guardian = merged Turtle + Vitality
  {id:"guardian",name:"Guardian",color:"#44bbaa",icon:"\uE02D",tags:["tag-hp","tag-def"],
    b2:{desc:"+15% HP, +3% Regen",hpPct:15,hpRegen:3},b4:{desc:"+28% HP, +12% DEF, 5% lifesteal, +5% Regen",hpPct:28,defPct:12,lifesteal:5,hpRegen:5},b6:{desc:"+40% HP, +18% DEF, 10% DMG reduce, 8% lifesteal, +8% Regen",hpPct:40,defPct:18,dmgReduce:10,lifesteal:8,hpRegen:8}},
  {id:"phoenix",name:"Phoenix",color:"#ffaa33",icon:"\uE02E",tags:["tag-spd"],
    b2:{desc:"+12 SPD",spd:12},b4:{desc:"+24 SPD, 8% ATK",spd:24,atkPct:8},b6:{desc:"+36 SPD, 8% extra turn",spd:36,atkPct:15,extraTurn:8}},
  {id:"immortal",name:"Indomitable",color:"#cc88ff",icon:"\uE02F",tags:["tag-hp","tag-atk"],
    b2:{desc:"+10% HP+ATK",hpPct:10,atkPct:10},b4:{desc:"+18% HP+ATK, 8 SPD",hpPct:18,atkPct:18,spd:8},b6:{desc:"+28% all, 8% lifesteal, 15% dual atk",hpPct:28,atkPct:28,spd:12,defFlat:8,lifesteal:8,dualAtk:15}},
  {id:"shadow",name:"Shadow",color:"#8866cc",icon:"\uE030",tags:["tag-crt"],
    b2:{desc:"+8% CRT",critR:8},b4:{desc:"+14% CRT, 20% CDM",critR:14,critD:20},b6:{desc:"+20% CRT, 40% CDM",critR:20,critD:40,atkPct:10}},
  {id:"jade",name:"Jade",color:"#66ccaa",icon:"\uE031",tags:["tag-def","tag-hp"],
    b2:{desc:"+15% DEF",defPct:15},b4:{desc:"+22% DEF, 15% HP, +12% RES",defPct:22,hpPct:15,effRes:12},b6:{desc:"+32% DEF, 22% HP, 15% reflect, +18% RES",defPct:32,hpPct:22,reflect:15,effRes:18}},
  // v6.4.4.2: Berserker rebalanced — reduced HP penalty, added lifesteal
  {id:"berserker",name:"Berserker",color:"#ff2233",icon:"\uE032",tags:["tag-atk","tag-hp"],
    b2:{desc:"+18% ATK, -5% HP",atkPct:18,hpPct:-5},b4:{desc:"+32% ATK, -8% HP, +12% CDM, 10% lifesteal",atkPct:32,hpPct:-8,critD:12,lifesteal:10},b6:{desc:"+45% ATK, -12% HP, +22% CDM, 16% lifesteal",atkPct:45,hpPct:-12,critD:22,lifesteal:16}},
  {id:"gambler",name:"Gambler",color:"#ffdd00",icon:"\uE033",tags:["tag-crt","tag-eff"],
    b2:{desc:"+10% CRT, +8% EFF",critR:10,eff:8},b4:{desc:"+16% CRT, -12% DEF, +15% CDM",critR:16,defPct:-12,critD:15},b6:{desc:"+22% CRT, -20% DEF, +30% CDM, 12% extra turn",critR:22,defPct:-20,critD:30,extraTurn:12}},
  {id:"sage",name:"Sage",color:"#88ddff",icon:"\uE034",tags:["tag-eff"],
    b2:{desc:"+15% EFF, +10% RES",eff:15,effRes:10},b4:{desc:"+24% EFF, +16% RES, +10 SPD",eff:24,effRes:16,spd:10},b6:{desc:"+32% EFF, +24% RES, +18 SPD, debuff immunity on your first turn of each wave",eff:32,effRes:24,spd:18,fortify:1}},
  // v6.4.4.2: Phantom rebalanced — reduced HP penalty, added pierce
  {id:"phantom",name:"Phantom",color:"#aa55ee",icon:"\uE035",tags:["tag-spd","tag-crt"],
    b2:{desc:"+10 SPD, +8% CRT",spd:10,critR:8},b4:{desc:"+18 SPD, +12% CRT, +6% pierce",spd:18,critR:12,pierce:6},b6:{desc:"+30 SPD, +18% CRT, -8% HP, +28% CDM, 10% pierce",spd:30,critR:18,hpPct:-8,critD:28,pierce:10}},
  // v6.4.4.2: New Shield set — grants shield based on HP
  {id:"aegis",name:"Aegis",color:"#4488ff",icon:"\uE036",tags:["tag-def","tag-hp"],
    b2:{desc:"+15% HP, shield 8%",hpPct:15,shieldPct:8},b4:{desc:"+25% HP, +12% DEF, shield 15%",hpPct:25,defPct:12,shieldPct:15},b6:{desc:"+35% HP, +20% DEF, shield 25%, +8% DMG reduce",hpPct:35,defPct:20,shieldPct:25,dmgReduce:8}},
  // v6.6.5: Vitality merged into Guardian
  {id:"warlord",name:"Warlord",color:"#dd8833",icon:"\uE037",tags:["tag-atk","tag-def"],
    b3:{desc:"+15% ATK, +10% DEF, 8% counter",atkPct:15,defPct:10,counterChance:8},b6:{desc:"+30% ATK, +20% DEF, 15% counter, 5% dodge",atkPct:30,defPct:20,counterChance:15,dodgeChance:5}},
  {id:"mirage",name:"Mirage",color:"#bb66ff",icon:"\uE038",tags:["tag-spd","tag-eff"],
    b2:{desc:"+8% dodge, +10 SPD",dodgeChance:8,spd:10},b4:null,b6:{desc:"+15% dodge, +20 SPD, a dodge also evades the next hit",dodgeChance:15,spd:20,nullifyOnDodge:1}},
];
const SET_MAP=Object.fromEntries(EQUIP_SETS.map(s=>[s.id,s]));

const DUST_COLOR={helmet:"#44cc88",weapon:"#ff8844",armor:"#55aaff",ring:"#cc66ff",necklace:"#ffcc33",boots:"#ffaa44"};

