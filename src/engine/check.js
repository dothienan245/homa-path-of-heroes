// v1.1.6c — what one piece of gear can be, held against the tables it is made from. Imported files (state/check.js) and the Hero Board on the server ask the same rule
const whole=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
// upgrades a piece of this level has had: one every third level, except +12 of an Epic piece, which shows its fourth line instead
const gearRolls=(r,lv)=>RARITY_CONFIG[r].milestones.filter(L=>L<=lv&&!(r==="epic"&&L===12)).length;
function gearProblem(e){
  const cfg=RARITY_CONFIG[e.rarity];if(!cfg)return"rarity";if(!SLOT_MAIN[e.slot])return"slot";if(!SLOT_MAIN[e.slot].includes(e.mainStat))return"main";
  const lv=e.level||0;if(!whole(lv,0,cfg.maxLv))return"level";if(e.enhanced&&lv<15)return"enhanced";
  if(e.setId!=null&&!(SET_MAP[e.setId]&&e.setId!=="vitality"))return"set";
  const L=e.allSubStats,rf=e.reforgedSub;if(!Array.isArray(L)||L.length!==(e.rarity==="epic"?4:cfg.subCount))return"lines";
  if(rf!=null&&(lv<15||!whole(rf,0,L.length-1)))return"reforge";
  const keys=new Set([e.mainStat]);let rolls=0;
  for(const[i,x]of L.entries()){if(!x||!STAT_INCREASE[x.key]||keys.has(x.key))return"lines";keys.add(x.key);
    if(!SLOT_SUBS[e.slot].includes(x.key)&&rf!==i)return"lines";
    const n=x.rolls||0;if(!whole(n,0,5))return"rolls";rolls+=n;const[lo,hi]=lineRange(e.rarity,x.key,n);
    if(typeof x.val!=="number"||!(x.val>=lo&&x.val<=hi))return"value:"+x.key}
  return rolls===gearRolls(e.rarity,lv)?null:"rolls"}
// a hero card: the strict look at its gear, for entries that came from an imported save. A reforged piece is known by the line its slot never drops
function cardDoubt(c){for(const e of c&&c.eq||[]){if(!e)continue;const L=(e.sub||[]).map(([key,val,rolls])=>({key,val,rolls})),odd=L.findIndex(x=>!(SLOT_SUBS[e.sl]||[]).includes(x.key));
    const w=gearProblem({slot:e.sl,rarity:e.r,mainStat:e.ms,level:e.lv,enhanced:!!e.en,setId:e.set,allSubStats:L,reforgedSub:odd<0?null:odd});if(w)return`${e.sl} ${w}`}
  return null}
// v1.1.6f — a number no piece of any version could carry: half as much again as the best line of a Mythic piece upgraded five times over, more levels than there are, a fifth line.
// Nobody gets there by playing, so one is enough. Everything below that is left to cardDoubt, the tickets and the battles that are fought again
function cardForged(c){if(!c||typeof c!=="object")return null;if(c.cl>MAX_CHAR_LV)return"level";if(c.ml>MAX_MASTERY)return"proficiency";
  for(const e of Array.isArray(c.eq)?c.eq:[]){if(!e)continue;if(e.lv>15)return`${e.sl} level`;const L=Array.isArray(e.sub)?e.sub:[];if(L.length>4)return`${e.sl} lines`;
    for(const x of L){const k=x&&x[0],v=x&&x[1];if(typeof v==="number"&&v>(STAT_INCREASE[k]?lineRange("mythic",k,5)[1]:100)*1.5)return`${e.sl} ${k}`}}
  return null}
// v1.1.6d — experience and proficiency come from won waves alone, and a wave of the best stage a hero has reached gives the most. So level and proficiency say how many
// foes must have fallen at the very least (one a wave). Real heroes lie far above it. p: cl, ml, exp, mx (what is left over), fl (proficiency by faction), k foes, s stages, b best stage
function progressDoubt(p){
  const n=v=>typeof v==="number"&&isFinite(v)&&v>=0;if(!p||![p.k,p.s].every(n))return null;const b=n(p.b)?p.b:0;
  return progressNeed(p)>p.k||p.s>p.k||b-1>p.s?"progress":null}
// the fewest won waves that give this level and this proficiency, when each of them was one of the best stage (b)
function progressNeed(p){
  const n=v=>typeof v==="number"&&isFinite(v)&&v>=0,b=n(p.b)?p.b:0;
  let e=p.cl>=MAX_CHAR_LV?0:n(p.exp)?p.exp:0,m=0;for(let i=1;i<Math.min(p.cl,MAX_CHAR_LV);i++)if(i%10)e+=EXP_FOR(i);
  const own=Math.max(0,Math.min(MAX_MASTERY,p.ml|0)),fl=Object.values(p.fl||{}).filter(v=>v>0).map(v=>Math.min(v,MAX_MASTERY));if(!fl.some(v=>v>=own))fl.push(own);
  fl.forEach(v=>{for(let i=0;i<v;i++)m+=MASTERY_EXP_FOR(i)});
  const most=Math.max(126,Math.floor((25+8*b)*MODES.endless.expMult));return Math.ceil(Math.max(e/most,m/(8+3*Math.max(10,b))))}
// v1.1.6j: what went into the gear and the art a card shows, held against what w won waves can give at the very most: about twice the richest way to play there is, Trophies spent on nothing
// else, and enough on top for a hero that has only begun. src: where each piece comes from (sourcesOf), it says how often a line was reforged
function spentDoubt(c,src,w){const L=Array.isArray(src)?src:[];let dust=0,en=0,rf=0,book=0;
  (c.eq||[]).forEach((e,i)=>{if(!e)return;for(let l=1;l<=(e.lv||0);l++)dust+=DUST_COST[l]||0;if(e.en)en+=enhanceCost({rarity:e.r});rf+=L[i]&&L[i].r>0?L[i].r:0});((c.art||{}).mv||[]).forEach(m=>{book+=m&&m.lv||0});
  return dust>15*w+800||book>3.5*w+240||rf>1.5*w+120||en>1.5*w+120?"materials":null}
// v1.1.6h — a whole save. Until v1.1.6g the game asked this of an imported file; now the server asks it of every copy that is sent to it, so an edited one never takes the place of a
// sound one. Everything is held against the tables the game makes things from (unchanged since the new start in v1.1.4)
// the art as the tables make it from its school, its fused skills, its levels and its branches; null when there is no such art
function trueArt(a){
  try{const sc=SCHOOL_MAP[a.schoolId],t2=(a.tier||1)>=2,A=SCHOOL_MAP[a.schoolIdA||a.schoolId],B=SCHOOL_MAP[a.schoolIdB];
    if(!sc||!RARITIES.includes(a.rarity)||![1,2].includes(a.tier||1)||!Array.isArray(a.moves)||a.moves.length!==3||t2&&(!A||!B||A.id!==sc.id))return null;
    const key=artKey(a),own=a.moves.map((m,i)=>{const k=moveKeyOf(m,i);if(k.startsWith("t2:")){const[,x,y]=k.split(":").map(Number);if(!t2||MARTIAL_SCHOOLS[x]!==A||MARTIAL_SCHOOLS[y]!==B||m.parentA.slot!==i)return null}return baseMoveFor(key,i,k)});
    if(own.some(m=>!m))return null;const tb=martialBranches({...a,moves:own});
    const moves=own.map((b,i)=>{const m=a.moves[i],lv=m.skillLv||0,br=m.br||{};if(!whole(lv,0,15)||Object.keys(br).some(L=>+L>lv||!tb?.[i]?.[L]?.some(o=>o.n===br[L])))throw 0;
      return{...levelMove(b,i,lv,br,tb),id:m.id||uid(),currentCd:0}});
    return{...a,scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],moves,baseMoves:own.map((m,i)=>({...m,currentCd:0,skillLv:0,id:a.baseMoves?.[i]?.id||m.id}))}}catch(e){return null}}
const sameSkills=(a,b)=>a.moves.every((m,i)=>MOVE_CMP.every(k=>{const x=m[k],y=b.moves[i][k];return typeof x==="number"||typeof y==="number"?Math.abs((+x||0)-(+y||0))<.02:JSON.stringify(x??null)===JSON.stringify(y??null)||!x&&!y}));
const SPECIALS=["skillbook","enhance_stone","reforge_stone","reset_pill","pill"];
// what is wrong with a whole save, as a list of "what why" (gear | art | bag | hero | file); empty = every number in it can come out of the game. The skills are not taken from the
// save: they are built again from their levels and branches
function saveProblems(raw){
  const out=[],add=(what,why)=>out.push(`${what} ${why}`),n0=v=>v==null||whole(v,0,1e9);
  const cl=raw.cl??1,ml=raw.masteryLv??0;
  if(!whole(cl,1,MAX_CHAR_LV))add("hero","level");else if(blessProblem((raw.buffs||[]).map(b=>b&&b.id),cl))add("hero","blessings");
  if(!whole(ml,0,MAX_MASTERY)||Object.values(raw.factionLevels||{}).some(v=>!whole(v,-MAX_MASTERY,MAX_MASTERY)))add("hero","proficiency");
  if([raw.exp,raw.masteryExp].some(v=>v!=null&&!(typeof v==="number"&&v>=0&&v<1e9)))add("hero","exp");
  ["essence","resetPills"].forEach(k=>n0(raw[k])||add("bag","amount"));Object.entries(raw.dustStore||{}).forEach(([k,v])=>n0(v)||add("bag","amount"));
  const ac=raw.achievements||{};if(Object.values(ac).some(v=>!n0(v))||(ac.endlessBest||0)>1e5||raw.endlessAt!=null&&!whole(raw.endlessAt,1,(ac.endlessBest||0)+1))add("hero","progress");
  if(progressDoubt({cl,ml,exp:raw.exp,fl:raw.factionLevels,k:ac.kills,s:ac.stages,b:ac.endlessBest}))add("hero","progress");
  if(Object.entries(raw.huntClears||{}).some(([k,v])=>!HUNT_GROUPS.some(g=>g.id===k)||!whole(v,-1,3)))add("hero","progress");
  (raw.pills||[]).forEach((x,i)=>x&&whole(x.rank,0,8)||add("bag","unknown"));
  const eq=raw.equips||[],inv=raw.inventory||[];if(!Array.isArray(eq)||eq.length>6||!Array.isArray(inv)||inv.length>5000){add("file","shape");return out}
  const twins=new Map(),gear=(e,on,at)=>{let w=null;try{w=on&&EQUIP_SLOTS[at[1]]?.id!==e.slot?"slot":gearProblem(e)}catch(x){w="lines"}if(w){add("gear",w);return}
    // two grown pieces with every number the same: one was copied (three upgrades drawn by luck do not come out alike)
    if(gearRolls(e.rarity,e.level||0)>=3){const k=[e.slot,e.rarity,e.mainStat,e.setId,...e.allSubStats.map(s=>`${s.key}:${s.val}:${s.rolls||0}`)].join("|");if(twins.has(k))add("gear","twin");twins.set(k,1)}};
  const art=a=>{const t=trueArt(a);if(!t)add("art","made");else if(!sameSkills(a,t))add("art","numbers")};
  eq.forEach((e,i)=>e&&gear(e,true,["equips",i]));if(raw.martial)art(raw.martial);
  inv.forEach((it,i)=>{const at=["inventory",i];if(!it||typeof it!=="object"){add("bag","unknown");return}
    if(it.type==="equip")gear(it,false,at);else if(it.type==="martial")art(it)
    else if(!SPECIALS.includes(it.subtype)||it.subtype==="skillbook"&&!whole(it.tier,1,3))add("bag","unknown");else if(it.count!=null&&!whole(it.count,1,1e6))add("bag","amount")});
  return out}
// a number in the save no version of the game could have made, worn or in the bag: see cardForged. Written into the case of the hero
function saveForged(p){const e=[...(p.equips||[]),...(p.inventory||[]).filter(x=>x&&x.type==="equip")].filter(Boolean).map(x=>({sl:x.slot,r:x.rarity,lv:x.level||0,sub:(x.allSubStats||[]).map(y=>[y.key,y.val,y.rolls||0])}));
  return cardForged({cl:p.cl,ml:p.masteryLv,eq:e})}
