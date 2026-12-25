// v1.1.6b: every window is made here, so all of them share one frame: title on the left, help beside it, ✕ in the same corner, the content scrolling
// in the middle and the actions at the foot on the right, the main one last. Four widths: s 440 (a question, a short note), m 600 (forms, results),
// l 840 (two columns, long lists), xl 1080 (a whole system). Phones use the same steps and the full height.
function Win({title,size="m",cls="",help,head,onClose,foot,note,children,role="dialog",label,over}){
  return <div className={`ovl${over?" "+over:""}`} onClick={onClose?e=>{if(e.target===e.currentTarget)onClose()}:undefined}>
    <div className={`panel panel--main modal win win-${size} fade-in${cls?" "+cls:""}`} role={role} aria-modal="true" aria-label={label||(typeof title==="string"?title:undefined)}>
      <div className="modal-h"><h2 className="modal-t">{title}</h2>{help&&<HelpBtn k={help}/>}{head}{onClose&&<button onClick={onClose} data-close className="btn btn--icon win-x" aria-label="Close">✕</button>}</div>
      <div className="win-b">{children}</div>
      {(foot||note)&&<div className="win-f">{note&&<div className="win-n">{note}</div>}{foot}</div>}
    </div></div>}
