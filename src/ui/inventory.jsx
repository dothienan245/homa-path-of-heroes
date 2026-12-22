// v1.0.5: a titled group that folds (left column of the Character screen)
function Section({title,open:open0=true,children}){
  const[open,setOpen]=useState(open0);
  return <div className={`sect${open?" open":""}`}>
    <button className="sect-h" onClick={()=>setOpen(!open)} aria-expanded={open}><span>{title}</span><span className="chev"/></button>
    {open&&<div className="sect-b">{children}</div>}
  </div>;
}

function EquipPanel({run,onUneq,onEquip,onUpgrade,onEnhance,onReforge,tip,locked,setHoverEquip,onToggleLock,onSelectForUpgrade,onSelChange}){
  const[forgeSlot,setForgeSlot]=useState(-1);
  // v1.0.8: picking another item closes an open upgrade box
  const selFirst=useRef(true);useEffect(()=>{if(selFirst.current){selFirst.current=false;return}onSelChange&&onSelChange()},[forgeSlot]);
  const[reforgeSubIdx,setReforgeSubIdx]=useState(-1);
  const forgeItem=forgeSlot>=0?run.equips[forgeSlot]:null;
  const forgeCfg=forgeItem?RARITY_CONFIG[forgeItem.rarity]:null;
  const forgeCanUp=forgeItem&&!locked&&!forgeItem.locked&&forgeItem.level<(forgeCfg?.maxLv||15)&&(run.dustStore[forgeItem.slot]||0)>=DUST_COST[forgeItem.level+1];
  const forgeVis=forgeItem?getVisibleSubCount(forgeItem):0;
  const forgeMainDisp=forgeItem?mainStatValue(forgeItem):0;
  const forgeSet=forgeItem?.setId?SET_MAP[forgeItem.setId]:null;
  return(<div>
    {locked&&<div className="fs-xs c-2 mb-1">🔒 In combat — gear changes wait until the wave ends</div>}
    {(()=>{const cell=i=>{const slot=EQUIP_SLOTS[i];const e=run.equips[i];const isSel=forgeSlot===i;
        return <div key={slot.id} className="pd-slot"><ItemCell item={e} placeholder={slot.icon} sel={isSel}
          drag={e&&!locked?{from:"equip",idx:i}:null} canDrop={d=>d&&d.from==="inv"&&d.slot===slot.id&&!locked}
          onDrop={d=>{if(d.from==="inv"&&d.slot===slot.id&&!locked)onEquip&&onEquip(d.idx)}} onDouble={()=>{if(e&&!locked)onUneq(i)}}
          onClick={()=>{if(!locked&&e){setForgeSlot(isSel?-1:i)}else setForgeSlot(-1)}}
          onEnter={ev=>e&&tip.show(ev,e)} onLeave={tip.hide}/><span className="pd-l">{slot.name}</span></div>};
      return <div className={`paperdoll ${locked?"dim45":""}`}>
        <div className="pd-col">{cell(0)}{cell(2)}{cell(5)}</div>
        <div className="pd-fig"><span className="pd-sprite"><HeroPic elem={run.elemId}/></span>
          <span className={`medal el--${run.elemId||"none"} medal--32`}>{ELEM_MAP[run.elemId]?.icon||""}</span></div>
        <div className="pd-col">{cell(1)}{cell(4)}{cell(3)}</div>
      </div>})()}
    {forgeItem&&<div className={`well mt-2 cat-b r--${forgeItem.rarity}`}>
      <div className="row ai-c gap-2 mb-2">
        <div className="fs-xl"><span className={`up-pic r--${forgeItem.rarity}`}><GearPic it={forgeItem} size={52} glyph={forgeItem.icon}/></span></div>
        <div className="f1">
          <div className="fs-sm c-1 b">{gearLabel(forgeItem)} <span className="gear-score">GS:{calcGearScore(forgeItem)}</span>{forgeItem.enhanced&&<span className="chip ml-1">✦ Enhanced</span>}</div>
          <div className="row gap-1 ai-c">
            <span className={`chip cat-b r--${forgeItem.rarity}`}>{R_NAME[forgeItem.rarity]}</span>
            {forgeSet&&<span className="chip">{forgeSet.icon} {forgeSet.name}</span>}
          </div>
        </div>
      </div>
      <div className="main-l">✦ {STAT_LABEL[forgeItem.mainStat]} {forgeMainDisp}</div>
      {(forgeItem.allSubStats||[]).map((sub,i)=>{const vis=i<forgeVis;const is15=forgeItem.level>=15;
        const hasRf=(run.inventory||[]).some(x=>x.subtype==="reforge_stone");const isRf=reforgeSubIdx===i;
        const canRf=hasRf&&(forgeItem.reforgedSub===undefined||forgeItem.reforgedSub===null||forgeItem.reforgedSub===i);
        return(<div key={i}>
          <div className={`sub-l${vis?"":" off"}${vis&&is15&&canRf?" can":""}${isRf?" on":""}`} onClick={()=>{if(vis&&is15&&canRf&&!locked)setReforgeSubIdx(isRf?-1:i)}}
            >
            {vis?`· ${STAT_LABEL[sub.key]} ${sub.val}`:"· ??? (+12)"}
            {vis&&sub.rolls>0&&<span className="c-g fs-xs"> ({sub.rolls})</span>}
            {vis&&is15&&canRf&&<span className="fr fs-xs c-1">🔄</span>}
          </div>
          {isRf&&<div className="line-in">
            <div className="fs-xs c-1 mb-1">Reforge to:</div>
            <div className="g-4">
              {ALL_STATS.filter(st=>st!==forgeItem.mainStat&&st!==sub.key&&!(forgeItem.allSubStats||[]).some((s,j)=>j!==i&&s.key===st)).map(st=>
                <button key={st} onClick={()=>{onReforge(forgeSlot,i,st);setReforgeSubIdx(-1)}} className="btn btn--s"
                  >{STAT_LABEL[st]}</button>)}
              <button onClick={()=>{onReforge(forgeSlot,i,sub.key);setReforgeSubIdx(-1)}} className="btn btn--s"
                >Reroll</button>
            </div>
          </div>}
        </div>)})}
      <div className="row ai-c gap-2 mt-2">
        <div className="f1">
          <div className="fs-xs c-1">Level +{forgeItem.level} / {forgeCfg?.maxLv||15}</div>
        </div>
        {/* v6.6.5: Click Upgrade opens Universal Upgrade Box (shared with inventory) */}
        <button onClick={()=>{if(onSelectForUpgrade)onSelectForUpgrade(forgeItem,forgeSlot)}} className="btn btn--s"
          >
          ⚒ Upgrade +{forgeItem.level}/{forgeCfg?.maxLv||15}</button>
      </div>
      <div className="row gap-1 mt-2">
        <button onClick={()=>{onToggleLock(forgeSlot)}} className={`btn btn--s f1 ${forgeItem.locked?"c-hp":"c-2"}`}>
          {forgeItem.locked?"🔓 Unlock":"🔒 Lock"}</button>
        <button onClick={()=>{onUneq(forgeSlot);setForgeSlot(-1)}} className="btn btn--danger btn--s f1">
          ✕ Unequip</button>
      </div>
    </div>}
  </div>)}

// v1.0.9: the Items page of the bag — every consumable with its count and where it is used
function ItemsList({run,onUse,locked}){
  const inv=run.inventory||[];const m=run.martial;const rr=REALM_RANK(run.cl||1);
  const idxOf=pred=>inv.findIndex(pred);const rows=[];
  [1,2,3].forEach(t=>{const n=bookCount(inv,t);const mv=m?.moves?.[t-1];const lv=mv?.skillLv||0;
    rows.push({k:"sb"+t,icon:SKILLBOOK_ICONS[t-1],name:`Manual ${t}`,n,
      where:mv?`Raises ${mv.name} by +1 (now +${lv}/15)`:"Raises a skill of the equipped art by +1",
      act:n>0&&mv&&lv<15&&!locked?{l:"Read",f:()=>onUse(idxOf(x=>x.subtype==="skillbook"&&x.tier===t))}:null})});
  rows.push({k:"enh",icon:"\uE05F",name:"Enhance Stone",n:invCount(inv,"enhance_stone"),where:"Upgrade box of a +15 item: raises all its stats once"});
  rows.push({k:"rf",icon:"\uE060",name:"Reforge Stone",n:invCount(inv,"reforge_stone"),where:"Upgrade box of a +15 item: rerolls one substat"});
  PILL_NAMES.forEach((nm,r)=>{const n=pillCount(run,r);if(n>0||r===rr)rows.push({k:"pill"+r,icon:PILL_ICONS[r],name:nm,n,where:`Rank-up at Lv.${(r+1)*10} (Rank panel)`})});
  rows.push({k:"reset",icon:"🔮",name:"Attunement Stone",n:run.resetPills||0,where:"Changes your faction (Factions tab)"});
  return <div className="items-list">
    {rows.map(r=><div key={r.k} className={`inset item-row${r.n?"":" none"}`}>
      <span className="item-ic big">{r.icon}</span><span className="item-n"><b>{r.name}</b><span className="fs-xs c-2">{r.where}</span></span>
      <span className="item-c">{`×${r.n}`}</span>{r.act?<button className="btn btn--sm" onClick={r.act.f}>{r.act.l}</button>:<span className="item-pad"/>}
    </div>)}
    <div className="inset item-row"><span className="item-ic big">⚒</span><span className="item-n"><b>Upgrade dust</b><span className="fs-xs c-2">Levels gear of the same slot</span></span>
      <span className="dust-row">{EQUIP_SLOTS.map(sl=><span key={sl.id} title={sl.name}><span className="ico">{sl.icon}</span> {run.dustStore?.[sl.id]||0}</span>)}</span></div>
  </div>;
}
// v1.1.2: one clean-up bar for gear (type, set, rarity) and arts (school, tier, rarity). It counts what it will remove and always asks first.
function CleanBar({run,arts,locked,init,onRun,onClose}){
  const[f,setF]=useState({type:"all",set:"",school:"",tier:"",max:"uncommon",...(init||{})});const[ask,setAsk]=useState(false);
  const up=(k,v)=>{setF(o=>({...o,[k]:v}));setAsk(false)};const mr=RARITIES.indexOf(f.max);
  const ids=(run.inventory||[]).filter(it=>{if(it.locked)return false;if(RARITIES.indexOf(it.rarity)>mr)return false;
    if(arts)return it.type==="martial"&&(!f.school||it.schoolId===f.school||it.schoolIdA===f.school||it.schoolIdB===f.school)&&(!f.tier||String(it.tier||1)===f.tier);
    return it.type==="equip"&&(f.type==="all"||it.slot===f.type)&&(!f.set||(f.set==="_none"?!it.setId:it.setId===f.set))}).map(it=>it.id);
  const TYPE_L={all:"All types",helmet:"Helmet",weapon:"Sword",armor:"Armor",ring:"Ring",necklace:"Amulet",boots:"Boots"};
  return(<div className="clean-bar inset">
    <div className="bag-f">
      {arts?<React.Fragment>
        <select className="sel" value={f.school} onChange={e=>up("school",e.target.value)} aria-label="School to dismantle"><option value="">All schools</option>{MARTIAL_SCHOOLS.map(sc=><option key={sc.id} value={sc.id}>{sc.name}</option>)}</select>
        <select className="sel" value={f.tier} onChange={e=>up("tier",e.target.value)} aria-label="Tier to dismantle"><option value="">T1 + T2</option><option value="1">T1</option><option value="2">T2</option></select>
      </React.Fragment>:<React.Fragment>
        <select className="sel" value={f.type} onChange={e=>up("type",e.target.value)} aria-label="Gear type to sell">{Object.keys(TYPE_L).map(t=><option key={t} value={t}>{TYPE_L[t]}</option>)}</select>
        <select className="sel" value={f.set} onChange={e=>up("set",e.target.value)} aria-label="Set to sell"><option value="">All sets</option><option value="_none">No set</option>{EQUIP_SETS.map(st=><option key={st.id} value={st.id}>{st.name}</option>)}</select>
      </React.Fragment>}
      <span className="fs-xs c-2">Up to</span>
      <select className="sel" value={f.max} onChange={e=>up("max",e.target.value)} aria-label="Highest rarity to remove">{RARITIES.map(r=><option key={r} value={r}>{R_NAME[r]}</option>)}</select>
    </div>
    {ask?<div className="clean-ask"><span className="fs-sm">{arts?`Dismantle ${ids.length} arts? You get skill books back. This cannot be undone.`:`Sell ${ids.length} items for dust? This cannot be undone.`}</span>
        <span className="row gap-1"><button className="btn btn--sm btn--danger" disabled={locked||!ids.length} onClick={()=>{onRun(ids);setAsk(false)}}>{arts?"Dismantle":"Sell"}</button>
        <button className="btn btn--sm" onClick={()=>setAsk(false)}>Cancel</button></span></div>
      :<div className="clean-ask"><span className="fs-xs c-2">{`Locked items are kept. ${ids.length} match.`}</span>
        <span className="row gap-1"><button className="btn btn--sm btn--danger" disabled={locked||!ids.length} onClick={()=>setAsk(true)}>{arts?`Dismantle ${ids.length}…`:`Sell ${ids.length}…`}</button>
        <button className="btn btn--sm" onClick={onClose}>Close</button></span></div>}
  </div>)}
// v1.1.3b: on phones every bag filter lives behind one button and opens in a sheet from the right, so the bag itself keeps the room
function FilterChips({label,value,options,onPick}){return <div className="ff" role="group" aria-label={label}><div className="ff-l">{label}</div>
  <div className="ff-c">{options.map(([k,l])=><button key={k} className={`btn btn--sm${value===k?" is-sel":""}`} aria-pressed={value===k} onClick={()=>onPick(k)}>{l}</button>)}</div></div>}
function FilterSheet({title,shown,total,dirty,onReset,onClose,children}){const ref=useRef(null);useEffect(()=>{ref.current&&ref.current.focus()},[]);
  return ReactDOM.createPortal(<div className="sheet-bg" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <aside className="sheet panel fsheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div className="sheet-h"><b className="f1 mw0">{title}</b><button className="btn btn--icon" data-close aria-label="Close" onClick={onClose}>✕</button></div>
      <div className="sheet-b">{children}</div>
      <div className="fsheet-f"><button className="btn" disabled={!dirty} onClick={onReset}>↺ Reset filters</button><button className="btn btn--primary f1" onClick={onClose}>{`Show ${shown} of ${total}`}</button></div>
    </aside></div>,document.body)}
function InvPanel({run,onEquip,onPickMerge,onDismantle,onBulkSell,onUpgradeInv,onToggleLockInv,tip,locked,setHoverEquip,onSelectForUpgrade,only,onUnequipSlot,onSelChange}){
  const[tab,setTab]=useState("all");const[sellR]=useState("uncommon");const[sortMode,setSortMode]=useState("rarity");
  const{inventory,selMergeSlot}=run;
  const[filterStat,setFilterStat]=useState("");
  // v1.1.2c: the chosen item is kept by id; an index pointed at another item (even gear in the art library) once the bag changed
  const[selId,setSelId]=useState(null);const artsPage=only==="martial";
  const selInvIdx=selId==null?-1:inventory.findIndex(it=>it&&it.id===selId&&(artsPage?it.type==="martial":it.type==="equip"));
  const setSelInvIdx=i=>setSelId(i>=0&&inventory[i]?inventory[i].id:null);
  const selFirst=useRef(true);useEffect(()=>{if(selFirst.current){selFirst.current=false;return}if(selInvIdx>=0&&onSelChange)onSelChange()},[selInvIdx]);
  const bagRef=useRef(null);   // v1.1.3c: the details stay docked at the bottom of the view; the chosen piece is kept in sight above them
  useEffect(()=>{if(selInvIdx<0)return;const f=requestAnimationFrame(()=>{if(!bagRef.current)return;const c=bagRef.current.querySelector(".icell.is-sel"),d=bagRef.current.querySelector(".bag-det");if(!c||!d)return;
    let p=c.parentElement;while(p&&!(p.scrollHeight>p.clientHeight+2&&/auto|scroll/.test(getComputedStyle(p).overflowY)))p=p.parentElement;if(!p)return;
    for(let i=0;i<4;i++){const o=c.getBoundingClientRect().bottom-d.getBoundingClientRect().top+8;if(o<=4)break;const y=p.scrollTop;p.scrollTop+=o;if(p.scrollTop===y)break}});   // a docked box lets the page scroll farther only step by step
    return()=>cancelAnimationFrame(f)},[selInvIdx]);
  const[rarF,setRarF]=useState("");const[showSell,setShowSell]=useState(false);const[setF,setSetF]=useState("");   // v1.0.7 (A4): filter by set
  const arts=only==="martial";   // v1.0.5: martial arts live in the Martial Arts tab, not in the gear bag
  const[view,setView]=useState("gear");   // v1.0.9: the bag has two pages — Gear and Items (books, stones, pills)
  const[schoolF,setSchoolF]=useState("");const[tierF,setTierF]=useState("");   // v1.0.9: filters for the art library
  const tabs=["all","helmet","weapon","armor","ring","necklace","boots"];
  // v1.1.2b: one button puts every filter and the sort back to the start
  const filtered0=tab!=="all"||rarF||setF||filterStat||schoolF||tierF||sortMode!=="rarity";
  const resetF=()=>{setTab("all");setRarF("");setSetF("");setFilterStat("");setSchoolF("");setTierF("");setSortMode("rarity");setSelInvIdx(-1)};
  const resetBtn=<button className="btn btn--sm" disabled={!filtered0} onClick={resetF} title="Show everything again, sorted by rarity">↺ Reset filters</button>;
  const phone=useMedia(PHONE_Q);const[fOpen,setFOpen]=useState(false);
  const nFilt=(arts?[schoolF,tierF,rarF]:[tab!=="all",rarF,setF,filterStat]).filter(Boolean).length;
  const isEquipTab=["helmet","weapon","armor","ring","necklace","boots"].includes(tab);
  let filtered=arts?inventory.filter(it=>it.type==="martial"):inventory.filter(it=>it.type==="equip"&&(tab==="all"||it.slot===tab));
  if(arts&&schoolF)filtered=filtered.filter(it=>it.schoolId===schoolF||(it.schoolIdA===schoolF||it.schoolIdB===schoolF));
  if(arts&&tierF)filtered=filtered.filter(it=>String(it.tier||1)===tierF);
  if(rarF)filtered=filtered.filter(it=>it.rarity===rarF);
  if(setF&&!arts)filtered=filtered.filter(it=>it.setId===setF);
  const setCount={};if(!arts)inventory.forEach(it=>{if(it.type==="equip"&&it.setId)setCount[it.setId]=(setCount[it.setId]||0)+1});
  // v1.0.9: ▲ on bag gear that would raise your Gear Advisor score in its slot (priorities follow the advisor, by default your art)
  const advCfg=arts?null:advSettings(run);const advCache={};
  if(filterStat&&isEquipTab){filtered=filtered.filter(it=>{if(it.type!=="equip")return true;if(it.mainStat===filterStat)return true;return(it.allSubStats||[]).some(s=>s.key===filterStat)})}
  filtered=[...filtered].sort((a,b)=>{
    if(sortMode==="set"){const sa=a.setId||"zzz",sb=b.setId||"zzz";if(sa!==sb)return sa<sb?-1:1}
    if(sortMode==="level")return(b.level||0)-(a.level||0);
    if(sortMode==="gs")return arts?(b.cp||0)-(a.cp||0):calcGearScore(b)-calcGearScore(a);
    if(sortMode==="name")return String(a.name||"").localeCompare(String(b.name||""));
    return RARITIES.indexOf(b.rarity)-RARITIES.indexOf(a.rarity)});
  const TYPE_L={all:"All types",helmet:"Helmet",weapon:"Sword",armor:"Armor",ring:"Ring",necklace:"Amulet",boots:"Boots"};
  const nItems=inventory.filter(it=>it.type==="special").reduce((a,x)=>a+(x.count||1),0)+(run.pills||[]).length+(run.resetPills||0);
  const nGear=inventory.filter(it=>it.type==="equip").length;const nArts=inventory.filter(it=>it.type==="martial").length;
  const filterBtn=phone&&<button className={`btn btn--sm bag-fb${filtered0?" is-sel":""}`} aria-haspopup="dialog" aria-expanded={fOpen} aria-label="Filter and sort" onClick={()=>setFOpen(true)}>
    <span>☰</span><span>Filter</span>{nFilt>0&&<b className="bag-fn">{nFilt}</b>}</button>;
  return(<div className="bag" ref={bagRef} onDragOver={ev=>{if(window.__homaDrag?.from==="equip"&&onUnequipSlot)ev.preventDefault()}}
    onDrop={ev=>{const d=window.__homaDrag;if(d?.from==="equip"&&onUnequipSlot){ev.preventDefault();onUnequipSlot(d.idx)}}}>
    {!arts&&<div className="bag-head"><div className="seg bag-views" role="tablist">
      <button role="tab" aria-selected={view==="gear"} className={`btn btn--sm${view==="gear"?" is-sel":""}`} onClick={()=>setView("gear")}>{`Gear · ${nGear}`}</button>
      <button role="tab" aria-selected={view==="items"} className={`btn btn--sm${view==="items"?" is-sel":""}`} onClick={()=>{setView("items");setSelInvIdx(-1)}}>{`Items · ${nItems}`}</button></div>{view==="gear"&&filterBtn}</div>}
    {!arts&&view==="items"&&<ItemsList run={run} onUse={onEquip} locked={locked}/>}
    {arts&&filterBtn}
    {phone&&fOpen&&<FilterSheet title={arts?"Art library":"Bag"} shown={filtered.length} total={arts?nArts:nGear} dirty={filtered0} onReset={resetF} onClose={()=>{setFOpen(false);setShowSell(false)}}>
      {arts?<React.Fragment>
        <FilterChips label="Tier" value={tierF} onPick={setTierF} options={[["","T1 + T2"],["1","T1"],["2","T2"]]}/>
        <label className="ff"><div className="ff-l">School</div><select className="sel" value={schoolF} onChange={e=>setSchoolF(e.target.value)}><option value="">All schools</option>{MARTIAL_SCHOOLS.map(sc=><option key={sc.id} value={sc.id}>{sc.name}</option>)}</select></label>
      </React.Fragment>:<React.Fragment>
        <FilterChips label="Type" value={tab} onPick={k=>{setTab(k);setSelInvIdx(-1);setFilterStat("")}} options={tabs.map(t=>[t,TYPE_L[t]])}/>
        <label className="ff"><div className="ff-l">Gear set</div><select className="sel" value={setF} onChange={e=>setSetF(e.target.value)}><option value="">All sets</option>
          {EQUIP_SETS.filter(st=>setCount[st.id]||st.id===setF).map(st=><option key={st.id} value={st.id}>{`${st.name} (${setCount[st.id]||0})`}</option>)}</select></label>
        {isEquipTab&&<label className="ff"><div className="ff-l">Stat</div><select className="sel" value={filterStat} onChange={e=>setFilterStat(e.target.value)}><option value="">Any stat</option>{ALL_STATS.map(st=><option key={st} value={st}>{STAT_LABEL[st]}</option>)}</select></label>}
      </React.Fragment>}
      <FilterChips label="Rarity" value={rarF} onPick={setRarF} options={[["","All rarities"],...RARITIES.map(r=>[r,R_NAME[r]])]}/>
      <FilterChips label="Sort by" value={sortMode} onPick={setSortMode} options={arts?[["rarity","Rarity"],["level","Level"],["gs","CP"],["name","Name"]]:[["rarity","Rarity"],["set","Gear set"],["level","Level"],["gs","Gear score"]]}/>
      <div className="ff ff-clean">{showSell?<CleanBar run={run} arts={arts} locked={locked} init={arts?{school:schoolF,tier:tierF,max:"rare"}:{type:tab,set:setF,max:sellR}} onRun={ids=>onBulkSell("all","mythic",null,ids)} onClose={()=>setShowSell(false)}/>
        :<button className="btn btn--sm" onClick={()=>setShowSell(true)}>{arts?"🗑 Bulk dismantle":"🗑 Clear bag"}</button>}</div>
    </FilterSheet>}
    {arts&&!phone&&<div className="bag-f">
        <select className="sel" value={schoolF} onChange={e=>setSchoolF(e.target.value)} aria-label="Filter by school"><option value="">All schools</option>
          {MARTIAL_SCHOOLS.map(sc=><option key={sc.id} value={sc.id}>{sc.name}</option>)}</select>
        <select className="sel" value={tierF} onChange={e=>setTierF(e.target.value)} aria-label="Filter by tier"><option value="">T1 + T2</option><option value="1">T1</option><option value="2">T2</option></select>
        <select className="sel" value={rarF} onChange={e=>setRarF(e.target.value)}><option value="">All rarities</option>{RARITIES.map(r=><option key={r} value={r}>{R_NAME[r]}</option>)}</select>
        <select className="sel" value={sortMode} onChange={e=>setSortMode(e.target.value)}>
          {[["rarity","Sort: rarity"],["level","Sort: level"],["gs","Sort: CP"],["name","Sort: name"]].map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
        {resetBtn}<button className={`btn btn--sm${showSell?" is-sel":""}`} onClick={()=>setShowSell(!showSell)}>🗑 Bulk dismantle</button>
      </div>}
    {arts&&!phone&&showSell&&<CleanBar run={run} arts={true} locked={locked} init={{school:schoolF,tier:tierF,max:"rare"}} onRun={ids=>onBulkSell("all","mythic",null,ids)} onClose={()=>setShowSell(false)}/>}
    {!arts&&view==="gear"&&<React.Fragment>
      <div className="dust-row">{EQUIP_SLOTS.map(sl=><span key={sl.id} title={sl.name}><span className="ico">{sl.icon}</span> {run.dustStore[sl.id]||0}</span>)}</div>
      {!phone&&<div className="bag-f">
        <select className="sel" value={tab} onChange={e=>{setTab(e.target.value);setSelInvIdx(-1);setFilterStat("")}}>{tabs.map(t=><option key={t} value={t}>{TYPE_L[t]}</option>)}</select>
        <select className="sel" value={rarF} onChange={e=>setRarF(e.target.value)}><option value="">All rarities</option>{RARITIES.map(r=><option key={r} value={r}>{R_NAME[r]}</option>)}</select>
        <select className="sel" value={setF} onChange={e=>setSetF(e.target.value)} aria-label="Filter by set"><option value="">All sets</option>
          {EQUIP_SETS.filter(st=>setCount[st.id]||st.id===setF).map(st=><option key={st.id} value={st.id}>{`${st.name} (${setCount[st.id]||0})`}</option>)}</select>
        <select className="sel" value={sortMode} onChange={e=>setSortMode(e.target.value)}>
          {[["rarity","Sort: rarity"],["set","Sort: set"],["level","Sort: level"],["gs","Sort: gear score"]].map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
        {isEquipTab&&<select className="sel" value={filterStat} onChange={e=>setFilterStat(e.target.value)}>
          <option value="">Any stat</option>{ALL_STATS.map(st=><option key={st} value={st}>{STAT_LABEL[st]}</option>)}</select>}
        {resetBtn}<button className={`btn btn--sm${showSell?" is-sel":""}`} onClick={()=>setShowSell(!showSell)}>🗑 Clear bag</button>
      </div>}
      {!phone&&showSell&&<CleanBar run={run} arts={false} locked={locked} init={{type:tab,set:setF,max:sellR}} onRun={ids=>onBulkSell("all","mythic",null,ids)} onClose={()=>setShowSell(false)}/>}
    </React.Fragment>}
    {(arts||view==="gear")&&(filtered.length===0?<div className="bag-empty">{arts?(inventory.some(it=>it.type==="martial")?"No art matches these filters.":"No spare martial arts. Arts you take off or find appear here.")
      :(nGear?"No gear matches these filters.":"Your bag is empty. Clear waves in Story or Endless to find gear.")}</div>
    :<div className={`bag-grid ${locked?"dim45 no-pe":""}`}>
      {filtered.map(item=>{const idx=inventory.indexOf(item);const pick=selMergeSlot!==null&&item.type==="martial";
        const up=!arts&&item.type==="equip"&&advBetter(run,item,advCfg,advCache);   // v1.0.9: ▲ = better for your Gear Advisor build
        return <ItemCell key={item.id} item={item} sel={selInvIdx===idx} pick={pick} up={up}
          drag={!locked&&item.type==="equip"?{from:"inv",idx,slot:item.slot}:null}
          onDouble={()=>{if(!locked&&(item.type==="equip"||item.type==="martial"))onEquip(idx)}}
          onContext={e=>{e.preventDefault();if(!locked)onDismantle(idx)}}
          hold={()=>{const eq=item.type==="equip"?run.equips[EQUIP_SLOTS.findIndex(sl=>sl.id===item.slot)]:null;return itemSheet(item,eq&&eq.id!==item.id?eq:null)}}
          onEnter={e=>{const si=item.type==="equip"?EQUIP_SLOTS.findIndex(sl=>sl.id===item.slot):-1;const eq=si>=0?run.equips[si]:null;tip.show(e,item,eq&&eq.id!==item.id?eq:null);if(item.type==="equip"){setHoverEquip?.(item)}}}
          onLeave={()=>{tip.hide();setHoverEquip?.(null)}}
          onClick={()=>{if(locked)return;if(pick)return onPickMerge(idx);const it=run.inventory[idx];if(it&&(it.type==="equip"||it.type==="martial")){setSelInvIdx(selInvIdx===idx?-1:idx)}else{setSelInvIdx(-1)}}}/>})}</div>)}

        {selInvIdx>=0&&run.inventory[selInvIdx]&&(()=>{const si=selInvIdx;const it=run.inventory[si];
      const isEq=it.type==="equip";const cfg=isEq?RARITY_CONFIG[it.rarity]:null;
      const canUp=isEq&&cfg&&it.level<cfg.maxLv&&(run.dustStore[it.slot]||0)>=DUST_COST[it.level+1];
      const vis=isEq?getVisibleSubCount(it):0;
      const mainDisp=isEq?mainStatValue(it):it.mainVal;
      const setInfo=isEq&&it.setId?SET_MAP[it.setId]:null;
      return(<div className={`well bag-det cat-b r--${it.rarity}`} role="region" aria-label="Item details">
        <button className="btn btn--icon btn--sm bag-dx" data-close aria-label="Close" onClick={()=>setSelInvIdx(-1)}>✕</button>
        <div className="row ai-c gap-2 mb-2">
          <div className="fs-xl">{it.type==="martial"?(it.moves?.[0]?.icon||"📜"):<span className={`up-pic r--${it.rarity}`}><GearPic it={it} size={52} glyph={it.icon||"?"}/></span>}</div>
          <div className="f1">
            <div className="fs-sm c-1 b">{gearLabel(it)} {isEq&&<span className="gear-score">GS:{calcGearScore(it)}</span>}{it.enhanced&&<span className="fs-xs c-1 ml-1">✦</span>}</div>
            <div className="row gap-1 ai-c">
              {isEq&&<span className={`chip cat-b r--${it.rarity}`}>{R_NAME[it.rarity]}</span>}
              {it.type==="martial"&&<span className={`chip cat-b r--${it.rarity}`}>{R_NAME[it.rarity]} ×{RARITY_MULT[it.rarity]||1.0}</span>}
              {setInfo&&<span className="fs-xs c-1">{setInfo.icon} {setInfo.name}</span>}
            </div>
          </div>
        </div>
        {/* Martial art skills */}
        {it.type==="martial"&&<div className="mb-1">
          <div className="fs-xs c-1 mb-1">{SCALE_DESC[it.scaleStat]} · {(it.tier||1)===2?"T2":"T1"}{it.locked?" · 🔒 Locked":""}</div>
          {(it.moves||[]).map((m,mi)=><div className="line-in" key={m.id||mi}>
            <span className="c-1">S{mi+1}: {m.name}</span>
            {m.power>0&&<span className="c-1"> ×{m.power}</span>}
            {m.cd>0&&<span className="c-g"> CD:{m.cd}</span>}
          </div>)}
        </div>}
        {isEq&&<React.Fragment>
          <div className="main-l">✦ {STAT_LABEL[it.mainStat]} {mainDisp}</div>
          {(it.allSubStats||[]).slice(0,vis).map((sub,i)=>
            <div className="sub-l" key={i}>· {STAT_LABEL[sub.key]} {sub.val}{sub.rolls>0&&<span className="c-g fs-xs"> ({sub.rolls})</span>}</div>)}
          {vis<(it.allSubStats||[]).length&&<div className="sub-l off">· ??? (+12)</div>}
          <div className="row ai-c gap-2 mt-2">
            <div className="f1">
              <div className="fs-xs c-1">Level +{it.level} / {cfg?.maxLv||15}</div>
            </div>
            {canUp&&<button onClick={()=>onUpgradeInv(si)} className="btn btn--s">
              ▲ +{it.level+1} ({DUST_COST[it.level+1]})</button>}
            {canUp&&(()=>{const ms=[3,6,9,12,15].find(m=>m>it.level);if(!ms)return null;
              let totalCost=0;for(let lv=it.level+1;lv<=ms;lv++)totalCost+=DUST_COST[lv];
              const canAfford=(run.dustStore[it.slot]||0)>=totalCost;
              return canAfford?<button onClick={()=>{for(let i=0;i<ms-it.level;i++)setTimeout(()=>onUpgradeInv(si),i*50)}} className="btn btn--s"
                >
                ⚡ →+{ms} ({totalCost})</button>:null})()}
          </div>
        </React.Fragment>}
        <div className="row gap-1 mt-2">
          {isEq&&<button onClick={()=>{onEquip(si);setSelInvIdx(-1)}} className="btn btn--s f1">Equip</button>}
          {isEq&&<button onClick={()=>{if(onSelectForUpgrade)onSelectForUpgrade(it,si);setSelInvIdx(-1)}} className="btn btn--s f1">⚒ Upgrade</button>}
          {isEq&&<button onClick={()=>onToggleLockInv(si)} className={`btn btn--s f1 ${it.locked?"c-hp":"c-2"}`}>
            {it.locked?"🔓":"🔒"}</button>}
          {/* v6.6.5: Martial art detail — Equip/Lock */}
          {it.type==="martial"&&<button onClick={()=>{onEquip(si);setSelInvIdx(-1)}} className="btn btn--s f1">Equip</button>}
          {it.type==="martial"&&<button onClick={()=>{onToggleLockInv(si);}} className={`btn btn--s f1 ${it.locked?"c-hp":"c-2"}`}>
            {it.locked?"🔓 Unlock":"🔒 Lock"}</button>}
          {(()=>{const ck=it.setId?"set:"+it.setId:it.type==="martial"&&it.schoolId?"art:"+it.schoolId:null;
            return ck&&codexIndex().map[ck]?<button onClick={()=>openCodex(ck)} className="btn btn--s" title="Encyclopedia" aria-label="Encyclopedia">📖</button>:null})()}
        </div>
      </div>)})()}
</div>)}

