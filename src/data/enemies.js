// v1.1.6e — the creatures of Story and Endless, and how they grow with the stage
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
const ENEMY_ICON_UNKNOWN="\uE084";   // v1.1.5: every enemy has its own picture; this sign is for one without
// v1.1.4: how much HP and ATK an enemy of stage S has. Endless and Hunts follow one curve that keeps pace with a hero's growth: at the stage where a hero gets
// stuck an ordinary enemy takes a few hits, not half of one. Every enemy keeps its own character (hpM, atkM) around that average. Story has a gentler slope.
const ENEMY_CURVE={hp:[900,66],atk:[110,22,.33],bossHp:.75,bossAtk:.8,storyHp:.9,storyAtk:.08};
// v6.6.7: Round-based turn order — build ordered list of all actors in a round
// v1.0.3: CR gauge (ATB). Every unit's CR fills at SPD/1000 per tick; at 100 it acts and drops to 0.
// Higher SPD = more turns. CR Push / CR Delay add or remove CR directly (CR can go down to −50).
// Tuned by simulation against 1.0.2 (tests/e2e/sim.py): enemy SPD soft cap 100, excess counts 25%; enemy CR Push = 30.
const ENEMY_SPD_SOFT=100,ENEMY_SPD_OVER=0.25;   // enemy SPD above 100 counts 25% (keeps Endless enemies near player speed)
// v1.1.4: a wave cannot last for ever. A sturdy hero and a healing enemy could keep each other alive for hours; from the hero's 40th turn in a wave the enemies' ATK grows 10% a turn
const FURY_FROM=40,FURY_STEP=.1;
// v1.0.7: what each boss special does and how to prepare for it (Hunt preparation screen, Encyclopedia)
const BOSS_SPECIALS={
  shield:{fx:"shield",name:"Shield",desc:"Starts each fight with a shield of 20% max HP",prep:"Pierce or DEF Break skills, multi-hit skills"},
  dual_atk:{fx:"dual_atk",name:"Dual Attack",desc:"30% chance to strike again at 70% after its basic attack",prep:"DEF, dodge, CR Delay on the boss"},
  aoe_resist:{fx:"aoe_resist",name:"AoE Resist",desc:"AoE and semi-AoE skills deal 50% damage to it",prep:"Strong single-target skills"},
  revive:{fx:"revive",name:"Revive",desc:"Comes back once with 30% HP",prep:"Keep a strong skill for the second life; Heal Block"},
  reflect:{fx:"reflect",name:"Reflect",desc:"15% of the damage you deal comes back to you (cannot kill you)",prep:"Healing, lifesteal, fewer heavier hits"}};
const MILESTONE_SPECIALS=["shield","dual_atk","aoe_resist","revive","reflect"];
// v1.1.6e: the plain numbers of a creature: [at the start, per stage, per wave]. Its own character (hpM, atkM, spdM) and ENEMY_CURVE come on top
const ENEMY_BASE={
  boss:{hp:[100,30,8],atk:[9,4.5,1.3],spd:[88,4.5,1],def:[2,2.5]},
  minion:{hp:[42,14,4],atk:[5,3.2,.9],spd:[75,3.2,.5],def:[1,1.4]},
  elite:{hp:[70,22,6],atk:[7,4,1.1],spd:[82,3.5],def:[1.5,2]}};
const ELITE_FROM=4,ELITE_CHANCE=40;        // from this stage on an elite joins a wave this often (%)
const MILESTONE_HP=1.3;                    // the boss of every tenth Endless stage
const BOSS_SHIELD_FROM=30,BOSS_SHIELD=.15; // Endless: from this stage bosses carry a shield of this share of their HP
