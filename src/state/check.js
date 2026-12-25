// v1.1.6c — a save file is checked by itself when it is imported. Every part is held against the tables the game makes things from: a value the game cannot
// produce is a problem, anything it can produce passes. Tables of gear have not changed since the new start (v1.1.4), so older files of this era pass as well.
// The numbers of a skill are not read from the file at all: they are built again from its level and its branches (trueArt).
const fileSum=p=>{const{sum,...q}=JSON.parse(JSON.stringify(p));return hash28("poh-file:"+JSON.stringify(Object.fromEntries(Object.keys(q).sort().map(k=>[k,q[k]]))))};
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
// what: gear | art | bag | hero | file; name: which one; why: what is wrong; fix: what can be done about it, or nothing: drop (this one thing is left out), redo (the skills are
// built again), zero (a number goes back to 0); at: where it is. raw = the file as it was read, before the game converts it;
// p = after. Arts of a file from before v1.1.5b are looked at after the conversion, which builds them again from today's tables
function saveProblems(raw,p){
  const out=[],add=(what,why,name,on,fix,at)=>out.push({what,why,name:name||null,on:!!on,fix:fix||null,at}),n0=v=>v==null||whole(v,0,1e9);
  if(raw.sum!=null&&raw.sum!==fileSum(raw))add("file","sum");
  const cl=raw.cl??1,ml=raw.masteryLv??0;
  if(!whole(cl,1,MAX_CHAR_LV))add("hero","level");else if(blessProblem((raw.buffs||[]).map(b=>b&&b.id),cl))add("hero","blessings");
  if(!whole(ml,0,MAX_MASTERY)||Object.values(raw.factionLevels||{}).some(v=>!whole(v,-MAX_MASTERY,MAX_MASTERY)))add("hero","proficiency");
  if([raw.exp,raw.masteryExp].some(v=>v!=null&&!(typeof v==="number"&&v>=0&&v<1e9)))add("hero","exp");
  ["essence","resetPills"].forEach(k=>n0(raw[k])||add("bag","amount",k,false,"zero",[k]));Object.entries(raw.dustStore||{}).forEach(([k,v])=>n0(v)||add("bag","amount","dust",false,"zero",["dustStore",k]));
  const ac=raw.achievements||{};if(Object.values(ac).some(v=>!n0(v))||(ac.endlessBest||0)>1e5||raw.endlessAt!=null&&!whole(raw.endlessAt,1,(ac.endlessBest||0)+1))add("hero","progress");
  if(progressDoubt({cl,ml,exp:raw.exp,fl:raw.factionLevels,k:ac.kills,s:ac.stages,b:ac.endlessBest}))add("hero","progress");
  if(Object.entries(raw.huntClears||{}).some(([k,v])=>!HUNT_GROUPS.some(g=>g.id===k)||!whole(v,-1,3)))add("hero","progress");
  (raw.pills||[]).forEach((x,i)=>x&&whole(x.rank,0,8)||add("bag","unknown",x,false,"drop",["pills",i]));
  const eq=raw.equips||[],inv=raw.inventory||[];if(!Array.isArray(eq)||eq.length>6||!Array.isArray(inv)||inv.length>5000){add("file","shape");return out}
  const twins=new Map(),gear=(e,on,at)=>{let w=null;try{w=on&&EQUIP_SLOTS[at[1]]?.id!==e.slot?"slot":gearProblem(e)}catch(x){w="lines"}if(w){add("gear",w,e,on,"drop",at);return}
    // two grown pieces with every number the same: one was copied (three upgrades drawn by luck do not come out alike)
    if(gearRolls(e.rarity,e.level||0)>=3){const k=[e.slot,e.rarity,e.mainStat,e.setId,...e.allSubStats.map(s=>`${s.key}:${s.val}:${s.rolls||0}`)].join("|");if(twins.has(k))add("gear","twin",e,on,"drop",at);twins.set(k,1)}};
  const A=(raw.bal||0)<1?p:raw,own=A===raw,art=(a,on,at)=>{const t=trueArt(a);if(!t)add("art","made",a,on,own&&"drop",at);else if(!sameSkills(a,t))add("art","numbers",a,on,own&&"redo",at)};
  eq.forEach((e,i)=>e&&gear(e,true,["equips",i]));if(A.martial)art(A.martial,true,["martial"]);if(!own)(p.inventory||[]).forEach(it=>it&&it.type==="martial"&&art(it));
  inv.forEach((it,i)=>{const at=["inventory",i];if(!it||typeof it!=="object"){add("bag","unknown",null,false,"drop",at);return}
    if(it.type==="equip")gear(it,false,at);else if(it.type==="martial"){if(own)art(it,false,at)}
    else if(!SPECIALS.includes(it.subtype)||it.subtype==="skillbook"&&!whole(it.tier,1,3))add("bag","unknown",it,false,"drop",at);else if(it.count!=null&&!whole(it.count,1,1e6))add("bag","amount",it,false,"drop",at)});
  return out}
// v1.1.6c: when only single things are wrong the rest of the file can still be loaded: this makes the file without them. What concerns the hero as a whole (level, blessings,
// progress) or the file itself is not mended: then nothing of it can be relied on
const mendable=bad=>bad.length>0&&bad.every(b=>b.fix);
function mendFile(raw,bad){const q=JSON.parse(JSON.stringify(raw)),gone={equips:null,inventory:undefined,pills:undefined,martial:null};delete q.sum;
  bad.forEach(({fix,at:[k,i]})=>{const deep=i!=null;if(fix==="zero")deep?q[k][i]=0:q[k]=0;else if(fix==="redo")deep?q[k][i]=trueArt(q[k][i]):q[k]=trueArt(q[k]);else deep?q[k][i]=gone[k]:q[k]=gone[k]});
  ["inventory","pills"].forEach(k=>{if(Array.isArray(q[k]))q[k]=q[k].filter(x=>x!=null)});return q}
// null: not a save of this game. bad: what is wrong with it. p: the hero ready to be played, its skills built from the tables
function readFile(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||!raw.elemId||!ELEM_MAP[raw.elemId])return{none:"save"};if(oldEra(raw))return{none:"era"};
  if((raw.saveVersion||0)>SAVE_VERSION||(raw.bal||0)>BAL||(raw.era||1)>ERA)return{none:"newer"};
  let bad,p=null;try{const{sum,_imported,...q}=JSON.parse(JSON.stringify(raw));p=migrateSave(q);bad=saveProblems(raw,p)}catch(e){return{none:"save"}}
  if(!isPlayerSave(p))return{none:"save"};
  if(!bad.length){const f=a=>a&&a.type==="martial"?trueArt(a)||a:a;p.martial=f(p.martial);p.inventory=(p.inventory||[]).map(f)}
  return{p,bad,n:{gear:[...(p.equips||[]),...(p.inventory||[])].filter(x=>x&&x.type==="equip").length,arts:[p.martial,...(p.inventory||[])].filter(x=>x&&x.type==="martial").length}}}
