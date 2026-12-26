// v1.1.6e — the Hunts: sets, bosses, difficulties, drops, seals
// v6.4.4.2: HUNT MODE — 3 Equipment Group Farms
const HUNT_GROUPS=[
  {id:"hunt_atk",name:"Dragon's Lair",icon:"\uE053",color:"#ff6633",desc:"ATK & Crit sets",
    sets:["dragon","shadow","berserker","gambler"],
    bosses:[
      {id:"hb_drake",name:"Elder Drake",color:"#ff4422",hpM:1.8,atkM:1.5,spdM:0.85,specials:["dual_atk","shield"],
        skills:[{name:"Dragon Claw",cd:0,mult:1.2,aoe:false},{name:"Fire Breath",cd:4,mult:0.9,aoe:true,eff:"burn",effC:40},{name:"Rage",cd:6,mult:0,aoe:false,buff:"atk_up"}]},
      {id:"hb_wyvern",name:"Storm Wyvern",color:"#6688ff",hpM:1.4,atkM:1.3,spdM:1.2,specials:["aoe_resist"],
        skills:[{name:"Lightning Dive",cd:0,mult:1.1,aoe:false},{name:"Tempest",cd:3,mult:0.8,aoe:true,eff:"cr_delay",effC:30},{name:"Sky Strike",cd:6,mult:1.8,aoe:false}]}
    ]},
  {id:"hunt_def",name:"Jade Palace",icon:"\uE054",color:"#44bbaa",desc:"DEF & HP sets",
    sets:["guardian","jade","aegis","sage"],
    bosses:[
      {id:"hb_guardian",name:"Jade Guardian",color:"#44cc88",hpM:2.2,atkM:0.9,spdM:0.7,specials:["shield","revive"],
        skills:[{name:"Jade Slam",cd:0,mult:1.0,aoe:false},{name:"Shield Wall",cd:3,mult:0,aoe:false,buff:"def_up"},{name:"Purify",cd:5,mult:0.6,aoe:true,heal:20}]},
      {id:"hb_tortoise",name:"Ancient Tortoise",color:"#888844",hpM:2.8,atkM:0.7,spdM:0.5,specials:["reflect","aoe_resist"],
        skills:[{name:"Shell Bash",cd:0,mult:0.9,aoe:false},{name:"Ironhide",cd:4,mult:0,aoe:false,buff:"def_up"},{name:"Earthquake",cd:7,mult:0.7,aoe:true,eff:"stun",effC:20}]}
    ]},
  {id:"hunt_spd",name:"Phoenix Spire",icon:"\uE055",color:"#ffaa33",desc:"SPD & Hybrid sets",
    sets:["phoenix","immortal","phantom"],
    bosses:[
      {id:"hb_phoenix",name:"Blazing Phoenix",color:"#ff8833",hpM:1.5,atkM:1.2,spdM:1.4,specials:["revive","dual_atk"],
        skills:[{name:"Flame Peck",cd:0,mult:1.0,aoe:false,eff:"burn",effC:25},{name:"Rebirth",cd:6,mult:0,aoe:false,heal:30},{name:"Inferno",cd:5,mult:0.9,aoe:true,eff:"burn",effC:50}]},
      {id:"hb_wind",name:"Wind Sovereign",color:"#88ccaa",hpM:1.2,atkM:1.1,spdM:1.6,specials:["aoe_resist"],
        skills:[{name:"Gale Slash",cd:0,mult:1.1,aoe:false},{name:"Tailwind",cd:3,mult:0,aoe:false,buff:"cr_push"},{name:"Cyclone",cd:5,mult:0.8,aoe:true,eff:"spd_down",effC:40}]}
    ]},
  // v6.6.5: Shadow Abyss hunt group (was missing — huntIdx:3)
  {id:"hunt_mix",name:"Shadow Abyss",icon:"\uE056",color:"#8855cc",desc:"Mixed & Utility sets",
    sets:["warlord","mirage","guardian","gambler","sage"],
    bosses:[
      {id:"hb_shadow",name:"Shadow Overlord",color:"#6633aa",hpM:1.6,atkM:1.3,spdM:1.2,specials:["dual_atk","aoe_resist"],
        skills:[{name:"Shadow Slash",cd:0,mult:1.1,aoe:false,eff:"cr_delay",effC:20},{name:"Dark Veil",cd:4,mult:0,aoe:false,buff:"def_up"},{name:"Void Eruption",cd:6,mult:1.0,aoe:true,eff:"stun",effC:25}]},
      {id:"hb_wraith",name:"Ancient Wraith",color:"#884488",hpM:1.3,atkM:1.4,spdM:1.3,specials:["revive"],
        skills:[{name:"Soul Drain",cd:0,mult:1.0,aoe:false,drain:true},{name:"Wail",cd:3,mult:0.7,aoe:true,eff:"spd_down",effC:35},{name:"Death Grip",cd:6,mult:1.6,aoe:false,eff:"stun",effC:30}]}
    ]}
];
// v6.6.5: Hunt difficulty scaled to match Endless levels (Easy=10, Medium=20, Hard=30, Insane=40)
const HUNT_DIFF=[
  {id:"easy",name:"Easy",color:"#44cc88",eqStage:10,dropBoost:0,desc:"≈ Endless Lv.10"},
  {id:"medium",name:"Medium",color:"#ffcc44",eqStage:20,dropBoost:3,desc:"≈ Endless Lv.20"},
  {id:"hard",name:"Hard",color:"#ff8844",eqStage:30,dropBoost:6,desc:"≈ Endless Lv.30"},
  {id:"insane",name:"Insane",color:"#ff4444",eqStage:40,dropBoost:12,desc:"≈ Endless Lv.40"}
];
// v1.0.7 (D8): gear rarity of Hunt drops by difficulty — Legendary and Mythic only from Hard
//   order: common, uncommon, rare, epic, legend, mythic
const HUNT_RARITY=[[0,25,45,30,0,0],[0,10,40,50,0,0],[0,0,40,45,13,2],[0,0,20,50,25,5]];
// tuned with a 3,000-player simulation (Legendary+ in 4 different slots of one set): Hard ≈ 40 waves, Insane ≈ 25 waves with the Shop,
// Endless stage 20 ≈ 334 waves. Insane rolls Legendary+ 30% of the time (Endless 20: 22.5%).
const SHOP_PRICE={epic:6,legend:12,mythic:24};   // what a piece costs in the Shop, in Trophies
const HUNT_ESSENCE=[1,2,3,4];          // Hunt Essence per boss kill, +1 per trial seal
// v1.0.7 (D10): optional trial seals — each makes the boss harder, gives +1 Essence and +4% to raise each drop one rarity
const HUNT_SEALS=[
  {id:"fury",name:"Fury",icon:"\uE057",desc:"Boss ATK +25%"},
  {id:"bulwark",name:"Bulwark",icon:"\uE058",desc:"Boss HP +30%"},
  {id:"haste",name:"Swiftness",icon:"⏩",desc:"Boss SPD +15%"},
  {id:"escort",name:"Escort",icon:"\uE05D",desc:"An elite guards the boss"}];
const SEAL_K={fury:1.25,bulwark:1.3,haste:1.15,luck:4};   // boss ATK, HP, SPD; luck: % per seal that a piece is one rarity higher
const HUNT_PIECES=[[1,2],[2,3]],HUNT_STONES=[1.5,.8];      // pieces per boss below Hard and from Hard on; % for an Enhance Stone and a Reforge Stone
