// v1.1.0: play data — asking, the settings panel and feedback
const TEL_TXT={1:{t:"Share a short summary of your play?",
    what:["Your highest stage in Story and Endless","How long you have played and how many times you fell","Your level, and how many characters you have made in this browser"],
    why:"It shows where players stop, so the early game can be made smoother."},
  2:{t:"Share detailed fight data?",
    what:["Each stage you clear: time taken, HP lost, martial art, level, Power, Auto on or off","Each fall: stage, wave, whether it was a boss, and what you chose next","Rank-ups and Gear Advisor use","Hero Board: your Endless clears as a chained log; from Endless stage 20 your hero is entered automatically (generated name and code, Power, level, martial art, gear rarity, enhancement and set — stats stay hidden); your duel results"],
    why:"It shows which stages, arts and bosses are too hard or too easy, so the balance can be tuned. Only heroes who share this data can stand on the Hero Board and fight duels. Duel results are kept by season and version for balance work, without the browser code."}};
function TelInfo({l}){const x=TEL_TXT[l];return <React.Fragment>
  <div className="fs-sm mb-1"><b>What is sent</b></div><ul className="tel-ul">{x.what.map(w=><li key={w}>{w}</li>)}</ul>
  <div className="fs-sm mb-1"><b>Why</b></div><p className="fs-sm mb-2">{x.why}</p>
  <p className="fs-xs c-2">No name, e-mail, IP address or device details are kept. A random code stands for this browser. You can stop or delete everything at any time in Settings → Play data.</p>
</React.Fragment>}
function TelAsk({l,onYes,onNo,onLater}){
  return <div className="ovl"><div className="panel panel--main modal fade-in tel-ask" role="alertdialog" aria-modal="true" aria-label={TEL_TXT[l].t}>
    <div className="modal-t mb-2">{TEL_TXT[l].t}</div>
    <TelInfo l={l}/>
    <div className="row gap-2 jc-e wrap mt-2"><button className="btn" onClick={onLater}>Ask me later</button><button className="btn" onClick={onNo}>No, thanks</button>
      <button className="btn btn--primary" onClick={onYes}>Yes, share</button></div>
  </div></div>}
function DataModal({p,onClose,flash}){
  const[,bump]=useState(0);const[sure,setSure]=useState(false);
  const can1=true,can2=true;
  const row=(l,can)=><div className="inset tel-row" key={l}>
    <div className="f1 mw0"><div className="fs-md"><b>{l===1?"Summary":"Detailed fights"}</b></div>
      <div className="fs-xs c-2">{can?(TEL.state(l)==="yes"?"Sharing":"Not sharing"):(l===1?"Opens after the Story is cleared":"Opens at Endless stage 20")}</div></div>
    {can&&<button className={`btn btn--sm${TEL.state(l)==="yes"?" is-sel":""}`} aria-pressed={TEL.state(l)==="yes"}
      onClick={()=>{TEL.consent(l,TEL.state(l)!=="yes",{best:p?.achievements?.endlessBest||0,story:!!p?.storyCleared});bump(v=>v+1)}}>{TEL.state(l)==="yes"?"On":"Off"}</button>}
  </div>;
  return <div className="ovl" onClick={onClose}><div className="panel panel--main modal fade-in tel-m" role="dialog" aria-modal="true" aria-label="Play data" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Play data</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <p className="fs-sm mb-2">Path of Heroes has few players, so balance is checked with computer simulations. Data from real play, if you choose to share it, shows where those guesses are wrong. Both levels are off unless you turn them on.</p>
    {row(1,can1)}{row(2,can2)}
    <details className="mt-2"><summary className="fs-sm">What each level sends</summary><div className="mt-1"><div className="fs-sm mb-1"><b>Summary</b></div><TelInfo l={1}/><div className="fs-sm mb-1 mt-2"><b>Detailed fights</b></div><TelInfo l={2}/></div></details>
    <div className="row gap-2 ai-c wrap mt-2">
      {!sure?<button className="btn btn--sm btn--danger" onClick={()=>setSure(true)}>Delete my shared data</button>
        :<React.Fragment><span className="fs-sm">Delete everything this browser has sent and stop sharing?</span>
          <button className="btn btn--sm btn--danger" onClick={()=>{TEL.forget().then(ok=>flash(ok?"Your shared data was deleted":"Could not reach the server; sharing is off, try deleting again later"));setSure(false);bump(v=>v+1)}}>Delete</button>
          <button className="btn btn--sm" onClick={()=>setSure(false)}>Cancel</button></React.Fragment>}
    </div>
    <div className="fs-xs c-2 mt-2">{`Browser code: ${TEL.id()}. Data is kept for at most 12 months.`}</div>
  </div></div>}
function FeedbackModal({onClose,flash,ctx}){
  const[kind,setKind]=useState("bug");const[text,setText]=useState("");const[info,setInfo]=useState(true);const[withSave,setWithSave]=useState(false);const[busy,setBusy]=useState(false);
  const send=()=>{if(text.trim().length<3||busy)return;setBusy(true);
    TEL.feedback({kind,text:text.trim(),info:info?ctx.info:null,save:withSave?ctx.save():null}).then(ok=>{setBusy(false);
      if(ok){flash("Thank you — your message was sent");onClose()}else flash("Could not send. Check the connection and try again")})};
  return <div className="ovl" onClick={onClose}><div className="panel panel--main modal fade-in fb-m" role="dialog" aria-modal="true" aria-label="Feedback" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Feedback</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="seg mb-2" role="group" aria-label="Kind">{[["bug","Bug"],["idea","Idea"],["balance","Balance"],["other","Other"]].map(([k,l])=>
      <button key={k} className={`btn${kind===k?" is-sel":""}`} aria-pressed={kind===k} onClick={()=>setKind(k)}>{l}</button>)}</div>
    <textarea className="fb-text" value={text} onChange={e=>setText(e.target.value.slice(0,2000))} rows={6} aria-label="Your message"
      placeholder={kind==="bug"?"What happened, and what did you expect?":"Tell us what you think"}/>
    <div className="fs-xs c-2 ta-r">{`${text.length} / 2000`}</div>
    <label className="fb-chk"><input type="checkbox" checked={info} onChange={e=>setInfo(e.target.checked)}/><span>Include game details (version, screen size, language, current mode and stage)</span></label>
    <label className="fb-chk"><input type="checkbox" checked={withSave} onChange={e=>setWithSave(e.target.checked)}/><span>Attach my save, so the problem can be reproduced</span></label>
    <p className="fs-xs c-2 mt-1">Please do not write personal details. Messages are kept for at most 12 months.</p>
    <div className="row gap-2 jc-e mt-2"><button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn btn--primary" disabled={busy||text.trim().length<3} onClick={send}>{busy?"Sending…":"Send"}</button></div>
  </div></div>}
