function LootModal({loots,expGain,masteryGain,essence,onCollect,report}){
  const[showSummary,setShowSummary]=useState(false);
  return(<div style={OVL}><div className="panel panel--main modal ev fade-in" style={{maxWidth:620}}>
    <div className="modal-t mb-1">⚔ Wave Cleared</div>
    <div className="c-1 fs-sm mb-3">+{expGain} EXP · +{masteryGain||0} Proficiency{essence>0&&<b className="c-g">{` · +${essence} Trophies`}</b>}</div>
    <div className="row gap-1 jc-c wrap mb-3">
      {loots.map(item=>{
        const tip=item.type==="equip"&&item.mainStat?`${STAT_LABEL[item.mainStat]} ${mainStatValue(item)}`:"";
        return(<div key={item.id} className="pop-in" title={tip} style={{background:"var(--inset)",borderRadius:8,padding:"6px 10px",textAlign:"center",border:`1px solid ${R_COLOR[item.rarity]}`,minWidth:50}}>
        <div style={{fontSize:"var(--fs-lg)",marginBottom:1}}>{item.type==="martial"?(item.moves?.[0]?.icon||"📜"):<GearPic it={item} size={40} glyph={item.icon||SLOT_ICON[item.slot]||"?"}/>}</div>
        <div className="fs-xs c-1">{gearLabel(item)}</div>
      </div>)})}</div>
    {showSummary&&report&&<WaveReport r={report}/>}
    <div className="row gap-2 jc-c">
      {report&&<button aria-label="Battle report" aria-expanded={showSummary} onClick={()=>setShowSummary(!showSummary)} className="btn" style={{padding:"8px 14px",fontSize:"var(--fs-sm)"}}>📊</button>}
      <button onClick={()=>{SFX.loot();onCollect()}} className="btn btn--primary" style={{padding:"8px 20px",fontSize:"var(--fs-lg)",fontWeight:600}}>Collect →</button>
    </div>
  </div></div>)}

// v1.0.9b: each choice says what it does; starting again from Stage 1 asks first
function DeathModal({stage,onMenu,onRetry,onRetryStage,report}){
  return(<div style={OVL}><div className="panel panel--main modal ev fade-in death-m" role="alertdialog" aria-modal="true" aria-label="Fallen">
    <div className="death-top"><div className="fs-2xl mb-1">💀</div>
      <div className="modal-t c-d mb-1">Fallen</div>
      <div className="c-1 fs-md mb-3">Your level, gear and items are kept.</div></div>
    <div className="death-ch">
      <button onClick={onRetryStage} className="btn btn--primary dc-b"><b>{`🔄 Retry Stage ${stage}`}</b><span>Fight this stage again from wave 1</span></button>
      <button onClick={onRetry} className="btn dc-b"><b>⏮ Start from Stage 1</b><span>End this run and begin the mode again</span></button>
      <button onClick={onMenu} className="btn dc-b"><b>☰ Main menu</b><span>Leave the battle for now</span></button>
    </div>
    {report&&<div className="inset death-rep"><div className="panel-t">{`Report · Wave ${report.wave}/${report.tw}`}</div><WaveReport r={report}/></div>}
  </div></div>)}

function VictoryModal({onMenu,onEndless}){
  return(<div style={OVL}><div className="panel panel--main modal ev fade-in" style={{maxWidth:520}}>
    <div className="fs-2xl mb-1">🏆</div>
    <div className="modal-t mb-1" style={{animation:"goldPulse 1.5s infinite"}}>Immortality Achieved</div>
    <div className="row gap-2 jc-c">
      <button onClick={onEndless} className="btn btn-lg" style={{fontSize:"var(--fs-lg)"}}>♾ Endless</button>
      <button onClick={onMenu} className="btn btn--primary btn-lg" style={{fontSize:"var(--fs-lg)"}}>☰ Menu</button>
    </div>
  </div></div>)}

function BuffPickModal({choices,onPick}){
  return(<div style={OVL}><div className="panel panel--main modal ev fade-in" style={{maxWidth:620}}>
    <div className="fs-2xl mb-1">🌟</div>
    <div className="modal-t mb-1">Rank-up</div>
    <div className="c-1 fs-sm mb-3">Choose 1 permanent buff</div>
    <div style={{display:"grid",gap:6}}>
      {choices.map(b=>(<button key={b.id} onClick={()=>onPick(b)} className="btn"
        style={{border:`1px solid ${R_COLOR[b.rarity]}`,padding:"9px 12px",textAlign:"left",display:"flex",alignItems:"center",gap:9}}>
        <span className="fs-2xl">{b.icon}</span>
        <div className="f1"><div className="c-1 fs-lg b">{b.name}</div>
          <div className="c-1 fs-sm">{b.desc}</div></div>
      </button>))}</div>
  </div></div>)}

function SkillBranchModal({skillName,level,branches,base,art,onPick}){
  return(<div style={OVL}><div className="panel panel--main modal ev fade-in" style={{maxWidth:620}}>
    <div className="fs-2xl mb-1">⚡</div>
    <div className="modal-t mb-1">{`Skill Branch +${level}`}</div>
    <div className="c-1 fs-sm mb-3"><b>{skillName}</b> <span>{`reached +${level}!`}</span></div>
    <div style={{display:"grid",gap:6}}>
      {base&&<div className="fs-xs c-2 ta-l"><b>Now:</b> <span>{skillText(base,art)}</span></div>}
      {branches.map((b,i)=>(<button key={i} onClick={()=>onPick(b)} className="btn br-opt">
        <span className="fs-xl" aria-hidden="true">🔀</span>
        <div className="f1 mw0"><div className="c-g fs-lg b">{b.n}</div><div className="c-1 fs-sm">{branchText(b,base,true)}</div></div>
      </button>))}</div>
  </div></div>)}

