// v1.1.1: opening in three short steps — 1 Reach & faction › 2 Fighting style › 3 Set out (your generated name)
function CsSteps({step}){const L=["Reach & faction","Martial art","Set out"];
  return <div className="cs-steps" aria-label={`Step ${step} of 3`}>{L.map((t,i)=><React.Fragment key={t}>{i>0&&<span className="cs-sep" aria-hidden="true">›</span>}
    <span className={`cs-step${step===i+1?" on":step>i+1?" done":""}`}><b>{i+1}</b> {t}</span></React.Fragment>)}</div>}
function FacBars({bars}){const K=["Attack","Endurance","Effects"];return <div className="fac-bars">{K.map((k,i)=><div key={k} className="fb-row">
  <span className="fs-xs c-2">{k}</span><span className="fb-pips" aria-label={`${bars[i]}/5`}>{[0,1,2,3,4].map(j=><i key={j} className={j<bars[i]?"on":""}/>)}</span></div>)}</div>}
function CharSelectModal({onStart,savedPlayer,onLoadSave}){
  const[step,setStep]=useState(1);const[elem,setElem]=useState(null);const[pickedArt,setPickedArt]=useState(null);
  const[hero]=useState(()=>heroNameFrom(newCharId()));
  if(step===3&&elem&&pickedArt){const fi=FACTION_INFO[elem];const e=ELEM_MAP[elem];return(<div style={OVL}><div className={`panel panel--main modal ev fade-in el--${elem}`} style={{maxWidth:520}}>
    <CsSteps step={3}/>
    <div className="fs-sm c-2 mt-2">Your hero</div>
    <div className="cs-hero-name" data-notr>{hero.name} <span className="c-2">{`#${hero.code}`}</span></div>
    <div className="fs-sm c-1 mb-3">{`${STYLE_EPITHET[pickedArt.schoolId]||"Wanderer"} · ${REALMS[0]}`}</div>
    <div className="inset cs-sum">
      <div className="row gap-2 ai-c"><span className="fs-lg">{e?.icon}</span><div className="ta-l"><b>{fi?.name}</b><div className="fs-xs c-2">{`${e?.name} · ${fi?.role}`}</div></div></div>
      <div className="row gap-2 ai-c mt-2"><span className="fs-lg">{pickedArt.moves?.[0]?.icon}</span><div className="ta-l"><b>{pickedArt.name}</b><div className="fs-xs c-2">{(pickedArt.moves||[]).map(m=>m.name).join(" · ")}</div></div></div>
    </div>
    <div className="fs-xs c-2 mt-2">The name is given by the Five Reaches and stays with your hero. Your faction can be changed later with an Attunement Stone.</div>
    <div className="row gap-2 mt-3 jc-c">
      <button onClick={()=>setStep(2)} className="btn" style={{padding:"7px 14px",fontSize:"var(--fs-md)"}}>← Back</button>
      <button onClick={()=>onStart(elem,pickedArt,hero)} className="btn btn--primary btn-lg" style={{fontSize:"var(--fs-lg)"}}>Set out →</button>
    </div>
  </div></div>)}
  if(step===2&&elem){return(<div style={OVL}><div className="panel panel--main modal ev fade-in" style={{maxWidth:660}}>
    <CsSteps step={2}/>
    <div style={{fontSize:"var(--fs-xl)",color:"var(--gold)",marginBottom:3,marginTop:6,textTransform:"uppercase"}}>Choose Martial Art</div>
    <div className="c-1 fs-sm mb-3">Your first martial art. More arts drop on the road; switch them any time in the Martial Arts tab.</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(104px,1fr))",gap:3}}>{MARTIAL_SCHOOLS.map(sc=>{const sel=pickedArt?.schoolId===sc.id;return(
      <div key={sc.id} onClick={()=>{const art={id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"common",
        scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),
        baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP.common*4};setPickedArt(art)}}
        style={{background:sel?"var(--gold-wash)":"var(--inset)",border:sel?"2px solid var(--gold)":"1px solid var(--r-common)",   /* v1.0.7: starter arts are all Common — one rarity frame, gold when picked */
          borderRadius:4,padding:"4px 2px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",aspectRatio:"1",minHeight:0}}>
        <span className="fs-lg">{sc.moves[0]?.icon||"📜"}</span>
        <div style={{fontSize:"var(--fs-xs)",color:"var(--text)",fontWeight:600,textAlign:"center",marginTop:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"100%",padding:"0 1px"}}>{sc.name}</div>
      </div>)})}</div>
    {pickedArt&&<div style={{padding:"8px 10px",background:"var(--inset)",borderRadius:8,border:"1px solid var(--r-common)",marginTop:6,textAlign:"left"}}>
      <div className="fs-sm c-1 b mb-1">{pickedArt.moves?.[0]?.icon} {pickedArt.name}</div>
      <div className="row gap-1 mb-1">{(pickedArt.tags||[]).map(t=><Tag key={t} cls={t}>{t.replace("tag-","").toUpperCase()}</Tag>)}</div>
      <div className="fs-xs c-1 mb-1">{pickedArt.desc}</div>
      {(pickedArt.moves||[]).map((m,mi)=><div key={m.id} style={{fontSize:"var(--fs-xs)",color:"var(--text)",padding:"3px 6px",marginBottom:2,background:"var(--inset)",borderRadius:4}}>
        <span className="c-1">S{mi+1}: {m.name}</span>
        {m.power>0&&<span className="c-1"> x{m.power}</span>}
        {m.cd>0&&<span className="c-g"> CD:{m.cd}</span>}
        {m.eff&&<span className="c-1"> [{m.eff}]</span>}
        {m.aoe&&<span className="c-g"> AoE</span>}
      </div>)}
    </div>}
    <div className="row gap-2 mt-3 jc-c">
      <button onClick={()=>setStep(1)} className="btn" style={{padding:"7px 14px",fontSize:"var(--fs-md)"}}>← Back</button>
      <button onClick={()=>pickedArt&&setStep(3)} disabled={!pickedArt} className="btn btn--primary btn-lg" style={{fontSize:"var(--fs-lg)"}}>Next →</button>
    </div>
  </div></div>)}
  return(<div style={OVL}><div className="panel panel--main modal ev fade-in cs-open" style={{maxWidth:620}}>
    <div className="fs-xl c-g mb-1 cs-title">Path of Heroes</div>
    <CsSteps step={1}/>
    <div className="fs-xs c-2 mb-2 mt-1">Five currents meet in the Five Reaches. Choose the one you are born to — each element strengthens the next around the ring, and the dashed star shows which one beats which.</div>
    {savedPlayer&&<button onClick={onLoadSave} className="btn" style={{width:"100%",padding:"7px",fontSize:"var(--fs-md)",marginBottom:10}}>
      📂 Continue — Lv.{savedPlayer.cl} {REALMS[REALM_RANK(savedPlayer.cl)]}</button>}
    {/* v6.4.4.2: Wuxing Pentagon — aesthetic element selector */}
    {(()=>{
      // Pentagon layout: 5 nodes in a circle, counter arrows between them
      const short=typeof window!=="undefined"&&window.innerHeight<=500&&window.innerWidth>window.innerHeight;   // v1.1.2f: landscape phone
      const S=short?Math.max(180,Math.min(300,window.innerHeight-150)):Math.max(280,Math.min(360,(typeof window!=="undefined"?window.innerWidth:400)-56));const R=Math.round(S*0.4);const cx=S/2;const cy=S/2;   // v1.1.1: fits a phone
      // Positions: Wood(top), Fire(top-right), Metal(bottom-right), Earth(bottom-left), Water(top-left)
      const nodes=[
        {e:ELEMENTS[2],angle:-90},  // Wood — top
        {e:ELEMENTS[0],angle:-18},  // Fire — top-right
        {e:ELEMENTS[4],angle:54},   // Earth — bottom-right (v1.1.1: the ring follows the generating cycle Wood→Fire→Earth→Metal→Water)
        {e:ELEMENTS[3],angle:126},  // Metal — bottom-left
        {e:ELEMENTS[1],angle:198},  // Water — top-left
      ].map(n=>({...n,x:cx+R*Math.cos(n.angle*Math.PI/180),y:cy+R*Math.sin(n.angle*Math.PI/180)}));
      // Counter edges: Fire→Metal, Metal→Wood, Wood→Earth, Earth→Water, Water→Fire
      const counterEdges=[
        {from:1,to:3,color:"var(--el-fire)"}, // Fire→Metal
        {from:3,to:0,color:"var(--el-metal)"}, // Metal→Wood
        {from:0,to:2,color:"var(--el-wood)"}, // Wood→Earth
        {from:2,to:4,color:"var(--el-earth)"}, // Earth→Water
        {from:4,to:1,color:"var(--el-water)"}, // Water→Fire
      ];
      // Check which edges to highlight
      const selIdx=elem?nodes.findIndex(n=>n.e.id===elem):-1;
      const selElem=selIdx>=0?nodes[selIdx].e:null;
      return(<div className="cs-ring" style={{position:"relative",width:S,height:S,margin:short?"0 auto 44px":"0 auto 64px"}}>
        {/* v1.1.1b: solid arcs = the generating ring (story only); dashed star = who beats whom (counts in battle) */}
        <svg viewBox={`0 0 ${S} ${S}`} style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"visible"}}>
          <defs>{["g","on","bad","off"].map(k=><marker key={k} id={`pa-${k}`} markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
            <polygon points="0 0, 9 3.5, 0 7" fill={k==="on"?"var(--gold)":k==="bad"?"var(--danger)":k==="g"?"var(--text-3)":"var(--line)"}/></marker>)}</defs>
          {nodes.map((f,i)=>{const t=nodes[(i+1)%5];const a1=(f.angle+15)*Math.PI/180,a2=(t.angle-15)*Math.PI/180;const rr=R;
            const x1=cx+rr*Math.cos(a1),y1=cy+rr*Math.sin(a1),x2=cx+rr*Math.cos(a2),y2=cy+rr*Math.sin(a2);
            const rel=selElem&&(selElem.id===f.e.id||selElem.id===t.e.id);
            return <path key={`g${i}`} d={`M${x1},${y1} A${rr},${rr} 0 0 1 ${x2},${y2}`} fill="none" stroke={rel?"var(--text-2)":"var(--line-strong)"} strokeWidth={rel?2:1.2}
              opacity={selElem&&!rel?.35:.85} markerEnd="url(#pa-g)" style={{transition:"all .3s"}}/>})}
          {counterEdges.map((edge,i)=>{const f=nodes[edge.from];const t=nodes[edge.to];
            const dx=t.x-f.x,dy=t.y-f.y,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
            const x1=f.x+ux*36,y1=f.y+uy*36,x2=t.x-ux*38,y2=t.y-uy*38;
            const on=selElem&&selElem.id===f.e.id,bad=selElem&&selElem.id===t.e.id;const k=on?"on":bad?"bad":"off";
            const mx=(x1+x2)/2,my=(y1+y2)/2;
            return <g key={`c${i}`} style={{transition:"all .3s"}}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on?"var(--gold)":bad?"var(--danger)":"var(--line-strong)"} strokeWidth={on||bad?3:1.2}
                strokeDasharray="7,5" opacity={selElem&&!on&&!bad?.25:.8} markerEnd={`url(#pa-${k})`}/>
              {(on||bad)&&<text x={mx} y={my-6} textAnchor="middle" fontSize="11" fontWeight="700" fill={on?"var(--text)":"var(--danger)"}
                stroke="var(--panel)" strokeWidth="3" paintOrder="stroke">{on?"+28%":"−20%"}</text>}</g>})}
        </svg>
        {/* Element nodes */}
        {nodes.map(({e,x,y})=>{
          const sel=elem===e.id;const isCountered=selElem?.counters===e.id;const isCounter=selElem?.weakTo===e.id;
          return(<div key={e.id} onClick={()=>setElem(e.id)}
            style={{position:"absolute",left:x-32,top:y-32,width:64,height:64,borderRadius:"50%",cursor:"pointer",
              background:`radial-gradient(circle,${e.color}${sel?"55":isCountered?"33":"11"},transparent 70%)`,
              border:`2.5px solid ${e.color}${sel?"cc":isCountered?"88":isCounter?"66":"33"}`,
              boxShadow:sel?`0 0 24px ${e.color}66,inset 0 0 12px ${e.color}22`:isCountered?`0 0 12px ${e.color}33`:"none",
              display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
              transform:sel?"scale(1.18)":isCountered||isCounter?"scale(1.06)":"scale(1)",
              transition:"all .25s ease-out",zIndex:sel?5:isCountered?3:1}}>
            <div style={{fontSize:"var(--fs-xl)",lineHeight:1}}>{e.icon}</div>
            <div style={{fontSize:"var(--fs-xs)",color:"var(--text)",fontWeight:600,marginTop:1}}>{e.name}</div>
          </div>)
        })}
        {/* Center */}
        <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",textAlign:"center",pointerEvents:"none"}}>
          <div style={{fontSize:"var(--fs-xs)",color:"var(--gold)",letterSpacing:3,fontWeight:600}}>FIVE REACHES</div>
        </div>
        {/* Counter label */}
        <div className="penta-legend" style={{position:"absolute",top:S+8,left:"50%",transform:"translateX(-50%)"}}>
          <span><i className="pl-solid"/>Generates (story)</span><span><i className="pl-dash"/>Beats (in battle)</span>
          {selElem&&<span className="c-1">{`${ELEM_MAP[selElem.counters]?.icon} ${ELEM_MAP[selElem.counters]?.name} +28%`}</span>}
          {selElem&&<span style={{color:"var(--danger)"}}>{`${ELEM_MAP[selElem.weakTo]?.icon} ${ELEM_MAP[selElem.weakTo]?.name} −20%`}</span>}
        </div>
      </div>)})()}
    <div className="cs-side">
    {elem&&<div className="cs-fac" style={{borderColor:`${ELEM_MAP[elem]?.color}55`}}>
      <div className="cs-fac-h"><span className="fs-lg">{ELEM_MAP[elem]?.icon}</span><div className="ta-l f1"><b>{FACTION_INFO[elem]?.name}</b><div className="fs-xs c-2">{FACTION_INFO[elem]?.role}</div></div></div>
      <FacBars bars={FACTION_INFO[elem]?.bars||[3,3,3]}/>
      <div className="fs-xs c-2 mt-1">Strong vs element: +28% damage · Weak vs element: −20% crit rate, −20% damage</div>
    </div>}
    {!elem&&<div className="fs-sm c-2 cs-pick">Pick an element on the ring.</div>}
    <button onClick={()=>elem&&setStep(2)} disabled={!elem} className="btn btn--primary btn-lg" style={{width:"100%",fontSize:"var(--fs-lg)"}}>Next →</button>
    </div>
  </div></div>)}

