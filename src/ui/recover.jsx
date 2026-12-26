// v1.1.3c: one window for the recovery code — your own code and the copy on the server, and bringing a hero back with a code.
const showCode=c=>c?`${c.slice(0,5)}-${c.slice(5)}`:"";
const saveTime=t=>{const d=new Date(t),z=n=>String(n).padStart(2,"0");return`${z(d.getHours())}:${z(d.getMinutes())} ${z(d.getDate())}/${z(d.getMonth()+1)}/${d.getFullYear()}`};
// the hero of a copy that was just taken: it goes on from the server's last clear
const takenHero=j=>{try{const p=migrateSave(JSON.parse(j.save));return p&&j.chain?{...p,boardChain:j.chain}:p}catch(e){return null}};
const RESTORE_ERR={era:"This code belongs to a hero from before v1.1.4. Every hero has begun again since.",code:"No hero matches this code. Check each letter.",nosave:"The code is right, but the server has no copy of this hero yet. Open the game once on the old device, then try again.",net:"The server cannot be reached. Try again later.",route:"The server is not ready for this yet. Try again later.",save:"This copy cannot be opened. Try an older one."};
// v1.1.6h: the server opens every copy before it takes it. What it says when it keeps the one before
const COPY_NO={gear:"a piece of gear","martial art":"a martial art",hero:"the level, the blessings or the bag"};
// one hero, one code. The newest copy is the usual one; yesterday's and last week's are there for the day something goes wrong
const COPY_K=[["","Newest"],["d","A day old"],["w","A week old"]];
function RecoverModal({player,replaces,onRestored,onClose,onMoved,flash}){
  const[code,setCode]=useState("");const[busy,setBusy]=useState(false);const[hit,setHit]=useState(null);const[err,setErr]=useState(null);const[ask,setAsk]=useState(false);const[,bump]=useState(0);
  const cid=player?.charId;const on=BOARD.cloudOn();const info=cid?BOARD.cloudInfo(cid):{t:0};const rc=cid?BOARD.rc(cid):null;
  const saveNow=()=>{if(busy)return;setBusy(true);BOARD.cloud(player,true).then(j=>{setBusy(false);bump(v=>v+1);if(j&&j.ok)flash("A copy of your save is on the server");else if(j&&j.error==="rate")flash("The copy is up to date");else if(j&&!["owner","check"].includes(j.error))flash(j.error==="route"?RESTORE_ERR.route:RESTORE_ERR.net)})};
  // v1.1.6c: whoever opens this window is about to use the code, so the copy is brought up to date at once (it was up to ten minutes old, and the other device got that)
  const fresh=cid&&on&&!!info.t&&BOARD.cloudFresh(player);
  useEffect(()=>{if(!cid||!on||info.moved||info.no||fresh&&rc)return;const go=()=>BOARD.cloud(player,"late").then(()=>bump(v=>v+1));go();const id=setInterval(go,6e3);return()=>clearInterval(id)},[on,cid,fresh,!!rc,info.moved,info.no]);
  const find=k=>{setBusy(true);setErr(null);if(!k)setHit(null);BOARD.find(code,k||undefined).then(j=>{setBusy(false);let p=null;if(j&&j.ok)try{p=migrateSave(JSON.parse(j.save))}catch(e){}
    if(isPlayerSave(p))setHit(h=>({p,t:j.t,k:k||"",off:j.off||null,marks:h&&h.marks||j.marks||[]}));else{setErr(j&&!j.ok&&RESTORE_ERR[j.error]?j.error:j&&j.ok?"save":"net");if(j&&j.ok&&(j.marks||[]).length)setHit({p:null,t:j.t,k:k||"",marks:j.marks})}})};
  const take=()=>{setBusy(true);BOARD.take(code,hit.k||undefined).then(j=>{setBusy(false);let p=null;if(j&&j.ok)p=takenHero(j);if(isPlayerSave(p))onRestored(p);else setErr("net")})};
  const copy=()=>{const ok=()=>flash("Code copied");try{navigator.clipboard.writeText(showCode(rc)).then(ok,()=>{})}catch(e){}};
  const renew=()=>{setBusy(true);setAsk(false);BOARD.recode(cid).then(j=>{setBusy(false);flash(j&&j.ok?"The old code no longer works. Write down the new one":RESTORE_ERR.net,4000);bump(v=>v+1)})};
  const long=code.replace(/[^A-Za-z0-9]/g,"").length>=10;
  return <Win title="Recovery code" cls="rcv-m" onClose={onClose}>
    {player&&<section className="inset rcv-s"><div className="panel-t">This hero</div>
      {info.moved?<React.Fragment><div className="fs-sm mb-2">This hero is on another device now. What you do here is not saved to the server.</div><button className="btn btn--primary btn--sm" onClick={onMoved}>Play on here</button></React.Fragment>
      :<React.Fragment><div className="rcv-c"><b data-notr className="rcv-v can-copy">{rc?showCode(rc):busy?"…":"—"}</b>{rc&&<React.Fragment><button className="btn btn--sm" onClick={copy}>Copy</button><button className="btn btn--sm" disabled={busy} onClick={()=>setAsk(true)}>New code</button></React.Fragment>}</div>
        <div className="fs-xs c-2">Write this code down. Anyone who has it can take this hero.</div>
        <div className="row gap-2 ai-c wrap mt-2">{info.no?<span className="fs-xs c-w f1" role="status"><span>⚠ </span><span>The server kept the copy before this one: something in the save cannot come from the game.</span>{" "}<b>{COPY_NO[info.no]||COPY_NO.hero}</b></span>
          :<span className="fs-xs c-2 f1">{fresh?`Everything is saved · ${saveTime(info.t)}`:info.t?`Saving the newest progress… Last copy: ${saveTime(info.t)}`:"No copy yet"}</span>}<button className="btn btn--sm" disabled={busy} onClick={saveNow}>Save a copy now</button></div></React.Fragment>}
    </section>}
    <section className="inset rcv-s"><div className="panel-t">Bring a hero back</div>
      <form className="row gap-2" onSubmit={e=>{e.preventDefault();if(!busy&&long)find()}}>
        <input className="inp f1 rcv-in" value={code} onChange={e=>{setCode(e.target.value.toUpperCase());setHit(null);setErr(null)}} placeholder="ABCDE-FGHJK" aria-label="Recovery code" maxLength={14} autoComplete="off" spellCheck={false}/>
        <button type="submit" className="btn btn--primary" disabled={busy||!long}>{busy?"Searching…":"Find"}</button></form>
      {err&&<div className="fs-sm c-d mt-2" role="alert">{RESTORE_ERR[err]}</div>}
      {hit&&hit.marks.length>0&&<div className="seg mt-2" role="group" aria-label="Which copy">{COPY_K.filter(([k])=>!k||hit.marks.some(m=>m.k===k)).map(([k,l])=><button key={k} className={`btn btn--sm${hit.k===k?" is-sel":""}`} aria-pressed={hit.k===k} disabled={busy} onClick={()=>find(k)}>{l}</button>)}</div>}
      {hit&&hit.p&&<div className="rcv-hit mt-2"><span className="rcv-face"><HeroFace elem={hit.p.elemId}/></span><div className="f1 mw0"><b data-notr>{hit.p.heroName} <span className="c-2">{`#${hit.p.heroCode}`}</span></b>
          <div className="fs-sm c-2">{`${REALMS[REALM_RANK(hit.p.cl||1)]} · Lv.${hit.p.cl||1} · Power ${powerOf(hit.p)}`}</div><div className="fs-xs c-2">{`Saved: ${saveTime(hit.t)}`}</div></div></div>}
      {hit&&hit.p&&hit.off&&<div className="fs-sm c-d mt-2" role="alert">This hero has been taken off the Hero Board. The browser that takes it is kept off the board as well.</div>}
      {hit&&hit.p&&(player||replaces)&&<div className="fs-sm c-w mt-2">{hit.p.charId===(player||replaces).charId?"The hero in this browser goes back to that copy.":"This replaces the hero in this browser. Write down its recovery code first if you want it back."}</div>}
      {hit&&hit.p&&<button className="btn btn--primary w-full mt-2" disabled={busy} onClick={take}>Bring this hero back</button>}
    </section>
    {ask&&<ConfirmModal title="Get a new code?" confirmLabel="Get a new code" danger={false} onCancel={()=>setAsk(false)} onConfirm={renew}><p>The code you have now stops working at once. Do this if somebody else has seen it.</p></ConfirmModal>}</Win>}
// v1.1.6c: the hero was taken to another device with its code. Two devices cannot both write to one hero, so the player says which state goes on
function MovedModal({player,onTaken,onKeep,onCode,onClose,flash}){
  const cid=player.charId,rc=BOARD.rc(cid);const[there,setThere]=useState(null);const[err,setErr]=useState(null);const[busy,setBusy]=useState(false);
  const back=BOARD.backTill(cid)>Date.now();   // v1.1.6h: for seven days it can be fetched back without the code, also if whoever took it has asked for a new one
  useEffect(()=>{let on=true;if(!rc&&!back){setErr("code");return}(rc?BOARD.find(rc):Promise.resolve({error:"code"})).then(j=>j&&j.error==="code"&&back?BOARD.fetchBack(cid,true):j).then(j=>{if(!on)return;let p=null;if(j&&j.ok)try{p=migrateSave(JSON.parse(j.save))}catch(e){}if(isPlayerSave(p))setThere({p,t:j.t});else setErr(j&&j.error||"net")});return()=>{on=false}},[]);
  const fail=()=>{setBusy(false);flash(RESTORE_ERR.net)};
  const take=()=>{setBusy(true);(rc?BOARD.take(rc):Promise.resolve({error:"code"})).then(j=>j&&j.error==="code"&&back?BOARD.fetchBack(cid):j).then(j=>{const p=j&&j.ok?takenHero(j):null;if(isPlayerSave(p))onTaken(p);else fail()})};
  const keep=()=>{setBusy(true);BOARD.claim(cid).then(j=>{if(j&&j.ok)onKeep(j.chain);else fail()})};
  const Row=({t,p,at})=><div className="inset mv-r"><b>{t}</b><div className="fs-sm">{`Lv.${p.cl||1} · Power ${powerOf(p)}`}</div><div className="fs-sm">{`Endless best: ${p.achievements?.endlessBest||0}`}</div>{at&&<div className="fs-xs c-2">{`Saved: ${saveTime(at)}`}</div>}</div>;
  const nosave=err==="nosave";
  return <Win title="This hero is on another device" cls="mv-m" onClose={onClose} foot={there||nosave?<React.Fragment><button className="btn" disabled={busy} onClick={keep}>Keep the one here</button>{there&&<button className="btn btn--primary" disabled={busy} onClick={take}>Take the other one</button>}</React.Fragment>
      :err&&<button className="btn btn--primary" onClick={onCode}>Recovery code</button>}>
    <p>One hero can be played on one device at a time. Choose the one to go on with here; the other one is replaced.</p>
    {there?<div className="mv-2"><Row t="On this device" p={player}/><Row t="On the other device" p={there.p} at={there.t}/></div>
      :err?<p className="fs-sm">{nosave?"The other device keeps no copy on the server.":err==="code"?"Enter the recovery code to play this hero here again.":RESTORE_ERR.net}</p>:<p className="fs-sm c-2">Searching…</p>}</Win>}
