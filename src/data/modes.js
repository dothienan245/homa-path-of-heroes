// v1.1.6e — the modes of play and their pictures
const MODES={
  pvp:{id:"pvp",name:"Duel",icon:"⚔",color:"#c08040",desc:"A duel with a hero from the Hero Board",goldMult:0,expMult:0},
  normal:{id:"normal",name:"Story",icon:"\uE051",color:"#88aaff",desc:"10 stages. Balanced rewards.",goldMult:1.2,expMult:1.2},
  endless:{id:"endless",name:"Endless",icon:"\uE052",color:"#ffaa44",desc:"Infinite scaling. A milestone boss every 10 stages.",goldMult:1.8,expMult:1.6,showBest:true},
  hunt_atk:{id:"hunt_atk",name:"Dragon's Lair",icon:"\uE053",color:"#ff6633",desc:"Hunt one ATK/Crit set of your choice",goldMult:1.4,expMult:1.0,isHunt:true,huntIdx:0},
  hunt_def:{id:"hunt_def",name:"Jade Palace",icon:"\uE054",color:"#44bbaa",desc:"Hunt one DEF/HP set of your choice",goldMult:1.4,expMult:1.0,isHunt:true,huntIdx:1},
  hunt_mix:{id:"hunt_mix",name:"Shadow Abyss",icon:"\uE056",color:"#8855cc",desc:"Hunt one Mixed/Utility set of your choice",goldMult:1.5,expMult:1.0,isHunt:true,huntIdx:3},
  hunt_spd:{id:"hunt_spd",name:"Phoenix Spire",icon:"\uE055",color:"#ffaa33",desc:"Hunt one SPD/Hybrid set of your choice",goldMult:1.4,expMult:1.0,isHunt:true,huntIdx:2},
};
// v6.6.5: Enhanced stage backgrounds with layered effects
const STAGE_BG=[
  "radial-gradient(ellipse at 30% 70%,rgba(60,120,50,.12),transparent 50%)",
  "radial-gradient(ellipse at 20% 80%,rgba(50,90,160,.12),transparent 50%)",
  "radial-gradient(ellipse at 50% 50%,rgba(160,90,40,.1),transparent 55%)",
  "radial-gradient(ellipse at 35% 45%,rgba(90,50,140,.12),transparent 50%)",
  "radial-gradient(ellipse at 40% 60%,rgba(140,45,45,.1),transparent 50%)",
  "radial-gradient(ellipse at 25% 75%,rgba(35,110,150,.12),transparent 50%)",
  "radial-gradient(ellipse at 50% 30%,rgba(180,160,55,.08),transparent 50%)",
  "radial-gradient(ellipse at 70% 40%,rgba(110,35,110,.1),transparent 50%)",
  "radial-gradient(ellipse at 30% 50%,rgba(55,55,110,.12),transparent 50%)",
  "radial-gradient(ellipse at 50% 50%,rgba(200,165,55,.08),transparent 40%)",
];
