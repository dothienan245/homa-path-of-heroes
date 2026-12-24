// v1.1.5b — the upgrade branches of the eleven common arts, one table for every skill. A fused skill uses the table of the main art, because its body is that art's skill.
// The first branch of a milestone is power, the second is a mechanic. A mechanic that is worth less than power alone brings half of the usual power with it (half).
const _pow=q=>m=>({...m,power:+(m.power*(1+q/100)).toFixed(3)});
const T1_BRANCHES=(()=>{
  const set=o=>m=>({...m,...o}),add=(k,v,from=0)=>m=>({...m,[k]:(m[k]||from)+v}),less=(n,min=1)=>m=>({...m,cd:Math.max(min,m.cd-n)}),all=(...f)=>m=>f.reduce((x,g)=>g(x),m);
  const crit=(a,b)=>all(add("bonusCrit",a),add("bonusCritD",b)),eff=(id,c)=>set({eff:id,effChance:c}),eff2=(id,c)=>set({eff2:id,eff2Chance:c}),area=q=>all(set({aoe:true}),_pow(q));
  const HALF={5:8,10:15,15:25},half=f=>({half:f});
  // one skill: for +5, +10 and +15 the two branches as name, what it does (a number = that much power), name, what it does
  const tbl=(...rows)=>Object.fromEntries(rows.map(([n1,a,n2,b],i)=>{const L=[5,10,15][i],f=x=>typeof x==="number"?_pow(x):x.half?all(x.half,_pow(HALF[L])):x;return[L,[{n:n1,f:f(a)},{n:n2,f:f(b)}]]}));
  const art=(s1,s2,s3)=>({0:s1,1:s2,2:s3});
  return{
    thunder:art(
      tbl(["Surge",18,"Chain",half(eff("spd_down",35))],["Voltage",30,"Paralyze",half(eff("stun",20))],["Judgment",50,"Overload",area(40)]),
      tbl(["Wide Arc",15,"Slow Pulse",half(add("effChance",30))],["Cascade",25,"CR Delay",half(add("crDelay",20))],["Tempest",45,"Storm Eye",half(all(less(2),add("effChance",20)))]),
      tbl(["Thunder God",15,"Shock Wave",add("effChance",15)],["Wrath",30,"CR Push",half(add("crPush",30))],["Annihilation",50,"Perma-stun",all(add("effChance",20),less(2,2))])),
    flame:art(
      tbl(["Scorch",18,"Ember",half(add("burnDur",1,3))],["Blaze",28,"Melt",half(add("defShred",25))],["Inferno",50,"Ignition",set({detonates:true})]),
      tbl(["Impact",15,"Shatter",half(crit(10,20))],["Devastate",30,"Execute",half(add("execute",80))],["Obliterate",50,"Meteor Shower",all(less(2,2),area(-10))]),
      tbl(["Wildfire",15,"Spread",half(add("burnDur",1,3))],["Firestorm",25,"Ash",half(add("defShred",20))],["Apocalypse",45,"Purgatory",half(all(less(2,2),add("burnDur",2,3)))])),
    void:art(
      tbl(["Phase",18,"Flicker",half(crit(10,20))],["Warp",28,"Mirage",add("crPush",15)],["Dimension",50,"Shadow Kill",half(add("bonusCritD",50))]),
      tbl(["Blur",15,"Afterimage",set({doubleDodge:true})],["Vanish",25,"Stealth",half(add("bonusCritD",40))],["Phantom",45,"Assassinate",less(2)]),
      tbl(["Tear",15,"Warp Field",half(add("effChance",30))],["Rift",30,"Collapse",half(eff2("stun",25))],["Oblivion",50,"Event Horizon",less(3,2)])),
    iron:art(
      tbl(["Temper",18,"Counter",add("counterChance",10)],["Harden",28,"Fortify",half(set({defScale:1.15}))],["Titan",50,"Unbreakable",half(add("dmgReduce",12))]),
      tbl(["Thick Skin",add("buffMult",.2,1),"Reflect",add("reflectPct",30)],["Fortress",add("buffMult",.3,1),"Taunt",all(set({taunt:true}),add("hpRegen",1.5))],["Aegis",all(add("buffMult",.5,1),less(2)),"Immunity",all(set({cleanse:true}),less(2))]),
      tbl(["Tremor",15,"Aftershock",add("effChance",15)],["Fissure",25,"CR Delay",half(add("crDelay",30))],["Cataclysm",45,"Earth Shatter",half(less(3,2))])),
    heaven:art(
      tbl(["Siphon",18,"Leech",half(add("drainPct",5,18))],["Devour",30,"Regen",add("regen",5)],["Consume",50,"Soul Link",half(all(add("drainPct",10,18),add("regen",3)))]),
      tbl(["Curse",15,"Decay",half(all(add("effChance",20),add("poisonDur",1,3)))],["Plague",25,"Weakness",half(add("atkDebuff",15))],["Pestilence",45,"Death Mark",half(less(2))]),
      tbl(["Abyss",15,"Deep Drain",add("drainPct",7,12)],["Void Maw",30,"Soul Rip",half(eff2("heal_block",60))],["Rapture",50,"Eternity",half(less(3,2))])),
    poison:art(
      tbl(["Toxin",18,"Numb",half(eff2("spd_down",40))],["Viper",28,"Corrode",half(add("defShred",30))],["Lethal",50,"Pandemic",half(set({spreadPoison:true}))]),
      tbl(["Gas",15,"Miasma",half(add("poisonDur",2,3))],["Toxic",25,"Weaken",add("atkDebuff",20)],["Blight",all(_pow(45),less(1)),"Suffocate",less(2)]),
      tbl(["Eruption",15,"Decay",set({debuffMult:.5})],["Pandemic",30,"Necrosis",half(all(set({keepPoison:true}),_pow(10)))],["Extinction",50,"Omega Plague",half(less(3,2))])),
    mountain:art(
      tbl(["Boulder",18,"Crush",half(add("defIgnore",20))],["Landslide",28,"Provoke",half(all(set({provoke:50}),_pow(10)))],["Earthquake",50,"Colossus",add("hpScale",4)]),
      tbl(["Granite",m=>({...m,defShieldPct:Math.round(m.defShieldPct*1.2)}),"Endure",set({buffDur:3})],["Diamond",m=>({...m,defShieldPct:Math.round(m.defShieldPct*1.3)}),"Absorb",add("healPct",10)],["Immovable",m=>({...m,defShieldPct:Math.round(m.defShieldPct*1.5)}),"Rebirth",set({revive:true})]),
      tbl(["Rumble",15,"Quake",half(add("effChance",15))],["Seismic",25,"CR Delay",half(add("crDelay",30))],["Tectonic",45,"World End",half(less(3,2))])),
    star:art(
      tbl(["Meteor",18,"Twinkle",half(crit(10,20))],["Comet",28,"Light Speed",add("spdBonus",15)],["Celestial",50,"Black Hole",half(add("crDelay",35))]),
      tbl(["Nova",15,"Cosmic Ray",half(crit(10,20))],["Pulsar",25,"Gravity",half(add("crDelay",30))],["Quasar",45,"Wormhole",half(less(2))]),
      tbl(["Gamma",15,"Flare",half(add("bonusCritD",25))],["Hypernova",30,"Collapse",half(add("bonusCritD",40))],["Big Bang",all(_pow(50),less(3,3)),"Infinity",half(all(add("bonusCritD",50),less(3,3)))])),
    blood:art(
      tbl(["Fang",18,"Bleed",add("drainPct",5,18)],["Predator",28,"Hunger",add("drainPct",10,18)],["Apex",50,"Vampiric",half(all(set({healOnKill:true}),add("drainPct",8,18)))]),
      tbl(["Crimson",15,"Tide",add("drainPct",8,12)],["Blood Bath",25,"Life Tap",add("selfHeal",8)],["Tsunami",45,"Bloodlust",half(less(2))]),
      tbl(["Offering",15,"Blood Price",half(add("hpCostReduce",8))],["Immolate",30,"Martyr",half(add("bonusCritD",45))],["Ragnarok",50,"Phoenix Blood",set({revive:true})])),
    chaos:art(
      tbl(["Flux",18,"Madness",half(add("bonusEff",20))],["Disorder",28,"Insanity",half(add("effChance",20))],["Anarchy",50,"Void Rift",half(set({multiDebuff:true}))]),
      tbl(["Distortion",15,"Warp",half(add("effChance",30))],["Anomaly",25,"Time Stop",half(eff2("stun",20))],["Paradox",45,"Dim Rip",half(less(2,2))]),
      tbl(["Rift",15,"Gravity",half(add("effChance",15))],["Collapse",30,"Mind Break",half(add("bonusEff",20))],["Omega",50,"Reality Warp",half(set({multiDebuff:true}))])),
    dream:art(
      tbl(["Haunt",18,"Dread",half(add("bonusEff",20))],["Terror",28,"Paranoia",half(add("effChance",35))],["Insomnia",50,"Madness",half(set({multiDebuff:true}))]),
      tbl(["Veil",15,"Confuse",half(add("effChance",30))],["Illusion",25,"Mirage",half(add("crDelay",20))],["Phantom",45,"Sleep Walk",half(less(2))]),
      tbl(["Psyche",15,"Fear",add("effChance",20)],["Delirium",30,"Hex",half(eff2("heal_block",60))],["Oblivion",50,"Dream Cage",all(add("effChance",15),less(2,2))]))};
})();
