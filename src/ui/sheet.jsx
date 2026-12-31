// v1.1.3 touch: press and hold a piece of gear, a skill, an effect or a unit to read about it in a sheet that slides in from the right.
// A quick tap keeps doing what it always did. On a mouse nothing changes: hovering still shows the small windows.
let _lastPointer="mouse";
const byTouch=()=>_lastPointer==="touch";
function openSheet(c){window.dispatchEvent(new CustomEvent("homa:sheet",{detail:c}))}
// an element says what holding it shows: <div ref={holdRef(()=>({title,icon,body,codex}))}>
function holdRef(get){return el=>{if(el)el.__hold=get}}
const HOLD_MS=420,HOLD_MOVE=10;
if(typeof document!=="undefined")(()=>{
  let t=null,x0=0,y0=0,el=null,fired=0;
  const stop=()=>{clearTimeout(t);t=null;if(el){el.classList.remove("holding");el=null}};
  // the nearest thing that can explain itself: its own content, an Encyclopedia page, or the text a mouse would see as a tooltip
  const find=n=>{for(;n&&n!==document.body;n=n.parentElement){if(n.__hold||(n.dataset&&n.dataset.codex)||(n.title&&!n.closest(".sheet")))return n}return null};
  document.addEventListener("pointerdown",e=>{_lastPointer=e.pointerType||"mouse";if(e.pointerType!=="touch")return;stop();if(!e.isPrimary)return;
    const n=find(e.target);if(!n||e.target.closest("input,textarea,select"))return;el=n;x0=e.clientX;y0=e.clientY;n.classList.add("holding");
    t=setTimeout(()=>{const g=n.__hold?n.__hold():null;const c=g||(n.title?{title:n.getAttribute("aria-label")||null,text:n.title,codex:n.dataset.codex}:n.dataset.codex?{codexOnly:n.dataset.codex}:null);
      stop();if(!c)return;fired=Date.now();try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}
      try{localStorage.setItem("homa_hold","1")}catch(e){}
      if(c.codexOnly)openCodex(c.codexOnly);else openSheet(c)},HOLD_MS)},true);
  document.addEventListener("pointermove",e=>{if(t&&Math.hypot(e.clientX-x0,e.clientY-y0)>HOLD_MOVE)stop()},true);
  ["pointerup","pointercancel"].forEach(k=>document.addEventListener(k,()=>{if(fired)fired=Date.now();stop()},true));
  document.addEventListener("scroll",stop,true);
  // the finger that opened the sheet must not also press what is under it
  document.addEventListener("click",e=>{if(fired&&Date.now()-fired<350){e.preventDefault();e.stopImmediatePropagation()}fired=0},true);
  // a long press is also the browser's "right click": on touch it would open the salvage window or the copy menu
  document.addEventListener("contextmenu",e=>{if(byTouch()&&!e.target.closest("input,textarea")){e.preventDefault();e.stopImmediatePropagation()}},true);
})();
function SheetHost(){const[c,setC]=useState(null);const[out,setOut]=useState(false);const ref=useRef(null);const from=useRef(null);
  const close=useCallback(()=>{setOut(true);setTimeout(()=>{setC(null);setOut(false)},160)},[]);
  useEffect(()=>{const f=e=>{setOut(false);setC(e.detail)};window.addEventListener("homa:sheet",f);return()=>window.removeEventListener("homa:sheet",f)},[]);
  useEffect(()=>{if(!c)return;const k=e=>{if(e.key==="Escape"){e.stopPropagation();close()}};window.addEventListener("keydown",k,true);if(ref.current)ref.current.focus();return()=>window.removeEventListener("keydown",k,true)},[c,close]);
  if(!c)return null;
  const down=e=>{from.current=[e.touches[0].clientX,e.touches[0].clientY]};
  const move=e=>{if(!from.current)return;const dx=e.touches[0].clientX-from.current[0],dy=e.touches[0].clientY-from.current[1];if(dx>60&&dx>2*Math.abs(dy)){from.current=null;close()}};
  return <div className={`sheet-bg${out?" out":""}`} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <aside className="sheet panel" role="dialog" aria-modal="true" aria-label="Details" tabIndex={-1} ref={ref} onTouchStart={down} onTouchMove={move}>
      <div className="sheet-h">{c.icon&&<span className="sheet-i" data-notr>{c.icon}</span>}<b className="f1 mw0">{c.title||"Details"}</b><button className="btn btn--icon" data-close aria-label="Close" onClick={close}>✕</button></div>
      <div className="sheet-b">{c.text&&<p className="sheet-t">{c.text}</p>}{c.body}
        {c.codex&&<button className="btn btn--sm cx-open" onClick={()=>{close();openCodex(c.codex)}}>📖 Encyclopedia</button>}</div>
    </aside></div>}
// one effect, one skill, one unit as sheet content
function FxRow({fx}){const ef=EFFECTS[fx.id];if(!ef)return null;const bad=ef.kind==="debuff";
  return <div className="sheet-fx"><span className={`fxc sm ${bad?"bad":"good"}`} data-notr><span className="fxc-i"><EffIcon id={fx.id}/></span></span>
    <div className="f1 mw0"><div><b>{ef.name}</b>{fx.turns>0&&<span className="c-2">{` · ${fx.turns} turns`}</span>}{fx.stacks>1&&<span className="c-2">{` · ×${fx.stacks}`}</span>}{fx.chance>0&&<span className="c-2">{` · ${fx.chance}%`}</span>}</div>
      <div className="c-1">{fx.desc||ef.desc}</div></div></div>}
function StatList({rows}){return <div className="stl">{rows.filter(Boolean).map(([k,v])=><div className="stl-r" key={k}><span className="stl-k">{k}</span><b className="stl-v">{v}</b></div>)}</div>}
const effectSheet=fx=>({title:EFFECTS[fx.id]?.name||fx.id,icon:EFFECTS[fx.id]?.icon,body:<FxRow fx={fx}/>,codex:EFFECTS[fx.id]?"fx:"+fx.id:null});
const skillSheet=(m,art,est)=>({title:`${m.name}${m.skillLv?` +${m.skillLv}`:""}`,icon:m.icon,body:<React.Fragment><p className="sheet-t">{skillText(m,art)}</p>
  <StatList rows={[["Cooldown",m.cd>0?`${m.cd} turns`:"—"],m.currentCd>0?["Ready in",`${m.currentCd} turns`]:null,["Target",m.aoe?"All enemies":m.semiAoe?`Semi-AoE (${m.semiAoe})`:"One enemy"],est?["Damage to the target",est]:null]}/>
  {moveEffects(m).map(f=><FxRow key={f.id} fx={f}/>)}</React.Fragment>});
const itemSheet=(it,eq,gain)=>({title:gearLabel(it),body:<TooltipBody tip={it} equipped={eq} gain={gain}/>});
const unitSheet=u=>({title:u.name,icon:u.icon,codex:u.codex,body:<React.Fragment>{u.intent&&<div className="ft-n"><span className="ft-l">Next turn</span><IntentTag it={u.intent} full/></div>}<StatList rows={[["HP",`${u.hp}${(u.shield||0)>0?` +${u.shield}`:""} / ${u.maxHp}`],...u.info]}/>
  {(u.fx||[]).map(f=><FxRow key={f.id} fx={f}/>)}
  {(u.skills||[]).length>0&&<div><div className="panel-t">Skills</div>{u.skills.map((k,i)=><div key={i} className="sheet-sk"><b>{k.name}</b><span className="c-2">{` · ${enemySkillLine(k)}`}</span></div>)}</div>}</React.Fragment>});
