// v1.1.6d — a series of repeats fights in the background. Instead of the battlefield there is this small window: how far it is and what it brought.
// On every other tab the same news stand in the bar (SeriesTab); it leads back here
const seriesNow=f=>Math.min(f.n,f.done+1);
function SeriesView({run,onStop}){const f=run.farm,over=["farm_done","dead"].includes(run.phase);
  return <div className="sv-w" style={placeBg(FIELD_BG[run.mode]||"endless")}><section className="panel sv" aria-label="Series">
    <div className="sv-h"><b>{farmPlace(run,0)}</b>{run.mode.startsWith("hunt_")&&<span className="c-2">{HUNT_DIFF[run.huntDiff||0].name}</span>}<span className="sv-c" aria-live="polite">{`Repeat ${seriesNow(f)}/${f.n}`}</span></div>
    <div className="sv-bar" role="progressbar" aria-valuemin="0" aria-valuemax={f.n} aria-valuenow={f.done}><i style={{width:`${f.done/f.n*100}%`}}/></div>
    <div className="sv-got"><FarmHaul got={f.got} ess={f.ess}/>{!f.done&&<div className="fs-sm c-2 ph-x">The first battle is under way</div>}
      {(f.best||[]).length>0&&<div className="sv-best">{[...f.best].reverse().slice(0,4).map((x,i)=><span key={f.best.length-i} className={`hp-r r--${x.r}`}><span>{x.n}</span></span>)}</div>}</div>
    <div className="sv-f"><span className="fs-sm c-2">{`Lv.${run.cl||1}`}</span><button className="btn" disabled={over} onClick={onStop}>Stop here</button></div></section></div>}
// v1.1.7f: the small window of a series has one place on every screen and every device: it stands in the bar in place of the Battle tab, which leads to the same screen. It covers nothing.
// Its gold line is how far the series is; on wide screens it also counts the Mythic and Legendary pieces
function SeriesTab({run}){const f=run.farm,c=r=>["equip","martial"].reduce((a,k)=>a+((f.got?.[k]||{})[r]||0),0);
  return <React.Fragment><span className="sv-tl">{`Repeat ${seriesNow(f)}/${f.n}`}</span>{["mythic","legend"].filter(r=>c(r)).map(r=><span key={r} className={`hp-r r--${r}`}><span>{R_NAME[r]}</span><b data-notr>{c(r)}</b></span>)}<i className="sv-tb" style={{width:`${f.done/f.n*100}%`}} aria-hidden="true"/></React.Fragment>}
// v1.1.7d: the tabs stand still while a series runs (seen); this button of the bag and of the art store says how many pieces came in since and shows them
function SeriesNew({run,seen,kind,onNew}){const n=useMemo(()=>{if(!seen||seen===run)return 0;const had=new Set((seen.inventory||[]).map(x=>x.id));return(run.inventory||[]).filter(x=>x.type===kind&&!had.has(x.id)).length},[run.inventory,seen,kind]);
  return n>0?<button className="btn btn--sm sv-new" onClick={onNew}>{`Show ${n} new`}</button>:null}
// v1.1.6d: a hero taken off the board for good. It says why, what still works and what to do
// v1.1.6j: one of three degrees (see punish in worker.src.js). Until when it lasts is said as a date; the season ends with the season boss
const dayOf=t=>new Date(t).toLocaleDateString("en-GB");
const BAR_WHY={clock:"The clock of this browser ran much faster than real time, as it does with tools that speed up a page.",replay:"Battles of this hero ended differently when the server fought them again.",pause:"Battles of this hero ended differently when the server fought them again, several times in a row.",forged:"A save in this browser was edited: it held something the game cannot give, or not in that time.",locked:"This browser or network was caught cheating more than once this season."};
// v1.1.6g: worn pieces the server knows no battle for (heroes made since v1.1.6g). It is said at once, for what drops meanwhile does not count either
const oddNames=l=>l.map(k=>k==="art"?"Martial Art":(EQUIP_SLOTS.find(s=>s.id===k)||{}).name||k);
function OddModal({list,onClose,onGear}){return <Win title="Gear of unknown origin" size="s" role="alertdialog" onClose={onClose} foot={<React.Fragment><button className="btn" onClick={onClose}>Close</button><button className="btn btn--primary" onClick={onGear}>Change gear</button></React.Fragment>}>
  <div className="row gap-2 wrap mb-2">{oddNames(list).map(n=><span key={n} className="chip">{n}</span>)}</div>
  <p className="mb-2">The server knows no battle in which these pieces dropped. Perhaps they were won while the server could not be reached.</p>
  <p>While you wear them, Endless clears and season boss battles do not count for the Hero Board, and new gear is of unknown origin too. Put on other gear and everything counts again.</p></Win>}
function BarredModal({why,player,onStay,onNew,onSay}){const old=why==="replay",till=why==="pause"?BOARD.offTill(player.charId):SEASON.end-1e3;
  return <Win title="This hero has been taken off the Hero Board" size="s" role="alertdialog" foot={old?<React.Fragment><button className="btn" onClick={onStay}>Play on without the board</button><button className="btn btn--primary" onClick={onNew}>Delete and start again</button></React.Fragment>:<button className="btn btn--primary" onClick={onStay}>Play on without the board</button>}>
  <p className="mb-2"><b data-notr>{`${player.heroName} #${player.heroCode}`}</b></p><p className="mb-2">{BAR_WHY[why]||BAR_WHY.replay}</p>
  <p className="mb-2">{old?"It cannot stand on the Hero Board or fight the season boss for a place again. A new hero can.":why==="pause"?"What it reached this season no longer counts. It may come back after a week. A second time, this browser stays off the board until the season is over.":"What it reached this season no longer counts, and no hero of this browser can stand on the board until the season is over. A new hero does not change that."}</p>
  {!old&&<p className="mb-2"><span>Until</span> <b data-notr>{dayOf(till)}</b></p>}<button className="btn btn--sm" onClick={onSay}>This is a mistake</button></Win>}
