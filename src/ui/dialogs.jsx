// MODALS
// v1.0.9: one confirm dialog for actions that cannot be undone
function ConfirmModal({title,children,confirmLabel,onConfirm,onCancel,danger=true}){
  return <Win title={title} size="s" role="alertdialog" onClose={onCancel} foot={<React.Fragment><button className="btn" onClick={onCancel}>Cancel</button>
      <button className={`btn ${danger?"btn--danger":"btn--primary"}`} onClick={onConfirm}>{confirmLabel}</button></React.Fragment>}>{children}</Win>;
}
// v1.1.4e: deleting says what goes, what stays and where; the button opens only after the tick
function DeleteCharModal({p,shares,onConfirm,onCancel}){const[sure,setSure]=useState(false);
  return <Win title="Delete this character?" role="alertdialog" onClose={onCancel} foot={<React.Fragment><button className="btn" onClick={onCancel}>Cancel</button>
      <button className="btn btn--danger" disabled={!sure} onClick={onConfirm}>Delete for good</button></React.Fragment>}>
    <div className="fs-md mb-2"><b data-notr>{`${p.heroName} #${p.heroCode}`}</b> <span className="c-2">{`Lv.${p.cl||1}`}</span></div>
    <ul className="tel-ul"><li>Gear, arts, progress and achievements are erased from this browser, with the backup.</li>
      <li>It leaves the Hero Board and the season boss ranking. Its recovery code stops working.</li>
      {shares&&<li>One copy of its play data, without its name, stays on the server for balance work, for 120 days.</li>}</ul>
    <label className="fb-chk"><input type="checkbox" checked={sure} onChange={e=>setSure(e.target.checked)}/><span>I understand that this cannot be undone</span></label>
  </Win>}
// v1.0.9: shown when the save in this browser is damaged — nothing is deleted until the player chooses
function SaveErrorScreen({backup,onRestore,onCode,onNew}){
  const[ask,setAsk]=useState(false);
  return <Win title="Your save could not be read" role="alertdialog">
    <p>The saved game in this browser is damaged. Nothing has been deleted.</p>
    <div className="inset fs-sm mb-3 p-2">{backup?`Backup found: Lv.${backup.cl} · ${REALMS[REALM_RANK(backup.cl)]} · Power ${powerOf(backup)}`:"No backup copy was found in this browser. Your recovery code brings the hero back from the server."}</div>
    <div className="row col gap-2">
      {backup&&<button className="btn btn--primary" onClick={onRestore}>Restore the backup</button>}
      <button className={`btn${backup?"":" btn--primary"}`} onClick={onCode}>Use the recovery code</button>
      <button className="btn btn--danger" onClick={()=>setAsk(true)}>Start a new character</button>
    </div>
    {ask&&<ConfirmModal title="Start a new character?" confirmLabel="Start a new character" onCancel={()=>setAsk(false)} onConfirm={()=>{setAsk(false);onNew()}}>
      The damaged save stays in this browser until the next new character.</ConfirmModal>}</Win>;
}
