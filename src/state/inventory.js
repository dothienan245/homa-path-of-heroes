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
function capBag(s,keep=[]){const own=kitIds(s);let r=s,n=0;for(const type of["equip","martial"]){const over=bagCount(r,type)-BAG_CAP[type];if(over<=0)continue;
    const out=r.inventory.filter(it=>it.type===type&&!it.locked&&!keep.includes(it.id)&&!own.has(it.id)).sort((a,b)=>keepRank(a)-keepRank(b)).slice(0,over);if(!out.length)continue;
    const ids=new Set(out.map(x=>x.id));n+=out.length;r=takeApart({...r,inventory:r.inventory.filter(it=>!ids.has(it.id))},out)}
  return n?{...r,_apart:(r._apart||0)+n}:r}
// v1.1.7k: what n more pieces would do to the bag, asked before they are bought: room = free places, out = the pieces that would be taken apart, in that order, most = how many can come in at all
// (locked pieces and both loadouts never make room)
function bagPlan(s,type,n){const own=kitIds(s),have=bagCount(s,type),out=(s.inventory||[]).filter(it=>it.type===type&&!it.locked&&!own.has(it.id)).sort((a,b)=>keepRank(a)-keepRank(b)),room=Math.max(0,BAG_CAP[type]-have);
  return{have,room,out:out.slice(0,Math.max(0,have+n-BAG_CAP[type])),most:room+out.length}}
// v1.1.7k: many pieces raised at once, at most BULK_MAX. In the order they were chosen each goes as far as its dust lasts: {list: [{id, slot, from, to, want}], use, need: dust by kind}. The steps are those of a single
// upgrade (upGear), so a piece ends up the same either way
const BULK_MAX=20;
function bulkPlan(s,ids,to){const by=new Map([...s.equips,...s.inventory].filter(x=>x&&x.type==="equip").map(x=>[x.id,x])),left={...s.dustStore},use={},need={};
  const list=ids.slice(0,BULK_MAX).map(id=>by.get(id)).filter(Boolean).map(e=>{const from=e.level||0,want=Math.max(from,Math.min(to,RARITY_CONFIG[e.rarity]?.maxLv||15));let lv=from;
    for(let l=from+1;l<=want;l++){const c=DUST_COST[l];need[e.slot]=(need[e.slot]||0)+c;if(lv===l-1&&(left[e.slot]||0)>=c){left[e.slot]-=c;use[e.slot]=(use[e.slot]||0)+c;lv=l}}
    return{id:e.id,slot:e.slot,from,to:lv,want}});
  return{list,use,need,n:list.filter(x=>x.to>x.from).length}}
function bulkUpgrade(s,ids,to){const p=bulkPlan(s,ids,to),go=new Map(p.list.filter(x=>x.to>x.from).map(x=>[x.id,x]));if(!go.size)return s;
  const up=e=>{const x=e&&go.get(e.id);if(!x)return e;let u=e;for(let l=x.from;l<x.to;l++)u=upGear(u)||u;return u};
  const equips=s.equips.map(up),inventory=s.inventory.map(up),dustStore={...s.dustStore};Object.entries(p.use).forEach(([k,v])=>{dustStore[k]=(dustStore[k]||0)-v});
  const maxHp=calcMaxHp(equips,s.stage,s.cl||1,s.buffs,s.mastery);return{...s,equips,inventory,dustStore,maxHp,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp))}}
// v1.1.6i — two loadouts. The one that is worn is simply what the hero wears; kit holds the other one as ids: {on: which is worn (0, 1), eq: six ids or null, art}.
// Its pieces lie in the bag like all others, so both loadouts may share a piece, and an upgrade counts in both. They are never taken apart (kitIds)
const kitIds=s=>new Set(s.kit?[...(s.kit.eq||[]),s.kit.art].filter(Boolean):[]);
const kitNo=s=>s.kit&&s.kit.on===1?2:1;                      // the loadout that is worn
// changes places with the other loadout; the first time that is a copy of this one. A piece that is gone leaves what is worn in its slot; gone: how many
function swapKit(s){const k=s.kit,now={eq:s.equips.map(e=>e?e.id:null),art:s.martial?s.martial.id:null};if(!k)return{s:{...s,kit:{on:1,...now}},first:true,gone:0};
  const pool=new Map(s.inventory.map(x=>[x.id,x]));s.equips.forEach(e=>e&&pool.set(e.id,e));if(s.martial)pool.set(s.martial.id,s.martial);let gone=0;
  const equips=s.equips.map((e,i)=>{const id=k.eq?.[i];if(!id)return null;const x=pool.get(id);if(x&&x.type==="equip"&&x.slot===EQUIP_SLOTS[i].id)return x;gone++;return e});
  let martial=s.martial;if(k.art){const x=pool.get(k.art);if(x&&x.type==="martial")martial=x;else gone++}
  const on=new Set([...equips,martial].filter(Boolean).map(x=>x.id)),off=[...s.equips,s.martial].filter(x=>x&&!on.has(x.id));
  const maxHp=calcMaxHp(equips,s.stage,s.cl||1,s.buffs,s.mastery);
  return{s:{...s,equips,martial,inventory:[...s.inventory.filter(x=>!on.has(x.id)),...off],kit:{on:k.on===1?0:1,...now},maxHp,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp))},first:false,gone}}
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
// v1.1.6e — one yardstick for "better": the Power of the whole hero with the piece or art worn. The ▲ in the bag, the marks on the tabs and the box of a piece say the same
// (the ▲ followed the Gear Advisor's priorities and the mark the gear score, so nearly half of the ▲ pieces made the hero weaker). Kept for the last two heroes asked about
const _ups=[];
function gearUps(p){const dep=[p.inventory,p.equips,p.buffs,p.martial,p.cl,p.masteryLv,p.elemId],hit=_ups.find(x=>x.dep.every((d,i)=>d===dep[i]));if(hit)return hit;
  const base=powerOf(p),gear=new Map(),arts=[],eq=p.equips||[];
  (p.inventory||[]).forEach(it=>{if(!it)return;if(it.type==="equip"){const si=EQUIP_SLOTS.findIndex(s=>s.id===it.slot);if(si<0)return;const e=[...eq];e[si]=it;if(powerOf({...p,equips:e})>base)gear.set(it.id,it.slot)}
    else if(it.type==="martial"&&powerOf({...p,martial:it})>base)arts.push(it.id)});
  const r={dep,gear,arts};_ups.unshift(r);_ups.length=Math.min(_ups.length,2);return r}
// what the hero gains or loses in Power with this piece on
function wearGain(p,it){const si=it&&it.type==="equip"&&p?EQUIP_SLOTS.findIndex(s=>s.id===it.slot):-1;if(si<0)return null;const e=[...(p.equips||[])];e[si]=it;return powerOf({...p,equips:e})-powerOf(p)}
// v1.0.8: red marks. v1.1.6e: only for something that can be done, with how much of it: slots with a stronger piece in the bag, manuals a skill can use and stronger arts,
// gear the Trophies pay for at the best rarity that is open. What was looked at stays quiet until something new comes
function newsSigs(p){if(!p)return null;
  const inv=p.inventory||[],up=gearUps(p),mv=p.martial?.moves||[];
  const arts=[1,2,3].filter(t=>mv[t-1]&&(mv[t-1].skillLv||0)<15&&inv.some(x=>x.subtype==="skillbook"&&x.tier===t)).map(t=>"b"+t).concat(up.arts);
  const top=Math.max(-1,...HUNT_GROUPS.map(g=>p.huntClears?.[g.id]??-1)),rar=top>=3?"mythic":top>=2?"legend":"epic",n=Math.floor((p.essence||0)/SHOP_PRICE[rar]);
  return{cid:p.charId||"_",hero:[...up.gear.keys()],arts,slot:up.gear,shop:n>0?rar:"",shopN:n,log:CHANGE_LOGS[0].ver}}
// v1.1.0: what was seen is kept per character (c[charId]); the change log's mark stays shared
const SEEN_CHAR=["hero","arts","shop"];
function seenView(seen,cid){const c=seen&&seen.c&&seen.c[cid];return c?{...c,log:seen.log}:null}
function newsOf(sig,seen){if(!sig||!seen)return{};const old=new Set(seen.hero||[]),read=new Set(seen.arts||[]);
  return{hero:new Set(sig.hero.filter(id=>!old.has(id)).map(id=>sig.slot.get(id))).size,arts:sig.arts.filter(k=>!read.has(k)).length,shop:sig.shop&&sig.shop!==seen.shop?sig.shopN:0,log:!!sig.log&&sig.log!==seen.log}}
// a tab that is open is up to date with what it shows
const newsStale=(sig,seen,k)=>!!sig&&!!seen&&JSON.stringify(sig[k])!==JSON.stringify(seen[k]);
function loadSeen(){try{return JSON.parse(localStorage.getItem("homa_seen")||"null")}catch(e){return null}}
function saveSeen(v){try{localStorage.setItem("homa_seen",JSON.stringify(v))}catch(e){}}
function loadFound(){try{return JSON.parse(localStorage.getItem("homa_found")||"null")}catch(e){return null}}
function saveFound(v){try{localStorage.setItem("homa_found",JSON.stringify(v))}catch(e){}}
