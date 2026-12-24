// v1.1.5b — saves from before the new fused skills. A T2 art made under the old rules no longer exists: it comes apart into the two arts it was made of,
// both at its own rarity, and every manual read on it goes back to the bag. A first-tier art keeps its levels and its branches; the skills are built again
// from today's tables. Gear, dust, stones, levels, blessings and progress are not touched. It happens once per save (the mark "bal" is written with it).
const BAL=1;let _balNote=null;
const takeBalNote=()=>{let n=_balNote;_balNote=null;try{if(n)localStorage.setItem("homa_bal_note",JSON.stringify(n));else n=JSON.parse(localStorage.getItem("homa_bal_note")||"null")}catch(e){}return n};   // kept until it has been read
const balNoteDone=()=>{try{localStorage.removeItem("homa_bal_note")}catch(e){}};
function plainArt(id,from){const sc=SCHOOL_MAP[id];
  return{id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:from.rarity,scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
    moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:(R_CP[from.rarity]||1)*4,...(from.locked?{locked:true}:null)}}
function renewArt(a){const sc=SCHOOL_MAP[a.schoolId];if(!sc||!Array.isArray(a.moves))return a;
  return{...a,baseMoves:sc.moves.map(m=>({...m})),moves:sc.moves.map((b,i)=>{const m=a.moves[i]||{};return{...levelMove(b,i,Math.max(0,Math.min(15,m.skillLv|0)),m.br||{},sc.branches),id:m.id||uid()}})}}
function rebalanceSave(p){
  _balNote=null;if((p.bal||0)>=BAL)return p;
  const books=[0,0,0],names=[],extra=[];
  const conv=a=>{if((a.tier||1)<2)return renewArt(a);
    (a.moves||[]).forEach((m,i)=>{if(m&&i<3)books[i]+=Math.max(0,Math.min(15,m.skillLv|0))});names.push(a.name);
    const A=a.schoolIdA||a.schoolId,B=a.schoolIdB||A;if(!SCHOOL_MAP[A]||!SCHOOL_MAP[B])return a;
    extra.push(plainArt(B,a));return{...plainArt(A,a),...(a.plan?{plan:a.plan}:null)}};
  if(p.martial&&p.martial.moves)p.martial=conv(p.martial);
  let inv=(Array.isArray(p.inventory)?p.inventory:[]).map(it=>it&&it.type==="martial"?conv(it):it);
  inv=[...inv,...extra];books.forEach((n,i)=>{if(n)inv=addToInv(inv,{...makeSkillBook(i+1),count:n})});
  p.inventory=inv;p.bal=BAL;if(names.length)_balNote={arts:names.length,books};
  return p}
