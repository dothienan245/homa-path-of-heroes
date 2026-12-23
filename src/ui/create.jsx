// v1.1.1: opening in three short steps — 1 Reach & faction › 2 Fighting style › 3 Set out (your generated name)
function CsSteps({step}){const L=["Reach & faction","Martial art","Set out"];
  return <div className="cs-steps" aria-label={`Step ${step} of 3`}>{L.map((t,i)=><React.Fragment key={t}>{i>0&&<span className="cs-sep" aria-hidden="true">›</span>}
    <span className={`cs-step${step===i+1?" on":step>i+1?" done":""}`}><b>{i+1}</b> {t}</span></React.Fragment>)}</div>}
function FacBars({bars}){const K=["Attack","Endurance","Effects"];return <div className="fac-bars">{K.map((k,i)=><div key={k} className="fb-row">
  <span className="fs-xs c-2">{k}</span><span className="fb-pips" aria-label={`${bars[i]}/5`}>{[0,1,2,3,4].map(j=><i key={j} className={j<bars[i]?"on":""}/>)}</span></div>)}</div>}
function CharSelectModal({onStart,keep,savedPlayer,onLoadSave,onRecover}){
  const[step,setStep]=useState(1);const[elem,setElem]=useState(null);const[pickedArt,setPickedArt]=useState(null);
  const[own]=useState(()=>heroNameFrom(newCharId()));const hero=keep?{name:keep.name,code:keep.code}:own;   // v1.1.4: a hero who begins again keeps the name
  if(step===3&&elem&&pickedArt){const fi=FACTION_INFO[elem];const e=ELEM_MAP[elem];return(<div className="ovl"><div className={`panel panel--main modal ev fade-in el--${elem} mw-520`}>
    <CsSteps step={3}/>
    <div className="fs-sm c-2 mt-2">Your hero</div>
    <div className="cs-hero-name" data-notr>{hero.name} <span className="c-2">{`#${hero.code}`}</span></div>
    <div className="fs-sm c-1 mb-3"><HeroTitle cl={1} elem={elem}/></div>
    <div className="inset cs-sum">
      <div className="row gap-2 ai-c"><span className="fs-lg">{e?.icon}</span><div className="ta-l"><b>{fi?.name}</b><div className="fs-xs c-2">{`${e?.name} · ${fi?.role}`}</div></div></div>
      <div className="row gap-2 ai-c mt-2"><span className="fs-lg">{pickedArt.moves?.[0]?.icon}</span><div className="ta-l"><b>{pickedArt.name}</b><div className="fs-xs c-2">{(pickedArt.moves||[]).map(m=>m.name).join(" · ")}</div></div></div>
    </div>
    <div className="fs-xs c-2 mt-2">Your faction can be changed later with an Attunement Stone.</div>
    <div className="row gap-2 mt-3 jc-c">
      <button onClick={()=>setStep(2)} className="btn btn--m">← Back</button>
      <button onClick={()=>onStart(elem,pickedArt,hero)} className="btn btn--primary btn-lg btn--l">Set out →</button>
    </div>
  </div></div>)}
  if(step===2&&elem){const a=pickedArt;return(<div className="ovl"><div className="panel panel--main modal fade-in cs-open">
    <header className="cs-head"><h2 className="cs-title">Choose Martial Art</h2><CsSteps step={2}/></header>
    <div className="cs-l g-art">{MARTIAL_SCHOOLS.map(sc=><button type="button" className={`btn cs-art${a?.schoolId===sc.id?" on":""}`} key={sc.id} aria-pressed={a?.schoolId===sc.id} onClick={()=>setPickedArt({id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity:"common",
        scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP.common*4})}>
        <span className="cs-ai">{sc.moves[0]?.icon||"📜"}</span><span>{sc.name}</span></button>)}</div>
    <div className="cs-side">
      {a?<div className="cs-fac cs-artd">
        <div className="cs-fac-h"><span className="fs-lg">{a.moves[0]?.icon}</span><b className="f1">{a.name}</b><span className="fs-xs c-2">{(a.tags||[]).map(t=>t.replace("tag-","").toUpperCase()).join(" · ")}</span></div>
        <p className="fs-xs c-2">{a.desc}</p>
        {a.moves.map((m,i)=><div className="cs-sk" key={m.id}><div><b>{m.name}</b><span className="fs-xs c-2">{m.cd>0?`S${i+1} · cooldown ${m.cd}`:`S${i+1} · no cooldown`}</span></div><span>{skillText(m,MARTIAL_SCHOOLS.find(x=>x.id===a.schoolId))}</span></div>)}
      </div>:<div className="fs-sm c-2 cs-pick">You find more arts on the road and can change at any time.</div>}
      <div className="cs-go"><button onClick={()=>setStep(1)} className="btn">← Back</button>
        <button onClick={()=>a&&setStep(3)} disabled={!a} className="btn btn--primary f1">Next →</button></div>
    </div>
  </div></div>)}
  return(<div className="ovl"><div className="panel panel--main modal fade-in cs-open">
    <header className="cs-head"><h2 className="cs-title">Path of Heroes</h2><CsSteps step={1}/></header>
    {/* the ring is drawn on a 300-unit square and scales with its box */}
    {(()=>{
      const S=300,R=116,cx=S/2,cy=S/2;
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
      return(<div className="cs-l cs-rb"><div className="cs-ring">
        {/* v1.1.1b: solid arcs = the generating ring (story only); dashed star = who beats whom (counts in battle) */}
        <svg className="fill-svg" viewBox={`0 0 ${S} ${S}`}>
          <defs>{["g","on","bad","off"].map(k=><marker key={k} id={`pa-${k}`} markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
            <polygon points="0 0, 9 3.5, 0 7" fill={k==="on"?"var(--gold)":k==="bad"?"var(--danger)":k==="g"?"var(--text-3)":"var(--line)"}/></marker>)}</defs>
          {nodes.map((f,i)=>{const t=nodes[(i+1)%5];const a1=(f.angle+15)*Math.PI/180,a2=(t.angle-15)*Math.PI/180;const rr=R;
            const x1=cx+rr*Math.cos(a1),y1=cy+rr*Math.sin(a1),x2=cx+rr*Math.cos(a2),y2=cy+rr*Math.sin(a2);
            const rel=selElem&&(selElem.id===f.e.id||selElem.id===t.e.id);
            return <path className="tr-3" key={`g${i}`} d={`M${x1},${y1} A${rr},${rr} 0 0 1 ${x2},${y2}`} fill="none" stroke={rel?"var(--text-2)":"var(--line-strong)"} strokeWidth={rel?2:1.2}
              opacity={selElem&&!rel?.35:.85} markerEnd="url(#pa-g)"/>})}
          {counterEdges.map((edge,i)=>{const f=nodes[edge.from];const t=nodes[edge.to];
            const dx=t.x-f.x,dy=t.y-f.y,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
            const x1=f.x+ux*36,y1=f.y+uy*36,x2=t.x-ux*38,y2=t.y-uy*38;
            const on=selElem&&selElem.id===f.e.id,bad=selElem&&selElem.id===t.e.id;const k=on?"on":bad?"bad":"off";
            const mx=(x1+x2)/2,my=(y1+y2)/2;
            return <g className="tr-3" key={`c${i}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on?"var(--gold)":bad?"var(--danger)":"var(--line-strong)"} strokeWidth={on||bad?3:1.2}
                strokeDasharray="7,5" opacity={selElem&&!on&&!bad?.25:.8} markerEnd={`url(#pa-${k})`}/>
              {(on||bad)&&<text x={mx} y={my-6} textAnchor="middle" fontSize="11" fontWeight="700" fill={on?"var(--text)":"var(--danger)"}
                stroke="var(--panel)" strokeWidth="3" paintOrder="stroke">{elemPct(on?ELEM_UP:ELEM_DOWN)}</text>}</g>})}
        </svg>
        {/* Element nodes */}
        {nodes.map(({e,x,y})=>{
          const sel=elem===e.id;const isCountered=selElem?.counters===e.id;const isCounter=selElem?.weakTo===e.id;
          return(<button type="button" aria-pressed={sel} className={`cs-el${sel?" sel":isCountered?" weak":isCounter?" strong":""}`} key={e.id} onClick={()=>setElem(e.id)}
             style={{left:`${x/S*100}%`,top:`${y/S*100}%`,"--c":e.color}}>
            <span className="cs-ei">{e.icon}</span><span className="cs-en">{e.name}</span>
          </button>)
        })}
        <div className="mid-abs fs-xs c-g b ls-3">FIVE REACHES</div></div>
        <div className="penta-legend"><span><i className="pl-solid"/>Generates (story)</span><span><i className="pl-dash"/>Beats (in battle)</span></div>
      </div>)})()}
    <div className="cs-side">
    {elem?<div className={`cs-fac el--${elem}`}>
      <div className="cs-fac-h"><span className="fs-lg">{ELEM_MAP[elem]?.icon}</span><div className="f1"><b>{FACTION_INFO[elem]?.name}</b><div className="fs-xs c-2">{FACTION_INFO[elem]?.role}</div></div></div>
      <FacBars bars={FACTION_INFO[elem]?.bars||[3,3,3]}/>
      <ElemHits elem={elem}/>
      <p className="fs-sm c-1 cs-line">{FACTION_INFO[elem]?.line}</p>
    </div>:<div className="fs-sm c-2 cs-pick">Pick an element on the ring.</div>}
    <div className="cs-go"><button onClick={()=>elem&&setStep(2)} disabled={!elem} className="btn btn--primary f1">Next →</button></div>
    <div className="cs-load">{savedPlayer&&<button onClick={onLoadSave} className="btn btn--sm">
      📂 Continue — Lv.{savedPlayer.cl} {REALMS[REALM_RANK(savedPlayer.cl)]}</button>}
      <button onClick={onRecover} className="btn btn--sm btn--ghost">Restore a hero with a code</button></div>
    </div>
  </div></div>)}
