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
  return <div className="ovl" onClick={onCancel}><div className="panel panel--main modal fade-in mw-460 ta-l" role="alertdialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">{title}</span><button onClick={onCancel} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="fs-md c-1 mb-3">{children}</div>
    <div className="row gap-2 jc-e wrap"><button className="btn" onClick={onCancel}>Cancel</button>
      <button className={`btn ${danger?"btn--danger":"btn--primary"}`} onClick={onConfirm}>{confirmLabel}</button></div>
  </div></div>;
}
// v1.1.4e: deleting says what goes, what stays and where; the button opens only after the tick
function DeleteCharModal({p,shares,onExport,onConfirm,onCancel}){const[sure,setSure]=useState(false);
  return <div className="ovl" onClick={onCancel}><div className="panel panel--main modal fade-in mw-460 ta-l" role="alertdialog" aria-modal="true" aria-label="Delete this character?" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Delete this character?</span><button onClick={onCancel} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="fs-md mb-2"><b data-notr>{`${p.heroName} #${p.heroCode}`}</b> <span className="c-2">{`Lv.${p.cl||1}`}</span></div>
    <ul className="tel-ul"><li>Gear, arts, progress and achievements are erased from this browser, with the backup.</li>
      <li>It leaves the Hero Board and the season boss ranking. Its recovery code stops working.</li>
      {shares&&<li>One copy of its play data, without its name, stays on the server for balance work, for at most 12 months. Settings → Play data deletes that too.</li>}</ul>
    <label className="fb-chk mb-3"><input type="checkbox" checked={sure} onChange={e=>setSure(e.target.checked)}/><span>I understand that this cannot be undone</span></label>
    <div className="row gap-2 jc-e wrap"><button className="btn" onClick={onExport}>Export the save first</button><button className="btn" onClick={onCancel}>Cancel</button>
      <button className="btn btn--danger" disabled={!sure} onClick={onConfirm}>Delete for good</button></div>
  </div></div>}
function downloadText(text,name){const b=new Blob([text],{type:"text/plain"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
// v1.0.9: shown when the save in this browser is damaged — nothing is deleted until the player chooses
function SaveErrorScreen({broken,backup,onRestore,onImport,onNew}){
  const[ask,setAsk]=useState(false);
  return <div className="ovl"><div className="panel panel--main modal ev fade-in mw-560 ta-l" role="alertdialog" aria-label="Your save could not be read">
    <div className="modal-t mb-1">Your save could not be read</div>
    <div className="fs-md c-1 mb-2">The saved game in this browser is damaged. Nothing has been deleted.</div>
    {backup?<div className="inset fs-sm mb-3 p-2">{`Backup found: Lv.${backup.cl} · ${REALMS[REALM_RANK(backup.cl)]} · Power ${powerOf(backup)}`}</div>
      :<div className="inset fs-sm mb-3 p-2">No backup copy was found. If you exported a save file earlier, import it.</div>}
    <div className="row col gap-2">
      {backup&&<button className="btn btn--primary" onClick={onRestore}>Restore the backup</button>}
      <FileButton className="btn" label="Import a save file" onText={t=>{let p=null;try{p=JSON.parse(t)}catch(e){}onImport(p)}}/>
      <button className="btn" onClick={()=>downloadText(broken||"",`homa_save_damaged_${Date.now()}.txt`)}>Download the damaged save</button>
      <button className="btn btn--danger" onClick={()=>setAsk(true)}>Start a new character</button>
    </div>
    {ask&&<ConfirmModal title="Start a new character?" confirmLabel="Start a new character" onCancel={()=>setAsk(false)} onConfirm={()=>{setAsk(false);onNew()}}>
      The damaged save is kept aside in this browser (homa_save:broken) and can still be downloaded later.</ConfirmModal>}
  </div></div>;
}
