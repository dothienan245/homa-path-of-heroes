// v6.6.5: Universal Upgrade Dropbox — fixed panel for upgrade/enhance/reforge
function UniversalUpgradeBox({item,source,idx,run,onUpgrade,onEnhance,onReforge,onClose,locked}){
  const[reforgeSubIdx,setReforgeSubIdx]=useState(-1);
  if(!item||item.type!=="equip")return null;
  const cfg=RARITY_CONFIG[item.rarity];if(!cfg)return null;
  const canUp=!locked&&!item.locked&&item.level<(cfg.maxLv||15)&&(run.dustStore[item.slot]||0)>=DUST_COST[item.level+1];
  const vis=getVisibleSubCount(item);
  const mainDisp=mainStatValue(item);
  const setInfo=item.setId?SET_MAP[item.setId]:null;
  const is15=item.level>=15;
  const hasEnh=(run.inventory||[]).some(x=>x.subtype==="enhance_stone");
  const canEnh=is15&&!item.enhanced&&hasEnh;
  const hasRf=(run.inventory||[]).some(x=>x.subtype==="reforge_stone");
  return(<div className="card" style={{padding:"8px 10px",borderColor:"var(--line)"}}>
    <div className="row jc-sb ai-c mb-1">
      <span style={{fontSize:"var(--fs-xs)",color:"var(--gold)",fontWeight:600,letterSpacing:1}}>⚒ UPGRADE</span>
      <button onClick={onClose} className="btn btn--icon btn--sm" data-close aria-label="Close">✕</button>
    </div>
    <div className="row gap-2 ai-c mb-2">
      <div className="fs-xl up-pic" style={{"--cat":R_COLOR[item.rarity]}}><GearPic it={item} size={56} glyph={item.icon}/></div>
      <div className="f1 mw0">
        <div style={{fontSize:"var(--fs-xs)",color:"var(--text)",fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{gearLabel(item)}{item.level>0&&<span className="c-1"> +{item.level}</span>}{item.enhanced&&<span className="c-1"> ✦</span>}</div>
        <div className="fs-xs c-1">{source==="equip"?"Equipped":"Inventory"} · GS:{calcGearScore(item)}{setInfo&&<span style={{color:"var(--text)",marginLeft:4}}>{setInfo.icon}{setInfo.name}</span>}</div>
      </div>
    </div>
    <div style={{fontSize:"var(--fs-xs)",color:"var(--gold-hi)",fontWeight:600,marginBottom:3}}>✦ {STAT_LABEL[item.mainStat]} {mainDisp}</div>
    {(item.allSubStats||[]).map((sub,i)=>{const visible=i<vis;
      const canRf=hasRf&&is15&&(item.reforgedSub===undefined||item.reforgedSub===null||item.reforgedSub===i);
      const isRf=reforgeSubIdx===i;
      return(<div key={i}>
        <div onClick={()=>{if(visible&&is15&&canRf&&!locked)setReforgeSubIdx(isRf?-1:i)}}
          style={{fontSize:"var(--fs-xs)",color:visible?"var(--text-2)":"var(--text-3)",padding:"1px 3px",borderRadius:4,cursor:visible&&is15&&canRf?"pointer":"default",
            background:isRf?"var(--inset)":"transparent",border:isRf?"1px solid var(--line)":"1px solid transparent"}}>
          {visible?`· ${STAT_LABEL[sub.key]} ${sub.val}`:"· ???"}
          {visible&&sub.rolls>0&&<span className="c-g fs-xs"> ({sub.rolls})</span>}
          {visible&&is15&&canRf&&<span style={{float:"right",fontSize:"var(--fs-xs)",color:"var(--text)"}}>🔄</span>}
        </div>
        {isRf&&<div style={{padding:"3px 5px",marginBottom:2,background:"var(--inset)",borderRadius:4}}>
          <div className="fs-xs c-1 mb-1">Reforge to:</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:2}}>
            {ALL_STATS.filter(st=>st!==item.mainStat&&st!==sub.key&&!(item.allSubStats||[]).some((s,j)=>j!==i&&s.key===st)).map(st=>
              <button key={st} onClick={()=>{onReforge(source==="equip"?idx:null,i,st,source==="inv"?idx:null);setReforgeSubIdx(-1)}} className="btn"
                style={{padding:"1px",fontSize:"var(--fs-xs)"}}>{STAT_LABEL[st]}</button>)}
            <button onClick={()=>{onReforge(source==="equip"?idx:null,i,sub.key,source==="inv"?idx:null);setReforgeSubIdx(-1)}} className="btn"
              style={{padding:"1px",fontSize:"var(--fs-xs)"}}>Reroll</button>
          </div>
        </div>}
      </div>)})}
    <div className="row gap-1 mt-2 wrap">
      {canUp&&<button onClick={()=>onUpgrade(source==="equip"?idx:null,source==="inv"?idx:null)} className="btn"
        style={{flex:1,fontSize:"var(--fs-xs)",padding:"4px 6px"}}>
        ▲ +{item.level+1} ({DUST_COST[item.level+1]}💠)</button>}
      {canUp&&(()=>{const ms=[3,6,9,12,15].find(m=>m>item.level);if(!ms)return null;
        let totalCost=0;for(let lv=item.level+1;lv<=ms;lv++)totalCost+=DUST_COST[lv];
        const canAfford=(run.dustStore[item.slot]||0)>=totalCost;
        return canAfford?<button onClick={()=>{for(let i=0;i<ms-item.level;i++)setTimeout(()=>onUpgrade(source==="equip"?idx:null,source==="inv"?idx:null),i*50)}} className="btn"
          style={{fontSize:"var(--fs-xs)",padding:"3px 5px"}}>
          ⚡→+{ms} ({totalCost})</button>:null})()}
      {canEnh&&<button onClick={()=>onEnhance(source==="equip"?idx:null,source==="inv"?idx:null)} className="btn"
        style={{flex:1,fontSize:"var(--fs-xs)",padding:"4px 6px"}}>
        💎 Enhance</button>}
    </div>
    <div className="fs-xs c-1 mt-1">+{item.level}/{cfg.maxLv} · Dust: {run.dustStore[item.slot]||0}</div>
    {/* v1.0.9: the stones this box uses, counted where they are used */}
    <div className="fs-xs c-2 mt-1 row gap-2"><span><span className="item-ic">{"\uE05F"}</span>{` Enhance Stone ×${invCount(run.inventory,"enhance_stone")}`}</span>
      <span><span className="item-ic">{"\uE060"}</span>{` Reforge Stone ×${invCount(run.inventory,"reforge_stone")}`}</span></div>
  </div>)}

