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

// v1.1.4 — the bag has limits. What the player wants taken apart at once never enters it; when it is full, the weakest piece goes (unlocked ones only).
const BAG_CAP={equip:500,martial:150};
const bagCount=(s,type)=>(s.inventory||[]).reduce((a,x)=>a+(x.type===type?1:0),0);
const dustOf=it=>Math.max(1,(RARITIES.indexOf(it.rarity)+1)*3+(it.level||0)*2);
function takeApart(s,items){let inventory=s.inventory,dustStore=s.dustStore||{};
  items.forEach(it=>{if(it.type==="equip")dustStore={...dustStore,[it.slot]:(dustStore[it.slot]||0)+dustOf(it)};
    else if(it.type==="martial"){const t=rng(1,3);inventory=addToInv(addToInv(inventory,makeSkillBook(t)),makeSkillBook(t>1?t-1:1))}});
  return{...s,inventory,dustStore}}
// what goes first when the bag is full: the lowest rarity, then the lowest level, then the lowest score
const keepRank=it=>it.type==="martial"?(it.tier||1)*1e6+RARITIES.indexOf(it.rarity)*1e4+(it.moves||[]).reduce((a,m)=>a+(m?.skillLv||0),0)*100:RARITIES.indexOf(it.rarity)*1e5+(it.level||0)*1e3+calcGearScore(it);
function capBag(s,keep=[]){let r=s,n=0;for(const type of["equip","martial"]){const over=bagCount(r,type)-BAG_CAP[type];if(over<=0)continue;
    const out=r.inventory.filter(it=>it.type===type&&!it.locked&&!keep.includes(it.id)).sort((a,b)=>keepRank(a)-keepRank(b)).slice(0,over);if(!out.length)continue;
    const ids=new Set(out.map(x=>x.id));n+=out.length;r=takeApart({...r,inventory:r.inventory.filter(it=>!ids.has(it.id))},out)}
  return n?{...r,_apart:(r._apart||0)+n}:r}
const autoApart=(s,it)=>{const lim=(s.autoDis||{})[it.type];return!!lim&&!it.locked&&(it.type==="equip"||it.type==="martial")&&RARITIES.indexOf(it.rarity)<=RARITIES.indexOf(lim)};
// everything a wave dropped goes to its place. _apart = how many pieces were taken apart on the way
function takeLoot(s){let inventory=[...s.inventory],pills=[...(s.pills||[])],resetPills=s.resetPills||0;const cut=[];const L=s.pendingLoot||[];
  L.forEach(it=>{if(it.subtype==="pill")pills.push(it);else if(it.subtype==="reset_pill")resetPills+=it.count||1;else if(it.stackable)inventory=addToInv(inventory,it);else if(autoApart(s,it))cut.push(it);else inventory.push(it)});
  const ach={...(s.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};ach.items=(ach.items||0)+L.length;
  const r=capBag(takeApart({...s,inventory,pills,resetPills,_apart:cut.length},cut));
  return{...r,pendingLoot:[],phase:"loot_ready",elemId:s.elem?.id||s.elemId,achievements:ach,log:r._apart?[...r.log.slice(-60),{id:uid(),msg:`🗑 ${r._apart} taken apart`,cls:"sys"}]:r.log}}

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
