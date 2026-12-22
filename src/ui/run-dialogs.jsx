function LootModal({elem,loots,expGain,masteryGain,essence,onCollect,report}){
  const[showSummary,setShowSummary]=useState(false);
  return(<div className="ovl"><div className="panel panel--main modal ev fade-in mw-620">
    <div className="modal-t mb-1">⚔ Wave Cleared</div>
    <div className="c-1 fs-sm mb-3">+{expGain} EXP · +{masteryGain||0} Proficiency{essence>0&&<b className="c-g">{` · +${essence} Trophies`}</b>}</div>
    <div className="row gap-1 jc-c wrap mb-3">
      {loots.map(item=>{
        const tip=item.type==="equip"&&item.mainStat?`${STAT_LABEL[item.mainStat]} ${mainStatValue(item)}`:"";
        return(<div key={item.id} className={`pop-in well ta-c cat-b r--${item.rarity||"common"}`} title={tip}>
        <div className="fs-lg">{item.type==="martial"?(item.moves?.[0]?.icon||"📜"):<GearPic it={item} size={40} glyph={item.icon||SLOT_ICON[item.slot]||"?"}/>}</div>
        <div className="fs-xs c-1">{gearLabel(item)}</div>
      </div>)})}</div>
    {showSummary&&report&&<WaveReport r={report} elem={elem}/>}
    <div className="row gap-2 jc-c">
      {report&&<button aria-label="Battle report" aria-expanded={showSummary} onClick={()=>setShowSummary(!showSummary)} className="btn btn--m">📊</button>}
      <button onClick={()=>{SFX.loot();onCollect()}} className="btn btn--primary btn--l">Collect →</button>
    </div>
  </div></div>)}

// v1.0.9b: each choice says what it does; starting again from Stage 1 asks first
function DeathModal({elem,stage,onMenu,onRetry,onRetryStage,report}){
  return(<div className="ovl"><div className="panel panel--main modal ev fade-in death-m" role="alertdialog" aria-modal="true" aria-label="Fallen">
    <div className="death-top"><div className="fs-2xl mb-1">💀</div>
      <div className="modal-t c-d mb-1">Fallen</div>
      <div className="c-1 fs-md mb-3">Your level, gear and items are kept.</div></div>
    <div className="death-ch">
      <button onClick={onRetryStage} className="btn btn--primary dc-b"><b>{`🔄 Retry Stage ${stage}`}</b><span>Fight this stage again from wave 1</span></button>
      <button onClick={onRetry} className="btn dc-b"><b>⏮ Start from Stage 1</b><span>End this run and begin the mode again</span></button>
      <button onClick={onMenu} className="btn dc-b"><b>☰ Main menu</b><span>Leave the battle for now</span></button>
    </div>
    {report&&<div className="inset death-rep"><div className="panel-t">{`Report · Wave ${report.wave}/${report.tw}`}</div><WaveReport r={report} elem={elem}/></div>}
  </div></div>)}

function VictoryModal({onMenu,onEndless}){
  return(<div className="ovl"><div className="panel panel--main modal ev fade-in mw-520">
    <div className="fs-2xl mb-1">🏆</div>
    <div className="modal-t mb-1 pulse">Immortality Achieved</div>
    <div className="row gap-2 jc-c">
      <button onClick={onEndless} className="btn btn-lg btn--l">♾ Endless</button>
      <button onClick={onMenu} className="btn btn--primary btn-lg btn--l">☰ Menu</button>
    </div>
  </div></div>)}

function BuffPickModal({choices,onPick,onLater}){
  useEffect(()=>{const f=e=>{if(e.key==="Escape"){e.stopPropagation();onLater()}};window.addEventListener("keydown",f,true);return()=>window.removeEventListener("keydown",f,true)},[]);
  return(<div className="ovl"><div className="panel panel--main modal ev fade-in mw-620">
    <div className="fs-2xl mb-1">🌟</div>
    <button className="btn btn--icon modal-x" data-close onClick={onLater} aria-label="Close">✕</button>
    <div className="modal-t mb-1">Rank-up</div>
    <div className="c-1 fs-sm mb-3">Choose 1 permanent buff</div>
    <div className="g-1">
      {choices.map(b=>(<button key={b.id} onClick={()=>onPick(b)} className={`btn pick-row cat-b r--${b.rarity}`}
        >
        <span className="fs-2xl">{b.icon}</span>
        <div className="f1"><div className="c-1 fs-lg b">{b.name}</div>
          <div className="c-1 fs-sm">{b.desc}</div></div>
      </button>))}</div>
    <div className="row gap-2 ai-c mt-3 wrap"><span className="f1 ta-l fs-xs c-2">These three blessings are kept until you rank up.</span><button className="btn" onClick={onLater}>Not now</button></div>
  </div></div>)}

function SkillBranchModal({skillName,level,branches,base,art,onPick}){
  return(<div className="ovl"><div className="panel panel--main modal ev fade-in mw-620">
    <div className="fs-2xl mb-1">⚡</div>
    <div className="modal-t mb-1">{`Skill Branch +${level}`}</div>
    <div className="c-1 fs-sm mb-3"><b>{skillName}</b> <span>{`reached +${level}!`}</span></div>
    <div className="g-1">
      {base&&<div className="fs-xs c-2 ta-l"><b>Now:</b> <span>{skillText(base,art)}</span></div>}
      {branches.map((b,i)=>(<button key={i} onClick={()=>onPick(b)} className="btn br-opt">
        <span className="fs-xl" aria-hidden="true">🔀</span>
        <div className="f1 mw0"><div className="c-g fs-lg b">{b.n}</div><div className="c-1 fs-sm">{branchText(b,base,true)}</div></div>
      </button>))}</div>
  </div></div>)}

