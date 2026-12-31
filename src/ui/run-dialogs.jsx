function LootModal({elem,loots,expGain,masteryGain,essence,onCollect,report}){
  const[showSummary,setShowSummary]=useState(false);
  return(<Win title="Wave cleared" foot={<React.Fragment>{report&&<button aria-expanded={showSummary} onClick={()=>setShowSummary(!showSummary)} className="btn">Battle report</button>}
      <button onClick={()=>{SFX.loot();onCollect()}} className="btn btn--primary">Collect</button></React.Fragment>}>
    <div className="c-1 fs-sm mb-3">+{expGain} EXP · +{masteryGain||0} Proficiency{essence>0&&<b className="c-g">{` · +${essence} Trophies`}</b>}</div>
    <div className="row gap-1 wrap">
      {loots.map(item=>{
        const tip=item.type==="equip"&&item.mainStat?`${STAT_LABEL[item.mainStat]} ${r1(mainStatValue(item))}`:"";
        return(<div key={item.id} className={`pop-in well ta-c cat-b r--${item.rarity||"common"}`} title={tip}>
        <div className="fs-lg">{item.type==="martial"?(item.moves?.[0]?.icon||"📜"):<GearPic it={item} size={40} glyph={item.icon||SLOT_ICON[item.slot]||"?"}/>}</div>
        <div className="fs-xs c-1">{gearLabel(item)}</div>
      </div>)})}</div>
    {showSummary&&report&&<div className="mt-3"><WaveReport r={report} elem={elem}/></div>}</Win>)}

// v1.0.9b: each choice says what it does; starting again from Stage 1 asks first
function DeathModal({elem,stage,farm,mode,onMenu,onRetry,onRetryStage,onPick,report,onClose,over}){
  const foot=<React.Fragment><button onClick={onMenu} className="btn">{onClose?"Close":"Main menu"}</button>
      {farm?<button onClick={onPick} className="btn">{mode==="endless"?"Another stage":"Change the Hunt"}</button>:<button onClick={onRetry} className="btn">Start from Stage 1</button>}
      <button onClick={onRetryStage} className="btn btn--primary">{`Retry Stage ${stage}`}</button></React.Fragment>;
  return(<Win title={farm?`Fallen after ${farm.done} of ${farm.n} wins`:"Fallen"} label="Fallen" cls="death-m" role="alertdialog" over={over} onClose={onClose} foot={foot}>
    <p><Ph l="Your level, gear and items are kept." s="Gear and level are kept."/></p>{farm&&<FarmHaul got={farm.got} ess={farm.ess}/>}
    {report&&<div className="inset death-rep"><div className="panel-t">{`Report · Wave ${report.wave}/${report.tw}`}</div><WaveReport r={report} elem={elem}/></div>}</Win>)}

function VictoryModal({onMenu,onEndless}){
  return(<Win title="Story cleared" size="s" role="alertdialog" foot={<React.Fragment><button onClick={onMenu} className="btn">Main menu</button><button onClick={onEndless} className="btn btn--primary">Play Endless</button></React.Fragment>}>
    <p>Endless and the Hunts are open now. Endless has no last stage: see how far you can go.</p></Win>)}

function SkillBranchModal({skillName,level,branches,base,art,onPick}){
  return(<Win title={<React.Fragment><span>{skillName}</span>{` +${level}`}</React.Fragment>} label="Skill branch">
    <p>Choose how this skill grows.</p>
    <div className="g-1">
      {base&&<div className="fs-xs c-2 ta-l"><b>Now:</b> <span>{skillText(base,art)}</span></div>}
      {branches.map((b,i)=>(<button key={i} onClick={()=>onPick(b)} className="btn br-opt">
        <div className="f1 mw0"><div className="c-g fs-lg b">{b.n}</div><div className="c-1 fs-sm">{branchText(b,base,true)}</div></div>
      </button>))}</div></Win>)}

