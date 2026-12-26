// v1.1.0: play data — asking, the settings panel and feedback
// v1.1.3b: one form and one answer for everything (it used to be two questions: a summary, then detailed fights)
const TEL_TXT={t:"Play for the Hero Board?",
  // v1.1.6b: the short form is read by everybody, the full list opens under it
  why:"The server checks every hero on the board with its play data, so nobody gets there with an edited save. The data also helps to balance the game. Without it you can still play the story, Endless and the Hunts.",
  get:["Your hero can stand on the Hero Board and fight duels, and your season boss battles are recorded. Only gear that drops after you agree counts","A recovery code brings your hero back on another device"],
  sent:["How you play: stages, time taken, level, arts and gear","Your hero card, once you clear Endless stage 20","Duels and season boss battles. Others can watch your best one against the boss","A copy of your save","A one-way code of your network address, against edited saves. It is kept for 30 days, the address itself never"],
  what:["Your highest stage in Story and Endless, your level, how long you have played, how many times you fell and how many characters you have made in this browser",
    "Each stage you clear: time taken, HP lost, martial art, level, Power, Auto on or off","Each fall: stage, wave, whether it was a boss, and what you chose next","Rank-ups and Gear Advisor use",
    "Hero Board: your Endless clears as a chained log; from Endless stage 20 your hero is entered automatically (generated name and code, Power, level, martial art, gear rarity, enhancement and set — stats stay hidden); your duel results",
    "Season boss: the battles you fight. Other players can watch your best one; their game receives your build to fight it again, and does not show its stats",
    "A copy of your save, updated as you play, so your recovery code can bring the hero back on another device",
    "If you delete a character: one copy of its data without its name, for balance work",
    "The code of your network address: when a save was edited again and again, new heroes from the same network wait a week before they can stand on the board. Heroes that were there before are not touched",
    "Duel results are kept by season and version, without the browser code"]};
const TelList=({t,l})=><div><div className="fs-sm mb-1"><b>{t}</b></div><ul className="tel-ul">{l.map(w=><li key={w}>{w}</li>)}</ul></div>;
function TelInfo(){return <React.Fragment>
  <p>{TEL_TXT.why}</p>
  <div className="tel-2"><div><TelList t="What you get" l={TEL_TXT.get}/><p className="fs-sm">Data on how you use an online service counts as sensitive in Vietnam, so nothing is sent before you agree. No real name, e-mail or device details. Stop or delete it at any time: Settings → Play data.</p></div><TelList t="What is sent" l={TEL_TXT.sent}/></div>
  <details><summary className="fs-sm">See the full list</summary><ul className="tel-ul mt-1">{TEL_TXT.what.map(w=><li key={w}>{w}</li>)}</ul></details>
</React.Fragment>}
// v1.1.6g: one of two answers, both of them open the game
function TelAsk({onYes,onNo}){
  return <Win title={TEL_TXT.t} size="l" cls="tel-ask" role="alertdialog" foot={<React.Fragment><button className="btn" onClick={onNo}>Play without the board</button>
      <button className="btn btn--primary" onClick={onYes}>Agree and play for the board</button></React.Fragment>}><TelInfo/></Win>}
function DataModal({p,onClose,flash}){
  const[,bump]=useState(0);const[sure,setSure]=useState(false);const st=TEL.stateAll();
  const set=yes=>{TEL.consentAll(yes,{best:p?.achievements?.endlessBest||0,story:!!p?.storyCleared});if(yes)TEL.l1(p);bump(v=>v+1)};
  const foot=!sure?<button className="btn btn--danger" onClick={()=>setSure(true)}>Delete my shared data</button>
    :<React.Fragment><button className="btn" onClick={()=>setSure(false)}>Cancel</button>
      <button className="btn btn--danger" onClick={()=>{BOARD.forgetLocal();TEL.forget().then(ok=>flash(ok?"Your shared data was deleted":"Could not reach the server; sharing is off, try deleting again later"));setSure(false);bump(v=>v+1)}}>Delete</button></React.Fragment>;
  return <Win title="Play data" size="l" cls="tel-m" onClose={onClose} foot={foot} note={sure?<span>Delete everything this browser has sent and stop sharing?</span>:<span className="fs-xs c-2">{`Browser code: ${TEL.id()}. Data is kept for at most 12 months.`}</span>}>
    <div className="inset tel-row"><div className="f1 mw0"><div className="fs-md"><b>Share my play data</b></div>
      <div className="fs-xs c-2">{st==="yes"?"Sharing":st==="part"?"Sharing the summary only (your earlier answer)":"Not sharing"}</div></div>
      {st==="part"&&<button className="btn btn--sm" onClick={()=>set(true)}>Share everything</button>}
      <button className={`btn btn--sm${st==="yes"?" is-sel":""}`} aria-pressed={st==="yes"} onClick={()=>set(!st)}>{st==="part"?"Turn off":st?"On":"Off"}</button></div>
    <TelInfo/></Win>}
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
