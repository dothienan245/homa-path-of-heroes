// v1.1.4 — the new start: what is told once, and the memento every hero from before keeps
function Memento({m}){return <div className={`mem el--${m.elem}`}><HeroPortrait elem={m.elem}/><div className="mem-t"><b className="mem-n" data-notr>{m.name} <span className="c-2">{`#${m.code}`}</span></b>
  <div className="fs-sm c-2"><HeroTitle cl={m.cl} elem={m.elem}/></div>
  <div className="mem-s">{[["Power",m.pw!=null?m.pw:null],["Level",m.cl],["Endless best",m.best||null]].filter(x=>x[1]!=null).map(([l,v])=><span key={l}><span className="fs-xs c-2">{l==="Power"?"Total Power":l}</span><b data-notr>{v}</b></span>)}</div></div></div>}
function EraModal({m,onClose}){
  const save=()=>{try{const b=new Blob([localStorage.getItem(OLD_KEY)||""],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download="path-of-heroes_1.1.3.json";a.click();URL.revokeObjectURL(u)}catch(e){}};
  return <div className="ovl era-o"><div className="panel panel--main modal fade-in era-m" role="dialog" aria-modal="true" aria-label="A new start">
    <div className="modal-t">A new start</div>
    <p>Version 1.1.4 rebuilds combat, gear and growth. So that everybody stands on the same line, all heroes begin again, this one time.</p>
    <Memento m={m}/>
    <p className="fs-sm c-2">Your name stays, and this record stays with your new hero (Encyclopedia → Achievements). The old save is kept in this browser but can no longer be played.</p>
    <div className="cs-go"><button className="btn" onClick={save}>Download the old save</button><button className="btn btn--primary f1" data-close onClick={onClose} autoFocus>Begin</button></div>
  </div></div>}
