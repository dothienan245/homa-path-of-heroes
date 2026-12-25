// MODALS
// v1.0.9: a real button that opens a file picker (a <label> around a hidden input could not be reached with Tab)
function FileButton({label,accept=".json",onText,className="btn btn--sm"}){
  const ref=useRef(null);
  return <><button type="button" className={className} onClick={()=>ref.current&&ref.current.click()}>{label}</button>
    <input className="hide" ref={ref} type="file" accept={accept} tabIndex={-1} aria-hidden="true"
      onChange={e=>{const inp=e.target;const f=inp.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>{onText(String(ev.target.result||""));inp.value=""};r.readAsText(f)}}/></>;
}
// v1.0.9: one confirm dialog for actions that cannot be undone
function ConfirmModal({title,children,confirmLabel,onConfirm,onCancel,danger=true}){
  return <Win title={title} size="s" role="alertdialog" onClose={onCancel} foot={<React.Fragment><button className="btn" onClick={onCancel}>Cancel</button>
      <button className={`btn ${danger?"btn--danger":"btn--primary"}`} onClick={onConfirm}>{confirmLabel}</button></React.Fragment>}>{children}</Win>;
}
// v1.1.4e: deleting says what goes, what stays and where; the button opens only after the tick
function DeleteCharModal({p,shares,onExport,onConfirm,onCancel}){const[sure,setSure]=useState(false);
  return <Win title="Delete this character?" role="alertdialog" onClose={onCancel} foot={<React.Fragment><button className="btn" onClick={onExport}>Export the save first</button><button className="btn" onClick={onCancel}>Cancel</button>
      <button className="btn btn--danger" disabled={!sure} onClick={onConfirm}>Delete for good</button></React.Fragment>}>
    <div className="fs-md mb-2"><b data-notr>{`${p.heroName} #${p.heroCode}`}</b> <span className="c-2">{`Lv.${p.cl||1}`}</span></div>
    <ul className="tel-ul"><li>Gear, arts, progress and achievements are erased from this browser, with the backup.</li>
      <li>It leaves the Hero Board and the season boss ranking. Its recovery code stops working.</li>
      {shares&&<li>One copy of its play data, without its name, stays on the server for balance work, for at most 12 months. Settings → Play data deletes that too.</li>}</ul>
    <label className="fb-chk"><input type="checkbox" checked={sure} onChange={e=>setSure(e.target.checked)}/><span>I understand that this cannot be undone</span></label>
  </Win>}
function downloadText(text,name){const b=new Blob([text],{type:"text/plain"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
// v1.1.6c: what the check of an imported file found (state/check.js). Same reason on the same thing is said once
const FILE_WHY={file:{sum:"Changed after it was exported",shape:"Parts are missing"},
  hero:{level:"Level is not possible",blessings:"Blessings do not match the level",proficiency:"Proficiency is not possible",exp:"EXP is not possible",progress:"Progress is not possible"},
  bag:{amount:"Amount is not possible",unknown:"Not an item of this game"},
  art:{made:"No such art in the game",numbers:"Skill numbers do not match its level"},
  gear:{rarity:"Rarity does not exist",slot:"Wrong slot",main:"Main stat not possible in this slot",level:"Level above the limit of its rarity",enhanced:"Enhanced before +15",set:"Set does not exist",lines:"Substats not possible on this piece",reforge:"Reforged before +15",rolls:"Substats raised too often for its level",value:"Substat outside the possible range",twin:"Copy of another piece"}};
const FILE_FIX={drop:"Left out",redo:"Worked out again",zero:"Set to 0"},FILE_SUM={essence:"Trophies",resetPills:"Attunement Stone",dust:"Dust"};
function FileReport({bad,onClose,onMend}){
  const WHAT={file:"The file",hero:"The hero",bag:"The bag"},ok=mendable(bad),rows=[],seen=new Map();
  // what stops the file comes first
  [...bad].sort((a,b)=>!!a.fix-!!b.fix).forEach(b=>{const w=b.why.split(":"),it=b.name&&typeof b.name==="object"?b.name:null,t=FILE_SUM[b.name]||(it?gearLabel(it)||WHAT[b.what]||"Item":WHAT[b.what]||"Item"),why=w[1]?`${STAT_LABEL[w[1]]||w[1]}: ${FILE_WHY.gear.value}`:FILE_WHY[b.what][w[0]],k=t+(it&&it.rarity||"")+why;
    if(seen.has(k))seen.get(k).n++;else{const r={t,why,n:1,it,fix:b.fix};seen.set(k,r);rows.push(r)}});
  const top=rows.slice(0,5);
  return <Win title={ok?"Parts of this file are not valid":"This file cannot be loaded"} cls="badf-m" role="alertdialog" onClose={onClose} foot={ok?<React.Fragment><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn--primary" onClick={onMend}>Load the rest</button></React.Fragment>:<button className="btn btn--primary" onClick={onClose}>Close</button>}>
    <p>{ok?"The parts below cannot exist in the game. Everything else can be loaded.":"The parts below cannot exist in the game. Nothing has been loaded or changed."}</p>
    <div className="badf-l">{top.map((r,i)=><div key={i} className={`inset badf-r${ok?" fix":""}`}><b>{r.t}{r.n>1&&<span className="c-2">{` ×${r.n}`}</span>}{r.it&&RARITY_CONFIG[r.it.rarity]&&<> <RarTag r={r.it.rarity}/></>}</b><span className="fs-sm">{r.why.includes(": ")?<>{r.why.split(": ")[0]} · <span>{r.why.split(": ")[1]}</span></>:r.why}</span>{ok&&<span className="fs-sm b">{FILE_FIX[r.fix]}</span>}</div>)}</div>
    {rows.length>5&&<p className="fs-sm c-2 badf-n">{`And ${rows.length-5} more`}</p>}</Win>}
// v1.0.9: shown when the save in this browser is damaged — nothing is deleted until the player chooses
function SaveErrorScreen({broken,backup,onRestore,onImport,onNew}){
  const[ask,setAsk]=useState(false);
  return <Win title="Your save could not be read" role="alertdialog">
    <p>The saved game in this browser is damaged. Nothing has been deleted.</p>
    {backup?<div className="inset fs-sm mb-3 p-2">{`Backup found: Lv.${backup.cl} · ${REALMS[REALM_RANK(backup.cl)]} · Power ${powerOf(backup)}`}</div>
      :<div className="inset fs-sm mb-3 p-2">No backup copy was found. If you exported a save file earlier, import it.</div>}
    <div className="row col gap-2">
      {backup&&<button className="btn btn--primary" onClick={onRestore}>Restore the backup</button>}
      <FileButton className="btn" label="Import a save file" onText={t=>{let p=null;try{p=JSON.parse(t)}catch(e){}onImport(p)}}/>
      <button className="btn" onClick={()=>downloadText(broken||"",`homa_save_damaged_${Date.now()}.txt`)}>Download the damaged save</button>
      <button className="btn btn--danger" onClick={()=>setAsk(true)}>Start a new character</button>
    </div>
    {ask&&<ConfirmModal title="Start a new character?" confirmLabel="Start a new character" onCancel={()=>setAsk(false)} onConfirm={()=>{setAsk(false);onNew()}}>
      The damaged save stays in this browser and can still be downloaded later.</ConfirmModal>}</Win>;
}
