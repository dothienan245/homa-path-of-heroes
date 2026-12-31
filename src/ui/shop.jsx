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
function ShopView({player,onBuy}){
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
      <button className="btn btn--primary" disabled={!!lock||ess<price} onClick={()=>onBuy({buy:{rarity:rar,slot,setId:set}},price)}>{`Buy · ✦${price}`}</button></div>
    <div className="panel shop-m"><div className="panel-t">Materials</div>
      <div className="shop-mats">{SHOP_MATS.map(x=><div key={x.k} className="inset shop-mat"><span className="fs-lg"><ItIc k={x.k} icon={x.i}/></span><span className="f1"><span>{x.n}</span><span className="fs-xs c-2">{`×${ownedMat(player,x.k)}`}</span></span>
          <button className="btn btn--sm" disabled={ess<x.p} onClick={()=>onBuy(x.make(),x.p)} aria-label={`Buy · ✦${x.p}`}><span className="ph-x">{`Buy · ✦${x.p}`}</span><span className="ph-o" aria-hidden="true" data-notr>{`✦${x.p}`}</span></button></div>)}</div>
    </div>
  </div>;
}
