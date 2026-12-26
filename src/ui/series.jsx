// v1.1.6d — a series of repeats fights in the background. Instead of the battlefield there is this small window: how far it is and what it brought.
// On every other tab the same news stand in one line at the edge of the screen; it leads back here
const seriesNow=f=>Math.min(f.n,f.done+1);
function SeriesView({run,onStop}){const f=run.farm,over=["farm_done","dead"].includes(run.phase);
  return <div className="sv-w" style={placeBg(FIELD_BG[run.mode]||"endless")}><section className="panel sv" aria-label="Series">
    <div className="sv-h"><b>{farmPlace(run,0)}</b>{run.mode.startsWith("hunt_")&&<span className="c-2">{HUNT_DIFF[run.huntDiff||0].name}</span>}<span className="sv-c" aria-live="polite">{`Repeat ${seriesNow(f)}/${f.n}`}</span></div>
    <div className="sv-bar" role="progressbar" aria-valuemin="0" aria-valuemax={f.n} aria-valuenow={f.done}><i style={{width:`${f.done/f.n*100}%`}}/></div>
    <div className="sv-got"><FarmHaul got={f.got} ess={f.ess}/>{!f.done&&<div className="fs-sm c-2">The first battle is under way</div>}
      {(f.best||[]).length>0&&<div className="sv-best">{[...f.best].reverse().slice(0,4).map((x,i)=><span key={f.best.length-i} className={`hp-r r--${x.r}`}><span>{x.n}</span></span>)}</div>}</div>
    <div className="sv-f"><span className="fs-sm c-2">{`Lv.${run.cl||1}`}</span><button className="btn" disabled={over} onClick={onStop}>Stop here</button></div></section></div>}
function SeriesDock({run,onOpen}){const f=run.farm,c=r=>["equip","martial"].reduce((a,k)=>a+((f.got?.[k]||{})[r]||0),0);
  return <button className="btn sv-dock" onClick={onOpen} title="Back to the series"><span className="sv-dl">{`Repeat ${seriesNow(f)}/${f.n}`}</span>{["mythic","legend"].filter(r=>c(r)).map(r=><span key={r} className={`hp-r r--${r}`}><span>{R_NAME[r]}</span><b data-notr>{c(r)}</b></span>)}<i style={{width:`${f.done/f.n*100}%`}} aria-hidden="true"/></button>}
// v1.1.6d: a hero taken off the board for good. It says why, what still works and what to do
const BAR_WHY={clock:"The clock of this browser ran much faster than real time, as it does with tools that speed up a page.",replay:"Battles of this hero ended differently when the server fought them again.",forged:"A save in this browser carried gear with numbers that no piece in the game can have."};
function BarredModal({why,player,onStay,onNew,onSay}){return <Win title="This hero has been taken off the Hero Board" size="s" role="alertdialog" foot={<React.Fragment><button className="btn" onClick={onStay}>Play on without the board</button><button className="btn btn--primary" onClick={onNew}>Delete and start again</button></React.Fragment>}>
  <p className="mb-2"><b data-notr>{`${player.heroName} #${player.heroCode}`}</b></p><p className="mb-2">{BAR_WHY[why]||BAR_WHY.replay}</p><p className="mb-2">It cannot stand on the Hero Board or fight the season boss for a place again. A new hero can.</p><button className="btn btn--sm" onClick={onSay}>This is a mistake</button></Win>}
