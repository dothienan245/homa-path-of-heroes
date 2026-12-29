// ═══════════════════════════════════════════
// v1.1.4 SEASON BOSS — one boss for the whole season. It cannot fall; what counts is the damage dealt to it before the hero does.
// Its element is Void: no element is strong or weak against it. Its five shackles hold every kind of control once per round of five turns,
// so no style can keep it still, and none is useless. Every hero meets the same boss: its strength does not follow the hero's level.
// ═══════════════════════════════════════════
const SEASON={id:"s1",boss:"boss_season",name:"Primal Hollow",start:1797958800000,end:1800032400000,   // midnight after 15 January 2027 in Vietnam
  hp:1e12,atk:600,def:500,spd:130,grow:1.12,pastTurns:80,maxActs:400,from:20};
// the skills, always in the same order
const SEASON_SKILLS=[
  {name:"Shattering Hoof",cd:0,mult:1,aoe:false},
  {name:"Night Mane",cd:0,mult:.8,aoe:false,eff:"spd_down",effC:60},
  {name:"Open Ring",cd:0,mult:0,open:true,aoe:false},
  {name:"All Returns to Nothing",cd:0,mult:1.5,pierce:true,aoe:false}];
const SEASON_ORDER=[0,1,0,2,3];
const SHACKLED=["stun","spd_down","atk_down","cr_delay","def_break"];
