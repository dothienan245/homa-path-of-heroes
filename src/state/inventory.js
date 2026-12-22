// v1.0.1: gear helpers shared by equip-slot and inventory actions
function placeGear(s,loc,upd){
  if(loc.source==="equip"){const equips=[...s.equips];equips[loc.idx]=upd;return{equips,inventory:s.inventory}}
  const inventory=[...s.inventory];inventory[loc.idx]=upd;return{equips:s.equips,inventory};
}
// Remove one item from the first stack of `subtype`. Replace-then-consume keeps the edited item in place.
function consumeStack(inv,subtype){
  const i=inv.findIndex(x=>x.subtype===subtype);if(i<0)return inv;
  const out=[...inv];const st=out[i];
  if((st.count||1)>1)out[i]={...st,count:st.count-1};else out.splice(i,1);
  return out;
}

// APP
// ===================== v1.0.7: HUB (main menu), FACTIONS, SHOP, HUNT PREPARATION =====================
// The main menu is a hub: Adventure in the middle (one big Continue button, then the modes), a bottom bar with
// Character, Martial Arts, Factions, Shop and Encyclopedia (keys 1–6), currencies at the top.
// v1.0.8: red dots — a tab shows one while it holds something the player has not looked at yet
function newsSigs(p){if(!p)return null;
  const eq=p.equips||[];const gs={};EQUIP_SLOTS.forEach((sl,i)=>{gs[sl.id]=eq[i]?calcGearScore(eq[i]):-1});
  const inv=p.inventory||[];
  const hero=inv.filter(x=>x.type==="equip"&&calcGearScore(x)>gs[x.slot]).map(x=>x.id);
  const arts=inv.filter(x=>x.type==="martial").map(x=>x.id);
  const rank=FAC_RANK_LV.filter(r=>(p.masteryLv||0)>=r).length;
  const tiers=HUNT_GROUPS.reduce((a,g)=>a+((p.huntClears?.[g.id]??-1)>=2?1:0)+((p.huntClears?.[g.id]??-1)>=3?1:0),0);
  const ess=p.essence||0;const afford=[1,2,3,6,8,12,24].filter(c=>ess>=c).length;
  return{cid:p.charId||"_",hero,arts,faction:`${p.elemId}:${rank}`,shop:afford>0?`${tiers}:${afford}`:"",book:"v1.0.8",log:CHANGE_LOGS[0].ver}}
// v1.1.0: what was seen is kept per character (c[charId]); the change log and encyclopedia marks stay shared
const SEEN_CHAR=["hero","arts","faction","shop"];
function seenView(seen,cid){const c=seen&&seen.c&&seen.c[cid];return c?{...c,log:seen.log,book:seen.book}:null}
function newsOf(sig,seen){if(!sig||!seen)return{};const o={};
  ["hero","arts"].forEach(k=>{const s=new Set(seen[k]||[]);o[k]=sig[k].some(id=>!s.has(id))});
  ["faction","shop","book","log"].forEach(k=>{o[k]=!!sig[k]&&sig[k]!==seen[k]});return o}
function loadSeen(){try{return JSON.parse(localStorage.getItem("homa_seen")||"null")}catch(e){return null}}
function saveSeen(v){try{localStorage.setItem("homa_seen",JSON.stringify(v))}catch(e){}}
function loadFound(){try{return JSON.parse(localStorage.getItem("homa_found")||"null")}catch(e){return null}}
function saveFound(v){try{localStorage.setItem("homa_found",JSON.stringify(v))}catch(e){}}
