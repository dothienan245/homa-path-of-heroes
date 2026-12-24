// v1.1.5b — saves from before the new fused skills. A T2 art made under the old rules no longer exists: it comes apart into the two arts it was made of,
// both at its own rarity, and every manual read on it goes back to the bag. A first-tier art keeps its levels and its branches; the skills are built again
// from today's tables. Gear, dust, stones, levels, blessings and progress are not touched. It happens once per save (the mark "bal" is written with it).
const BAL=2;let _balNote=null;
const takeBalNote=()=>{let n=_balNote;_balNote=null;try{if(n)localStorage.setItem("homa_bal_note",JSON.stringify(n));else n=JSON.parse(localStorage.getItem("homa_bal_note")||"null")}catch(e){}return n};   // kept until it has been read
const balNoteDone=()=>{try{localStorage.removeItem("homa_bal_note")}catch(e){}};
function plainArt(id,from){const sc=SCHOOL_MAP[id];
  return{id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:from.rarity,scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
    moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:(R_CP[from.rarity]||1)*4,...(from.locked?{locked:true}:null)}}
function renewArt(a){const sc=SCHOOL_MAP[a.schoolId];if(!sc||!Array.isArray(a.moves))return a;
  return{...a,baseMoves:sc.moves.map(m=>({...m})),moves:sc.moves.map((b,i)=>{const m=a.moves[i]||{};return{...levelMove(b,i,Math.max(0,Math.min(15,m.skillLv|0)),m.br||{},sc.branches),id:m.id||uid()}})}}
// v1.1.6 (bal 2) — "Let the AI arrange" used to write fixed rules (longest cooldown first), which switched the real AI off. A plan that is exactly what that button
// wrote goes back to "AI decides"; a plan the player changed by hand stays
function oldArrange(mv){const support=m=>(m.power||0)<0.5&&/heal|shield|def|buff/.test(m.type+" "+(m.eff||""))||m.type==="def_shield"||m.type==="buff_def";
  const freq=mv.map((m,i)=>i&&support(m)?"lowhp":"always"),rank=i=>i===0?-1:(freq[i]==="lowhp"?100:0)+(mv[i].cd||0)*10+(mv[i].power||0)*5;
  return{freq,order:mv.map((_,i)=>i).sort((a,b)=>{if(a===0)return 1;if(b===0)return-1;if(freq[a]!==freq[b])return freq[a]==="lowhp"?-1:1;return rank(b)-rank(a)})}}
// manuals read since then can turn the order around, so it is compared with what the button gives now and what it gave at +0
function byButton(a){const mv=(a.moves||[]).filter(Boolean),p=a.plan;if(!p||mv.length<2||!Array.isArray(p.order)||!Array.isArray(p.freq))return false;
  return[mv,(a.baseMoves||[]).filter(Boolean)].some(x=>{const o=oldArrange(x);return x.length===mv.length&&p.freq.join()===o.freq.join()&&p.order.join()===o.order.join()})}
function dropArranged(p){const f=a=>{if(!a||a.type!=="martial"||!byButton(a))return a;const{plan,...r}=a;return r};p.martial=f(p.martial);if(Array.isArray(p.inventory))p.inventory=p.inventory.map(f)}
function rebalanceSave(p){
  _balNote=null;const from=p.bal||0;if(from>=BAL)return p;
  if(from>=1){dropArranged(p);p.bal=BAL;return p}
  const books=[0,0,0],names=[],extra=[];
  const conv=a=>{if((a.tier||1)<2)return renewArt(a);
    (a.moves||[]).forEach((m,i)=>{if(m&&i<3)books[i]+=Math.max(0,Math.min(15,m.skillLv|0))});names.push(a.name);
    const A=a.schoolIdA||a.schoolId,B=a.schoolIdB||A;if(!SCHOOL_MAP[A]||!SCHOOL_MAP[B])return a;
    extra.push(plainArt(B,a));return{...plainArt(A,a),...(a.plan?{plan:a.plan}:null)}};
  if(p.martial&&p.martial.moves)p.martial=conv(p.martial);
  let inv=(Array.isArray(p.inventory)?p.inventory:[]).map(it=>it&&it.type==="martial"?conv(it):it);
  inv=[...inv,...extra];books.forEach((n,i)=>{if(n)inv=addToInv(inv,{...makeSkillBook(i+1),count:n})});
  p.inventory=inv;dropArranged(p);p.bal=BAL;if(names.length)_balNote={arts:names.length,books};
  return p}
