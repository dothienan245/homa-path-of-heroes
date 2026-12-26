// v1.1.6e — gear sets. The texts are written from these numbers (bonusText in engine/gear-data.js)
const EQUIP_SETS=[
  {id:"dragon",name:"Dragon",color:"#ff6633",icon:"\uE02C",tags:["tag-atk"],
    b2:{atkPct:15},b4:{atkPct:36,pierce:10,defBreak:1},b6:{atkPct:70,critR:12,pierce:18,defBreak:2}},
  // v6.6.5: Guardian = merged Turtle + Vitality
  {id:"guardian",name:"Guardian",color:"#44bbaa",icon:"\uE02D",tags:["tag-hp","tag-def"],
    b2:{hpPct:14,hpRegen:1},b4:{hpPct:24,defPct:10,hpRegen:2},b6:{hpPct:34,defPct:16,dmgReduce:6,hpRegen:3}},
  {id:"phoenix",name:"Phoenix",color:"#ffaa33",icon:"\uE02E",tags:["tag-spd"],
    b2:{spd:12},b4:{spd:26,atkPct:14},b6:{spd:42,atkPct:36,extraTurn:15}},
  {id:"immortal",name:"Indomitable",color:"#cc88ff",icon:"\uE02F",tags:["tag-hp","tag-atk"],
    b2:{hpPct:10,atkPct:10},b4:{hpPct:18,atkPct:18,spd:6},b6:{hpPct:26,atkPct:26,defPct:26,spd:10,lifesteal:5,dualAtk:15}},
  {id:"shadow",name:"Shadow",color:"#8866cc",icon:"\uE030",tags:["tag-crt"],
    b2:{critR:8,critD:10},b4:{critR:14,critD:42},b6:{critR:22,critD:110,atkPct:42}},
  {id:"jade",name:"Jade",color:"#66ccaa",icon:"\uE031",tags:["tag-def","tag-hp"],
    b2:{defPct:15},b4:{defPct:24,hpPct:15,effRes:12},b6:{defPct:36,hpPct:24,reflect:20,effRes:18,dmgReduce:6}},
  // v6.4.4.2: Berserker rebalanced — reduced HP penalty, added lifesteal
  {id:"berserker",name:"Berserker",color:"#ff2233",icon:"\uE032",tags:["tag-atk","tag-hp"],
    b2:{atkPct:18,hpPct:-5},b4:{atkPct:34,hpPct:-8,critD:15,lifesteal:8},b6:{atkPct:52,hpPct:-12,critD:30,lifesteal:16}},
  {id:"gambler",name:"Gambler",color:"#ffdd00",icon:"\uE033",tags:["tag-crt","tag-eff"],
    b2:{critR:10,eff:8},b4:{critR:16,defPct:-8,critD:25},b6:{critR:24,defPct:-10,critD:72,atkPct:32,extraTurn:20}},
  {id:"sage",name:"Sage",color:"#88ddff",icon:"\uE034",tags:["tag-eff"],
    b2:{eff:15,effRes:10},b4:{eff:24,effRes:16,spd:14},b6:{eff:36,effRes:28,spd:32,atkPct:34,fortify:1}},
  // v6.4.4.2: Phantom rebalanced — reduced HP penalty, added pierce
  {id:"phantom",name:"Phantom",color:"#aa55ee",icon:"\uE035",tags:["tag-spd","tag-crt"],
    b2:{spd:10,critR:8},b4:{spd:18,critR:12,pierce:8},b6:{spd:34,critR:18,critD:55,pierce:14,atkPct:10}},
  // v6.4.4.2: New Shield set — grants shield based on HP
  {id:"aegis",name:"Aegis",color:"#4488ff",icon:"\uE036",tags:["tag-def","tag-hp"],
    b2:{hpPct:15,shieldPct:8},b4:{hpPct:25,defPct:12,shieldPct:16},b6:{hpPct:36,defPct:22,shieldPct:34,dmgReduce:8}},
  // v6.6.5: Vitality merged into Guardian
  {id:"warlord",name:"Warlord",color:"#dd8833",icon:"\uE037",tags:["tag-atk","tag-def"],
    b3:{atkPct:15,defPct:12,counterChance:12},b6:{atkPct:32,defPct:24,counterChance:28,dodgeChance:6}},
  {id:"mirage",name:"Mirage",color:"#bb66ff",icon:"\uE038",tags:["tag-spd","tag-eff"],
    b2:{dodgeChance:8,spd:10},b4:null,b6:{dodgeChance:20,spd:26,atkPct:15,nullifyOnDodge:1}},
];
// v1.1.4: every bonus is described from its numbers (gear sets and faction milestones), so a text can never say something else than the game does
const REFLECT_DEF=25;   // Reflect from gear also returns 25 × DEF × its rate, so it keeps up with the monsters' HP
