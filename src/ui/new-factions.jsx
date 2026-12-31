// v1.1.6g — the five factions of season 2, to look at: nothing of the game of today changes. Shown once on the main menu, later from the Factions tab
const NEW_FACTIONS=[
  {k:"cl",n:"Elder Calendar",s:"Holds the continent together through old ties",t:"They governed nearly the whole continent before the Rift opened, and they still do. But they aren't strong enough to put down any of the other factions, so what holds the continent together now is a set of ties they keep alive one at a time."},
  {k:"nc",n:"Last Cut",s:"Puts an end to anyone who can no longer control qi",t:"They are the continent's main army, and to them qi is simply something to be used. In their eyes, anyone who loses control of it has stopped being human. The great purge grew out of that belief, and they hold it to this day."},
  {k:"ct",n:"Still Awake",s:"Brings the stricken out of quarantine to live among them",t:"They go into the quarantine zones and bring people out, convinced that whoever qi has changed is still awake inside. Whether those people are another species or patients in need of a cure is something they have yet to settle among themselves."},
  {k:"nv",n:"Thousand Scars",s:"Carries the pain of people they have never met",t:"The Rift reached this tribe before anyone else, and they take qi as the source of their strength. Qi carries the pain of everyone it has passed through, so each time they draw on it, they hurt for someone they have never met."},
  {k:"dl",n:"Quiet Anvil",s:"Holds the key techniques and would rather go unnoticed",t:"Ask about them and few people can tell you much, which is how they like it. They hold key techniques no other faction has, but they seldom say so, and they would rather nobody brought them up."}];
function NewFlag({f,n,on,onPick}){return <button type="button" role="tab" aria-selected={on} className={`nf-flag nf-${f.k}${on?" on":""}`} onClick={onPick}>
    <PxDraw cell={3} dep={on} draw={pxFlag(f.k,n,on)}/>
    <span className="nf-md"><PxMark k={f.k}/></span><b>{f.n}</b></button>}
function NewFactionsModal({onClose}){const[sel,setSel]=useState(0),f=NEW_FACTIONS[sel];
  const key=e=>{const d={ArrowLeft:4,ArrowRight:1}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();const i=(sel+d)%5;setSel(i);e.currentTarget.children[i].focus()};
  return <Win title="Five new factions in season 2" size="xl" cls="nf-win" onClose={onClose} foot={<button className="btn btn--primary" onClick={onClose}>Got it</button>}
      note={<span className="fs-sm"><b className="c-w">⚠ </b><b>When season 2 begins, every hero starts over.</b> <span>You keep your name and the pictures you have unlocked.</span></span>}>
    <div className="nf-row" role="tablist" aria-label="Factions" onKeyDown={key}>{NEW_FACTIONS.map((x,i)=><NewFlag key={x.k} f={x} n={i} on={i===sel} onPick={()=>setSel(i)}/>)}</div>
    <div className={`nf-tx nf-${f.k}`} role="tabpanel" aria-live="polite" key={f.k}><b>{f.s}</b><p>{f.t}</p></div></Win>}
// once for every browser, and only for somebody who has played a little
const S2NEWS={due:p=>{try{return!localStorage.getItem("homa_s2")&&(p?.achievements?.stages||0)>0}catch(e){return false}},seen:()=>{try{localStorage.setItem("homa_s2","1")}catch(e){}}};
