// v1.1.6h: the agreement that opens the game, what is kept about a player, and feedback. One form and one answer for everything; the full list says what is kept and for how long.
// Whoever adds a kind of data adds it here as well and raises NET_VER (net/telemetry.js), so everybody is asked again
const TEL_TXT={a:["Your save, so a recovery code can bring the hero back","The battles you fought, what dropped, and your hero card","A one-way code of your network address, deleted after 30 days"],
  b:["The stages you lose and what you choose next","How long you play and how many heroes you have made","How you use the Gear Advisor"],
  full:[["Save copies: the newest, yesterday's and last week's","until you delete the hero, or after 330 days without playing"],
    ["What you won and where each piece dropped","as long as the hero exists"],
    ["Your hero card and your best season boss battle, which other players can see","as long as the hero exists; other boss battles 3 days"],
    ["Duel results, without your browser code","kept by season"],
    ["Stages won and lost, time taken, HP lost, level, Power, choices, play time","120 days"],
    ["A one-way code of your network address, never the address itself","30 days"],
    ["Errors of the game with its version and the kind of browser, without your browser code","60 days after the last one"],
    ["A deleted hero: one copy without its name, for balance work","120 days"],
    ["After an edited save or a sped-up page: a short record of the browser, the network code, the hero and its gear","until the season is over, also if you delete your data"]]};
const TelList=({t,l})=><div><div className="fs-sm mb-1"><b>{t}</b></div><ul className="tel-ul">{l.map(w=><li key={w}>{w}</li>)}</ul></div>;
const TelFull=()=><ul className="tel-ul tel-full">{TEL_TXT.full.map(([w,t])=><li key={w}><span>{w}</span><span className="c-2">{" · "}<span>{t}</span></span></li>)}</ul>;
// nothing of the game is shown before the answer; a no leaves the hero in the browser as it is
function TelGate({onYes,back}){const[no,setNo]=useState(false),[full,setFull]=useState(false);
  if(no)return <Win title="You cannot enter the game yet" size="s" role="alertdialog" foot={<button className="btn btn--primary" onClick={()=>setNo(false)}>Read again and agree</button>}>
    <p className="mb-2">The game can only be played once you agree to share your data.</p>
    {back&&<p>Your hero is still in this browser, untouched. As soon as you agree, you go on from where you stopped.</p>}</Win>;
  return <Win title="Share your data to play" size="l" cls={`pact${full?" pact-all":""}`} role="alertdialog" foot={<React.Fragment><button className="btn" onClick={()=>setNo(true)}>Do not agree</button>
      <button className="btn btn--primary" onClick={onYes}>Agree and play</button></React.Fragment>}>
    <p>The server keeps your hero for you and stops edited saves, so it needs your agreement before you enter.</p>
    {full?<div className="inset pact-f"><TelFull/></div>:<div className="tel-2 pact-2"><section className="inset"><TelList t="Keeping your hero, stopping cheating" l={TEL_TXT.a}/></section><section className="inset"><TelList t="Balancing the game" l={TEL_TXT.b}/></section></div>}
    <p className="fs-sm">Other players can see your hero card and your best season boss battle. Your real network address is not stored.</p>
    <p className="fs-sm">To stop playing and delete your data, go to Settings. If you are under 18, read this with a parent first.</p>
    <button className="btn-link fs-sm" aria-expanded={full} onClick={()=>setFull(v=>!v)}>{full?"Show the short list":"See the full list"}</button></Win>}
function DataModal({onClose,onStop}){const[sure,setSure]=useState(false),[busy,setBusy]=useState(false);
  const foot=!sure?<button className="btn btn--danger" onClick={()=>setSure(true)}>Stop playing and delete my data…</button>
    :<React.Fragment><button className="btn" onClick={()=>setSure(false)}>Cancel</button><button className="btn btn--danger" disabled={busy} onClick={()=>{setBusy(true);onStop()}}>Delete and leave the game</button></React.Fragment>;
  return <Win title={sure?"Stop playing and delete your data?":"Your data"} size="l" cls="tel-m" onClose={onClose} foot={foot} note={sure?null:<span className="fs-xs c-2">{`Browser code: ${TEL.id()}`}</span>}>
    {sure?<React.Fragment><p className="mb-2">The server deletes your save copies, battles, hero card and play data. Your recovery code stops working and the hero leaves the Hero Board.</p>
        <p>The hero stays in this browser. If you agree again later you can play on with it, but its Epic gear and better no longer counts for the Hero Board, because the server no longer knows where it came from.</p></React.Fragment>
      :<React.Fragment><p className="mb-2 fs-sm">This is everything the server keeps about you, and for how long.</p><TelFull/></React.Fragment>}</Win>}
function FeedbackModal({onClose,flash,ctx}){
  const[kind,setKind]=useState("bug");const[text,setText]=useState("");const[info,setInfo]=useState(true);const[withSave,setWithSave]=useState(false);const[busy,setBusy]=useState(false);
  const send=()=>{if(text.trim().length<3||busy)return;setBusy(true);
    TEL.feedback({kind,text:text.trim(),info:info?ctx.info:null,save:withSave?ctx.save():null}).then(ok=>{setBusy(false);
      if(ok){flash("Thank you — your message was sent");onClose()}else flash("Could not send. Check the connection and try again")})};
  return <Win title="Feedback" size="m" cls="fb-m" onClose={onClose} foot={<React.Fragment><button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn btn--primary" disabled={busy||text.trim().length<3} onClick={send}>{busy?"Sending…":"Send"}</button></React.Fragment>}>
    <div className="seg mb-2" role="group" aria-label="Kind">{[["bug","Bug"],["idea","Idea"],["balance","Balance"],["other","Other"]].map(([k,l])=>
      <button key={k} className={`btn${kind===k?" is-sel":""}`} aria-pressed={kind===k} onClick={()=>setKind(k)}>{l}</button>)}</div>
    <textarea className="fb-text" value={text} onChange={e=>setText(e.target.value.slice(0,2000))} rows={4} aria-label="Your message"
      placeholder={kind==="bug"?"What happened, and what did you expect?":"Tell us what you think"}/>
    <div className="fs-xs c-2 ta-r">{`${text.length} / 2000`}</div>
    <label className="fb-chk"><input type="checkbox" checked={info} onChange={e=>setInfo(e.target.checked)}/><span>Include the game version, screen size, language and current stage</span></label>
    <label className="fb-chk"><input type="checkbox" checked={withSave} onChange={e=>setWithSave(e.target.checked)}/><span>Attach my save, so the problem can be found</span></label>
    <p className="fs-xs c-2 mt-1">Leave out personal details. Messages are kept for at most 12 months.</p>
  </Win>}
