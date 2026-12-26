// v1.1.6e — gear: stats, lines, main stats, upgrades. What a piece does with these numbers is in engine/gear.js and engine/gear-data.js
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
// v1.1.4: rarity counts for the main stat too (a +15 Rare used to equal a +15 Mythic).
const MAIN_RAR={common:.6,uncommon:.68,rare:.76,epic:.84,legend:.92,mythic:1};
// v1.1.4: an enhanced piece has every line, the main stat included, exactly 8% higher. The rolled numbers stay as they are; the 8% is added when they are read,
// with decimals, so small lines (SPD, CRT) gain too. Costs 4 stones for Mythic, 2 for Legendary, 1 for the rest.
const ENHANCE_K=1.08,ENHANCE_COST={mythic:4,legend:2};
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
const DUST_COLOR={helmet:"#44cc88",weapon:"#ff8844",armor:"#55aaff",ring:"#cc66ff",necklace:"#ffcc33",boots:"#ffaa44"};
