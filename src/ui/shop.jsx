// ---- Shop: Hunt Essence buys exactly the slot and set you are missing (Q4: Mythic after an Insane clear)
const SHOP_MATS=[{k:"enhance",n:"Enhance Stone",i:"\uE05F",p:2,make:()=>makeEnhanceStone()},{k:"reforge",n:"Reforge Stone",i:"\uE060",p:2,make:()=>makeReforgeStone()},
  {k:"sb1",n:"Manual 1",i:SKILLBOOK_ICONS[0],p:1,make:()=>makeSkillBook(1)},{k:"sb2",n:"Manual 2",i:SKILLBOOK_ICONS[1],p:2,make:()=>makeSkillBook(2)},
  {k:"sb3",n:"Manual 3",i:SKILLBOOK_ICONS[2],p:3,make:()=>makeSkillBook(3)},{k:"reset",n:"Attunement Stone",i:"🔮",p:8,make:()=>makeResetPill()}];
function shopSetGroups(){const seen=new Set();return HUNT_GROUPS.map(g=>({g,sets:g.sets.filter(s=>!seen.has(s)&&seen.add(s))})).filter(x=>x.sets.length)}
function shopLock(p,setId,rar){
  if(rar==="epic")return null;const need=rar==="legend"?2:3;
  const ok=HUNT_GROUPS.some(g=>g.sets.includes(setId)&&(p.huntClears?.[g.id]??-1)>=need);
  if(ok)return null;const gs=HUNT_GROUPS.filter(g=>g.sets.includes(setId)).map(g=>g.name).join(" / ");
  return `${rar==="legend"?"Clear Hard":"Clear Insane"} in ${gs}`;
}
// v1.1.7k: everything in the Shop is bought through one window: how many, what it costs, and for gear what it does to the bag, all of it before the Trophies are spent
const BUY_MAX=99;
function BuyWin({w,player,bag,onBuy,onClose}){
  const gear=!!w.buy,ess=player.essence||0,plan0=gear?bagPlan(bag,"equip",0):null,can=Math.min(BUY_MAX,Math.floor(ess/w.p),gear?plan0.most:BUY_MAX),[n0,setN]=useState(1),n=Math.max(1,Math.min(n0,Math.max(1,can)));
  const top=gear&&plan0.room>0?Math.min(can,plan0.room):can,plan=gear?bagPlan(bag,"equip",n):null,cut=plan?plan.out.length:0,hold=useRef(0),stop=()=>clearTimeout(hold.current);useEffect(()=>stop,[]);
  // held down, a button goes on counting, faster after a moment
  const step=d=>{let k=0;const go=()=>{setN(x=>Math.max(1,Math.min(Math.max(1,can),x+d)));k++;hold.current=setTimeout(go,k===1?380:k<12?90:35)};stop();go()};
  const bt=(d,l,t)=><button className="btn bw-s" aria-label={l} disabled={d<0?n<=1:n>=can} onPointerDown={e=>{if(e.button===0)step(d)}} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onClick={e=>{if(e.detail===0)setN(Math.max(1,Math.min(can,n+d)))}} data-notr>{t}</button>;
  const rows=cut?RARITIES.map(r=>[r,plan.out.filter(x=>x.rarity===r).length]).filter(x=>x[1]):[];
  return <Win title="Buy" size="s" cls="bw" onClose={onClose} foot={<React.Fragment><button className="btn" onClick={onClose}>Cancel</button>
      {cut>0&&plan.room>0&&<button className="btn" onClick={()=>setN(plan.room)}>{`Only ${plan.room}`}</button>}
      <button className={`btn ${cut?"btn--danger":"btn--primary"}`} disabled={can<1} onClick={()=>{onBuy(gear?{buy:w.buy}:w.make(),w.p,n);onClose()}}>{`Buy ${n} · ✦${n*w.p}`}</button></React.Fragment>}>
    <div className="bw-h">{w.pic}<div className="mw0 f1"><b>{w.name}</b><span className="fs-sm c-2">{w.sub}</span></div></div>
    <div className="bw-q" role="group" aria-label="Quantity">{bt(-1,"One less","−")}<b className="bw-n" role="status" data-notr>{n}</b>{bt(1,"One more","+")}<span className="seg">{[5,10].map(k=><button key={k} className={`btn${n===k?" is-sel":""}`} disabled={can<k} onClick={()=>setN(k)} data-notr>{k}</button>)}<button className={`btn${n===top&&n>1?" is-sel":""}`} disabled={can<2} onClick={()=>setN(top)}>Max</button></span></div>
    <div className="bw-r"><span>Trophies left</span><b data-notr>{`✦ ${ess-n*w.p}`}</b></div>
    {gear&&<div className="bw-r"><span>Gear in the bag</span><b data-notr>{`${plan0.have} / ${BAG_CAP.equip}`}</b></div>}
    {gear&&cut>0&&<div className="bw-w" role="alert"><b>{plan0.room?`The bag has room for ${plan0.room} more`:"The bag is full"}</b><span>{`${cut} of your weakest unlocked pieces will be taken apart for dust:`} {rows.map(([r,c])=><span key={r} className={`chip cat-b r--${r}`}><span>{R_NAME[r]}</span> <span data-notr>{`×${c}`}</span></span>)}</span></div>}
    {gear&&plan0.most<1&&<div className="bw-w" role="alert"><b>The bag is full</b><span>Every piece in it is locked or belongs to a loadout. Make room first.</span></div>}
  </Win>}
function ShopView({player,now,onBuy}){const[win,setWin]=useState(null);
  const[set,setSet]=useState("dragon");const[slot,setSlot]=useState("weapon");const[rar,setRar]=useState("epic");
  const ess=player.essence||0;const lock=shopLock(player,set,rar);const price=SHOP_PRICE[rar];
  // v1.1.5: sets are chosen by their pictures, in the slot that is being bought; the piece itself stands beside its price
  const pic={type:"equip",slot,setId:set,rarity:rar,level:0,icon:EQUIP_SLOTS.find(x=>x.id===slot).icon};
  return <div className="shop">
    <div className="panel shop-gear"><div className="shop-t"><div className="panel-t">Gear of your choice</div><HelpBtn k="c:hunt"/><span className="shop-ess" title="Trophies">✦ <b data-notr>{ess}</b></span></div>
      <div className="shop-sets" role="radiogroup" aria-label="Set">{shopSetGroups().flatMap(x=>x.sets).map(sid=>{const st=SET_MAP[sid];return <button key={sid} role="radio" aria-checked={set===sid} className={`btn shop-set${set===sid?" is-sel":""}`} onClick={()=>setSet(sid)} title={setSteps(st).map(([n,b])=>`${n}: ${b.desc}`).join(" · ")}>
        <GearPic set={sid} slot={slot} glyph={st.icon}/><span className="shop-sn">{st.name}</span><span className="shop-si" data-notr aria-hidden="true">{st.icon}</span></button>})}</div>
      <div className="shop-ch"><div className="seg" aria-label="Slot">{EQUIP_SLOTS.map(sl=><button key={sl.id} className={`btn${slot===sl.id?" is-sel":""}`} onClick={()=>setSlot(sl.id)}><span>{sl.icon}</span><span className="shop-sl">{sl.name}</span></button>)}</div>
        <div className="seg" aria-label="Rarity">{["epic","legend","mythic"].map(r=>{const lk=shopLock(player,set,r);return <button key={r} aria-pressed={rar===r} className={`btn r--${r} shop-rar${rar===r?" is-sel":""}`} onClick={()=>setRar(r)}>
          <span>{R_NAME[r]}</span>{lk&&<span aria-label="Locked">🔒</span>}</button>})}</div></div></div>
    <div className="panel shop-sum"><div className="shop-big"><ItemCell item={pic} hold={()=>null}/></div>
      <div className="shop-n"><b>{`${R_NAME[rar]} ${EQUIP_SLOTS.find(x=>x.id===slot).name}`}</b><span className="c-2">{`${SET_MAP[set].name} set`}</span></div>
      <div className="fs-sm shop-st"><SetSteps st={SET_MAP[set]}/></div>
      {lock&&<div className="fs-sm c-d">{`Locked: ${lock}`}</div>}
      <button className="btn btn--primary" disabled={!!lock||ess<price} onClick={()=>setWin({buy:{rarity:rar,slot,setId:set},p:price,name:`${R_NAME[rar]} ${EQUIP_SLOTS.find(x=>x.id===slot).name}`,sub:`${SET_MAP[set].name} set`,pic:<ItemCell item={pic} hold={()=>null}/>})}>{`Buy · ✦${price}`}</button></div>
    <div className="panel shop-m"><div className="panel-t">Materials</div>
      <div className="shop-mats">{SHOP_MATS.map(x=><div key={x.k} className="inset shop-mat"><span className="fs-lg"><ItIc k={x.k} icon={x.i}/></span><span className="f1"><span>{x.n}</span><span className="fs-xs c-2">{`×${ownedMat(player,x.k)}`}</span></span>
          <button className="btn btn--sm" disabled={ess<x.p} onClick={()=>setWin({make:()=>x.make(),p:x.p,name:x.n,sub:`×${ownedMat(player,x.k)}`,pic:<span className="item-ic big"><ItIc k={x.k} icon={x.i}/></span>})} aria-label={`Buy · ✦${x.p}`}><span className="ph-x">{`Buy · ✦${x.p}`}</span><span className="ph-o" aria-hidden="true" data-notr>{`✦${x.p}`}</span></button></div>)}</div>
    </div>
    {win&&<BuyWin w={win} player={player} bag={now||player} onBuy={onBuy} onClose={()=>setWin(null)}/>}
  </div>;
}
