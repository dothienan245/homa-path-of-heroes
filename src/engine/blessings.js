// v1.1.4 BLESSING TREE — one pick at every rank-up (Lv.10 → Lv.90), the same choices for everybody and no luck.
// Lv.10 picks a path, Lv.20 a school of that path, Lv.30–80 are shared by all paths, Lv.90 is the peak of the path.
// A blessing changes stats or adds its own mechanic; it never changes a skill.
// The same numbers count everywhere, duels included. t(v) writes the text, so the text cannot drift from the numbers.
const BLESS_KEYS=["atkPct","hpPct","spd","defFlat","defPct","critR","critD","eff","effRes","lifesteal","pierce","dmgReduce","shieldPct","hpRegen","counterChance","dodgeChance","healPow",
  "dmgPct","extraTurn","reflect","fortify","ramp","opener","crStart","lowHeal","lowGuard","lowPower","foeHigh","foeLow","foeStrong","crHit","crCrit","firstCrit","fury","leech","undying","nthHit","perSpd","crPull","dodgeFirst"];
const BLESS_TIERS=[
  {lv:10,q:"Path"},{lv:20,q:"School"},{lv:30,q:"When a battle starts"},{lv:40,q:"Foundation"},{lv:50,q:"When you are below half HP"},
  {lv:60,q:"Effects"},{lv:70,q:"Against which enemy"},{lv:80,q:"Tempo"},{lv:90,q:"Peak"}];
const BLESS_PATHS=["Offense","Defense","Speed"];
const _b=(id,name,icon,s,t,mech)=>({id,name,icon,tier:+id[1],path:id.length===5?+id[3]:0,n:+id[id.length-1],s,t,mech:!!mech});
const BLESS_NODES=[
  _b("b1.1","Assault","\uE027",{dmgPct:16},v=>`+${v.dmgPct}% DMG`),
  _b("b1.2","Guard","\uE03D",{dmgReduce:8},v=>`-${v.dmgReduce}% DMG taken`),
  _b("b1.3","Haste","\uE03B",{spd:12},v=>`+${v.spd} SPD`),
  _b("b2.11","Keen Edge","\uE041",{critR:12,critD:30},v=>`+${v.critR}% CRT, +${v.critD}% CDM`),
  _b("b2.12","Armor Breaker","\uE042",{pierce:25,dmgPct:15},v=>`+${v.pierce}% pierce, +${v.dmgPct}% DMG`),
  _b("b2.13","Battle Trance","\uE039",{ramp:8},v=>`Each turn you take adds +${v.ramp}% DMG, up to 5 times per battle`,1),
  _b("b2.21","Rampart","\uE045",{shieldPct:7,hpPct:5},v=>`Start each battle with a shield of ${v.shieldPct}% max HP, +${v.hpPct}% HP`),
  _b("b2.22","Riposte","\uE04A",{counterChance:12,defPct:6},v=>`+${v.counterChance}% counter chance, +${v.defPct}% DEF`),
  _b("b2.23","Evergreen","\uE00C",{hpRegen:.7,hpPct:6},v=>`Recover ${v.hpRegen}% max HP each turn, +${v.hpPct}% HP`),
  _b("b2.31","Second Wind","\uE03F",{extraTurn:12},v=>`${v.extraTurn}% chance to act again after your turn`,1),
  _b("b2.32","Pressure","\uE022",{crPull:16},v=>`Your hits push the target back ${v.crPull}% CR`,1),
  _b("b2.33","Mist Step","\uE007",{dodgeChance:12},v=>`+${v.dodgeChance}% dodge`),
  _b("b3.1","First Guard","\uE040",{shieldPct:5},v=>`Shield of ${v.shieldPct}% max HP`),
  _b("b3.2","Quick Start","\uE057",{crStart:45},v=>`+${v.crStart}% CR after your first turn`,1),
  _b("b3.3","Opening Force","\uE016",{opener:32},v=>`+${v.opener}% DMG in your first 3 turns`,1),
  _b("b4.1","Strength","\uE03A",{atkPct:35},v=>`+${v.atkPct}% ATK`),
  _b("b4.2","Vitality","\uE043",{hpPct:18},v=>`+${v.hpPct}% HP`),
  _b("b4.3","Toughness","\uE03C",{defPct:36},v=>`+${v.defPct}% DEF`),
  _b("b5.1","Relief","\uE08B",{lowHeal:10},v=>`Once per battle, heal ${v.lowHeal}% max HP at the start of your turn`,1),
  _b("b5.2","Hold Firm","\uE03E",{lowGuard:18},v=>`-${v.lowGuard}% DMG taken`,1),
  _b("b5.3","Backlash","\uE00A",{lowPower:42},v=>`+${v.lowPower}% DMG`,1),
  _b("b6.1","Insight","\uE06D",{eff:35,dmgPct:8},v=>`+${v.eff}% EFF, +${v.dmgPct}% DMG`),
  _b("b6.2","Composure","\uE062",{effRes:35,dmgReduce:6},v=>`+${v.effRes}% RES, -${v.dmgReduce}% DMG taken`),
  _b("b6.3","Clear Mind","\uE044",{fortify:3,spd:6},v=>`Debuffs cannot land on you in the first ${v.fortify} turns of a battle, +${v.spd} SPD`,1),
  _b("b7.1","Breakthrough","\uE005",{foeHigh:50},v=>`+${v.foeHigh}% DMG to enemies above 70% HP`,1),
  _b("b7.2","Finisher","\uE082",{foeLow:55},v=>`+${v.foeLow}% DMG to enemies below 70% HP`,1),
  _b("b7.3","Giant Slayer","\uE07B",{foeStrong:38},v=>`+${v.foeStrong}% DMG to elites, bosses and other heroes`,1),
  _b("b8.1","Fleetness","\uE06B",{spd:12},v=>`+${v.spd} SPD`),
  _b("b8.2","Reaction","\uE01C",{crHit:5},v=>`+${v.crHit}% CR each time you are hit`,1),
  _b("b8.3","Momentum","\uE017",{crCrit:12},v=>`+${v.crCrit}% CR after a turn with a critical hit`,1),
  _b("b9.11","First Blood","\uE05E",{firstCrit:120},v=>`Your first attack in each battle always crits and deals +${v.firstCrit}% DMG`,1),
  _b("b9.12","Frenzy","\uE065",{fury:90},v=>`The less HP you have, the harder you hit: up to +${v.fury}% DMG`,1),
  _b("b9.13","Life Drinker","\uE070",{leech:1.5},v=>`Heal ${v.leech}% max HP after every turn in which you deal damage`,1),
  _b("b9.21","Undying","\uE072",{undying:40},v=>`Once per stage or duel, a killing blow leaves you with ${v.undying}% HP instead`,1),
  _b("b9.22","Thornmail","\uE01B",{reflect:25,dmgReduce:11},v=>`Reflect ${v.reflect}% of the damage you take, -${v.dmgReduce}% DMG taken`),
  _b("b9.23","Golden Body","\uE047",{nthHit:5},v=>`Every ${v.nthHit}th hit you take does nothing`,1),
  _b("b9.31","Godspeed","\uE003",{perSpd:7},v=>`+${v.perSpd}% DMG for every 10 SPD above 100`,1),
  _b("b9.32","Steal the Beat","\uE049",{crPull:18,spd:6},v=>`Your hits push the target back ${v.crPull}% CR, +${v.spd} SPD`,1),
  _b("b9.33","Shadow Self","\uE063",{dodgeFirst:1,dodgeChance:12},v=>`Dodge the first hit of each battle, +${v.dodgeChance}% dodge`,1),
];
const BLESS_MAP=Object.fromEntries(BLESS_NODES.map(n=>[n.id,n]));
const blessText=n=>n.t(n.s);
// what a hero has picked, one per rank at most; anything that is not on the tree (blessings from before v1.1.4) is left out
function blessPicks(buffs){const out=Array(9).fill(null);(buffs||[]).forEach(b=>{const n=b&&BLESS_MAP[b.id];if(n)out[n.tier-1]=n});return out}
const blessPath=picks=>picks[0]?picks[0].n:0;
// the three choices of a rank; ranks 2 and 9 depend on the path
function blessChoices(tier,path){return BLESS_NODES.filter(n=>n.tier===tier&&(!n.path||n.path===path))}
const blessOpen=cl=>REALM_RANK(cl||1);                                      // picks a hero of this level may have
const blessMissing=p=>Math.max(0,blessOpen(p.cl)-blessPicks(p.buffs).slice(0,blessOpen(p.cl)).filter(Boolean).length);
// picks a blessing. A new path at Lv.10 clears the picks bound to the old one (Lv.20 and Lv.90); picking is free, so they are chosen again (v1.1.4c)
function pickBlessing(buffs,id){const n=BLESS_MAP[id];if(!n)return buffs||[];const picks=blessPicks(buffs);
  if(n.path&&n.path!==blessPath(picks))return buffs||[];
  picks[n.tier-1]=n;
  if(n.tier===1)[2,9].forEach(t=>{const o=picks[t-1];if(o&&o.path!==n.n)picks[t-1]=null});
  return picks.filter(Boolean).map(x=>({id:x.id}))}
// the picks of a hero card are only valid as a whole: one per rank, no higher than the level allows, on one path (also checked by the server)
function blessProblem(ids,cl){if(!Array.isArray(ids)||ids.length>9)return"blessings";const ns=ids.map(id=>BLESS_MAP[id]);if(ns.some(n=>!n))return"blessings";
  if(new Set(ns.map(n=>n.tier)).size!==ns.length||ns.some(n=>n.tier>blessOpen(cl)))return"blessings";
  const root=ns.find(n=>n.tier===1);return ns.some(n=>n.path&&(!root||n.path!==root.n))?"blessings":null}
function getBuffBonuses(buffs){return inBattle(2,buffs,_buffBonuses)}
function _buffBonuses(buffs){
  const b={};BLESS_KEYS.forEach(k=>b[k]=0);
  (buffs||[]).forEach(bf=>{const n=BLESS_MAP[bf.id];if(n)Object.entries(n.s).forEach(([k,v])=>b[k]+=v)
  });
  return b;
}
// damage a blessing adds in this situation: bt = turns the hero has already taken in this battle
function blessDmgMult(cs,opts,spd){let p=0;const t=opts.tgt,hp=opts.hpPct??1,bt=opts.bt??cs.bt;
  if(bt!==undefined){if(cs.ramp)p+=cs.ramp*Math.min(5,bt);if(cs.opener&&bt<3)p+=cs.opener;if(cs.firstCrit&&bt===0)p+=cs.firstCrit}
  if(cs.lowPower&&hp<.5)p+=cs.lowPower;if(cs.fury)p+=cs.fury*(1-Math.min(1,Math.max(0,hp)));if(cs.perSpd)p+=cs.perSpd*Math.max(0,spd-100)/10;
  if(t&&t.maxHp){const r=t.hp/t.maxHp;if(cs.foeHigh&&r>.7)p+=cs.foeHigh;if(cs.foeLow&&r<=.7)p+=cs.foeLow;if(cs.foeStrong&&(t.isBoss||t.isElite||t.hero))p+=cs.foeStrong}
  return 1+p/100}
