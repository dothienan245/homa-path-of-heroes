const MAX_FUSION=1; // v6.4.4.2: Arts can only fuse once → T2
// v6.6.5: Martial rarity affects skill power multiplier
const RARITY_MULT={common:0.85,uncommon:0.90,rare:1.0,epic:1.10,legend:1.20,mythic:1.30};
const SCALE_DESC={atk:"ATK scaling",atk_elem:"ATK+Elem",spd:"SPD scaling",def:"DEF+ATK",hp:"Max HP"};
const MARTIAL_SCHOOLS=[
  {id:"thunder",name:"Thunder Sword",color:"#66aaff",scaleStat:"atk",tags:["tag-atk","tag-cc"],
    desc:"Fast ATK damage that hits every enemy and can Stun them all.",moves:[
    {id:"t1",name:"Thunder Slash",icon:"\uE001",type:"atk",power:1.55,cd:0,aoe:false,desc:"Quick slash (ATK)",eff:null},
    {id:"t2",name:"Storm Wave",icon:"\uE002",type:"aoe_chain",power:0.72,cd:4,aoe:true,desc:"Chain AoE (ATK). 30% SPD Down. Pre-heal 5%",eff:"spd_down",effChance:30,proactiveHeal:5},
    {id:"t3",name:"Thunder Wrath",icon:"\uE003",type:"aoe_stun",power:1.1,cd:7,aoe:true,desc:"AoE + 40% Stun (ATK)",eff:"stun",effChance:40}],
    branches:{0:{5:[{n:"Surge",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Chain",d:"+15% EFF",f:m=>({...m,bonusEff:(m.bonusEff||0)+15})}],10:[{n:"Voltage",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Paralyze",d:"20% Stun on S1",f:m=>({...m,eff:"stun",effChance:20})}],15:[{n:"Judgment",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Overload",d:"AoE splash",f:m=>({...m,aoe:true,power:+(m.power*0.7).toFixed(3)})}]},
    1:{5:[{n:"Wide Arc",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Slow Pulse",d:"+20% SPD Down",f:m=>({...m,effChance:(m.effChance||30)+20})}],10:[{n:"Cascade",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"CR Delay",d:"CR -15%",f:m=>({...m,crDelay:15})}],15:[{n:"Tempest",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Storm Eye",d:"-2 CD",f:m=>({...m,cd:Math.max(1,m.cd-2)})}]},
    2:{5:[{n:"Thunder God",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Shock Wave",d:"+15% Stun",f:m=>({...m,effChance:(m.effChance||40)+15})}],10:[{n:"Wrath",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"CR Push",d:"+20% self CR",f:m=>({...m,crPush:20})}],15:[{n:"Annihilation",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Perma-stun",d:"60% Stun -2CD",f:m=>({...m,effChance:60,cd:Math.max(2,m.cd-2)})}]}}},
  {id:"flame",name:"Flame Palm",color:"#ff7733",scaleStat:"atk_elem",tags:["tag-atk","tag-dot"],
    desc:"Sets enemies on Burn with every strike and adds one heavy single hit.",moves:[
    {id:"f1",name:"Flame Strike",icon:"\uE004",type:"burn",power:1.55,cd:0,aoe:false,desc:"Ignite 3t burn (ATK+Elem). Pre-heal 3%",eff:"burn",effChance:100,proactiveHeal:3},
    {id:"f2",name:"Meteor Palm",icon:"\uE005",type:"heavy",power:2.7,cd:4,aoe:false,desc:"Heavy single hit (ATK+Elem)",eff:null},
    {id:"f3",name:"Inferno Rain",icon:"\uE006",type:"semi_aoe_burn",power:1.3,cd:7,aoe:false,semiAoe:2,desc:"Hit 2 targets (ATK+Elem). 85% Burn.",eff:"burn",effChance:85}],
    branches:{0:{5:[{n:"Scorch",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Ember",d:"Burn +1t",f:m=>({...m,burnDur:(m.burnDur||3)+1})}],10:[{n:"Blaze",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Melt",d:"-15% DEF on burn",f:m=>({...m,defShred:15})}],15:[{n:"Inferno",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Ignition",d:"Explode burns",f:m=>({...m,detonates:true})}]},
    1:{5:[{n:"Impact",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Shatter",d:"+10% CRT",f:m=>({...m,bonusCrit:(m.bonusCrit||0)+10})}],10:[{n:"Devastate",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Execute",d:"+40% vs <30% HP",f:m=>({...m,execute:40})}],15:[{n:"Obliterate",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Meteor Shower",d:"AoE -2CD",f:m=>({...m,aoe:true,cd:Math.max(2,m.cd-2),power:+(m.power*0.6).toFixed(3)})}]},
    2:{5:[{n:"Wildfire",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Spread",d:"+15% burn",f:m=>({...m,effChance:(m.effChance||85)+15})}],10:[{n:"Firestorm",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Ash",d:"DEF-20%",f:m=>({...m,defShred:20})}],15:[{n:"Apocalypse",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Purgatory",d:"-2CD +burn dur",f:m=>({...m,cd:Math.max(2,m.cd-2),burnDur:(m.burnDur||3)+2})}]}}},
  {id:"void",name:"Void Step",color:"#cc88ff",scaleStat:"spd",tags:["tag-spd","tag-crt","tag-eff"],
    desc:"SPD-based strikes that ignore DEF (Pierce) and grant Dodge.",moves:[
    {id:"v1",name:"Blink Strike",icon:"\uE007",type:"pierce",power:1.45,cd:0,aoe:false,desc:"Pierce all DEF (SPD)",eff:null},
    {id:"v2",name:"Void Clone",icon:"\uE008",type:"dodge_pierce",power:1.55,cd:4,aoe:false,desc:"Dodge next + pierce (SPD). Shield 8%HP",eff:null,proactiveShield:8},
    {id:"v3",name:"Space Rift",icon:"\uE009",type:"aoe_pierce",power:0.9,cd:7,aoe:true,desc:"AoE pierce (SPD). CR delay",eff:"cr_delay",effChance:60}],
    branches:{0:{5:[{n:"Phase",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Flicker",d:"+15% CRT",f:m=>({...m,bonusCrit:(m.bonusCrit||0)+15})}],10:[{n:"Warp",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Mirage",d:"+20% CR push",f:m=>({...m,crPush:20})}],15:[{n:"Dimension",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Shadow Kill",d:"+30% CDM",f:m=>({...m,bonusCritD:(m.bonusCritD||0)+30})}]},
    1:{5:[{n:"Blur",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Afterimage",d:"2x dodge",f:m=>({...m,doubleDodge:true})}],10:[{n:"Vanish",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Stealth",d:"+25% CDM",f:m=>({...m,bonusCritD:(m.bonusCritD||0)+25})}],15:[{n:"Phantom",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Assassinate",d:"-2CD",f:m=>({...m,cd:Math.max(1,m.cd-2)})}]},
    2:{5:[{n:"Tear",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Warp Field",d:"+CR delay",f:m=>({...m,effChance:(m.effChance||60)+20})}],10:[{n:"Rift",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Collapse",d:"25% Stun",f:m=>({...m,eff:"stun",effChance2:25})}],15:[{n:"Oblivion",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Event Horizon",d:"-3CD",f:m=>({...m,cd:Math.max(2,m.cd-3)})}]}}},
  {id:"iron",name:"Iron Body",color:"#88ccff",scaleStat:"def",tags:["tag-def","tag-hp"],
    desc:"Holds the line with DEF Up and Regen, then Stuns enemies around you.",moves:[
    {id:"i1",name:"Iron Fist",icon:"\uE00A",type:"def_atk",power:1.5,cd:0,aoe:false,desc:"DEF punch (DEF+ATK)",eff:null},
    {id:"i2",name:"Iron Skin",icon:"\uE00B",type:"buff_def",power:0,cd:4,aoe:false,desc:"DEF Up 3t + Regen 4%HP/t",eff:"def_up",effChance:100,hpRegen:4},
    {id:"i3",name:"Quake Fist",icon:"\uE00C",type:"aoe_def",power:0.8,cd:8,aoe:true,desc:"AoE (DEF+ATK). 25% Stun",eff:"stun",effChance:25}],
    branches:{0:{5:[{n:"Temper",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Counter",d:"10% counter",f:m=>({...m,counterChance:10})}],10:[{n:"Harden",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Fortify",d:"+15% DEF",f:m=>({...m,defScale:1.15})}],15:[{n:"Titan",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Unbreakable",d:"+8% DMG reduce",f:m=>({...m,dmgReduce:8})}]},
    1:{5:[{n:"Thick Skin",d:"+DEF buff",f:m=>({...m,buffMult:1.2})},{n:"Reflect",d:"20% reflect",f:m=>({...m,reflectPct:20})}],10:[{n:"Fortress",d:"+50% buff",f:m=>({...m,buffMult:1.5})},{n:"Taunt",d:"Draw aggro",f:m=>({...m,taunt:true})}],15:[{n:"Aegis",d:"+100% buff -2CD",f:m=>({...m,buffMult:2.0,cd:Math.max(1,m.cd-2)})},{n:"Immunity",d:"Cleanse",f:m=>({...m,cleanse:true})}]},
    2:{5:[{n:"Tremor",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Aftershock",d:"+15% Stun",f:m=>({...m,effChance:(m.effChance||25)+15})}],10:[{n:"Fissure",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"CR Delay",d:"CR-20%",f:m=>({...m,crDelay:20})}],15:[{n:"Cataclysm",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Earth Shatter",d:"-3CD",f:m=>({...m,cd:Math.max(2,m.cd-3)})}]}}},
  {id:"heaven",name:"Heaven Canon",color:"#ff44aa",scaleStat:"hp",tags:["tag-hp"],
    desc:"Damage from max HP that heals you through Lifesteal.",moves:[
    {id:"h1",name:"Soul Drain",icon:"\uE00D",type:"drain",power:0.13,cd:0,aoe:false,desc:"Drain 15% DMG as HP (maxHP)",eff:null},
    {id:"h2",name:"Death Coil",icon:"\uE00E",type:"aoe_dot",power:0.07,cd:4,aoe:true,desc:"AoE DoT (maxHP)",eff:"poison",effChance:80},
    {id:"h3",name:"Heaven Maw",icon:"\uE00F",type:"true_drain",power:0.14,cd:8,aoe:true,desc:"AoE drain all (maxHP)",eff:null}],
    branches:{0:{5:[{n:"Siphon",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Leech",d:"+8% drain",f:m=>({...m,drainPct:(m.drainPct||15)+8})}],10:[{n:"Devour",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Regen",d:"5%HP/turn",f:m=>({...m,regen:5})}],15:[{n:"Consume",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Soul Link",d:"+drain+heal",f:m=>({...m,drainPct:(m.drainPct||15)+15,regen:3})}]},
    1:{5:[{n:"Curse",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Decay",d:"+1 poison dur",f:m=>({...m,poisonDur:(m.poisonDur||3)+1})}],10:[{n:"Plague",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Weakness",d:"-ATK debuff",f:m=>({...m,atkDebuff:15})}],15:[{n:"Pestilence",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Death Mark",d:"-2CD",f:m=>({...m,cd:Math.max(1,m.cd-2)})}]},
    2:{5:[{n:"Abyss",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Deep Drain",d:"+10% drain",f:m=>({...m,drainPct:(m.drainPct||12)+10})}],10:[{n:"Void Maw",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Soul Rip",d:"+20% EFF",f:m=>({...m,bonusEff:(m.bonusEff||0)+20})}],15:[{n:"Rapture",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Eternity",d:"-3CD",f:m=>({...m,cd:Math.max(2,m.cd-3)})}]}}},
  // v6.6.5: REVAMP Poison Mist — S2 stacking poison, S3 detonate TRUE DAMAGE
  {id:"poison",name:"Poison Mist",color:"#88ff44",scaleStat:"atk_elem",tags:["tag-dot","tag-eff"],
    desc:"Stacks Poison, then a Detonate turns every debuff into true damage.",moves:[
    {id:"p1",name:"Venom Strike",icon:"\uE010",type:"poison",power:1.4,cd:0,aoe:false,desc:"Poison 4t (ATK+Elem)",eff:"poison",effChance:100},
    {id:"p2",name:"Toxic Injection",icon:"\uE011",type:"stack_poison",power:0.5,cd:3,aoe:false,desc:"Apply stacking poison (can stack 5x). 100% chance.",eff:"poison",effChance:100,stackable:true,maxStacks:5},
    {id:"p3",name:"Plague Detonate",icon:"\uE012",type:"detonate",power:0.8,cd:6,aoe:true,desc:"Detonate ALL debuffs on all enemies. TRUE DMG scales with debuff count. Ignores DEF.",eff:null,detonateAll:true}],
    branches:{0:{5:[{n:"Toxin",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Numb",d:"15% SPD Down",f:m=>({...m,eff2:"spd_down",eff2Chance:15})}],10:[{n:"Viper",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Corrode",d:"+20% EFF",f:m=>({...m,bonusEff:(m.bonusEff||0)+20})}],15:[{n:"Lethal",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Pandemic",d:"Spread poison",f:m=>({...m,spreadPoison:true})}]},
    1:{5:[{n:"Gas",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Miasma",d:"+15% chance",f:m=>({...m,effChance:(m.effChance||85)+15})}],10:[{n:"Toxic",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Weaken",d:"ATK-20%",f:m=>({...m,atkDebuff:20})}],15:[{n:"Blight",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Suffocate",d:"-2CD",f:m=>({...m,cd:Math.max(1,m.cd-2)})}]},
    2:{5:[{n:"Eruption",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Decay",d:"+1 poison dur",f:m=>({...m,poisonDur:(m.poisonDur||4)+1})}],10:[{n:"Pandemic",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Necrosis",d:"Detonate poisons",f:m=>({...m,detonates:true})}],15:[{n:"Extinction",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Omega Plague",d:"-3CD",f:m=>({...m,cd:Math.max(2,m.cd-3)})}]}}},
  // v6.4.4.2: Mountain Wall strengthened — higher base power, shield on Stone Skin
  // v6.6.5: REVAMP Mountain Wall — S2 active DEF heal, S3 semi-AoE with conditional shield
  {id:"mountain",name:"Mountain Wall",color:"#aa8855",scaleStat:"def",tags:["tag-def","tag-hp"],
    desc:"DEF-based hits and a Shield from DEF; a landed Stun gives another Shield.",moves:[
    {id:"m1",name:"Stone Slam",icon:"\uE013",type:"def_atk",power:1.85,cd:0,aoe:false,desc:"Heavy DEF hit (DEF+ATK)",eff:null},
    {id:"m2",name:"Fortify",icon:"\uE014",type:"def_shield",power:0,cd:2,aoe:false,desc:"Shield %DEF. DEF Up 2t.",eff:"def_up",effChance:100,defShieldPct:80},
    {id:"m3",name:"Earthshatter",icon:"\uE015",type:"semi_aoe_stun",power:1.4,cd:6,aoe:false,semiAoe:2,desc:"Hit up to 2 enemies (DEF+ATK). 40% Stun. If stun lands, gain shield %DEF.",eff:"stun",effChance:40,stunShieldPct:50}],
    branches:{0:{5:[{n:"Boulder",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Crush",d:"+10% DEF ignore",f:m=>({...m,defIgnore:10})}],10:[{n:"Landslide",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Provoke",d:"30% Provoke",f:m=>({...m,provoke:30})}],15:[{n:"Earthquake",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Colossus",d:"+20% HP scale",f:m=>({...m,hpScale:20})}]},
    1:{5:[{n:"Granite",d:"+reflect",f:m=>({...m,reflectPct:(m.reflectPct||30)+10})},{n:"Endure",d:"+1 turn",f:m=>({...m,buffDur:(m.buffDur||3)+1})}],10:[{n:"Diamond",d:"+20% reflect",f:m=>({...m,reflectPct:(m.reflectPct||30)+20})},{n:"Absorb",d:"+heal 10%",f:m=>({...m,healPct:10})}],15:[{n:"Immovable",d:"Mega reflect -2CD",f:m=>({...m,reflectPct:(m.reflectPct||30)+30,cd:Math.max(1,m.cd-2)})},{n:"Rebirth",d:"Revive once",f:m=>({...m,revive:true})}]},
    2:{5:[{n:"Rumble",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Quake",d:"+15% stun",f:m=>({...m,effChance:(m.effChance||30)+15})}],10:[{n:"Seismic",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"CR Delay",d:"-20% CR",f:m=>({...m,crDelay:20})}],15:[{n:"Tectonic",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"World End",d:"-3CD",f:m=>({...m,cd:Math.max(2,m.cd-3)})}]}}},
  {id:"star",name:"Star Gate",color:"#ffee44",scaleStat:"spd",tags:["tag-spd","tag-atk"],
    desc:"SPD-based burst that ignores DEF (Pierce) and ends in a huge hit on all enemies.",moves:[
    {id:"s1",name:"Star Fall",icon:"\uE016",type:"pierce",power:1.5,cd:0,aoe:false,desc:"Pierce DEF (SPD). Shield 4%HP",eff:null,proactiveShield:4},
    {id:"s2",name:"Galaxy",icon:"\uE017",type:"aoe_pierce",power:0.88,cd:4,aoe:true,desc:"AoE pierce (SPD)",eff:null},
    {id:"s3",name:"Supernova",icon:"\uE018",type:"aoe_nuke",power:1.85,cd:9,aoe:true,desc:"Massive AoE nuke (SPD)",eff:null}],
    branches:{0:{5:[{n:"Meteor",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Twinkle",d:"+15% CRT",f:m=>({...m,bonusCrit:(m.bonusCrit||0)+15})}],10:[{n:"Comet",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Light Speed",d:"+15 SPD",f:m=>({...m,spdBonus:15})}],15:[{n:"Celestial",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Black Hole",d:"CR delay 25%",f:m=>({...m,crDelay:25})}]},
    1:{5:[{n:"Nova",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Cosmic Ray",d:"+10% CRT",f:m=>({...m,bonusCrit:(m.bonusCrit||0)+10})}],10:[{n:"Pulsar",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Gravity",d:"CR delay 15%",f:m=>({...m,crDelay:15})}],15:[{n:"Quasar",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Wormhole",d:"-2CD",f:m=>({...m,cd:Math.max(1,m.cd-2)})}]},
    2:{5:[{n:"Gamma",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Flare",d:"+10% CDM",f:m=>({...m,bonusCritD:(m.bonusCritD||0)+10})}],10:[{n:"Hypernova",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Collapse",d:"+20% CDM",f:m=>({...m,bonusCritD:(m.bonusCritD||0)+20})}],15:[{n:"Big Bang",d:"+50% -3CD",f:m=>({...m,power:+(m.power*1.5).toFixed(3),cd:Math.max(3,m.cd-3)})},{n:"Infinity",d:"+40% CDM",f:m=>({...m,bonusCritD:(m.bonusCritD||0)+40})}]}}},
  {id:"blood",name:"Blood Fang",color:"#cc2222",scaleStat:"hp",tags:["tag-hp","tag-atk"],
    desc:"Heals through Lifesteal, then pays an HP Cost for one huge hit.",moves:[
    {id:"b1",name:"Blood Bite",icon:"\uE019",type:"drain",power:0.14,cd:0,aoe:false,desc:"Drain 18% DMG (HP). Pre-heal 3%",eff:null,proactiveHeal:3},
    {id:"b2",name:"Blood Wave",icon:"\uE01A",type:"aoe_drain",power:0.08,cd:5,aoe:true,desc:"AoE drain (maxHP)",eff:null},
    {id:"b3",name:"Sacrifice",icon:"\uE01B",type:"sacrifice",power:3.5,cd:8,aoe:false,desc:"Sacrifice 20% HP → big DMG",eff:null}],
    branches:{0:{5:[{n:"Fang",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Bleed",d:"+5% drain",f:m=>({...m,drainPct:(m.drainPct||18)+5})}],10:[{n:"Predator",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Hunger",d:"+10% drain",f:m=>({...m,drainPct:(m.drainPct||18)+10})}],15:[{n:"Apex",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Vampiric",d:"Heal 20% HP per kill",f:m=>({...m,healOnKill:true})}]},
    1:{5:[{n:"Crimson",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Tide",d:"+8% drain",f:m=>({...m,drainPct:(m.drainPct||12)+8})}],10:[{n:"Blood Bath",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Life Tap",d:"Self heal 8%",f:m=>({...m,selfHeal:8})}],15:[{n:"Tsunami",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Bloodlust",d:"-2CD",f:m=>({...m,cd:Math.max(1,m.cd-2)})}]},
    2:{5:[{n:"Offering",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Blood Price",d:"-5% HP cost",f:m=>({...m,hpCostReduce:5})}],10:[{n:"Immolate",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Martyr",d:"+20% CDM",f:m=>({...m,bonusCritD:(m.bonusCritD||0)+20})}],15:[{n:"Ragnarok",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Phoenix Blood",d:"Revive 30%",f:m=>({...m,revive:true})}]}}},
  {id:"chaos",name:"Chaos Void",color:"#aa44ff",scaleStat:"atk",tags:["tag-cc","tag-eff"],
    desc:"ATK hits that Stun, push enemies back with CR Delay and drain all enemies at once.",moves:[
    {id:"c1",name:"Chaos Bolt",icon:"\uE01C",type:"chaos",power:1.7,cd:0,aoe:false,desc:"Random (ATK). 20% Stun/Burn",eff:"stun",effChance:20},
    {id:"c2",name:"Entropy",icon:"\uE01D",type:"aoe_chaos",power:0.92,cd:5,aoe:true,desc:"AoE random (ATK). CR delay",eff:"cr_delay",effChance:50},
    {id:"c3",name:"Singularity",icon:"\uE01E",type:"true_drain",power:0.16,cd:9,aoe:true,desc:"AoE drain (ATK). 30% Stun",eff:"stun",effChance:30}],
    branches:{0:{5:[{n:"Flux",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Madness",d:"+15% EFF",f:m=>({...m,bonusEff:(m.bonusEff||0)+15})}],10:[{n:"Disorder",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Insanity",d:"+20% stun",f:m=>({...m,effChance:(m.effChance||20)+20})}],15:[{n:"Anarchy",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Void Rift",d:"Multi-debuff",f:m=>({...m,multiDebuff:true})}]},
    1:{5:[{n:"Distortion",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Warp",d:"+20% CR delay",f:m=>({...m,effChance:(m.effChance||50)+20})}],10:[{n:"Anomaly",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Time Stop",d:"25% Stun",f:m=>({...m,eff2:"stun",eff2Chance:25})}],15:[{n:"Paradox",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Dim Rip",d:"-3CD",f:m=>({...m,cd:Math.max(2,m.cd-3)})}]},
    2:{5:[{n:"Rift",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Gravity",d:"+15% stun",f:m=>({...m,effChance:(m.effChance||30)+15})}],10:[{n:"Collapse",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Mind Break",d:"+20% EFF",f:m=>({...m,bonusEff:(m.bonusEff||0)+20})}],15:[{n:"Omega",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Reality Warp",d:"All debuffs",f:m=>({...m,multiDebuff:true})}]}}},
  // v6.4.4.2: Dream Demon — EFF% scaling, effect rhythm specialist
  {id:"dream",name:"Dream Demon",color:"#dd66dd",scaleStat:"atk_elem",tags:["tag-eff","tag-cc"],
    desc:"Wears enemies down with SPD Down, ATK Down and Stun.",moves:[
    {id:"dr1",name:"Nightmare",icon:"\uE01F",type:"chaos",power:1.45,cd:0,aoe:false,desc:"Psychic strike (ATK+EFF). 25% SPD Down",eff:"spd_down",effChance:25},
    {id:"dr2",name:"Dream Weave",icon:"\uE020",type:"aoe_chaos",power:0.75,cd:4,aoe:true,desc:"AoE psychic (ATK+EFF). 35% ATK Down. Shield 5%HP",eff:"atk_down",effChance:35,proactiveShield:5},
    {id:"dr3",name:"Mind Shatter",icon:"\uE021",type:"aoe_stun",power:1.2,cd:7,aoe:true,desc:"AoE burst. 35% Stun + Heal Block",eff:"stun",effChance:35}],
    branches:{0:{5:[{n:"Haunt",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},{n:"Dread",d:"+20% EFF",f:m=>({...m,bonusEff:(m.bonusEff||0)+20})}],10:[{n:"Terror",d:"+28% power",f:m=>({...m,power:+(m.power*1.28).toFixed(3)})},{n:"Paranoia",d:"+25% SPD Down",f:m=>({...m,effChance:(m.effChance||25)+25})}],15:[{n:"Insomnia",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Madness",d:"Multi-debuff",f:m=>({...m,multiDebuff:true})}]},
    1:{5:[{n:"Veil",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Confuse",d:"+15% ATK Down",f:m=>({...m,effChance:(m.effChance||40)+15})}],10:[{n:"Illusion",d:"+25% power",f:m=>({...m,power:+(m.power*1.25).toFixed(3)})},{n:"Mirage",d:"CR delay 20%",f:m=>({...m,crDelay:20})}],15:[{n:"Phantom",d:"+45% power",f:m=>({...m,power:+(m.power*1.45).toFixed(3)})},{n:"Sleep Walk",d:"-2CD",f:m=>({...m,cd:Math.max(1,m.cd-2)})}]},
    2:{5:[{n:"Psyche",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},{n:"Fear",d:"+15% stun",f:m=>({...m,effChance:(m.effChance||35)+15})}],10:[{n:"Delirium",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},{n:"Hex",d:"+heal block",f:m=>({...m,eff2:"heal_block",eff2Chance:40})}],15:[{n:"Oblivion",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},{n:"Dream Cage",d:"60% Stun -2CD",f:m=>({...m,effChance:60,cd:Math.max(2,m.cd-2)})}]}}},
  {id:"phantom",name:"Phantom Severance",color:"#9944cc",scaleStat:"atk",special:true,
  tags:["tag-atk","tag-cc","tag-utility"],
  desc:"A special first-tier art that cannot be fused. Summons a Shadow Clone to take hits, stacks Afterimage, then sets off a Clone Bomb on all enemies.",
  moves:[
    {id:"ps1",name:"Phantom Slash",icon:"\uE022",type:"phantom_s1",power:1.1,cd:0,aoe:false,
      desc:"110% ATK single. 30% Afterimage (45% if target has stacks).",eff:"afterimage",effChance:30},
    {id:"ps2",name:"Spectral Infusion",icon:"\uE023",type:"phantom_s2",power:0.9,cd:2,aoe:false,
      desc:"Req: Clone active. 90% ATK single. Charges Clone HP.",eff:null,effChance:0,reqClone:true},
    {id:"ps3",name:"Phantom Rupture",icon:"\uE024",type:"phantom_s3",power:0,cd:0,aoe:false,
      desc:"Dual-cast. No Clone → Summon (no CD). Clone active → Detonate AoE (CD:5).",eff:null,effChance:0}
  ],
  branches:{
    0:{
      5:[
        {n:"Lingering Echo",d:"Afterimage dur +1t, chance +5%",f:m=>({...m,bonusAiDur:1,effChance:(m.effChance||30)+5})},
        {n:"Phantom Mark",d:"Clone Bomb +8% dmg per Afterimage",f:m=>({...m,bonusCloneBombPct:8})}
      ],
      10:[
        {n:"Echo Accumulation",d:"If target ≥2 Afterimage: S1 +25% crit",f:m=>({...m,echoCritBonus:25})},
        {n:"Residual Pressure",d:"Each Afterimage stack: -5% target dmg (max -15%)",f:m=>({...m,afterimageDmgReduce:5})}
      ],
      15:[
        {n:"Fractured Echo",d:"At 3 stacks: bonus 50% ATK hit",f:m=>({...m,fracturedEchoBonus:50})},
        {n:"Echo Spread",d:"40% chance to spread Afterimage",f:m=>({...m,echoSpreadChance:40})}
      ]
    },
    1:{
      5:[
        {n:"Overcharge Infusion",d:"Clone HP gain +20%",f:m=>({...m,cloneHpMult:1.2})},
        {n:"Stabilized Infusion",d:"S2 gives Clone shield = 10% max HP",f:m=>({...m,cloneShieldPct:10})}
      ],
      10:[
        {n:"Explosive Growth",d:"HP gain +10% from Clone missing HP",f:m=>({...m,cloneMissingHpBonus:10})},
        {n:"Healing Transfer",d:"30% S2 dmg → Clone heal",f:m=>({...m,cloneHealPct:30})}
      ],
      15:[
        {n:"Overload Threshold",d:"Clone HP≥150% base: bomb +25%",f:m=>({...m,overloadBombBonus:25})},
        {n:"Extended Clone",d:"Clone +1 turn, Immortality restores +10% HP",f:m=>({...m,bonusCloneDur:1,immortalHealPct:10})}
      ]
    },
    2:{
      5:[
        {n:"Violent Detonation",d:"Explosion mult 1.6→1.85",f:m=>({...m,bombMult:1.85})},
        {n:"Anchored Phantom",d:"Clone -15% dmg taken",f:m=>({...m,cloneDmgReduce:15})}
      ],
      10:[
        {n:"Chain Rupture",d:"≥3 enemies: +30% splash",f:m=>({...m,chainSplashBonus:30})},
        {n:"Gravitational Collapse",d:"Enemies attacking Clone get ATK Down",f:m=>({...m,cloneAtkDown:true})}
      ],
      15:[
        {n:"Cataclysm Burst",d:"Clone death auto-triggers 80% bomb",f:m=>({...m,deathBombPct:80})},
        {n:"Phantom Inheritance",d:"Post-detonate: shield 20% dealt + ATK Up",f:m=>({...m,detonateShieldPct:20,detonateAtkUp:true})}
      ]
    }
  }
},
];
const SCHOOL_MAP=Object.fromEntries(MARTIAL_SCHOOLS.map(s=>[s.id,s]));

// ═══ v6.4.4.2: TIER 2 MARTIAL ARTS FUSION SYSTEM (435 skills) ═══
const T2_SKILL_LIB=(()=>{
  const lib={};const schools=MARTIAL_SCHOOLS;const n=schools.length;
  // Naming fragments for T2 skill generation
  const COMBO_PREFIX=["Divine","Shadow","Storm","Void","Crimson","Celestial","Phantom","Primal","Eternal","Infernal"];
  const COMBO_SUFFIX=["Strike","Wave","Burst","Rend","Crash","Pulse","Dance","Fury","Chain","Rift"];
  const COMBO_ICONS=["⚡","🔥","💨","🪨","🌑","🐍","⛰","⭐","🩸","🔮","☄","💀","🌊","🌀","💥","🌟","❄","🌋","⬛","💫"];
  // Generate unique T2 skill from two parent skills
  function genT2(sA,sB,slot,idxA,idxB,pairIdx){
    const isSelf=idxA===idxB;
    // v6.4.4.2: Self-combo gets +5% mastery bonus to scaling stat
    const prefix=sA;const secondary=sB;
    // Combine names
    const nameA=prefix.name.split(' ')[0]||prefix.name.slice(0,5);
    const nameB=secondary.name.split(' ')[0]||secondary.name.slice(0,5);
    const cName=isSelf?`${nameA} Mastery`:`${nameA}·${nameB}`;
    const selfBonus=isSelf?1.05:1.0; // +5% for self-combo
    // Power: weighted average with 12% T2 bonus
    // v6.4.4.2: T2 power bonus diminishes with skill level (12%@+0, 10%@+5, 8%@+10, 6%@+15)
    // v6.6.5: T2 power bonus diminishes: 12%@+0, 10%@+5, 8%@+10, 6%@+15
    const t2Bonus=1.12; // base at generation, reduced dynamically in combat
    const basePow=((prefix.power||1)*0.6+(secondary.power||1)*0.4)*t2Bonus*selfBonus;
    // CD: from prefix, slightly reduced
    const baseCd=slot===0?0:Math.max(1,Math.floor((prefix.cd||0)*0.9));
    // AoE: inherit from prefix, or secondary if AoE
    const isAoe=prefix.aoe||(secondary.aoe&&Math.abs(pairIdx%3)===2);
    // Effect: combine — prefer prefix, secondary as fallback
    let eff=prefix.eff||secondary.eff||null;
    let effChance=(prefix.effChance||0)+(secondary.effChance||0)*0.3;
    if(!eff&&secondary.eff){eff=secondary.eff;effChance=secondary.effChance||20}
    // Type: inherit prefix with T2 marker
    const type=prefix.type||"atk";
    // Icon: mix
    const iconPool=[prefix.icon,secondary.icon,...COMBO_ICONS];
    const icon=prefix.icon;   // v1.0.4: icon of the Art A move
    // Desc
    const effDesc=eff?` [${EFFECTS[eff]?.name||eff}]`:"";
    const aoeDesc=isAoe?" AoE":"";
    const desc=`T2: ${cName}${aoeDesc}${effDesc}`;
    const skId=`t2_${idxA}_${idxB}_${slot}_${pairIdx}`;
    // v6.6.5: ~30% of T2 skills get proactive heal or shield (not attack-based)
    let proactiveHeal=0,proactiveShield=0;
    const proRoll=(idxA*7+idxB*13+slot*5+pairIdx*11)%10; // deterministic 0-9
    if(proRoll<2){proactiveHeal=3+Math.floor(proRoll*1.5)} // ~20% get heal (3-4%)
    else if(proRoll<3){proactiveShield=4+Math.floor(pairIdx%3)*2} // ~10% get shield (4-8%)
    // v6.6.5: T2 S3 skills inherit detonate from Poison Mist, semi-aoe from Flame/Mountain
    let finalType=type;let finalAoe=isAoe;let semiAoe=undefined;let detonateAll=undefined;let stunShieldPct=undefined;
    const poisonIdx=MARTIAL_SCHOOLS.findIndex(s=>s.id==="poison");
    const flameIdx=MARTIAL_SCHOOLS.findIndex(s=>s.id==="flame");
    const mountainIdx=MARTIAL_SCHOOLS.findIndex(s=>s.id==="mountain");
    if(slot===2&&(idxA===poisonIdx||idxB===poisonIdx)){finalType="detonate";detonateAll=true}
    if(slot===2&&(idxA===flameIdx||idxB===flameIdx)&&!detonateAll){finalType="semi_aoe_burn";finalAoe=false;semiAoe=2}
    if(slot===2&&(idxA===mountainIdx||idxB===mountainIdx)&&!detonateAll&&!semiAoe){finalType="semi_aoe_stun";finalAoe=false;semiAoe=2;stunShieldPct=40}
    return{id:skId,name:cName,icon,type:finalType,power:+basePow.toFixed(3),cd:baseCd,aoe:finalAoe,
      desc:desc+(proactiveHeal?` Heal ${proactiveHeal}%`:"")+(proactiveShield?` Shield ${proactiveShield}%`:"")+(detonateAll?" [Detonate]":"")+(semiAoe?" [Semi-AoE]":""),
      eff,effChance:Math.floor(effChance),
      parentA:{school:idxA,slot:slot},parentB:{school:idxB,slot:pairIdx%3},
      tier:2,proactiveHeal:proactiveHeal||undefined,proactiveShield:proactiveShield||undefined,
      semiAoe,detonateAll,stunShieldPct};
  }
  // Generate all 435 T2 skills
  const allT2=[];
  for(let a=0;a<n;a++){
    for(let b=a;b<n;b++){
      if(a===b){
        // Self-combo: 1 per slot = 3 skills
        for(let s=0;s<3;s++){
          allT2.push(genT2(schools[a].moves[s],schools[a].moves[s],s,a,b,s));
        }
      }else{
        // Cross-combo: 3 per slot = 9 skills
        for(let s=0;s<3;s++){
          for(let k=0;k<3;k++){
            allT2.push(genT2(schools[a].moves[s],schools[b].moves[k],s,a,b,k));
          }
        }
      }
    }
  }
  // Index by pair
  allT2.forEach(sk=>{
    const key=`${sk.parentA.school}_${sk.parentB.school}`;
    if(!lib[key])lib[key]=[];
    lib[key].push(sk);
  });
  lib._all=allT2;
  // Generate T2 branches (upgrade milestones +5/10/15)
  // v6.4.4.2: Diversified T2 branches per slot
  function genBranches(sk){
    const b={};
    b[0]={ // S1 branches — focus on basic attack enhancement
      5:[{n:"Sharpen",d:"+20% power",f:m=>({...m,power:+(m.power*1.2).toFixed(3)})},
          {n:"Swift",d:"+8 SPD",f:m=>({...m,spdBonus:(m.spdBonus||0)+8})}],
      10:[{n:"Precision",d:"+30% power",f:m=>({...m,power:+(m.power*1.3).toFixed(3)})},
           {n:"Lethal",d:"+18% CRT +10% CDM",f:m=>({...m,bonusCrit:(m.bonusCrit||0)+18,bonusCritD:(m.bonusCritD||0)+10})}],
      15:[{n:"Perfect S1",d:"+50% power",f:m=>({...m,power:+(m.power*1.5).toFixed(3)})},
           {n:"Dual Nature",d:"+20% dual atk chance",f:m=>({...m,dualAtkBonus:20})}]
    };
    b[1]={ // S2 branches — focus on utility/control
      5:[{n:"Expand",d:"+18% power",f:m=>({...m,power:+(m.power*1.18).toFixed(3)})},
          {n:"Control",d:"+15% EFF",f:m=>({...m,bonusEff:(m.bonusEff||0)+15})}],
      10:[{n:"Dominate",d:"+28% power +AoE",f:m=>({...m,power:+(m.power*1.28).toFixed(3),aoe:true})},
           {n:"Lockdown",d:"CR delay 20%",f:m=>({...m,crDelay:(m.crDelay||0)+20})}],
      15:[{n:"Overwhelm",d:"+45% power -2CD",f:m=>({...m,power:+(m.power*1.45).toFixed(3),cd:Math.max(1,m.cd-2)})},
           {n:"Cascade",d:"Multi-debuff chain",f:m=>({...m,multiDebuff:true})}]
    };
    b[2]={ // S3 branches — focus on ultimate power
      5:[{n:"Charge",d:"+15% power",f:m=>({...m,power:+(m.power*1.15).toFixed(3)})},
          {n:"Recover",d:"+8% lifesteal",f:m=>({...m,lifestealBonus:8})}],
      10:[{n:"Unleash",d:"+35% power",f:m=>({...m,power:+(m.power*1.35).toFixed(3)})},
           {n:"Harmony",d:"+15% CRT +20% CDM",f:m=>({...m,bonusCrit:(m.bonusCrit||0)+15,bonusCritD:(m.bonusCritD||0)+20})}],
      15:[{n:"Transcend",d:"+55% power (T2 bonus kept)",f:m=>({...m,power:+(m.power*1.55).toFixed(3)})},
           {n:"Pinnacle",d:"+30% CDM -3CD",f:m=>({...m,bonusCritD:(m.bonusCritD||0)+30,cd:Math.max(2,m.cd-3)})}]
    };
    return b;
  }
  lib._branches=genBranches;
    return lib;
})();
