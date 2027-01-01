// v1.0.5: a titled group that folds (left column of the Character screen)
function Section({title,open:open0=true,help,children}){
  const[open,setOpen]=useState(open0);
  return <div className={`sect${open?" open":""}`}>
    <button className="sect-h" onClick={()=>setOpen(!open)} aria-expanded={open}><span>{title}</span><span className="chev"/></button>{help&&<HelpBtn k={help}/>}
    {open&&<div className="sect-b">{children}</div>}
  </div>;
}

// v1.1.3d: the figure with its six slots shows pictures only (rarity colour, set badge, level). Fixed main stats on the left, chosen ones on the right.
// The chosen slot opens its piece in full (substats included) beside the bag's detail box. v1.1.3f: the two boxes know nothing of each
// other: a click on a slot only opens or closes that slot, a click in the bag only that piece. Wear and take off: a button, a drag or a quick double-click.
const PD_L=["weapon","helmet","armor"],PD_R=["necklace","ring","boots"];
// v1.1.4: the same head for the worn piece and the one in the bag: one line for the name, one for rarity, set and level. Long names are cut, never wrapped,
// so both boxes keep one size whatever they hold
function DetHead({it,worn,kit}){const eq=it.type==="equip",st=eq&&it.setId?SET_MAP[it.setId]:null;
  return <div className="wb-h">{eq?<span className={`up-pic r--${it.rarity}`}><GearPic it={it} size={52} glyph={it.icon||"?"}/></span>:<span className="fs-xl">{it.moves?.[0]?.icon||"📜"}</span>}
    <div className="mw0 f1"><div className="wb-n"><b title={gearLabel(it)}>{eq?gearLabel(it).split(" · ")[0]:gearLabel(it)}</b>{worn&&<span className="wb-w">Worn</span>}{kit&&<span className="wb-w">{`Loadout ${kit}`}</span>}{it.enhanced&&<span className="enh-m" title="Enhanced" aria-label="Enhanced">✦</span>}{eq&&<span className="gear-score">GS:{calcGearScore(it)}</span>}</div>
      <div className="wb-c"><span className={`chip cat-b r--${it.rarity}`}>{eq?R_NAME[it.rarity]:<span><span>{R_NAME[it.rarity]}</span> <span data-notr>{`×${RARITY_MULT[it.rarity]||1}`}</span></span>}</span>{eq&&<b data-notr>{`+${it.level||0}`}</b>}{st&&<span className="wb-set" title={st.name}><span data-notr>{st.icon}</span> <span>{st.name}</span></span>}</div></div></div>}
function WornBox({run,fi,locked,onUneq,onToggleLock,onSelectForUpgrade,onClose}){
  const it=run.equips[fi],slot=EQUIP_SLOTS[fi];
  if(!it)return null;
  const vis=getVisibleSubCount(it);
  return <div className={`well worn-box cat-b r--${it.rarity}`} role="region" aria-label="Worn">
    <button className="btn btn--icon btn--sm bag-dx" data-close aria-label="Close" onClick={onClose}>✕</button>
    <DetHead it={it} worn/>
    <div className="wb-m"><span>{STAT_LABEL[it.mainStat]}</span><b data-notr>{r1(mainStatValue(it))}</b></div>
    <div className="wb-s">{(it.allSubStats||[]).map((x,k)=>k<vis?<span key={k}><span>{STAT_LABEL[x.key]}</span><b data-notr>{r1(subStatValue(it,x))}{x.rolls>0?` (${x.rolls})`:""}</b></span>:<span key={k} className="off"><span data-notr>??? (+12)</span></span>)}</div>
    <div className="wb-a"><button className="btn btn--s" onClick={()=>onSelectForUpgrade(it,fi)}><span className="ph-x">⚒ </span>Upgrade</button>
      <button className={`btn btn--s ${it.locked?"c-hp":""}`} disabled={locked} onClick={()=>onToggleLock(fi)}>{it.locked?"🔓 Unlock":"🔒 Lock"}</button>
      <button className="btn btn--s btn--danger" disabled={locked} onClick={()=>onUneq(fi)}><span className="ph-x">✕ </span><span>Unequip</span></button></div>
  </div>}
// kiểu pixel, từ máy tính bảng trở lên: mỗi bộ là một bảng nhỏ ghi đủ các mốc, mốc đã đạt thì sáng. Chỗ này luôn được giữ sẵn cho ô chi tiết nên không để trống
function PxSetList({L}){return <div className="set-list px-sl">{L.length?L.map(x=><div key={x.id} className={`psl${x.got?" on":""}`}><div className="psl-h"><span className="ico">{x.st.icon}</span><b>{x.st.name}</b><span className="psl-n" data-notr>{`${x.c}/${Math.max(...x.steps)}`}</span></div>
  {x.steps.map(k=><div key={k} className={`psl-r${k<=x.c?" on":""}`}><span className="psl-p" aria-hidden="true">{Array.from({length:k},(_,i)=><i key={i} className={i<x.c?"on":""}/>)}</span><b>{`${k} pieces`}</b><span>{x.st["b"+k].desc}</span></div>)}</div>):<div className="c-2">No set pieces worn</div>}</div>}
function SetList({run}){
  const n={};run.equips.forEach(e=>{if(e&&e.setId)n[e.setId]=(n[e.setId]||0)+1});
  const L=Object.entries(n).map(([id,c])=>{const st=SET_MAP[id];const steps=[2,3,4,6].filter(k=>st&&st["b"+k]);return{id,st,c,steps,got:steps.filter(k=>k<=c).pop(),nx:steps.find(k=>k>c)}}).filter(x=>x.st).sort((a,b)=>(b.got||0)-(a.got||0)||b.c-a.c);
  if(window.innerHeight>500)return <PxSetList L={L}/>;
  return <div className="set-list"><div className="wb-t">Gear sets</div>{L.length?L.map(x=>{const b=x.st["b"+(x.got||x.nx)];return <div key={x.id} className={`sl${x.got?" on":""}`}><span className="ico">{x.st.icon}</span><b>{x.st.name}</b><span className="sl-n" data-notr>{`${x.c}/${x.got&&!x.nx?x.got:x.nx}`}</span><span className="sl-d">{!x.got&&<span className="sl-w">{`From ${x.nx} pieces:`}</span>} <span>{b?.desc||""}</span></span></div>}):<div className="c-2">No set pieces worn</div>}</div>}
function EquipPanel({run,series,onUneq,onEquip,tip,locked,onToggleLock,onSelectForUpgrade,onSelChange}){
  const[shown,setShown]=useState(null);const first=useRef(true);useEffect(()=>{if(first.current){first.current=false;return}onSelChange&&onSelChange()},[shown]);
  const fi0=shown?EQUIP_SLOTS.findIndex(x=>x.id===shown):-1,fi=fi0>=0&&run.equips[fi0]?fi0:-1;   // an empty slot has nothing to open
  const cell=id=>{const i=EQUIP_SLOTS.findIndex(x=>x.id===id),slot=EQUIP_SLOTS[i],e=run.equips[i];
    return <div key={id} className={`gslot${fi===i?" on":""}`} data-slot={id}><ItemCell item={e} placeholder={slot.icon} sel={fi===i}
      drag={e&&!locked?{from:"equip",idx:i}:null} canDrop={d=>d&&d.from==="inv"&&d.slot===id&&!locked} onDrop={d=>{if(d.from==="inv"&&d.slot===id&&!locked)onEquip&&onEquip(d.idx)}}
      onDouble={()=>{if(e&&!locked)onUneq(i)}} onClick={()=>{tip.hide();setShown(e&&shown!==id?id:null)}}
      onEnter={ev=>e&&fi!==i&&tip.show(ev,e)} onLeave={tip.hide}/>{!e&&<span className="gs-l">{slot.name}</span>}</div>};
  return <div className={`gear-doll${fi>=0?" has-sel":""}`}>
    {locked&&<div className={`fs-sm c-2 gd-wait${series?" ph-x":""}`}>{series?"Look and compare; gear changes wait until the series ends":"In combat: gear changes wait until the wave ends"}</div>}
    <div className="gd-main">
      <div className="gd-col">{PD_L.map(cell)}</div>
      <div className="gd-fig"><PxHero elem={run.elemId} pad={.9}/></div>
      <div className="gd-col">{PD_R.map(cell)}</div>
    </div>
    <div className="gd-low">{fi>=0?<WornBox run={run} fi={fi} locked={locked} onUneq={onUneq} onToggleLock={onToggleLock} onSelectForUpgrade={onSelectForUpgrade} onClose={()=>setShown(null)}/>
      :<SetList run={run}/>}</div>
  </div>}
// what the whole hero gains or loses when the chosen bag piece is worn
// (a fixed table: every stat keeps its place, so two pieces can be compared at a glance; the total power stands alone on top)
function SwapDiff({run,item}){
  const si=EQUIP_SLOTS.findIndex(x=>x.id===item.slot);if(si<0)return null;const te=[...run.equips];te[si]=item;
  const f=eq=>[["HP",calcMaxHp(eq,run.stage,run.cl,run.buffs,run.mastery)],["ATK",calcAtk(eq,run.stage,run.cl,run.buffs,run.mastery)],["DEF",calcDef(eq,run.cl,run.buffs,run.mastery)],["SPD",calcSpd(eq,run.buffs,run.mastery)],
    ["CRT",Math.min(100,calcCritR(eq,run.buffs,run.mastery)),"%"],["CDM",calcCritD(eq,run.buffs,run.mastery),"%"],["EFF",calcEff(eq,run.buffs,run.mastery),"%"],["RES",calcEffRes(eq,run.buffs,run.mastery),"%"]];
  const a=f(run.equips),b=f(te);const pw=powerOf({...run,equips:te})-powerOf(run);
  const cls=d=>d>0?"up":d<0?"dn":"eq",sg=(d,u="")=>d?`${d>0?"+":"−"}${Math.abs(d)}${u}`:"–";
  return <div className="swap-d"><div className="sw-p"><span className="ph-x">If worn</span><span><span>Power rating</span>{pw?<b className={cls(pw)} data-notr>{`${pw>0?"▲ ":"▼ "}${sg(pw)}`}</b>:<b className="eq">No change</b>}</span></div>
    <div className="sw-g">{a.map((x,i)=>{const d=Math.round((b[i][1]-x[1])*10)/10;return <div key={x[0]} className={cls(d)}><span>{x[0]}</span><b data-notr>{sg(d,x[2])}</b></div>})}</div></div>}

// v1.0.9: the Items page of the bag — every consumable with its count and where it is used
function ItemsList({run,onUse,locked}){
  const inv=run.inventory||[];const m=run.martial;const rr=REALM_RANK(run.cl||1);
  const idxOf=pred=>inv.findIndex(pred);const rows=[];
  [1,2,3].forEach(t=>{const n=bookCount(inv,t);const mv=m?.moves?.[t-1];const lv=mv?.skillLv||0;
    rows.push({k:"sb"+t,icon:SKILLBOOK_ICONS[t-1],name:`Manual ${t}`,n,
      where:mv?`${mv.name} · +${lv}/15`:"Raises one skill",
      act:n>0&&mv&&lv<15&&!locked?{l:"Read",f:()=>onUse(idxOf(x=>x.subtype==="skillbook"&&x.tier===t))}:null})});
  rows.push({k:"enh",icon:"\uE05F",name:"Enhance Stone",n:invCount(inv,"enhance_stone"),where:"+8% to every stat of a +15 piece"});
  rows.push({k:"rf",icon:"\uE060",name:"Reforge Stone",n:invCount(inv,"reforge_stone"),where:"Swaps one stat of a +15 piece"});
  PILL_NAMES.forEach((nm,r)=>{const n=pillCount(run,r);if(n>0||r===rr)rows.push({k:"pill"+r,icon:PILL_ICONS[r],name:nm,n,where:`Rank-up at Lv.${(r+1)*10}`})});
  rows.push({k:"reset",icon:"🔮",name:"Attunement Stone",n:run.resetPills||0,where:"Joins another faction"});
  return <div className="items-list">
    {rows.map(r=><div key={r.k} className={`inset item-row${r.n?"":" none"}`}>
      <span className="item-ic big"><ItIc k={r.k} icon={r.icon}/></span><span className="item-n"><b>{r.name}</b><span className="fs-xs c-2">{r.where}</span></span>
      <span className="item-c">{`×${r.n}`}</span>{r.act?<button className="btn btn--sm" onClick={r.act.f}>{r.act.l}</button>:<span className="item-pad"/>}
    </div>)}
    <div className="inset item-row item-dust"><span className="item-ic big">⚒</span><span className="item-n"><b>Upgrade dust</b><span className="fs-xs c-2">Raises gear</span></span>
      <span className="dust-row">{EQUIP_SLOTS.map(sl=><span key={sl.id} title={sl.name}><span className="ico">{sl.icon}</span> {run.dustStore?.[sl.id]||0}</span>)}</span></div>
  </div>;
}
// v1.1.2: one clean-up bar for gear (type, set, rarity) and arts (school, tier, rarity). It counts what it will remove and always asks first.
function CleanBar({run,arts,locked,init,onRun,onClose,onAutoDis}){
  const[f,setF]=useState({type:"all",sets:[],school:"",tier:"",max:"uncommon",...(init||{})});const[ask,setAsk]=useState(false);
  const up=(k,v)=>{setF(o=>({...o,[k]:v}));setAsk(false)};const mr=RARITIES.indexOf(f.max),gear=it=>it.type==="equip"&&(f.type==="all"||it.slot===f.type);
  const own=kitIds(run),ids=(run.inventory||[]).filter(it=>{if(it.locked||own.has(it.id))return false;if(RARITIES.indexOf(it.rarity)>mr)return false;
    if(arts)return it.type==="martial"&&(!f.school||it.schoolId===f.school||it.schoolIdA===f.school||it.schoolIdB===f.school)&&(!f.tier||String(it.tier||1)===f.tier);
    return gear(it)&&(!f.sets.length||f.sets.includes(it.setId||"_none"))}).map(it=>it.id);
  // v1.1.4d: tick as many sets as you like; the number says how many pieces of each would go
  const nSet={};if(!arts)(run.inventory||[]).forEach(it=>{if(!it.locked&&!own.has(it.id)&&RARITIES.indexOf(it.rarity)<=mr&&gear(it)){const k=it.setId||"_none";nSet[k]=(nSet[k]||0)+1}});
  const setO=OPT.set("",{none:true,count:nSet}).slice(1),nameOf=v=>v==="_none"?"No set":SET_MAP[v]?.name;
  return(<div className="clean-bar inset">
    <div className="bag-f">
      {arts?<React.Fragment>
        <PickList value={f.school} onPick={v=>up("school",v)} label="School to dismantle" options={OPT.school()}/>
        <PickList value={f.tier} onPick={v=>up("tier",v)} label="Tier to dismantle" options={OPT.tier()}/>
      </React.Fragment>:<React.Fragment>
        <PickList value={f.type} onPick={v=>up("type",v)} label="Gear type to sell" options={OPT.slot()}/>
        <PickMulti values={f.sets} onChange={v=>up("sets",v)} label="Sets to sell" all="All sets" max={99} note="Pieces of any ticked set" names={v=>v.length<2?nameOf(v[0]):`${v.length} sets`} options={setO}/>
      </React.Fragment>}
      <span className="fs-xs c-2">Up to</span>
      <PickList value={f.max} onPick={v=>up("max",v)} label="Highest rarity to remove" options={OPT.rarity()}/>
    </div>
    {ask?<div className="clean-ask"><span className="fs-sm">{arts?`Dismantle ${ids.length} arts? You get skill books back. This cannot be undone.`:`Sell ${ids.length} items for dust? This cannot be undone.`}</span>
        <span className="row gap-1"><button className="btn btn--sm btn--danger" disabled={locked||!ids.length} onClick={()=>{onRun(ids);setAsk(false)}}>{arts?"Dismantle":"Sell"}</button>
        <button className="btn btn--sm" onClick={()=>setAsk(false)}>Cancel</button></span></div>
      :<div className="clean-ask"><span className="fs-xs c-2">{`Locked items and both loadouts are kept. ${ids.length} match.`}</span>
        <span className="row gap-1"><button className="btn btn--sm btn--danger" disabled={locked||!ids.length} onClick={()=>setAsk(true)}>{arts?`Dismantle ${ids.length}…`:`Sell ${ids.length}…`}</button>
        <button className="btn btn--sm" onClick={onClose}>Close</button></span></div>}
    <div className="clean-ask auto-dis"><span className="fs-sm">{arts?"New arts: take apart at once":"New gear: take apart at once"}</span>
      <PickList value={(run.autoDis||{})[arts?"martial":"equip"]||""} onPick={v=>onAutoDis(arts?"martial":"equip",v)} label="Take new finds apart" options={[{v:"",l:"Nothing"},...RARITIES.slice(0,5).map(r=>({v:r,l:r==="common"?"Only Common":`Up to ${R_NAME[r]}`,r}))]}/></div>
    <div className="fs-xs c-2">{`Room for ${BAG_CAP[arts?"martial":"equip"]}. When it is full, the weakest unlocked piece is taken apart.`}</div>
  </div>)}
// v1.1.3b: on phones every bag filter lives behind one button and opens in a sheet from the right, so the bag itself keeps the room
function FilterChips({label,value,options,onPick}){return <div className="ff" role="group" aria-label={label}><div className="ff-l">{label}</div>
  <div className="ff-c">{options.map(o=>Array.isArray(o)?{v:o[0],l:o[1]}:o).map(o=><button key={o.v} className={`btn btn--sm${o.r?` cat-b r--${o.r}`:""}${value===o.v?" is-sel":""}`} aria-pressed={value===o.v} onClick={()=>onPick(o.v)}>
    {o.r?<i className={`pl-dot r--${o.r}`} aria-hidden="true"/>:o.i?<span className="pl-i" style={o.c?{"--c":o.c}:undefined} data-notr aria-hidden="true">{o.i}</span>:null}<span>{o.l}</span></button>)}</div></div>}
function FilterTicks({label,values,options,onChange,max=4}){return <div className="ff" role="group" aria-label={label}><div className="ff-l"><span>{label}</span> <span className="c-2">{`(up to ${max})`}</span></div>
  <div className="ff-c">{options.map(o=>{const on=values.includes(o.v);return <button key={o.v} className={`btn btn--sm${on?" is-sel":""}`} aria-pressed={on} disabled={!on&&(values.length>=max||!o.n)} onClick={()=>onChange(on?values.filter(x=>x!==o.v):[...values,o.v])}><span className={`tick${on?" on":""}`} aria-hidden="true"/><span>{o.l}</span></button>})}</div></div>}
function FilterSheet({title,shown,total,dirty,onReset,onClose,children}){const ref=useRef(null);useEffect(()=>{ref.current&&ref.current.focus()},[]);
  return ReactDOM.createPortal(<div className="sheet-bg" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <aside className="sheet panel fsheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div className="sheet-h"><b className="f1 mw0">{title}</b><button className="btn btn--icon" data-close aria-label="Close" onClick={onClose}>✕</button></div>
      <div className="sheet-b">{children}</div>
      <div className="fsheet-f"><button className="btn" disabled={!dirty} onClick={onReset}>↺ Reset filters</button><button className="btn btn--primary f1" onClick={onClose}>{`Show ${shown} of ${total}`}</button></div>
    </aside></div>,document.body)}
// v1.1.7k: the six kinds of gear in one row, each with how many pieces it holds; a second press shows all kinds again
function SlotSeg({value,count,onPick}){return <div className="seg bag-qs" role="group" aria-label="Filter by type">{OPT.slot(count).map(o=><button key={o.v} className={`btn btn--sm${value===o.v?" is-sel":""}`} aria-pressed={value===o.v} aria-label={o.l} title={o.l} data-none={o.v!=="all"&&!count[o.v]?1:undefined} onClick={()=>onPick(value===o.v?"all":o.v)}>
    {o.v==="all"?<span>All</span>:<React.Fragment><span className="ico" data-notr aria-hidden="true">{SLOT_ICON[o.v]}</span><span className="bag-qn" data-notr>{count[o.v]||0}</span></React.Fragment>}</button>)}</div>}
// v1.1.7k: the one button that folds the filters of a store away, for gear and for arts; the number says how many of them are at work
function FilterBtn({phone,open,dirty,n,onClick}){return <button className={`btn btn--sm bag-fb${phone?dirty?" is-sel":"":open?" is-sel":dirty?" is-on":""}`} aria-haspopup={phone?"dialog":undefined} aria-expanded={open} aria-label="Filter and sort" onClick={onClick}>
    <span>☰</span><span>Filter</span>{n>0&&<b className="bag-fn">{n}</b>}</button>}
// v1.1.4c: a long bag is drawn in portions. The first one fills the view in the frame the tab opens, the rest follows in the next moments
function usePortions(n,first=42,step=36){const[k,setK]=useState(first);useEffect(()=>{if(k>=n)return;const t=setTimeout(()=>setK(k+step),k===first?200:24);return()=>clearTimeout(t)},[k,n]);return Math.max(k,first)}
function InvPanel({run,fresh,onEquip,onDismantle,onBulkSell,onToggleLockInv,tip,locked,setHoverEquip,onSelectForUpgrade,onUnequipSlot,onSelChange,onAutoDis,onBulkUp}){
  const[tab,setTab]=useState("all");const[sellR]=useState("uncommon");const[sortMode,setSortMode]=useState("rarity");
  const{inventory}=run;
  const[subF,setSubF]=useState([]);const[mainF,setMainF]=useState("");   // v1.1.3h: main stat and substat are two filters, both always there
  // v1.1.2c: the chosen item is kept by id; an index pointed at another item (even gear in the art library) once the bag changed
  const[selId,setSelId]=useState(null);
  const selInvIdx=selId==null?-1:inventory.findIndex(it=>it&&it.id===selId&&it.type==="equip");
  const setSelInvIdx=i=>setSelId(i>=0&&inventory[i]?inventory[i].id:null);
  const selFirst=useRef(true);useEffect(()=>{if(selFirst.current){selFirst.current=false;return}if(selInvIdx>=0&&onSelChange)onSelChange()},[selInvIdx]);
  const bagRef=useRef(null);   // v1.1.3c: the details stay docked at the bottom of the view; the chosen piece is kept in sight above them
  useEffect(()=>{if(selInvIdx<0)return;const f=requestAnimationFrame(()=>{if(!bagRef.current)return;const c=bagRef.current.querySelector(".icell.is-sel"),d=bagRef.current.querySelector(".bag-det");if(!c||!d)return;
    let p=c.parentElement;while(p&&!(p.scrollHeight>p.clientHeight+2&&/auto|scroll/.test(getComputedStyle(p).overflowY)))p=p.parentElement;if(!p)return;
    for(let i=0;i<4;i++){const o=c.getBoundingClientRect().bottom-d.getBoundingClientRect().top+8;if(o<=4)break;const y=p.scrollTop;p.scrollTop+=o;if(p.scrollTop===y)break}});   // a docked box lets the page scroll farther only step by step
    return()=>cancelAnimationFrame(f)},[selInvIdx]);
  const[rarF,setRarF]=useState("");const[showSell,setShowSell]=useState(false);const[setF,setSetF]=useState("");   // v1.0.7 (A4): filter by set
  const[view,setView]=useState("gear");   // v1.0.9: the bag has two pages — Gear and Items (books, stones, pills)
  const tabs=["all","helmet","weapon","armor","ring","necklace","boots"];
  // v1.1.2b: one button puts every filter and the sort back to the start
  const filtered0=tab!=="all"||rarF||setF||mainF||subF.length||sortMode!=="rarity";
  const resetF=()=>{setTab("all");setRarF("");setSetF("");setMainF("");setSubF([]);setSortMode("rarity");setSelInvIdx(-1)};
  const resetBtn=<button className="btn btn--sm" disabled={!filtered0} onClick={resetF} aria-label="↺ Reset filters" title="Show everything again, sorted by rarity">↺</button>;
  const phone=useMedia(PHONE_Q);const[fOpen,setFOpen]=useState(false);useEffect(()=>setFOpen(false),[phone]);   // the open panel of a large window is no open sheet on a small one
  const nFilt=[tab!=="all",mainF,...subF,rarF,setF].filter(Boolean).length;
  // a type whose pieces cannot have the chosen main stat clears that filter, so the list never goes empty by itself
  const mainsOf=t=>t==="all"?null:SLOT_MAIN[t]||[];const pickType=v=>{setTab(v);setSelInvIdx(-1);if(mainF&&v!=="all"&&!mainsOf(v).includes(mainF))setMainF("")};
  // v1.1.4: every filter shows how many pieces each choice would leave, with the other filters as they are
  const subsOf=it=>(it.allSubStats||[]).slice(0,getVisibleSubCount(it)).map(s=>s.key);   // a substat still hidden is not given away
  const F={type:it=>tab==="all"||it.slot===tab,rar:it=>!rarF||it.rarity===rarF,set:it=>!setF||it.setId===setF,main:it=>!mainF||it.mainStat===mainF,sub:it=>{if(!subF.length)return true;const k=subsOf(it);return subF.every(x=>k.includes(x))}};
  const pool=inventory.filter(it=>it.type==="equip"),pass=(it,but)=>Object.keys(F).every(k=>k===but||F[k](it));
  const tally=(but,of)=>{const c={};pool.forEach(it=>{if(pass(it,but))[].concat(of(it)).forEach(k=>{if(k)c[k]=(c[k]||0)+1})});return c};
  let filtered=pool.filter(it=>pass(it));
  const rarCount=tally("rar",it=>it.rarity),typeCount=tally("type",it=>it.slot),setCount=tally("set",it=>it.setId),mainCount=tally("main",it=>it.mainStat),subCount=tally(null,subsOf);
  const other=kitIds(run),kitOf=it=>other.has(it.id)?3-kitNo(run):null;   // v1.1.6i
  const better=gearUps(run).gear;   // v1.1.6e: ▲ = more Power when worn, as the box of the piece says
  const mainOpts=OPT.stat("Any main stat",{keep:k=>tab==="all"?mainCount[k]||k===mainF:mainsOf(tab).includes(k),count:mainCount}),subOpts=OPT.stat("Any substat",{count:subCount}).slice(1);
  filtered=[...filtered].sort((a,b)=>{
    if(!a.locked!==!b.locked)return a.locked?-1:1;   // v1.1.7i: what you locked stands first, in every order and under every filter
    if(sortMode==="set"){const sa=a.setId||"zzz",sb=b.setId||"zzz";if(sa!==sb)return sa<sb?-1:1}
    if(sortMode==="level")return(b.level||0)-(a.level||0);
    if(sortMode==="gs")return calcGearScore(b)-calcGearScore(a);
    return RARITIES.indexOf(b.rarity)-RARITIES.indexOf(a.rarity)});
  const seen=usePortions(filtered.length);
  const setOpts=OPT.set("All sets",{keep:st=>setCount[st.id]||st.id===setF,count:setCount});
  const nItems=inventory.filter(it=>it.type==="special").reduce((a,x)=>a+(x.count||1),0)+(run.pills||[]).length+(run.resetPills||0);
  const nGear=inventory.filter(it=>it.type==="equip").length;
  // v1.1.7k: computers and tablets learn from the phone: two views and one Filter button in the head, the six kinds of gear one press away, everything else folded behind the button
  const filterBtn=<FilterBtn phone={phone} open={fOpen} dirty={filtered0} n={nFilt-(!phone&&tab!=="all"?1:0)} onClick={()=>setFOpen(phone||!fOpen)}/>;
  const bulk=onBulkUp&&<button className="btn btn--sm bag-bulk" disabled={locked} aria-label="Upgrade many pieces" title="Upgrade many pieces" onClick={()=>{setSelInvIdx(-1);onBulkUp()}}><span data-notr>⚒</span><span className="ph-x">Upgrade many</span></button>;
  const dust=<div className="dust-row">{EQUIP_SLOTS.map(sl=><span key={sl.id} title={sl.name}><span className="ico">{sl.icon}</span> {run.dustStore[sl.id]||0}</span>)}</div>;
  return(<div className="bag" ref={bagRef} onDragOver={ev=>{if(window.__homaDrag?.from==="equip"&&onUnequipSlot)ev.preventDefault()}}
    onDrop={ev=>{const d=window.__homaDrag;if(d?.from==="equip"&&onUnequipSlot){ev.preventDefault();onUnequipSlot(d.idx)}}}>
    <div className="bag-head"><div className="seg bag-views with-f" role="tablist">
      <button role="tab" aria-selected={view==="gear"} className={`btn btn--sm${view==="gear"?" is-sel":""}`} onClick={()=>setView("gear")}>{`Gear · ${nGear}/${BAG_CAP.equip}`}</button>
      <button role="tab" aria-selected={view==="items"} className={`btn btn--sm${view==="items"?" is-sel":""}`} onClick={()=>{setView("items");setSelInvIdx(-1)}}>{`Items · ${nItems}`}</button></div>{view==="gear"&&filterBtn}</div>
    {view==="items"&&<ItemsList run={run} onUse={onEquip} locked={locked}/>}
    {phone&&fOpen&&<FilterSheet title="Bag" shown={filtered.length} total={nGear} dirty={filtered0} onReset={resetF} onClose={()=>{setFOpen(false);setShowSell(false)}}>
        <FilterChips label="Type" value={tab} onPick={pickType} options={OPT.slot(typeCount)}/>
        <FilterChips label="Main stat" value={mainF} onPick={setMainF} options={mainOpts}/>
        <div className="ff"><div className="ff-l">Gear set</div><PickList value={setF} onPick={setSetF} label="Filter by set" options={setOpts}/></div>
        <FilterTicks label="Substats" values={subF} onChange={setSubF} options={subOpts}/>
      <FilterChips label="Rarity" value={rarF} onPick={setRarF} options={OPT.rarity("All rarities",rarCount)}/>
      <FilterChips label="Sort by" value={sortMode} onPick={setSortMode} options={[["rarity","Rarity"],["set","Gear set"],["level","Level"],["gs","Gear score"]]}/>
      <div className="ff ff-clean">{showSell?<CleanBar run={run} locked={locked} init={{type:tab,sets:setF?[setF]:[],max:sellR}} onRun={onBulkSell} onAutoDis={onAutoDis} onClose={()=>setShowSell(false)}/>
        :<button className="btn btn--sm" onClick={()=>setShowSell(true)}>🗑 Clear bag</button>}</div>
    </FilterSheet>}
    {view==="gear"&&<React.Fragment>
      {phone?<div className="dust-line">{dust}{fresh||bulk}</div>
      :<div className="bag-q"><SlotSeg value={tab} count={typeCount} onPick={pickType}/>{fresh}</div>}
      {!phone&&fOpen&&<div className="bag-f bag-fx">
        <PickList value={mainF} onPick={setMainF} label="Filter by main stat" options={mainOpts}/>
        <PickMulti values={subF} onChange={setSubF} label="Filter by substat" all="Any substat" options={subOpts}/>
        <PickList value={rarF} onPick={setRarF} label="Filter by rarity" options={OPT.rarity("All rarities",rarCount)}/>
        <PickList value={setF} onPick={setSetF} label="Filter by set" options={setOpts}/>
        <PickList value={sortMode} onPick={setSortMode} label="Sort by" options={[["rarity","Sort: rarity"],["set","Sort: set"],["level","Sort: level"],["gs","Sort: gear score"]].map(([v,l])=>({v,l}))}/>
        {resetBtn}<button className={`btn btn--sm${showSell?" is-sel":""}`} onClick={()=>setShowSell(!showSell)}>🗑 Clear bag</button>
      </div>}
      {!phone&&fOpen&&showSell&&<CleanBar run={run} locked={locked} init={{type:tab,sets:setF?[setF]:[],max:sellR}} onRun={onBulkSell} onAutoDis={onAutoDis} onClose={()=>setShowSell(false)}/>}
    </React.Fragment>}
    {view==="gear"&&(filtered.length===0?<div className="bag-empty">{(nGear?"No gear matches these filters.":"Your bag is empty. Clear waves in Story or Endless to find gear.")}</div>
    :<div className="bag-grid">
      {filtered.slice(0,seen).map((item,n)=>{const idx=inventory.indexOf(item);
        const up=better.has(item.id);
        return <ItemCell key={item.id} item={item} sel={selInvIdx===idx} up={up} kit={kitOf(item)} tab={(selInvIdx>=0?selInvIdx===idx:n===0)?0:-1}
          drag={!locked&&item.type==="equip"?{from:"inv",idx,slot:item.slot}:null}
          onDouble={()=>{if(!locked)onEquip(idx)}}
          onContext={e=>{e.preventDefault();if(!locked)onDismantle(idx)}}
          hold={()=>{const eq=item.type==="equip"?run.equips[EQUIP_SLOTS.findIndex(sl=>sl.id===item.slot)]:null;return itemSheet(item,eq&&eq.id!==item.id?eq:null,wearGain(run,item))}}
          onEnter={e=>{const si=item.type==="equip"?EQUIP_SLOTS.findIndex(sl=>sl.id===item.slot):-1;const eq=si>=0?run.equips[si]:null;if(selInvIdx!==idx)tip.show(e,item,eq&&eq.id!==item.id?eq:null);if(item.type==="equip"){setHoverEquip?.(item)}}}
          onLeave={()=>{tip.hide();setHoverEquip?.(null)}}
          onClick={()=>{tip.hide();setSelInvIdx(selInvIdx===idx?-1:idx)}}/>})}</div>)}

        {selInvIdx>=0&&run.inventory[selInvIdx]&&(()=>{const si=selInvIdx;const it=run.inventory[si];
      const isEq=it.type==="equip";
      const vis=isEq?getVisibleSubCount(it):0;
      const mainDisp=isEq?r1(mainStatValue(it)):it.mainVal;
      return(<div className={`well bag-det cat-b r--${it.rarity}`} role="region" aria-label="Item details">
        <button className="btn btn--icon btn--sm bag-dx" data-close aria-label="Close" onClick={()=>setSelInvIdx(-1)}>✕</button>
        <DetHead it={it} kit={kitOf(it)}/>
        {isEq&&<React.Fragment>
          <div className="wb-m"><span>{STAT_LABEL[it.mainStat]}</span><b data-notr>{String(mainDisp)}</b></div>
          <div className="wb-s">{(it.allSubStats||[]).map((x,k)=>k<vis?<span key={k}><span>{STAT_LABEL[x.key]}</span><b data-notr>{r1(subStatValue(it,x))}{x.rolls>0?` (${x.rolls})`:""}</b></span>:<span key={k} className="off"><span data-notr>??? (+12)</span></span>)}</div>
          <SwapDiff run={run} item={it}/>
        </React.Fragment>}
        <div className="row gap-1 mt-2">
          {isEq&&<button disabled={locked} onClick={()=>{onEquip(si);setSelInvIdx(-1)}} className="btn btn--s f1">Equip</button>}
          {isEq&&<button onClick={()=>{if(onSelectForUpgrade)onSelectForUpgrade(it,si);setSelInvIdx(-1)}} className="btn btn--s f1"><span className="ph-x">⚒ </span>Upgrade</button>}
          {isEq&&<button disabled={locked} aria-label={it.locked?"Unlock":"Lock"} title={it.locked?"Unlock":"Lock"} onClick={()=>onToggleLockInv(si)} className={`btn btn--s f1 ${it.locked?"c-hp":"c-2"}`}>
            {it.locked?"🔓":"🔒"}</button>}
          {(()=>{const ck=it.setId?"set:"+it.setId:null;
            return ck&&codexIndex().map[ck]?<button onClick={()=>openCodex(ck)} className="btn btn--s det-bk" title="Encyclopedia" aria-label="Encyclopedia">📖</button>:null})()}
        </div>
      </div>)})()}
  {!phone&&selInvIdx<0&&<div className="bag-ft"><span className="fs-sm c-2">Upgrade dust</span>{dust}{bulk}</div>}
</div>)}

