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
