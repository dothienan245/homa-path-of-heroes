// UI COMPONENTS

function ElemBadge({elemId,tiny}){const e=ELEM_MAP[elemId];if(!e)return null;
  return(<span className={`chip chip--el el--${elemId}`}><span>{e.icon}</span>{!tiny&&<span>{e.name}</span>}</span>)}
function Tag({cls,children}){return <span className={`tag ${cls}`}>{children}</span>}
function useTip(){const[tip,setTip]=useState(null);const[pos,setPos]=useState({x:0,y:0});const[tipEq,setTipEq]=useState(null);
  const show=useCallback((e,item,eq)=>{if(byTouch())return;setPos({x:e.clientX,y:e.clientY});setTip(item);setTipEq(eq||null)},[]);
  const hide=useCallback(()=>{setTip(null);setTipEq(null)},[]);return{tip,pos,tipEq,show,hide}}

// v1.1.2f: the item window is measured after it is drawn and kept inside the browser window
// (beside the pointer when there is room, otherwise on the other side or moved up), so low bag cells no longer cut it
function Tooltip({tip,pos,equipped,who}){
  const ref=useRef(null);
  useLayoutEffect(()=>{const el=ref.current;if(!el||!tip)return;const W=window.innerWidth,H=window.innerHeight;
    const w=el.offsetWidth,h=el.offsetHeight;let x=pos.x+14;if(x+w>W-6)x=pos.x-w-14;x=Math.max(6,Math.min(x,W-w-6));
    let y=pos.y-8;if(y+h>H-6)y=H-h-6;y=Math.max(6,y);el.style.left=`${Math.round(x)}px`;el.style.top=`${Math.round(y)}px`;el.style.visibility="visible"});
  if(!tip)return null;
  return <div ref={ref} className="tip-layer"><TooltipBody tip={tip} equipped={equipped} gain={equipped?wearGain(who,tip):null}/></div>}
// v1.1.4b: the steps of a gear set, one look everywhere — how many pieces on the left, what they give on the right
function SetSteps({st}){return <span className="ss">{setSteps(st).map(([n,b])=><span key={n} className="ss-r"><b>{`${n} pieces`}</b><span>{b.desc}</span></span>)}</span>}
// one piece of gear: name, rarity, main stat, substats (hidden ones as ???), set bonuses
function GearPanel({it,label,children}){const vis=getVisibleSubCount(it);const st=it.setId?SET_MAP[it.setId]:null;
  return <div className={`tipb r--${it.rarity||"common"}`}>
    {label&&<div className="gp-l">{label}</div>}
    <div className="gp-nm"><GearPic it={it} size={32} glyph={it.icon||""}/> {gearLabel(it)}</div>
    <div className="gp-b"><span className="chip cat-b">{R_NAME[it.rarity]}</span>{it.level>0&&<span>{`+${it.level}`}</span>}<span className="c-g">{`GS:${calcGearScore(it)}`}</span></div>
    <div className="gp-m">✦ <span>{STAT_LABEL[it.mainStat]}</span>{` ${r1(mainStatValue(it))}`}</div>
    {(it.allSubStats||[]).map((x,i)=>i<vis?<div key={i} className="gp-s">· <span>{STAT_LABEL[x.key]}</span>{` ${r1(subStatValue(it,x))}${x.rolls>0?` (${x.rolls})`:""}`}</div>:<div key={i} className="gp-s off">· ???</div>)}
    {st&&<div className="gp-set"><div className="b"><span data-notr>{st.icon}</span> <span>{st.name}</span></div><SetSteps st={st}/></div>}
    {children}</div>}
function TooltipBody({tip,equipped,gain:d}){
  if(tip.type==="equip"){
    if(!equipped||equipped.id===tip.id)return <GearPanel it={tip}/>;
    return <div className="tipb-two"><GearPanel it={equipped} label="Equipped"/>
      <GearPanel it={tip} label="Selected">{d!=null&&<div className={`gp-d ${d>0?"c-hp":d<0?"c-d":"c-2"}`}><span>Power rating</span> <span data-notr>{d>0?`▲ +${d}`:d<0?`▼ −${-d}`:"="}</span></div>}</GearPanel></div>}
  return(<div className={`tipb r--${tip.rarity||"common"}`}>
    <div className="b fs-sm c-1 mb-1">{tip.icon||SLOT_ICON[tip.slot]||""} {gearLabel(tip)}</div>
    {tip.type==="martial"&&<React.Fragment>
      <div className="fs-xs c-1 it">{tip.desc}</div>
      <div className="row gap-1 mb-1 wrap"><RarTag r={tip.rarity}/>{(tip.tags||[]).map(t=><Tag key={t} cls={t}>{t.replace("tag-","").toUpperCase()}</Tag>)}</div>
      {(tip.moves||[]).map(m=><div className="fs-xs c-1" key={m.id}>
        {m.icon} <span className="c-1">{m.name}</span>{m.power>0&&<span data-notr>{` ×${m.power.toFixed(2)}`}</span>}{m.cd>0&&<React.Fragment> <span>{`cooldown ${m.cd}`}</span></React.Fragment>}{m.aoe?" AoE":""}
        {(m.skillLv||0)>0&&<span className="c-g"> +{m.skillLv}</span>}
        {m.eff&&<span className="c-1"> [{m.eff}]</span>}
      </div>)}
    </React.Fragment>}
    {tip.type==="special"&&<div className="fs-xs c-1 it">{tip.desc}</div>}
  </div>)}
