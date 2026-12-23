const BOSS_DEFS=[
  {id:"wolf",name:"Dire Wolf",color:"#aa6633",hpM:1.0,atkM:1.0,spdM:1.1,skills:[{name:"Bite",cd:0,mult:1.0,aoe:false},{name:"Howl",cd:3,mult:0,aoe:false,buff:"atk_up"},{name:"Pack Rush",cd:5,mult:1.3,aoe:true}]},
  {id:"tiger",name:"Black Tiger",color:"#3366aa",hpM:1.2,atkM:1.1,spdM:0.95,skills:[{name:"Claw",cd:0,mult:1.0,aoe:false},{name:"Pounce",cd:3,mult:1.6,aoe:false},{name:"Tiger Roar",cd:5,mult:0.8,aoe:true,eff:"stun",effC:20}]},
  {id:"wraith",name:"Wraith",color:"#778877",hpM:0.9,atkM:0.9,spdM:1.2,skills:[{name:"Touch",cd:0,mult:1.0,aoe:false},{name:"Drain",cd:3,mult:1.2,aoe:false,drain:true},{name:"Haunt",cd:5,mult:0.7,aoe:true,eff:"spd_down",effC:40}]},
  {id:"wind",name:"Wind Herald",color:"#88aacc",hpM:0.85,atkM:1.0,spdM:1.35,skills:[{name:"Gust",cd:0,mult:1.0,aoe:false},{name:"Tailwind",cd:3,mult:0,aoe:false,buff:"cr_push"},{name:"Tornado",cd:5,mult:1.1,aoe:true,eff:"cr_delay",effC:30}]},
  {id:"dragon",name:"Sea Dragon",color:"#2266aa",hpM:1.4,atkM:1.2,spdM:0.88,skills:[{name:"Crush",cd:0,mult:1.1,aoe:false},{name:"Tidal Wave",cd:4,mult:0.9,aoe:true},{name:"Dragon Breath",cd:6,mult:1.4,aoe:true,eff:"burn",effC:40}]},
  {id:"thunder_g",name:"Thunder God",color:"#6688ff",hpM:1.1,atkM:1.15,spdM:1.1,skills:[{name:"Bolt",cd:0,mult:1.0,aoe:false},{name:"Chain Lightning",cd:3,mult:0.7,aoe:true,eff:"stun",effC:25},{name:"Judgment",cd:6,mult:1.5,aoe:false}]},
  {id:"phoenix",name:"Ice Phoenix",color:"#88ddff",hpM:1.0,atkM:1.05,spdM:1.2,skills:[{name:"Frost Peck",cd:0,mult:1.0,aoe:false,eff:"spd_down",effC:20},{name:"Blizzard",cd:4,mult:0.8,aoe:true,eff:"spd_down",effC:35},{name:"Rebirth",cd:7,mult:0,aoe:false,heal:30}]},
  {id:"celestial",name:"Celestial",color:"#cc44aa",hpM:1.3,atkM:1.25,spdM:1.0,skills:[{name:"Star Strike",cd:0,mult:1.1,aoe:false},{name:"Cosmic Ray",cd:4,mult:1.3,aoe:false,eff:"cr_delay",effC:40},{name:"Supernova",cd:7,mult:0.9,aoe:true,eff:"stun",effC:20}]},
  {id:"void_g",name:"Void Lord",color:"#5522cc",hpM:1.25,atkM:1.3,spdM:1.05,skills:[{name:"Void Touch",cd:0,mult:1.0,aoe:false,eff:"cr_delay",effC:15},{name:"Null Zone",cd:4,mult:0.8,aoe:true,eff:"spd_down",effC:30},{name:"Annihilate",cd:6,mult:1.8,aoe:false}]},
  {id:"ancient",name:"Ancient One",color:"#cc8822",hpM:1.5,atkM:1.4,spdM:0.92,skills:[{name:"Ancient Fist",cd:0,mult:1.1,aoe:false},{name:"Time Warp",cd:4,mult:0,aoe:false,buff:"cr_push"},{name:"Cataclysm",cd:7,mult:1.2,aoe:true,eff:"stun",effC:25}]},
];
// v6.3: Minions now have 2 skills
const MINION_DEFS=[
  {id:"golem",name:"Golem",color:"#887766",hpM:.85,atkM:.70,spdM:.65,skills:[{name:"Smash",cd:0,mult:1.0,aoe:false},{name:"Rock Throw",cd:3,mult:1.4,aoe:false}]},
  {id:"sprite",name:"Sprite",color:"#ff7733",hpM:.55,atkM:.95,spdM:1.15,skills:[{name:"Spark",cd:0,mult:1.0,aoe:false,eff:"burn",effC:15},{name:"Flash",cd:3,mult:0.8,aoe:true,eff:"burn",effC:20}]},
  {id:"bat",name:"Shadow Bat",color:"#6644aa",hpM:.48,atkM:1.05,spdM:1.3,skills:[{name:"Bite",cd:0,mult:1.0,aoe:false},{name:"Screech",cd:4,mult:0.6,aoe:true,eff:"spd_down",effC:25}]},
  {id:"archer",name:"Bone Archer",color:"#aabb88",hpM:.68,atkM:.92,spdM:.95,skills:[{name:"Arrow",cd:0,mult:1.0,aoe:false},{name:"Volley",cd:3,mult:0.7,aoe:true}]},
  {id:"hawk",name:"Wind Hawk",color:"#88ccaa",hpM:.55,atkM:1.0,spdM:1.22,skills:[{name:"Dive",cd:0,mult:1.0,aoe:false},{name:"Gale Slash",cd:3,mult:1.3,aoe:false,eff:"cr_delay",effC:20}]},
  {id:"serpent",name:"Venom Serpent",color:"#88ff44",hpM:.52,atkM:.88,spdM:1.28,skills:[{name:"Fang",cd:0,mult:1.0,aoe:false,eff:"poison",effC:25},{name:"Coil",cd:3,mult:1.2,aoe:false,eff:"poison",effC:40}]},
  {id:"shade",name:"Shade",color:"#5533aa",hpM:.45,atkM:1.1,spdM:1.35,skills:[{name:"Haunt",cd:0,mult:1.0,aoe:false},{name:"Dark Pulse",cd:4,mult:0.9,aoe:true,eff:"cr_delay",effC:15}]},
  {id:"leech",name:"Blood Leech",color:"#cc3355",hpM:.58,atkM:.95,spdM:1.1,skills:[{name:"Drain",cd:0,mult:1.0,aoe:false,drain:true},{name:"Blood Mist",cd:4,mult:0.7,aoe:true,eff:"heal_block",effC:30}]},
  {id:"nightmare",name:"Nightmare",color:"#aa44dd",hpM:.5,atkM:1.0,spdM:1.25,skills:[{name:"Haunt",cd:0,mult:1.0,aoe:false,eff:"atk_down",effC:20},{name:"Terror",cd:3,mult:0.8,aoe:true,eff:"cr_delay",effC:25}]},
];
const ELITE_DEFS=[
  {id:"e_knight",name:"Iron Knight",color:"#88aacc",hpM:1.1,atkM:0.9,spdM:0.8,skills:[{name:"Shield Bash",cd:0,mult:1.0,aoe:false},{name:"Fortify",cd:3,mult:0,aoe:false,buff:"def_up"},{name:"Cleave",cd:5,mult:1.2,aoe:true}]},
  {id:"e_mage",name:"Fire Mage",color:"#ff7744",hpM:0.7,atkM:1.2,spdM:1.1,skills:[{name:"Fire Bolt",cd:0,mult:1.0,aoe:false,eff:"burn",effC:20},{name:"Inferno",cd:4,mult:0.8,aoe:true,eff:"burn",effC:35},{name:"Barrier",cd:6,mult:0,aoe:false,buff:"def_up"}]},
  {id:"e_healer",name:"Spirit Healer",color:"#44cc88",hpM:0.9,atkM:0.7,spdM:1.0,skills:[{name:"Staff Hit",cd:0,mult:0.8,aoe:false},{name:"Heal Wave",cd:3,mult:0,aoe:false,heal:15},{name:"Purify",cd:5,mult:0.5,aoe:true,eff:"spd_down",effC:30}]},
  {id:"e_assassin",name:"Shadow Blade",color:"#aa55cc",hpM:0.6,atkM:1.3,spdM:1.4,skills:[{name:"Quick Slash",cd:0,mult:1.1,aoe:false},{name:"Backstab",cd:3,mult:2.0,aoe:false},{name:"Smoke Bomb",cd:5,mult:0.6,aoe:true,eff:"cr_delay",effC:40}]},
];
const ENEMY_EMOJI={hero:"🧙",wolf:"\uE064",tiger:"\uE065",wraith:"\uE066",wind:"\uE067",dragon:"\uE068",thunder_g:"\uE069",phoenix:"\uE06A",celestial:"\uE06B",void_g:"\uE06C",ancient:"\uE06D",golem:"\uE06E",sprite:"\uE06F",bat:"\uE070",archer:"\uE071",hawk:"\uE072",serpent:"\uE073",shade:"\uE074",leech:"\uE075",nightmare:"\uE076",e_knight:"\uE077",e_mage:"\uE078",e_healer:"\uE079",e_assassin:"\uE07A",dream_boss:"\uE07B",hb_drake:"\uE07C",hb_wyvern:"\uE07D",hb_guardian:"\uE07E",hb_tortoise:"\uE07F",hb_phoenix:"\uE080",hb_wind:"\uE081",hb_shadow:"\uE082",hb_wraith:"\uE083"};
const ENEMY_ICON_UNKNOWN="\uE084";
const ELITE_EMOJI=ENEMY_EMOJI;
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
const HUNT_ESSENCE=[1,2,3,4];          // Hunt Essence per boss kill, +1 per trial seal
// v1.0.7 (D10): optional trial seals — each makes the boss harder, gives +1 Essence and +4% to raise each drop one rarity
const HUNT_SEALS=[
  {id:"fury",name:"Fury",icon:"\uE057",desc:"Boss ATK +25%"},
  {id:"bulwark",name:"Bulwark",icon:"\uE058",desc:"Boss HP +30%"},
  {id:"haste",name:"Swiftness",icon:"⏩",desc:"Boss SPD +15%"},
  {id:"escort",name:"Escort",icon:"\uE05D",desc:"An elite guards the boss"}];
// v1.0.7: what each boss special does and how to prepare for it (Hunt preparation screen, Encyclopedia)
const BOSS_SPECIALS={
  shield:{fx:"shield",name:"Shield",desc:"Starts each fight with a shield of 20% max HP",prep:"Pierce or DEF Break skills, multi-hit skills"},
  dual_atk:{fx:"dual_atk",name:"Dual Attack",desc:"30% chance to strike again at 70% after its basic attack",prep:"DEF, dodge, CR Delay on the boss"},
  aoe_resist:{fx:"aoe_resist",name:"AoE Resist",desc:"AoE and semi-AoE skills deal 50% damage to it",prep:"Strong single-target skills"},
  revive:{fx:"revive",name:"Revive",desc:"Comes back once with 30% HP",prep:"Keep a strong skill for the second life; Heal Block"},
  reflect:{fx:"reflect",name:"Reflect",desc:"15% of the damage you deal comes back to you (cannot kill you)",prep:"Healing, lifesteal, fewer heavier hits"}};
const MILESTONE_SPECIALS=["shield","dual_atk","aoe_resist","revive","reflect"];
function applySpecials(e,specials){
  return{...e,specials,hasRevive:specials.includes("revive"),revived:false,hasShield:specials.includes("shield"),
    ...(specials.includes("shield")?{shield:Math.round(e.maxHp*0.2),maxShield:Math.round(e.maxHp*0.2)}:{}),
    hasDualAtk:specials.includes("dual_atk"),hasAoeResist:specials.includes("aoe_resist"),hasReflect:specials.includes("reflect")};
}
function huntBossOf(huntGroup,stage,hunt){
  const bi=hunt&&hunt.boss!=null?hunt.boss:stage%huntGroup.bosses.length;
  return huntGroup.bosses[bi%huntGroup.bosses.length];
}
function makeHuntBoss(huntGroup,diffIdx,stage,hunt){
  const diff=HUNT_DIFF[diffIdx]||HUNT_DIFF[0];
  const boss=huntBossOf(huntGroup,stage,hunt);
  // v6.6.5: Scale using equivalent endless stage formula
  const eqS=diff.eqStage;
  const em=enemyDefEm(eqS,"endless"),sc=enemyScale(eqS,"endless"),rawSpd=62+eqS*5.5+1.2;
  const maxHp=Math.round((108+eqS*30)*ENEMY_CURVE.bossHp*boss.hpM*sc.hp);
  return{id:uid(),isBoss:true,isHuntBoss:true,defId:boss.id,name:boss.name,color:boss.color,
    elemId:hunt?.el||BOSS_ELEMS[stage%5],   // v1.1.4: drawn anew for every hunt (it was always Water)
    specials:boss.specials||[],
    hp:maxHp,maxHp,
    atk:Math.round((10.3+eqS*4.5)*ENEMY_CURVE.bossAtk*boss.atkM*sc.atk),spd:capEnemySpd(Math.round(rawSpd*boss.spdM)),
    def:Math.round((2+eqS*2.5)*em),skills:boss.skills,skillCds:boss.skills.map(()=>0),
    cr:0,dotTurns:0,dotDmg:0,poisonStacks:0,poisonDur:0,stunned:false,enraged:false,spdDown:0,shield:0,maxShield:0,defBreakTurns:0,
    // v6.4.4.2: Special abilities
    hasRevive:boss.specials?.includes("revive"),revived:false,
    hasShield:boss.specials?.includes("shield"),
    // v1.0.3: "shield" special — starts with a shield of 20% max HP
    ...(boss.specials?.includes("shield")?{shield:Math.round(maxHp*0.2),maxShield:Math.round(maxHp*0.2)}:{}),
    hasDualAtk:boss.specials?.includes("dual_atk"),
    hasAoeResist:boss.specials?.includes("aoe_resist"),hasReflect:boss.specials?.includes("reflect")};
}
// v1.0.7: trial seals change the Hunt boss after it is made
function sealBoss(b,seals){
  if(!seals||!seals.length)return b;let o={...b};
  if(seals.includes("fury"))o.atk=Math.round(o.atk*1.25);
  if(seals.includes("bulwark")){const k=1.3;o.hp=Math.round(o.hp*k);o.maxHp=Math.round(o.maxHp*k);if(o.maxShield){o.shield=Math.round(o.shield*k);o.maxShield=Math.round(o.maxShield*k)}}
  if(seals.includes("haste"))o.spd=Math.round(o.spd*1.15);
  return o;
}
function rollHuntRarity(diffIdx,seals){
  const w=HUNT_RARITY[diffIdx]||HUNT_RARITY[0];const tot=w.reduce((a,b)=>a+b,0);
  let r=_globalRng.next()*tot,ri=0;for(let i=0;i<w.length;i++){r-=w[i];if(r<=0){ri=i;break}}
  const cap=diffIdx>=2?5:3;const n=(seals||[]).length;
  if(n&&ri<cap&&_globalRng.chance(4*n))ri++;
  return RARITIES[Math.min(ri,cap)];
}
function makeHuntLoot(huntGroup,diffIdx,stage,hunt){
  // v6.6.5: Hunt drops ONLY equipment (from group sets) + stones (very rare). Nothing else.
  // v1.0.7 (D8): every piece belongs to the set chosen before the Hunt; rarity follows HUNT_RARITY
  const loots=[];const setPool=huntGroup.sets;
  const setId=hunt&&setPool.includes(hunt.set)?hunt.set:null;
  const count=diffIdx>=2?rng(2,3):rng(1,2);
  for(let i=0;i<count;i++)loots.push(makeEquip(stage,"endless",{rarity:rollHuntRarity(diffIdx,hunt?.seals),setId:setId||_globalRng.pick(setPool)}));
  // v6.6.7: Reduced stone drop rates — fixed lr reference
  if(_globalRng.chance(1.5))loots.push(makeEnhanceStone());
  if(_globalRng.chance(0.8))loots.push(makeReforgeStone());
  return loots;
}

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

