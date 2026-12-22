// UI COMPONENTS
const OVL={position:"fixed",inset:0,zIndex:500,background:"var(--overlay)",display:"flex",alignItems:"center",justifyContent:"center"};
const MOD={background:"var(--corners),var(--panel)",border:"1px solid var(--line-strong)",borderRadius:8,padding:"24px 20px",maxWidth:680,width:"92%",textAlign:"center",boxShadow:"var(--shadow-lg)",maxHeight:"90vh",overflowY:"auto",color:"var(--text)"};

function ElemBadge({elemId,tiny}){const e=ELEM_MAP[elemId];if(!e)return null;
  return(<span style={{fontSize:"var(--fs-xs)",color:"var(--text)",border:`1px solid ${e.color}44`,borderRadius:4,padding:tiny?"0 3px":"1px 5px",background:"var(--inset)",display:"inline-flex",alignItems:"center",gap:2}}><span>{e.icon}</span>{!tiny&&<span>{e.name}</span>}</span>)}
function Tag({cls,children}){return <span className={`tag ${cls}`}>{children}</span>}
function useTip(){const[tip,setTip]=useState(null);const[pos,setPos]=useState({x:0,y:0});const[tipEq,setTipEq]=useState(null);
  const show=useCallback((e,item,eq)=>{setPos({x:e.clientX,y:e.clientY});setTip(item);setTipEq(eq||null)},[]);
  const hide=useCallback(()=>{setTip(null);setTipEq(null)},[]);return{tip,pos,tipEq,show,hide}}

// v1.1.2f: the item window is measured after it is drawn and kept inside the browser window
// (beside the pointer when there is room, otherwise on the other side or moved up), so low bag cells no longer cut it
function Tooltip({tip,pos,equipped}){
  const ref=useRef(null);
  useLayoutEffect(()=>{const el=ref.current;if(!el||!tip)return;const W=window.innerWidth,H=window.innerHeight;
    const w=el.offsetWidth,h=el.offsetHeight;let x=pos.x+14;if(x+w>W-6)x=pos.x-w-14;x=Math.max(6,Math.min(x,W-w-6));
    let y=pos.y-8;if(y+h>H-6)y=H-h-6;y=Math.max(6,y);el.style.left=`${Math.round(x)}px`;el.style.top=`${Math.round(y)}px`;el.style.visibility="visible"});
  if(!tip)return null;
  return <div ref={ref} className="tip-layer" style={{position:"fixed",zIndex:9999,left:0,top:0,visibility:"hidden",pointerEvents:"none",maxHeight:"calc(100vh - 12px)",overflow:"hidden"}}><TooltipBody tip={tip} equipped={equipped}/></div>}
function TooltipBody({tip,equipped}){
  var hasEq=equipped&&tip.type==="equip"&&equipped.id!==tip.id;
  function renderGearPanel(it,label){
    var gs=calcGearScore(it);var vis=getVisibleSubCount(it);var mm=mainStatValue(it);
    var si=it.setId?SET_MAP[it.setId]:null;
    var children=[
      label?React.createElement("div",{key:"lb",style:{fontSize:"var(--fs-xs)",color:"var(--gold)",fontWeight:600,marginBottom:3}},label):null,
      React.createElement("div",{key:"nm",className:"gp-nm",style:{fontWeight:600,fontSize:"var(--fs-sm)",color:"var(--text)",marginBottom:2}},React.createElement(GearPic,{it,size:32,glyph:it.icon||""})," "+gearLabel(it)),
      React.createElement("div",{key:"badges",style:{display:"flex",gap:4,marginBottom:3,flexWrap:"wrap"}},
        React.createElement("span",{key:"r",style:{fontSize:"var(--fs-xs)",color:"var(--text)",border:"1px solid "+R_COLOR[it.rarity],borderRadius:4,padding:"0 3px"}},R_NAME[it.rarity]),
        it.level>0?React.createElement("span",{key:"lv",style:{fontSize:"var(--fs-xs)",color:"var(--text)"}},"+"+it.level):null,
        React.createElement("span",{key:"gs",style:{fontSize:"var(--fs-xs)",color:"var(--gold)"}},"GS:"+gs)),
      React.createElement("div",{key:"main",style:{color:"var(--gold-hi)",fontSize:"var(--fs-sm)",fontWeight:600}},String.fromCharCode(10022)+" "+STAT_LABEL[it.mainStat]+" "+mm)
    ];
    for(var i=0;i<(it.allSubStats||[]).length;i++){
      var sub=(it.allSubStats||[])[i];
      if(i<vis)children.push(React.createElement("div",{key:"s"+i,style:{color:"var(--text-2)",fontSize:"var(--fs-xs)"}},String.fromCharCode(183)+" "+STAT_LABEL[sub.key]+" "+sub.val+(sub.rolls>0?" ("+sub.rolls+")":"")));
      else children.push(React.createElement("div",{key:"s"+i,style:{color:"var(--text-3)",fontSize:"var(--fs-xs)"}},String.fromCharCode(183)+" ???"));
    }
    if(si){
      var setKids=[React.createElement("div",{key:"sn",style:{fontSize:"var(--fs-xs)",color:"var(--text)",fontWeight:600}},si.icon+" "+si.name)];
      var bks=[si.b2,si.b4,si.b6];
      for(var j=0;j<3;j++)if(bks[j])setKids.push(React.createElement("div",{key:"sb"+j,style:{fontSize:"var(--fs-xs)",color:"var(--text)"}},[2,4,6][j]+": "+bks[j].desc));
      children.push(React.createElement("div",{key:"set",style:{marginTop:3,paddingTop:3,borderTop:"1px solid "+si.color+"22"}},setKids));
    }
    return React.createElement("div",{style:{flex:1,minWidth:0}},children);
  }
  if(tip.type==="equip"&&hasEq){
    var diff=calcGearScore(tip)-calcGearScore(equipped);
    return React.createElement("div",{style:{display:"flex",gap:6,maxWidth:"calc(100vw - 12px)"}},
      React.createElement("div",{style:{background:"var(--inset)",border:"1px solid var(--line)",borderRadius:8,padding:"8px 10px",maxWidth:220,boxShadow:"none"}},renderGearPanel(equipped,"Equipped")),
      React.createElement("div",{style:{background:"var(--inset)",border:"1px solid "+R_COLOR[tip.rarity],borderRadius:8,padding:"8px 10px",maxWidth:220,boxShadow:"none"}},
        renderGearPanel(tip,"Hovered"),
        React.createElement("div",{style:{marginTop:4,fontSize:"var(--fs-xs)",fontWeight:600,textAlign:"center",color:diff>0?"var(--hp)":diff<0?"var(--danger)":"var(--text-2)"}},
          diff>0?String.fromCharCode(9650)+" +"+diff+" GS":diff<0?String.fromCharCode(9660)+" "+diff+" GS":"= Same")));
  }
  if(tip.type==="equip"){
    return React.createElement("div",{style:{background:"var(--inset)",border:"1px solid "+(R_COLOR[tip.rarity]||"var(--line)"),borderRadius:8,padding:"8px 10px",maxWidth:240,boxShadow:"none"}},
      renderGearPanel(tip,null));
  }
  return(<div style={{background:"var(--inset)",border:`1px solid ${R_COLOR[tip.rarity]||"var(--line)"}`,borderRadius:8,padding:"8px 10px",maxWidth:240,fontSize:"var(--fs-xs)",lineHeight:1.4,boxShadow:"none"}}>
    <div className="b fs-sm c-1 mb-1">{tip.icon||SLOT_ICON[tip.slot]||""} {gearLabel(tip)}</div>
    {tip.type==="martial"&&<React.Fragment>
      <div style={{fontSize:"var(--fs-xs)",color:"var(--text)",fontStyle:"italic",marginBottom:2}}>{tip.desc}</div>
      <div className="row gap-1 mb-1">{(tip.tags||[]).map(t=><Tag key={t} cls={t}>{t.replace("tag-","").toUpperCase()}</Tag>)}</div>
      {(tip.moves||[]).map(m=><div key={m.id} style={{fontSize:"var(--fs-xs)",color:"var(--text)",marginBottom:1}}>
        {m.icon} <span className="c-1">{m.name}</span> x{m.power?.toFixed(2)} cd:{m.cd}{m.aoe?" AoE":""}
        {(m.skillLv||0)>0&&<span className="c-g"> +{m.skillLv}</span>}
        {m.eff&&<span className="c-1"> [{m.eff}]</span>}
      </div>)}
    </React.Fragment>}
    {tip.type==="special"&&<div style={{fontSize:"var(--fs-xs)",color:"var(--text)",fontStyle:"italic"}}>{tip.desc}</div>}
  </div>)}
