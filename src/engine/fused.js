// ═══ v1.1.5b — FUSED SKILLS (T2) ═══
// Main art + second art. A fused skill is the main art's skill of that slot, whole: its type, its effect, its shields. It hits harder and comes back sooner,
// and it carries one mechanic of the second art — the rider. Which of the three riders it is depends on the second art's skill that went into it.
// An art fused with itself has no rider and gets more power instead. The order of the two arts counts: A + B is not B + A.
const FUSE_POW=1.12,FUSE_SELF=1.18;
// what the second art adds: [field, on S1, on S2 and S3]. S1 is used about three times as often, so it gets less. eff3 = an effect of its own beside the skill's
const RIDERS={
  thunder:[["bonusCrit",8,20],["spd_down",12,30],["stun",5,15]],
  flame:[["burn",25,60],["bonusCritD",15,35],["defShred",8,18]],
  void:[["defIgnore",15,30],["proactiveShield",1,5],["crDelay",8,20]],
  iron:[["counterChance",4,6],["selfHeal",1,4],["stun",5,15]],
  heaven:[["lifestealBonus",3,8],["poison",10,40],["selfHeal",1,4]],
  poison:[["poison",10,40],["atkDebuff",8,18],["defShred",8,18]],
  mountain:[["defIgnore",15,30],["proactiveShield",1,5],["stun",5,15]],
  star:[["defIgnore",15,30],["bonusCrit",8,20],["bonusCritD",15,35]],
  blood:[["lifestealBonus",3,8],["selfHeal",1,4],["execute",20,40]],
  chaos:[["stun",5,15],["crDelay",8,20],["lifestealBonus",3,8]],
  dream:[["spd_down",12,30],["atkDebuff",8,18],["stun",5,15]]};
const RIDER_FX=["burn","poison","stun","spd_down"];
// a Burn or Poison rider has half the damage and EFF does not raise its chance: on a hero built for damage over time it was worth more than the skill it rides on
const riderDot=f=>f==="burn"||f==="poison";
// the rider that fits: a skill that ignores DEF already takes CRT, Fortify hits nobody and takes something for the hero
function riderFor(body,idB,slot,k){
  let r=RIDERS[idB]?.[k];if(!r)return null;
  if(r[0]==="defIgnore"&&(body.type.includes("pierce")||body.type==="detonate"))r=["bonusCrit",8,20];
  if(body.type==="def_shield"&&!["selfHeal","proactiveShield","counterChance"].includes(r[0]))r=r[0]==="lifestealBonus"?["selfHeal",1,4]:["crPush",8,15];
  return[r[0],slot===0?r[1]:r[2]]}
const rideOn=(m,[f,v])=>RIDER_FX.includes(f)?{...m,eff3:f,eff3Chance:Math.min(100,(m.eff3Chance||0)+v)}:{...m,[f]:(m[f]||0)+v};
function fusedSkill(a,b,slot,k){
  const A=MARTIAL_SCHOOLS[a],B=MARTIAL_SCHOOLS[b],m=A?.moves[slot],second=B?.moves[k];if(!m||!second||A.special||B.special||(a===b&&k!==slot))return null;
  const self=a===b,q=self?FUSE_SELF:FUSE_POW,wa=m.name.split(" ")[0],hits=m.power>0;
  const o={...m,id:`t2_${a}_${b}_${slot}_${k}`,name:self?`${wa} Mastery`:`${wa}·${second.name.split(" ")[0]}`,desc:"",tier:2,
    parentA:{school:a,slot},parentB:{school:b,slot:k},
    cd:slot===0?0:hits?Math.max(1,Math.floor((m.cd||0)*.9)):m.cd,
    power:m.type==="buff_def"?q:+((m.power||0)*q).toFixed(3)};   // Iron Skin also strikes once it is fused
  if(m.defShieldPct)o.defShieldPct=Math.round(m.defShieldPct*q);if(m.hpRegen)o.hpRegen=self?2.5:2.3;
  const r=self?null:riderFor(m,B.id,slot,k);return r?rideOn(o,r):o}
const T2_SKILL_LIB=(()=>{const lib={},all=[];
  MARTIAL_SCHOOLS.forEach((A,a)=>MARTIAL_SCHOOLS.forEach((B,b)=>{const L=[];for(let s=0;s<3;s++)for(let k=0;k<3;k++){const x=fusedSkill(a,b,s,k);if(x)L.push(x)}
    if(L.length){lib[`${a}_${b}`]=L;all.push(...L)}}));
  lib._all=all;return lib})();
// the branches of one skill of an art. A fused skill follows its main art; at +10 its second branch doubles the rider
const riderOf=m=>m&&m.parentA&&m.parentB&&m.parentA.school!==m.parentB.school?riderFor(MARTIAL_SCHOOLS[m.parentA.school].moves[m.parentA.slot],MARTIAL_SCHOOLS[m.parentB.school].id,m.parentA.slot,m.parentB.slot):null;
function skillBranches(schoolId,i,m){const t=SCHOOL_MAP[schoolId]?.branches?.[i],r=riderOf(m);if(!t||!r)return t||null;
  return{...t,10:[t[10][0],{n:"Resonance",f:x=>{const y=rideOn(x,r);return y.power>0?_pow(20)(y):y}}]}}
function martialBranches(art){if(!art)return null;const id=(art.tier||1)>=2&&art.schoolIdA||art.schoolId;if(!SCHOOL_MAP[id]?.branches)return null;
  return{0:skillBranches(id,0,art.moves?.[0]),1:skillBranches(id,1,art.moves?.[1]),2:skillBranches(id,2,art.moves?.[2])}}
