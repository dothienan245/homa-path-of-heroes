// v1.1.4 — the new start: told once to whoever had a hero from before
function EraModal({onClose}){
  return <div className="ovl era-o"><div className="panel panel--main modal fade-in era-m" role="dialog" aria-modal="true" aria-label="A new start">
    <div className="modal-t">A new start</div>
    <p>Version 1.1.4 rebuilds combat, gear and growth. So that everybody stands on the same line, all heroes begin again, this one time.</p>
    <p>Heroes from earlier versions, with their names and achievements, have been deleted from this browser. Your settings stay.</p>
    <p className="fs-sm c-2">If you shared play data, the server keeps it to balance the game. You can delete it in Settings → Play data.</p>
    <div className="cs-go"><button className="btn btn--primary f1" data-close onClick={onClose} autoFocus>Begin</button></div>
  </div></div>}
