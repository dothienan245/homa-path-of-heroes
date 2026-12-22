// ---- Shop: Hunt Essence buys exactly the slot and set you are missing (Q4: Mythic after an Insane clear)
const SHOP_PRICE={epic:6,legend:12,mythic:24};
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
  return <div className="shop">
    <div className="panel panel--main shop-head"><span className="shop-ess">✦ <b>{ess}</b></span>
      <div><div className="fs-md b">Trophies</div><div className="fs-xs c-2">{`Won by defeating Hunt bosses: Easy ${HUNT_ESSENCE[0]}, Medium ${HUNT_ESSENCE[1]}, Hard ${HUNT_ESSENCE[2]}, Insane ${HUNT_ESSENCE[3]}, +1 per trial seal. Endless milestone bosses also give Trophies the first time.`}</div></div></div>
    <div className="shop-grid">
      <div className="panel"><div className="panel-t">Gear of your choice</div>
        <div className="fs-xs c-2 mb-2">Pick the set, the slot and the rarity. The main stat and substats are rolled.</div>
        {shopSetGroups().map(({g,sets})=><div key={g.id} className="mb-2"><div className="fs-xs c-2 mb-1">{g.name}</div>
          <div className="shop-sets">{sets.map(sid=>{const st=SET_MAP[sid];return <button key={sid} className={`btn shop-set${set===sid?" is-sel":""}`} onClick={()=>setSet(sid)} title={`2: ${st.b2?.desc||"—"} · 4: ${st.b4?.desc||"—"}`}>
            <span>{st.icon}</span>{st.name}</button>})}</div></div>)}
        <div className="fs-xs c-2 mb-1 mt-2">Slot</div>
        <div className="seg wrap">{EQUIP_SLOTS.map(sl=><button key={sl.id} className={`btn${slot===sl.id?" is-sel":""}`} onClick={()=>setSlot(sl.id)}><span>{sl.icon}</span> {sl.name}</button>)}</div>
        <div className="fs-xs c-2 mb-1 mt-2">Rarity</div>
        <div className="seg wrap">{["epic","legend","mythic"].map(r=>{const lk=shopLock(player,set,r);return <button key={r} className={`btn r--${r} shop-rar${rar===r?" is-sel":""}`} onClick={()=>setRar(r)}>
          {R_NAME[r]} <span className="c-g">{`✦${SHOP_PRICE[r]}`}</span>{lk&&<span aria-label="Locked"> 🔒</span>}</button>})}</div>
        <div className="inset shop-sum mt-3">
          <div className="f1"><b>{`${R_NAME[rar]} ${EQUIP_SLOTS.find(x=>x.id===slot).name}`}</b> · <span>{`${SET_MAP[set].name} set`}</span>
            <div className="fs-xs c-2">{`2: ${SET_MAP[set].b2?.desc||"—"} · 4: ${SET_MAP[set].b4?.desc||"—"}`}</div>
            {lock&&<div className="fs-xs c-d mt-1">{`Locked: ${lock}`}</div>}</div>
          <button className="btn btn--primary" disabled={!!lock||ess<price} onClick={()=>onBuy(makeEquip(1,"endless",{rarity:rar,slot,setId:set}),price)}>{`Buy · ✦${price}`}</button>
        </div>
      </div>
      <div className="panel"><div className="panel-t">Materials</div>
        <div className="shop-mats">{SHOP_MATS.map(x=><div key={x.k} className="inset shop-mat"><span className="fs-lg">{x.i}</span><span className="f1">{x.n}</span>
          <span className="fs-xs c-2">{`Owned ${ownedMat(player,x.k)}`}</span>
          <button className="btn btn--sm" disabled={ess<x.p} onClick={()=>onBuy(x.make(),x.p)}>{`Buy · ✦${x.p}`}</button></div>)}</div>
      </div>
    </div>
  </div>;
}

