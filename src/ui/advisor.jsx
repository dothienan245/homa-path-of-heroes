function DismantleModal({item,onConfirm,onCancel}){
  const ri=RARITIES.indexOf(item.rarity);const dust=Math.max(1,(ri+1)*3+(item.level||0)*2);
  const isMartial=item.type==="martial";
  return <Win title="Dismantle?" size="s" role="alertdialog" onClose={onCancel} foot={<React.Fragment><button onClick={onCancel} className="btn">Cancel</button><button onClick={onConfirm} className="btn btn--danger">Dismantle</button></React.Fragment>}>
    <div className="win-lead"><span className="win-i">{isMartial?item.moves?.[0]?.icon||"📜":<GearPic it={item} size={48} glyph={item.icon||SLOT_ICON[item.slot]||"?"}/>}</span><div><div className="fs-md b">{gearLabel(item)}{isMartial&&<> <RarTag r={item.rarity}/></>}</div>
      <div className="fs-sm c-g">{isMartial?"You get a random manual":`You get ${dust} Dust`}</div></div></div></Win>}

// v1.0.8: the stage banner plays inside the battle frame, like the wave banner (it used to cover the whole screen)
function StageTransition({stage,mode}){
  return(<div className="wave-banner stage-banner" aria-live="polite"><span><b>{`Stage ${stage}`}</b><small>{MODES[mode]?.name}</small></span></div>)}

// v6.3: Element change modal
function ElemChangeModal({onSelect,onCancel,currentElem}){
  const[sel,setSel]=useState(null);
  return <Win title="Change faction" size="s" onClose={onCancel} foot={<React.Fragment><button onClick={onCancel} className="btn">Cancel</button><button onClick={()=>sel&&onSelect(sel)} disabled={!sel} className="btn btn--primary">Change</button></React.Fragment>}>
    <p>Each faction keeps the level you reached in it.</p>
    <div className="g-5">
      {ELEMENTS.filter(e=>e.id!==currentElem).map(e=>(
        <div className={`el-pick el--${e.id}${sel===e.id?" on":""}`} key={e.id} {...keyPick(true,e.name)} aria-pressed={sel===e.id} onClick={()=>setSel(e.id)}>
          <div className="fs-2xl">{e.icon}</div><div className="fs-sm c-1">{e.name}</div>
        </div>))}
    </div></Win>}

// v1.1.3b: phones held sideways are wide but short, so "narrow" alone does not find them
function useMedia(q){const[n,setN]=useState(()=>typeof matchMedia!=="undefined"&&matchMedia(q).matches);
  useEffect(()=>{if(typeof matchMedia==="undefined")return;const m=matchMedia(q);const f=()=>setN(m.matches);f();m.addEventListener?m.addEventListener("change",f):m.addListener(f);
    return()=>{m.removeEventListener?m.removeEventListener("change",f):m.removeListener(f)}},[q]);return n}
const PHONE_Q="(max-height:500px) and (orientation:landscape),(max-width:720px)";
function useNarrow(px=720){const q=`(max-width:${px}px)`;const[n,setN]=useState(()=>typeof matchMedia!=="undefined"&&matchMedia(q).matches);
  useEffect(()=>{if(typeof matchMedia==="undefined")return;const m=matchMedia(q);const f=()=>setN(m.matches);m.addEventListener?m.addEventListener("change",f):m.addListener(f);f();
    return()=>{m.removeEventListener?m.removeEventListener("change",f):m.removeListener(f)}},[q]);return n}
// v1.1.3c: one change = the picture you wear → the picture suggested, with the two biggest gains beside it. The names moved into the tip (hover, tap or hold).
function AdvSwap({ch,tip}){const f=ch.from,t=ch.to;const cell=(it,other)=><ItemCell item={it} placeholder={ch.slot.icon} hold={()=>itemSheet(it,other)} onClick={()=>it&&openSheet(itemSheet(it,other))}
    onEnter={e=>it&&tip&&tip.show(e,it,other)} onLeave={()=>tip&&tip.hide()}/>;
  return <div className="inset adv-row" role="group" aria-label={`${f?gearLabel(f):"Nothing worn"} → ${t?gearLabel(t):"—"}`}>
    <span className="adv-swap">{cell(f,null)}<span className="adv-arr" aria-hidden="true">→</span>{cell(t,f)}</span>
    <span className="adv-why">{ch.why.map(w=><span key={w} className={w.startsWith("-")?"dn":"up"}>{w}</span>)}</span></div>}
const AdvMain=({cfg,upd})=><React.Fragment><div className="panel-t mt-2">Main stat</div>
  <div className="adv-mains">{ADV_MAIN_SLOTS.map(k=>{const sl=EQUIP_SLOTS.find(x=>x.id===k);return <div key={k}><span className="fs-xs c-2"><span data-notr>{sl.icon}</span> <span>{sl.name}</span></span>
    <PickList value={(cfg.main||{})[k]||""} onPick={v=>upd({...cfg,main:{...(cfg.main||{}),[k]:v}})} label={`Main stat of ${sl.name}`} options={[{v:"",l:"Any"},...SLOT_MAIN[k].map(m=>({v:m,l:STAT_LABEL[m]}))]}/></div>})}</div></React.Fragment>;
const AdvSets=({cfg,setSet})=><div className="adv-mins">{[0,1,2].map(i=><PickList key={i} value={(cfg.sets||[])[i]||""} onPick={v=>setSet(i,v)} label={`Set ${i+1}`} options={OPT.set("Any",{keep:st=>st.b2})}/>)}</div>;
const AdvNoMain=({plan})=>plan.noMain.length?<div className="fs-xs dn mb-1">{plan.noMain.map(x=><div key={x.slot.id}>{`No ${x.slot.name} with ${STAT_LABEL[x.m]} in the bag`}</div>)}</div>:null;
// v6.6.5: Universal Upgrade Dropbox — fixed panel for upgrade/enhance/reforge

// v1.1.6b: one Gear Advisor for every screen (v1.1.4 made it for phones), in two steps that fit without scrolling: 1 choose what you want, 2 see what changes and apply it.
const ADV_TABS=[["prio","Priorities"],["sets","Sets"],["main","Main stat"],["mine","Mine"]];
function EquipRecModal({onClose,tip,run,onApply,onUndo,locked}){
  const STAT_ORDER=["atkPct","critR","hpPct","critD","defPct","spd","eff","effRes"];
  const[cfg,setCfg]=useState(()=>advSettings(run));const[step,setStep]=useState(1);const[seg,setSeg]=useState("prio");const[plan,setPlan]=useState(null);const[applied,setApplied]=useState(false);
  const[mine,setMine]=useState(()=>{try{return JSON.parse(localStorage.getItem("homa_presets")||"[]")}catch(e){return[]}});const[name,setName]=useState("");
  const keep=l=>{setMine(l);try{localStorage.setItem("homa_presets",JSON.stringify(l))}catch(e){}};
  const upd=c=>{setCfg(c);advSave(c,run.charId)};const usePreset=p=>upd({...cfg,preset:p.id,prio:{...p.priorities}});
  const setMin=(k,v)=>upd({...cfg,mins:{...(cfg.mins||{}),[k]:+v||0}}),setSet=(i,v)=>{const a=[...(cfg.sets||[])];a[i]=v;upd({...cfg,sets:a.filter((x,j)=>x||j<i)})};
  const def=advDefaultPreset(run.martial);
  const rows=plan?ADV_KEYS.map(k=>({k,d:Math.round(plan.after[k])-Math.round(plan.before[k])})):[],dcp=plan?plan.cpAfter-plan.cpBefore:0;
  const foot=step===1?<button className="btn btn--primary" onClick={()=>{setPlan(advPlan(run,cfg));setApplied(false);setStep(2)}}>Find the best gear</button>
      :<React.Fragment><button className="btn" onClick={()=>setStep(1)}>← Back</button>{applied?<React.Fragment><span className="fs-sm up" role="status">Applied ✓</span><button className="btn" onClick={()=>{onUndo();setApplied(false)}}>Undo</button></React.Fragment>
        :<button className="btn btn--primary" disabled={locked||!plan.changes.length} onClick={()=>{onApply(plan.equips);setApplied(true)}}>{locked?"🔒 In combat":"Apply"}</button>}</React.Fragment>;
  return <Win title="Gear Advisor" size="l" cls="adv advp" onClose={onClose} head={<span className="advp-st"><b className={step===1?"on":""}>1 · Build</b><b className={step===2?"on":""}>2 · Result</b></span>} foot={foot}>
    {step===1?<div className="advp-g">
      <div className="advp-b" role="group" aria-label="Build">{STAT_PRESETS.map(p=><button key={p.id} onClick={()=>usePreset(p)} aria-pressed={cfg.preset===p.id} className={`btn btn--sm${cfg.preset===p.id?" is-sel":""}`} title={p.desc}><span>{p.icon||"?"}</span><span className="cut">{p.name}</span>{p.id===def&&<span className="adv-rec" title={`Suits ${run.martial?.name||""}`}>★</span>}</button>)}</div>
      <div className="advp-r"><div className="seg">{ADV_TABS.map(([k,l])=><button key={k} className={`btn btn--sm${seg===k?" is-sel":""}`} aria-pressed={seg===k} onClick={()=>setSeg(k)}>{l}</button>)}</div>
        {seg==="prio"&&<div className="adv-sliders">{STAT_ORDER.map(k=><label className="adv-sl" key={k}><span>{STAT_LABEL[k]}</span><input type="range" min="0" max="5" value={cfg.prio[k]||0} onChange={e=>upd({...cfg,preset:"",prio:{...cfg.prio,[k]:+e.target.value}})} aria-label={`Priority of ${STAT_LABEL[k]}`}/><b>{cfg.prio[k]||0}</b></label>)}</div>}
        {seg==="sets"&&<div className="advp-c"><span className="fs-xs c-2">Sets to favour</span><AdvSets cfg={cfg} setSet={setSet}/></div>}
        {seg==="main"&&<div className="advp-c"><AdvMain cfg={cfg} upd={upd}/><div className="adv-mins"><label><span>SPD at least</span><select className="sel" value={cfg.mins?.spd||0} onChange={e=>setMin("spd",e.target.value)}>{[0,120,140,160,180,200].map(v=><option key={v} value={v}>{v||"—"}</option>)}</select></label>
          <label><span>Crit rate at least</span><select className="sel" value={cfg.mins?.critR||0} onChange={e=>setMin("critR",e.target.value)}>{[0,50,70,100].map(v=><option key={v} value={v}>{v?`${v}%`:"—"}</option>)}</select></label></div></div>}
        {seg==="mine"&&<div className="advp-c"><div className="row gap-1"><input value={name} onChange={e=>setName(e.target.value)} placeholder="Preset name" maxLength={12} className="adv-name f1" aria-label="Preset name"/>
          <button className="btn btn--sm" disabled={!name.trim()} onClick={()=>{keep([...mine,{id:Date.now(),name:name.trim(),priorities:{...cfg.prio}}].slice(-5));setName("")}}>Save preset</button></div>
          {mine.length?mine.map(p=><div key={p.id} className="row gap-1"><button className={`btn btn--sm f1${cfg.preset==="c"+p.id?" is-sel":""}`} onClick={()=>usePreset({id:"c"+p.id,priorities:p.priorities})} data-notr>{p.name}</button><button className="btn btn--icon btn--sm" aria-label="Delete preset" onClick={()=>keep(mine.filter(x=>x.id!==p.id))}>✕</button></div>):<div className="fs-xs c-2">Keep the current priorities under a name.</div>}</div>}
      </div></div>
    :<div className="advp-g res">
      {plan.changes.length===0?<div className="inset fs-sm adv-done">Your current gear is already the best for this build.</div>:<div className="adv-ch">{plan.changes.map(ch=><AdvSwap key={ch.slot.id} ch={ch} tip={tip}/>)}</div>}
      <div className="advp-s"><div className="advp-p"><span>Total Power</span><b data-notr>{`${plan.cpBefore} → ${plan.cpAfter}`}</b><b className={dcp>0?"up":dcp<0?"dn":"c-2"} data-notr>{dcp?`${dcp>0?"+":"−"}${Math.abs(dcp)}`:"="}</b></div>
        <div className="sw-g">{rows.map(r=><div key={r.k} className={r.d>0?"up":r.d<0?"dn":"eq"}><span>{ADV_LABEL[r.k]}</span><b data-notr>{r.d?`${r.d>0?"+":"−"}${Math.abs(r.d)}${ADV_PCT[r.k]?"%":""}`:"–"}</b></div>)}</div>
        {plan.setsGained.length>0&&<div className="fs-xs up">{`Sets gained: ${plan.setsGained.join(", ")}`}</div>}{plan.setsLost.length>0&&<div className="fs-xs dn">{`Sets lost: ${plan.setsLost.join(", ")}`}</div>}
        <AdvNoMain plan={plan}/>{plan.unmet.length>0&&<div className="fs-xs dn">{`Minimums not reached: ${plan.unmet.join(", ")}`}</div>}</div></div>}</Win>}
