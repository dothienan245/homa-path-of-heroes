const MAX_FUSION=1; // v6.4.4.2: Arts can only fuse once → T2
// v6.6.5: Martial rarity affects skill power multiplier
const RARITY_MULT={common:0.85,uncommon:0.90,rare:1.0,epic:1.10,legend:1.20,mythic:1.30};
const SCALE_DESC={atk:"ATK scaling",atk_elem:"ATK+Elem",spd:"SPD scaling",def:"DEF+ATK",hp:"Max HP"};
const MARTIAL_SCHOOLS=[
  {id:"thunder",name:"Thunder Sword",color:"#66aaff",scaleStat:"atk",tags:["tag-atk","tag-cc"],
    desc:"Fast ATK damage that hits every enemy and can Stun them all.",moves:[
    {id:"t1",name:"Thunder Slash",icon:"\uE001",type:"atk",power:2.44,cd:0,aoe:false,desc:"Quick slash (ATK)",eff:null},
    {id:"t2",name:"Storm Wave",icon:"\uE002",type:"aoe_chain",power:0.76,cd:4,aoe:true,desc:"Chain AoE (ATK). 30% SPD Down. Pre-heal 5%",eff:"spd_down",effChance:30,proactiveHeal:5},
    {id:"t3",name:"Thunder Wrath",icon:"\uE003",type:"aoe_stun",power:1.18,cd:7,aoe:true,desc:"AoE + 40% Stun (ATK)",eff:"stun",effChance:40}],
    branches:T1_BRANCHES.thunder},
  {id:"flame",name:"Flame Palm",color:"#ff7733",scaleStat:"atk_elem",tags:["tag-atk","tag-dot"],
    desc:"Sets enemies on Burn with every strike and adds one heavy single hit.",moves:[
    {id:"f1",name:"Flame Strike",icon:"\uE004",type:"burn",power:1.17,cd:0,aoe:false,desc:"Ignite 3t burn (ATK+Elem). Pre-heal 3%",eff:"burn",effChance:100,proactiveHeal:3},
    {id:"f2",name:"Meteor Palm",icon:"\uE005",type:"heavy",power:2.03,cd:4,aoe:false,desc:"Heavy single hit (ATK+Elem)",eff:null},
    {id:"f3",name:"Inferno Rain",icon:"\uE006",type:"semi_aoe_burn",power:1.92,cd:7,aoe:false,semiAoe:2,desc:"Hit 2 targets (ATK+Elem). 85% Burn.",eff:"burn",effChance:85}],
    branches:T1_BRANCHES.flame},
  {id:"void",name:"Void Step",color:"#cc88ff",scaleStat:"spd",tags:["tag-spd","tag-crt","tag-eff"],
    desc:"SPD-based strikes that ignore DEF (Pierce) and grant Dodge.",moves:[
    {id:"v1",name:"Blink Strike",icon:"\uE007",type:"pierce",power:0.73,cd:0,aoe:false,desc:"Pierce all DEF (SPD)",eff:null},
    {id:"v2",name:"Void Clone",icon:"\uE008",type:"dodge_pierce",power:0.79,cd:5,aoe:false,desc:"Dodge next + pierce (SPD). Shield 6%HP",eff:null,proactiveShield:6},
    {id:"v3",name:"Space Rift",icon:"\uE009",type:"aoe_pierce",power:2.1,cd:7,aoe:true,desc:"AoE pierce (SPD). CR delay",eff:"cr_delay",effChance:60}],
    branches:T1_BRANCHES.void},
  {id:"iron",name:"Iron Body",color:"#88ccff",scaleStat:"def",tags:["tag-def","tag-hp"],
    desc:"Holds the line with DEF Up and Regen, then Stuns enemies around you.",moves:[
    {id:"i1",name:"Iron Fist",icon:"\uE00A",type:"def_atk",power:3.44,cd:0,aoe:false,desc:"DEF punch (DEF+ATK)",eff:null},
    {id:"i2",name:"Iron Skin",icon:"\uE00B",type:"buff_def",power:0,cd:4,aoe:false,desc:"DEF Up 3t + Regen 2%HP/t",eff:"def_up",effChance:100,hpRegen:2},
    {id:"i3",name:"Quake Fist",icon:"\uE00C",type:"aoe_def",power:1.7,cd:8,aoe:true,desc:"AoE (DEF+ATK). 25% Stun",eff:"stun",effChance:25}],
    branches:T1_BRANCHES.iron},
  {id:"heaven",name:"Heaven Canon",color:"#ff44aa",scaleStat:"hp",tags:["tag-hp"],
    desc:"Damage from max HP that heals you through Lifesteal.",moves:[
    {id:"h1",name:"Soul Drain",icon:"\uE00D",type:"drain",power:1.89,cd:0,aoe:false,desc:"Drain 15% DMG as HP (maxHP)",eff:null},
    {id:"h2",name:"Death Coil",icon:"\uE00E",type:"aoe_dot",power:0.94,cd:4,aoe:true,desc:"AoE DoT (maxHP)",eff:"poison",effChance:80},
    {id:"h3",name:"Heaven Maw",icon:"\uE00F",type:"true_drain",power:1.37,cd:8,aoe:true,desc:"AoE drain all (maxHP)",eff:null}],
    branches:T1_BRANCHES.heaven},
  // v6.6.5: REVAMP Poison Mist — S2 stacking poison, S3 detonate TRUE DAMAGE
  {id:"poison",name:"Poison Mist",color:"#88ff44",scaleStat:"atk_elem",tags:["tag-dot","tag-eff"],
    desc:"Stacks Poison, then a Detonate turns every debuff into true damage.",moves:[
    {id:"p1",name:"Venom Strike",icon:"\uE010",type:"poison",power:1.28,cd:0,aoe:false,desc:"Poison 4t (ATK+Elem)",eff:"poison",effChance:100},
    {id:"p2",name:"Toxic Injection",icon:"\uE011",type:"stack_poison",power:0.45,cd:3,aoe:false,desc:"Apply stacking poison (can stack 5x). 100% chance.",eff:"poison",effChance:100,stackable:true,maxStacks:5},
    {id:"p3",name:"Plague Detonate",icon:"\uE012",type:"detonate",power:2.41,cd:6,aoe:true,desc:"Detonate ALL debuffs on all enemies. TRUE DMG scales with debuff count. Ignores DEF.",eff:null,detonateAll:true}],
    branches:T1_BRANCHES.poison},
  // v6.4.4.2: Mountain Wall strengthened — higher base power, shield on Stone Skin
  // v6.6.5: REVAMP Mountain Wall — S2 active DEF heal, S3 semi-AoE with conditional shield
  {id:"mountain",name:"Mountain Wall",color:"#aa8855",scaleStat:"def",tags:["tag-def","tag-hp"],
    desc:"DEF-based hits and a Shield from DEF; a landed Stun gives another Shield.",moves:[
    {id:"m1",name:"Stone Slam",icon:"\uE013",type:"def_atk",power:2.94,cd:0,aoe:false,desc:"Heavy DEF hit (DEF+ATK)",eff:null},
    {id:"m2",name:"Fortify",icon:"\uE014",type:"def_shield",power:0,cd:2,aoe:false,desc:"Shield %DEF. DEF Up 2t.",eff:"def_up",effChance:100,defShieldPct:80},
    {id:"m3",name:"Earthshatter",icon:"\uE015",type:"semi_aoe_stun",power:1.18,cd:6,aoe:false,semiAoe:2,desc:"Hit up to 2 enemies (DEF+ATK). 40% Stun. If stun lands, gain shield %DEF.",eff:"stun",effChance:40,stunShieldPct:50}],
    branches:T1_BRANCHES.mountain},
  {id:"star",name:"Star Gate",color:"#ffee44",scaleStat:"spd",tags:["tag-spd","tag-atk"],
    desc:"SPD-based burst that ignores DEF (Pierce) and ends in a huge hit on all enemies.",moves:[
    {id:"s1",name:"Star Fall",icon:"\uE016",type:"pierce",power:1.05,cd:0,aoe:false,desc:"Pierce DEF (SPD). Shield 4%HP",eff:null,proactiveShield:4},
    {id:"s2",name:"Galaxy",icon:"\uE017",type:"aoe_pierce",power:1.16,cd:4,aoe:true,desc:"AoE pierce (SPD)",eff:null},
    {id:"s3",name:"Supernova",icon:"\uE018",type:"aoe_nuke",power:2.43,cd:9,aoe:true,desc:"Massive AoE nuke (SPD)",eff:null}],
    branches:T1_BRANCHES.star},
  {id:"blood",name:"Blood Fang",color:"#cc2222",scaleStat:"hp",tags:["tag-hp","tag-atk"],
    desc:"Heals through Lifesteal, then pays an HP Cost for one huge hit.",moves:[
    {id:"b1",name:"Blood Bite",icon:"\uE019",type:"drain",power:1.65,cd:0,aoe:false,desc:"Drain 18% DMG (HP). Pre-heal 3%",eff:null,proactiveHeal:3},
    {id:"b2",name:"Blood Wave",icon:"\uE01A",type:"aoe_drain",power:1.16,cd:5,aoe:true,desc:"AoE drain (maxHP)",eff:null},
    {id:"b3",name:"Sacrifice",icon:"\uE01B",type:"sacrifice",power:4.2,cd:8,aoe:false,desc:"Sacrifice 20% HP → big DMG",eff:null}],
    branches:T1_BRANCHES.blood},
  {id:"chaos",name:"Chaos Void",color:"#aa44ff",scaleStat:"atk",tags:["tag-cc","tag-eff"],
    desc:"ATK hits that Stun, push enemies back with CR Delay and drain all enemies at once.",moves:[
    {id:"c1",name:"Chaos Bolt",icon:"\uE01C",type:"chaos",power:1.58,cd:0,aoe:false,desc:"Random (ATK). 20% Stun/Burn",eff:"stun",effChance:20},
    {id:"c2",name:"Entropy",icon:"\uE01D",type:"aoe_chaos",power:1.5,cd:5,aoe:true,desc:"AoE random (ATK). CR delay",eff:"cr_delay",effChance:50},
    {id:"c3",name:"Singularity",icon:"\uE01E",type:"true_drain",power:2.05,cd:9,aoe:true,desc:"AoE drain (ATK). 30% Stun",eff:"stun",effChance:30}],
    branches:T1_BRANCHES.chaos},
  // v6.4.4.2: Dream Demon — EFF% scaling, effect rhythm specialist
  {id:"dream",name:"Dream Demon",color:"#dd66dd",scaleStat:"atk_elem",tags:["tag-eff","tag-cc"],
    desc:"Wears enemies down with SPD Down, ATK Down and Stun.",moves:[
    {id:"dr1",name:"Nightmare",icon:"\uE01F",type:"chaos",power:1.98,cd:0,aoe:false,desc:"Psychic strike (ATK+EFF). 25% SPD Down",eff:"spd_down",effChance:25},
    {id:"dr2",name:"Dream Weave",icon:"\uE020",type:"aoe_chaos",power:1.09,cd:4,aoe:true,desc:"AoE psychic (ATK+EFF). 35% ATK Down. Shield 5%HP",eff:"atk_down",effChance:35,proactiveShield:5},
    {id:"dr3",name:"Mind Shatter",icon:"\uE021",type:"aoe_stun",power:1.74,cd:7,aoe:true,desc:"AoE burst. 35% Stun + Heal Block",eff:"stun",effChance:35}],
    branches:T1_BRANCHES.dream},
  {id:"phantom",name:"Phantom Severance",color:"#9944cc",scaleStat:"atk",special:true,
  tags:["tag-atk","tag-cc","tag-utility"],
  desc:"A special first-tier art that cannot be fused. Summons a Shadow Clone to take hits, stacks Afterimage, then sets off a Clone Bomb on all enemies.",
  moves:[
    {id:"ps1",name:"Phantom Slash",icon:"\uE022",type:"phantom_s1",power:1.55,cd:0,aoe:false,
      desc:"110% ATK single. 30% Afterimage (45% if target has stacks).",eff:"afterimage",effChance:30},
    {id:"ps2",name:"Spectral Infusion",icon:"\uE023",type:"phantom_s2",power:2.3,cd:2,aoe:false,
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
        {n:"Cataclysm Burst",f:m=>({...m,deathBombPct:100,bombMult:+((m.bombMult||1.6)+.25).toFixed(2)})},
        {n:"Phantom Inheritance",f:m=>({...m,detonateShieldPct:20,detonateShieldCap:10,detonateAtkUp:true})}
      ]
    }
  }
},
];
const SCHOOL_MAP=Object.fromEntries(MARTIAL_SCHOOLS.map(s=>[s.id,s]));
