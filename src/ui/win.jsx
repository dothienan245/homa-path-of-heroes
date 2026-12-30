// v1.1.6b: every window is made here, so all of them share one frame: title on the left, help beside it, ✕ in the same corner, the content scrolling
// in the middle and the actions at the foot on the right, the main one last. Four widths: s 440 (a question, a short note), m 600 (forms, results),
// l 840 (two columns, long lists), xl 1080 (a whole system). Phones use the same steps and the full height.
// v1.1.7f: the long text on computers and tablets, the short one on phones. What a phone leaves out can be held, or read behind the ? and in the Encyclopedia
function Ph({l,s}){return <React.Fragment><span className="ph-x">{l}</span><span className="ph-o">{s}</span></React.Fragment>}
function Win({title,size="m",cls="",help,head,onClose,foot,note,children,role="dialog",label,over}){
  // v1.1.7c: the keyboard goes with the window: into it when it opens, round inside it with Tab, and back to the button that opened it. Enter used to press that button again behind the window
  const box=useRef(null);
  useEffect(()=>{const w=box.current,was=document.activeElement;if(w&&!w.contains(was))w.focus({preventScroll:true});
    return()=>{if(was&&was!==document.body&&was.isConnected&&(!document.activeElement||document.activeElement===document.body))was.focus({preventScroll:true})}},[]);
  const round=e=>{if(e.key!=="Tab"||!box.current)return;const all=[...box.current.querySelectorAll("button,a[href],input,select,textarea,[tabindex='0']")].filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length);if(!all.length)return;
    const at=document.activeElement,a=all[0],z=all[all.length-1];if(e.shiftKey?(at===a||at===box.current):at===z){e.preventDefault();(e.shiftKey?z:a).focus()}};
  return <div className={`ovl${over?" "+over:""}`} onClick={onClose?e=>{if(e.target===e.currentTarget)onClose()}:undefined}>
    <div ref={box} tabIndex={-1} onKeyDown={round} className={`panel panel--main modal win win-${size} fade-in${cls?" "+cls:""}`} role={role} aria-modal="true" aria-label={label||(typeof title==="string"?title:undefined)}>
      <div className="modal-h"><h2 className="modal-t">{title}</h2>{help&&<HelpBtn k={help}/>}{head}{onClose&&<button onClick={onClose} data-close className="btn btn--icon win-x" aria-label="Close">✕</button>}</div>
      <div className="win-b">{children}</div>
      {(foot||note)&&<div className="win-f">{note&&<div className="win-n">{note}</div>}{foot}</div>}
    </div></div>}
