// v1.1.4 — the new start: told once to whoever had a hero from before
function EraModal({onClose}){
  return <div className="ovl era-o"><div className="panel panel--main modal fade-in era-m" role="dialog" aria-modal="true" aria-label="A new start">
    <div className="modal-t">A new start</div>
    <p>Version 1.1.4 rebuilds combat, gear and growth. So that everybody stands on the same line, all heroes begin again, this one time.</p>
    <p>Heroes from earlier versions, with their names and achievements, have been deleted from this browser. Your settings stay.</p>
    <p className="fs-sm c-2">If you shared play data, the server keeps it to balance the game. You can delete it in Settings → Play data.</p>
    <div className="cs-go"><button className="btn btn--primary f1" data-close onClick={onClose} autoFocus>Begin</button></div>
  </div></div>}
// v1.1.5b — told once to whoever owned fused arts from before (see src/state/rebalance.js)
function BalModal({note,onClose}){
  return <div className="ovl era-o"><div className="panel panel--main modal fade-in era-m bal-m" role="dialog" aria-modal="true" aria-label="Fused arts came apart">
    <div className="modal-t">Fused arts came apart</div>
    <p>Fused skills and upgrade branches follow new rules, so fused arts from before no longer exist.</p>
    <p>{`Fused arts: ${note.arts}. Each became the two arts it was made of, at its own rarity. Of the one you wore, the main art is still worn.`}</p>
    {note.books.some(Boolean)&&<React.Fragment><p>Every manual read on them is back in your bag:</p>
      <div className="bal-b">{note.books.map((n,i)=>n?<span key={i}><span className="ma-si">{SKILLBOOK_ICONS[i]}</span><span className="fs-sm">{`Manual ${i+1}`}</span><b data-notr>{`×${n}`}</b></span>:null)}</div></React.Fragment>}
    <p>The Hero Board and the season boss ranking begin again. The season still ends on 15 January 2027.</p>
    <div className="cs-go"><button className="btn btn--primary f1" data-close onClick={onClose} autoFocus>Continue</button></div>
  </div></div>}
