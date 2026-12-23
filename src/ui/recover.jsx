// v1.1.3c: one window for the recovery code — your own code and the copy on the server, and bringing a hero back with a code.
const showCode=c=>c?`${c.slice(0,5)}-${c.slice(5)}`:"";
const saveTime=t=>{const d=new Date(t),z=n=>String(n).padStart(2,"0");return`${z(d.getHours())}:${z(d.getMinutes())} ${z(d.getDate())}/${z(d.getMonth()+1)}/${d.getFullYear()}`};
const RESTORE_ERR={era:"This code belongs to a hero from before v1.1.4. Every hero has begun again since.",code:"No hero matches this code. Check each letter.",nosave:"The code is right, but the server has no copy of this hero yet. Open the game once on the old device, then try again.",net:"The server cannot be reached. Try again later.",route:"The server is not ready for this yet. Try again later."};
function RecoverModal({player,replaces,onRestored,onClose,onAskData,flash}){
  const[code,setCode]=useState("");const[busy,setBusy]=useState(false);const[hit,setHit]=useState(null);const[err,setErr]=useState(null);const[,bump]=useState(0);
  const cid=player?.charId;const l2=TEL.state(2)==="yes";const on=BOARD.cloudOn();const info=cid?BOARD.cloudInfo(cid):{t:0};const rc=cid?BOARD.rc(cid):null;
  const saveNow=()=>{if(busy)return;setBusy(true);BOARD.cloud(player,true).then(j=>{setBusy(false);bump(v=>v+1);if(j&&j.ok)flash("💾 A copy of your save is on the server");else if(j&&j.error==="rate")flash("💾 The copy is up to date");else if(j&&j.error!=="owner")flash(j.error==="route"?RESTORE_ERR.route:RESTORE_ERR.net)})};
  useEffect(()=>{if(cid&&on&&!rc&&!info.moved)saveNow()},[on]);   // the first time, the code is made here
  const find=()=>{setBusy(true);setErr(null);setHit(null);BOARD.find(code).then(j=>{setBusy(false);let p=null;if(j&&j.ok)try{p=migrateSave(JSON.parse(j.save))}catch(e){}
    if(isPlayerSave(p))setHit({p,t:j.t});else setErr(j&&!j.ok&&RESTORE_ERR[j.error]?j.error:"net")})};
  const take=()=>{setBusy(true);BOARD.take(code).then(j=>{setBusy(false);let p=null;if(j&&j.ok)try{p=migrateSave(JSON.parse(j.save))}catch(e){}if(isPlayerSave(p))onRestored(p);else setErr("net")})};
  const copy=()=>{const ok=()=>flash("📋 Code copied");try{navigator.clipboard.writeText(showCode(rc)).then(ok,()=>{})}catch(e){}};
  return <div className="ovl" onClick={onClose}><div className="panel panel--main modal fade-in rcv-m mw-520 ta-l" role="dialog" aria-modal="true" aria-label="Recovery code" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Recovery code</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    {player&&<section className="inset rcv-s"><div className="panel-t">This hero</div>
      {info.moved?<div className="fs-sm">This hero was brought back in another browser. The copy here can still be played, but it is no longer saved to the server.</div>
      :!l2?<React.Fragment><div className="fs-sm mb-2">Share your play data to keep a copy of your save on the server. You then get a code that brings this hero back on any device.</div><button className="btn btn--primary btn--sm" onClick={onAskData}>Share play data</button></React.Fragment>
      :!on?<React.Fragment><div className="fs-sm mb-2">The copy on the server is off, so the code cannot bring this hero back.</div><button className="btn btn--primary btn--sm" onClick={()=>BOARD.cloudSet(true,cid).then(()=>bump(v=>v+1))}>Turn on the copy</button></React.Fragment>
      :<React.Fragment><div className="rcv-c"><b data-notr className="rcv-v can-copy">{rc?showCode(rc):busy?"…":"—"}</b>{rc&&<button className="btn btn--sm" onClick={copy}>Copy</button>}</div>
        <div className="fs-xs c-2">Write this code down. Anyone who has it can take this hero.</div>
        <div className="row gap-2 ai-c wrap mt-2"><span className="fs-xs c-2 f1">{info.t?`Last copy: ${saveTime(info.t)}`:"No copy yet"}</span><button className="btn btn--sm" disabled={busy} onClick={saveNow}>Save a copy now</button>
          <button className="btn btn--sm" disabled={busy} onClick={()=>{setBusy(true);BOARD.cloudSet(false,cid).then(ok=>{setBusy(false);flash(ok?"The copy was removed from the server":RESTORE_ERR.net);bump(v=>v+1)})}}>Turn off</button></div></React.Fragment>}
    </section>}
    <section className="inset rcv-s"><div className="panel-t">Bring a hero back</div>
      <form className="row gap-2" onSubmit={e=>{e.preventDefault();if(!busy&&code.replace(/[^A-Za-z0-9]/g,"").length>=10)find()}}>
        <input className="inp f1 rcv-in" value={code} onChange={e=>{setCode(e.target.value.toUpperCase());setHit(null);setErr(null)}} placeholder="ABCDE-FGHJK" aria-label="Recovery code" maxLength={14} autoComplete="off" spellCheck={false}/>
        <button type="submit" className="btn btn--primary" disabled={busy||code.replace(/[^A-Za-z0-9]/g,"").length<10}>{busy?"Searching…":"Find"}</button></form>
      {err&&<div className="fs-sm c-d mt-2" role="alert">{RESTORE_ERR[err]}</div>}
      {hit&&<div className="rcv-hit mt-2"><span className="rcv-face"><HeroFace elem={hit.p.elemId}/></span><div className="f1 mw0"><b data-notr>{hit.p.heroName} <span className="c-2">{`#${hit.p.heroCode}`}</span></b>
          <div className="fs-sm c-2">{`${REALMS[REALM_RANK(hit.p.cl||1)]} · Lv.${hit.p.cl||1} · Power ${powerOf(hit.p)}`}</div><div className="fs-xs c-2">{`Saved: ${saveTime(hit.t)}`}</div></div></div>}
      {hit&&(player||replaces)&&<div className="fs-sm c-w mt-2">{hit.p.charId===(player||replaces).charId?"The hero in this browser goes back to that copy.":"This replaces the hero in this browser. Export it first if you want to keep it."}</div>}
      {hit&&<button className="btn btn--primary w-full mt-2" disabled={busy} onClick={take}>Bring this hero back</button>}
    </section>
  </div></div>}
// told once to players who agreed to share play data before the copy existed
function CloudNote({cid,onOpen,flash}){const[show,setShow]=useState(()=>BOARD.cloudTell());if(!show)return null;const done=()=>{BOARD.cloudTold();setShow(false)};
  return <div className="inset cloud-note" role="status"><div className="fs-sm f1">New: the server keeps a copy of your save, so your recovery code brings this hero back on any device. It is part of the play data you share.</div>
    <div className="row gap-1 wrap"><button className="btn btn--sm btn--primary" onClick={()=>{done();onOpen()}}>See my code</button><button className="btn btn--sm" onClick={done}>OK</button>
      <button className="btn btn--sm" onClick={()=>{setShow(false);BOARD.cloudSet(false,cid).then(()=>flash("The copy is off"))}}>Turn off</button></div></div>}
