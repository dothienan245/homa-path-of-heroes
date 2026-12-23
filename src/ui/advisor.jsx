function DismantleModal({item,onConfirm,onCancel}){
  const ri=RARITIES.indexOf(item.rarity);const dust=Math.max(1,(ri+1)*3+(item.level||0)*2);
  const isMartial=item.type==="martial";
  return(<div className="ovl"><div className="panel panel--main modal ev fade-in mw-420">
    <button className="btn btn--icon modal-x" data-close onClick={onCancel} aria-label="Close">✕</button>
    <div className="modal-t mb-1">Dismantle?</div>
    <div className="fs-lg mb-1">{item.icon||"?"}</div>
    <div className="fs-lg c-1 mb-1">{gearLabel(item)}{isMartial&&<> <RarTag r={item.rarity}/></>}</div>
    <div className="fs-md c-g mb-3">{isMartial?"→ Random Manual":`→ ${dust} Dust`}</div>
    <div className="row gap-2 jc-c">
      <button onClick={onCancel} className="btn btn--m">Cancel</button>
      <button onClick={onConfirm} className="btn btn--danger btn--m">Dismantle</button>
    </div>
  </div></div>)}

// v1.0.8: the stage banner plays inside the battle frame, like the wave banner (it used to cover the whole screen)
function StageTransition({stage,mode}){
  return(<div className="wave-banner stage-banner" aria-live="polite"><span><b>{`Stage ${stage}`}</b><small>{MODES[mode]?.name}</small></span></div>)}

// v6.3: Element change modal
function ElemChangeModal({onSelect,onCancel,currentElem}){
  const[sel,setSel]=useState(null);
  return(<div className="ovl"><div className="panel panel--main modal ev fade-in mw-400">
    <button className="btn btn--icon modal-x" data-close onClick={onCancel} aria-label="Close">✕</button>
    <div className="modal-t mb-2">🔮 Change Element Path</div>
    <div className="c-1 fs-sm mb-2">Each faction keeps the level you reached in it.</div>
    <div className="g-5 mb-3">
      {ELEMENTS.filter(e=>e.id!==currentElem).map(e=>(
        <div className={`el-pick el--${e.id}${sel===e.id?" on":""}`} key={e.id} onClick={()=>setSel(e.id)}>
          <div className="fs-2xl">{e.icon}</div><div className="fs-sm c-1">{e.name}</div>
        </div>))}
    </div>
    <div className="row gap-2 jc-c">
      <button onClick={onCancel} className="btn btn--m">Cancel</button>
      <button onClick={()=>sel&&onSelect(sel)} disabled={!sel} className="btn btn--primary btn-md btn--m">Confirm</button>
    </div>
  </div></div>)}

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
function EquipRecModal(props){return useMedia(PHONE_Q)?<EquipRecModalPhone {...props}/>:<EquipRecModalDesk {...props}/>}
// v1.0.9: Gear Advisor — priorities and minimums in, a preview of the best loadout out; nothing changes until Apply
// v1.1.0c: this side-by-side layout is used again on wide screens (settings left, result right); phones keep the one-column layout below
function EquipRecModalDesk({onClose,tip,run,onApply,onUndo,locked}){
  const STAT_ORDER=["atkPct","hpPct","defPct","critR","critD","spd","eff","effRes"];
  const[cfg,setCfg]=useState(()=>advSettings(run));
  const[customPresets,setCustomPresets]=useState(()=>{try{return JSON.parse(localStorage.getItem("homa_presets")||"[]")}catch(e){return[]}});
  const[presetName,setPresetName]=useState("");const[plan,setPlan]=useState(null);const[applied,setApplied]=useState(false);
  const upd=c=>{setCfg(c);advSave(c,run.charId);setPlan(null);setApplied(false)};
  const usePreset=p=>upd({...cfg,preset:p.id,prio:{...p.priorities}});
  const setPrio=(k,v)=>upd({...cfg,preset:"",prio:{...cfg.prio,[k]:v}});
  const setMin=(k,v)=>upd({...cfg,mins:{...(cfg.mins||{}),[k]:+v||0}});
  const setSet=(i,v)=>{const a=[...(cfg.sets||[])];a[i]=v;upd({...cfg,sets:a.filter((x,j)=>x||j<i)})};
  const saveCustom=()=>{if(!presetName.trim())return;const np={id:Date.now(),name:presetName,priorities:{...cfg.prio}};const list=[...customPresets,np].slice(-5);setCustomPresets(list);localStorage.setItem("homa_presets",JSON.stringify(list));setPresetName("")};
  const def=advDefaultPreset(run.martial);
  const statsRows=plan?ADV_KEYS.map(k=>{const a=Math.round(plan.before[k]),b=Math.round(plan.after[k]);return{k,a,b,d:b-a}}):[];
  return(<div className="ovl" onClick={onClose}><div className="panel panel--main modal fade-in adv mw-760 ta-l" role="dialog" aria-modal="true" aria-label="Gear Advisor" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Gear Advisor</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="adv-grid">
      <section>
        <div className="panel-t">Build</div>
        <div className="adv-presets">{STAT_PRESETS.map(p=><button key={p.id} onClick={()=>usePreset(p)} className={`btn btn--sm${cfg.preset===p.id?" is-sel":""}`} title={p.desc}>
          <span>{p.icon||"?"}</span><span>{p.name}</span>{p.id===def&&<span className="adv-rec" title={`Suits ${run.martial?.name||""}`}>★</span>}</button>)}
          {customPresets.map(p=><span key={p.id} className="adv-custom"><button onClick={()=>usePreset({id:"c"+p.id,priorities:p.priorities})} className="btn btn--sm">⭐ {p.name}</button>
            <button className="btn btn--icon btn--sm" aria-label="Delete preset" onClick={()=>{const nl=customPresets.filter(x=>x.id!==p.id);setCustomPresets(nl);localStorage.setItem("homa_presets",JSON.stringify(nl))}}>✕</button></span>)}
        </div>
        <div className="panel-t mt-2">Priorities <span className="c-2 fs-xs">0 – 5</span></div>
        <div className="adv-sliders">{STAT_ORDER.map(k=><label className="adv-sl" key={k}>
          <span>{STAT_LABEL[k]||k}</span>
          <input type="range" min="0" max="5" value={cfg.prio[k]||0} onChange={ev=>setPrio(k,parseInt(ev.target.value))} aria-label={`Priority of ${STAT_LABEL[k]||k}`}/>
          <b>{cfg.prio[k]||0}</b></label>)}</div>
        <div className="panel-t mt-2">Minimums</div>
        <div className="adv-mins">
          <label><span>SPD at least</span><select className="sel" value={cfg.mins?.spd||0} onChange={e=>setMin("spd",e.target.value)}>{[0,120,140,160,180,200].map(v=><option key={v} value={v}>{v?v:"—"}</option>)}</select></label>
          <label><span>Crit rate at least</span><select className="sel" value={cfg.mins?.critR||0} onChange={e=>setMin("critR",e.target.value)}>{[0,50,70,100].map(v=><option key={v} value={v}>{v?`${v}%`:"—"}</option>)}</select></label>
        </div>
        <AdvMain cfg={cfg} upd={upd}/>
        <div className="panel-t mt-2">Sets to favour</div>
        <AdvSets cfg={cfg} setSet={setSet}/>
        <div className="row gap-1 ai-c mt-2">
          <input value={presetName} onChange={ev=>setPresetName(ev.target.value)} placeholder="Preset name" maxLength={12} className="adv-name" aria-label="Preset name"/>
          <button onClick={saveCustom} className="btn btn--sm">Save preset</button>
        </div>
      </section>
      <section className="adv-out">
        <div className="panel-t">Preview</div>
        <button className="btn btn--primary w-full" onClick={()=>{setPlan(advPlan(run,cfg));setApplied(false)}}>Find the best gear</button>
        {plan&&<div className="adv-res">
          {plan.changes.length===0?<div className="inset fs-sm p-2">Your current gear is already the best for these priorities.</div>
          :<div className="adv-ch">{plan.changes.map(ch=><AdvSwap key={ch.slot.id} ch={ch} tip={tip}/>)}</div>}
          {(plan.setsGained.length>0||plan.setsLost.length>0)&&<div className="fs-xs mt-1">
            {plan.setsGained.length>0&&<span className="up">{`Sets gained: ${plan.setsGained.join(", ")}`}</span>}{plan.setsGained.length>0&&plan.setsLost.length>0&&" · "}
            {plan.setsLost.length>0&&<span className="dn">{`Sets lost: ${plan.setsLost.join(", ")}`}</span>}</div>}
          <table className="sum-table adv-tab"><thead><tr><th></th><th>Now</th><th>After</th><th></th></tr></thead><tbody>
            {statsRows.map(r=><tr key={r.k}><td>{ADV_LABEL[r.k]}</td><td>{r.a}{ADV_PCT[r.k]?"%":""}</td><td>{r.b}{ADV_PCT[r.k]?"%":""}</td>
              <td className={r.d>0?"up":r.d<0?"dn":"c-2"}>{r.d?`${r.d>0?"+":""}${r.d}`:"="}</td></tr>)}
            <tr><td>CP</td><td>{plan.cpBefore}</td><td>{plan.cpAfter}</td><td className={plan.cpAfter>plan.cpBefore?"up":plan.cpAfter<plan.cpBefore?"dn":"c-2"}>{plan.cpAfter-plan.cpBefore||"="}</td></tr>
          </tbody></table>
          <AdvNoMain plan={plan}/>
          {plan.unmet.length>0&&<div className="fs-xs dn mb-1">{`No mix reaches the minimums: ${plan.unmet.join(", ")}`}</div>}
          <div className="row gap-2 mt-2">
            {!applied?<button className="btn btn--primary f1" disabled={locked||plan.changes.length===0} onClick={()=>{onApply(plan.equips);setApplied(true)}}>{locked?"🔒 In combat":"Apply"}</button>
              :<><span className="f1 fs-sm up" role="status">Applied ✓</span><button className="btn" onClick={()=>{onUndo();setApplied(false);setPlan(null)}}>Undo</button></>}
          </div>
        </div>}
      </section>
    </div>
  </div></div>)}

// v6.6.5: Universal Upgrade Dropbox — fixed panel for upgrade/enhance/reforge

// v1.1.4: phones get two steps that fit the screen without scrolling: 1 choose what you want, 2 see what changes and apply it.
const ADV_TABS=[["prio","Priorities"],["sets","Sets"],["main","Main stat"],["mine","Mine"]];
function EquipRecModalPhone({onClose,tip,run,onApply,onUndo,locked}){
  const STAT_ORDER=["atkPct","critR","hpPct","critD","defPct","spd","eff","effRes"];
  const[cfg,setCfg]=useState(()=>advSettings(run));const[step,setStep]=useState(1);const[seg,setSeg]=useState("prio");const[plan,setPlan]=useState(null);const[applied,setApplied]=useState(false);
  const[mine,setMine]=useState(()=>{try{return JSON.parse(localStorage.getItem("homa_presets")||"[]")}catch(e){return[]}});const[name,setName]=useState("");
  const keep=l=>{setMine(l);try{localStorage.setItem("homa_presets",JSON.stringify(l))}catch(e){}};
  const upd=c=>{setCfg(c);advSave(c,run.charId)};const usePreset=p=>upd({...cfg,preset:p.id,prio:{...p.priorities}});
  const setMin=(k,v)=>upd({...cfg,mins:{...(cfg.mins||{}),[k]:+v||0}}),setSet=(i,v)=>{const a=[...(cfg.sets||[])];a[i]=v;upd({...cfg,sets:a.filter((x,j)=>x||j<i)})};
  const def=advDefaultPreset(run.martial);
  const rows=plan?ADV_KEYS.map(k=>({k,d:Math.round(plan.after[k])-Math.round(plan.before[k])})):[],dcp=plan?plan.cpAfter-plan.cpBefore:0;
  return <div className="ovl" onClick={onClose}><div className="panel panel--main modal fade-in adv advp" role="dialog" aria-modal="true" aria-label="Gear Advisor" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Gear Advisor</span><span className="advp-st"><b className={step===1?"on":""}>1 · Build</b><b className={step===2?"on":""}>2 · Result</b></span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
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
      <div className="advp-s"><div className="advp-p"><span>Power</span><b data-notr>{`${plan.cpBefore} → ${plan.cpAfter}`}</b><b className={dcp>0?"up":dcp<0?"dn":"c-2"} data-notr>{dcp?`${dcp>0?"+":"−"}${Math.abs(dcp)}`:"="}</b></div>
        <div className="sw-g">{rows.map(r=><div key={r.k} className={r.d>0?"up":r.d<0?"dn":"eq"}><span>{ADV_LABEL[r.k]}</span><b data-notr>{r.d?`${r.d>0?"+":"−"}${Math.abs(r.d)}${ADV_PCT[r.k]?"%":""}`:"–"}</b></div>)}</div>
        {plan.setsGained.length>0&&<div className="fs-xs up">{`Sets gained: ${plan.setsGained.join(", ")}`}</div>}{plan.setsLost.length>0&&<div className="fs-xs dn">{`Sets lost: ${plan.setsLost.join(", ")}`}</div>}
        <AdvNoMain plan={plan}/>{plan.unmet.length>0&&<div className="fs-xs dn">{`Minimums not reached: ${plan.unmet.join(", ")}`}</div>}</div></div>}
    <div className="advp-f">{step===1?<button className="btn btn--primary f1" onClick={()=>{setPlan(advPlan(run,cfg));setApplied(false);setStep(2)}}>Find the best gear</button>
      :<React.Fragment><button className="btn" onClick={()=>setStep(1)}>← Back</button>{applied?<React.Fragment><span className="f1 fs-sm up ta-c" role="status">Applied ✓</span><button className="btn" onClick={()=>{onUndo();setApplied(false)}}>Undo</button></React.Fragment>
        :<button className="btn btn--primary f1" disabled={locked||!plan.changes.length} onClick={()=>{onApply(plan.equips);setApplied(true)}}>{locked?"🔒 In combat":"Apply"}</button>}</React.Fragment>}</div>
  </div></div>}
