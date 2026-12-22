// v6.4.4.2: Buff pool overhauled — effects, special stats, meta-aligned
const BUFF_POOL=[
  // Common: basic stats
  {id:"bf_atk1",name:"Fierce Qi",icon:"\uE039",desc:"+5% ATK",rarity:"common",stat:"atkPct",val:5},
  {id:"bf_hp1",name:"Iron Body",icon:"\uE03A",desc:"+8% HP, +3% DEF",rarity:"common",stat:"hpPct",val:8,extra:{defPct:3}},
  {id:"bf_spd1",name:"Swift Step",icon:"\uE03B",desc:"+8 SPD",rarity:"common",stat:"spd",val:8},
  {id:"bf_def1",name:"Stone Shell",icon:"\uE03C",desc:"+5% DEF, +3 DEF",rarity:"common",stat:"defPct",val:5,extra:{defFlat:3}},
  // Uncommon: enhanced stats
  {id:"bf_atk2",name:"War Spirit",icon:"\uE03D",desc:"+12% ATK, +5% CRT",rarity:"uncommon",stat:"atkPct",val:12,extra:{critR:5}},
  {id:"bf_hp2",name:"Jade Skin",icon:"\uE03E",desc:"+12% HP, +4% RES",rarity:"uncommon",stat:"hpPct",val:12,extra:{effRes:4}},
  {id:"bf_spd2",name:"Wind Walk",icon:"\uE03F",desc:"+15 SPD, +5% CRT",rarity:"uncommon",stat:"spd",val:15,extra:{critR:5}},
  {id:"bf_def2",name:"Turtle Guard",icon:"\uE040",desc:"+10% DEF, +5% HP",rarity:"uncommon",stat:"defPct",val:10,extra:{hpPct:5}},
  // Rare: effects & special stats
  {id:"bf_crit",name:"Eagle Eye",icon:"\uE041",desc:"+8% CRT, +12% CDM",rarity:"rare",stat:"critR",val:8,extra:{critD:12}},
  {id:"bf_pierce",name:"Armor Break",icon:"\uE042",desc:"+8% pierce, +5% ATK",rarity:"rare",stat:"pierce",val:8,extra:{atkPct:5}},
  {id:"bf_drain",name:"Blood Pact",icon:"\uE043",desc:"+5% lifesteal, +8% HP",rarity:"rare",stat:"lifesteal",val:5,extra:{hpPct:8}},
  {id:"bf_eff",name:"Sage Mind",icon:"\uE044",desc:"+12% EFF, +5% RES",rarity:"rare",stat:"eff",val:12,extra:{effRes:5}},
  {id:"bf_shield",name:"Aegis Ward",icon:"\uE045",desc:"+10% max shield, +8% DEF",rarity:"rare",stat:"defPct",val:8,extra:{shieldPct:10}},
  // Epic: powerful effects
  {id:"bf_burst",name:"Killing Intent",icon:"\uE046",desc:"+18% ATK, +10% CDM, +5% pierce",rarity:"epic",stat:"atkPct",val:18,extra:{critD:10,pierce:5}},
  {id:"bf_tank",name:"Immortal Body",icon:"\uE047",desc:"+15% HP, +12% DEF, +5% DMG reduce",rarity:"epic",stat:"hpPct",val:15,extra:{defPct:12,dmgReduce:5}},
  // Legend: game-changing
  {id:"bf_all",name:"Heavenly Dao",icon:"\uE048",desc:"+10% ATK+HP, +8 SPD, +5% CRT",rarity:"legend",stat:"all",val:10,extra:{spd:8,critR:5}},
  // v6.6.5: New effect-based buffs
  {id:"bf_regen",name:"Living Qi",icon:"\uE049",desc:"+3% HP Regen/turn, +8% HP",rarity:"rare",stat:"hpPct",val:8,extra:{hpRegen:3}},
  {id:"bf_counter",name:"Iron Will",icon:"\uE04A",desc:"+8% counter chance, +5% DEF",rarity:"rare",stat:"defPct",val:5,extra:{counterChance:8}},
  {id:"bf_dodge",name:"Ghost Step",icon:"\uE04B",desc:"+6% dodge, +8 SPD",rarity:"epic",stat:"spd",val:8,extra:{dodgeChance:6}},
];
function rollBuffChoices(){
  const pool=[...BUFF_POOL];const picks=[];
  for(let i=0;i<3&&pool.length>0;i++){
    const w=pool.map(b=>{const ri=RARITIES.indexOf(b.rarity);return Math.max(1,8-ri*1.5)});
    const tot=w.reduce((a,b)=>a+b,0);let r=_globalRng.next()*tot;
    for(let j=0;j<pool.length;j++){r-=w[j];if(r<=0){picks.push(pool.splice(j,1)[0]);break}}
  }
  return picks;
}
function applyBuff(s,buff){return{...s,buffs:[...(s.buffs||[]),{...buff}]}}
function getBuffBonuses(buffs){return inBattle(2,buffs,_buffBonuses)}
function _buffBonuses(buffs){
  // v1.0.2: added dmgReduce, shieldPct, hpRegen, counterChance, dodgeChance (buffs that grant them were ignored)
  const b={atkPct:0,hpPct:0,spd:0,defFlat:0,defPct:0,critR:0,critD:0,eff:0,effRes:0,lifesteal:0,pierce:0,dmgReduce:0,shieldPct:0,hpRegen:0,counterChance:0,dodgeChance:0,healPow:0};   // v1.1.1: healPow (PvP rules)
  (buffs||[]).forEach(bf=>{if(bf.stat==="all"){b.atkPct+=bf.val;b.hpPct+=bf.val;b.spd+=5}else if(b[bf.stat]!==undefined)b[bf.stat]+=bf.val;
    // v6.4.4.2: Handle extra stats from buffs
    if(bf.extra)Object.entries(bf.extra).forEach(([k,v])=>{if(b[k]!==undefined)b[k]+=v})});
  return b;
}

