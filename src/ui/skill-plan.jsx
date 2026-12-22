// ===== v1.0.5: Skill Settings (one panel for AI arrangement, frequency and manual order) =====
// AI arrangement: support moves wait for low HP; attacks fire whenever ready, longest cooldown first; S1 fills the gaps
function aiSkillPlan(art){
  const mv=(art?.moves||[]).filter(Boolean);
  const support=m=>(m.power||0)<0.5&&/heal|shield|def|buff/.test(m.type+" "+(m.eff||""))||m.type==="def_shield"||m.type==="buff_def";
  const freq=mv.map((m,i)=>i===0?"always":support(m)?"lowhp":"always");
  const rank=i=>i===0?-1:(freq[i]==="lowhp"?100:0)+(mv[i].cd||0)*10+(mv[i].power||0)*5;
  const order=mv.map((_,i)=>i).sort((a,b)=>{if(a===0)return 1;if(b===0)return -1;
    if(freq[a]==="lowhp"&&freq[b]!=="lowhp")return -1;if(freq[b]==="lowhp"&&freq[a]!=="lowhp")return 1;return rank(b)-rank(a)});
  return{order,freq};
}
// v1.0.6: what Auto would cast on your next 5 turns with the current plan (cooldowns tick each turn; "AI decides" shows the strongest ready one)
function previewPlan(art,ctx){
  const mv=(art?.moves||[]).filter(Boolean);const plan=skillPlanOf(art,mv.length);const cd=mv.map(m=>m.currentCd||0);const out=[];
  const ok=f=>f==="always"||(f==="multi"&&ctx.alive>=2)||(f==="boss"&&ctx.boss)||(f==="lowhp"&&ctx.hpPct<0.5);
  for(let t=0;t<5;t++){const ready=i=>cd[i]<=0;
    let pick=plan.order.find(i=>ready(i)&&ok(plan.freq[i]));let how="rule";
    if(pick===undefined){const sc=i=>(mv[i].power||0)*(mv[i].aoe?Math.max(1,ctx.alive):1);const ai=mv.map((m,i)=>i).filter(i=>ready(i)&&plan.freq[i]==="ai").sort((a,b)=>sc(b)-sc(a));
      pick=ai.length?ai[0]:0;how=ai.length?"ai":"rule"}
    out.push({i:pick,how});for(let i=0;i<cd.length;i++)cd[i]=Math.max(0,cd[i]-1);cd[pick]=mv[pick]?.cd||0}
  return out;
}
function SkillPlanModal({art,onChange,onClose,ctx={alive:1,boss:false,hpPct:1}}){
  const mv=(art.moves||[]).filter(Boolean);const plan=skillPlanOf(art,mv.length);
  const[drag,setDrag]=useState(null);const listRef=useRef(null);
  const move=(from,to)=>{if(to<0||to>=plan.order.length||from===to)return;const o=[...plan.order];const[x]=o.splice(from,1);o.splice(to,0,x);onChange({...plan,order:o})};
  const setF=(i,f)=>{const fr=[...plan.freq];fr[i]=f;onChange({...plan,freq:fr})};
  // drag with the mouse or a finger: the row follows the pointer and drops at the row under it
  const onDown=(e,rank)=>{e.preventDefault();const rows=[...listRef.current.querySelectorAll(".sp-row")];const h=rows[0].getBoundingClientRect().height+8;
    const y0=e.clientY;setDrag({rank,dy:0});
    const mvH=ev=>setDrag({rank,dy:ev.clientY-y0});
    const up=ev=>{window.removeEventListener("pointermove",mvH);window.removeEventListener("pointerup",up);
      const to=Math.max(0,Math.min(plan.order.length-1,rank+Math.round((ev.clientY-y0)/h)));setDrag(null);move(rank,to)};
    window.addEventListener("pointermove",mvH);window.addEventListener("pointerup",up)};
  return <div style={OVL} onClick={onClose}><div className="panel panel--main modal fade-in" style={{maxWidth:520}} onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Skill Settings</span><button className="btn btn--icon" data-close onClick={onClose} aria-label="Close">✕</button></div>
    <div className="fs-xs c-2 mb-3">Auto uses the first ready skill, top to bottom, whose rule is met. Skills set to "AI decides" are chosen by the AI when no rule fires. Drag ☰ to reorder.</div>
    <div ref={listRef} className="sp-list">
      {plan.order.map((i,rank)=>{const m=mv[i];if(!m)return null;const dragging=drag&&drag.rank===rank;
        return <div key={i} className={`sp-row inset${dragging?" dragging":""}`} style={dragging?{transform:`translateY(${drag.dy}px)`}:null}>
          <span className="sp-grip" onPointerDown={e=>onDown(e,rank)} title="Drag">☰</span>
          <span className="sp-n">{rank+1}</span>
          <span className="medal" style={{width:32,height:32,fontSize:"1.125rem"}}>{m.icon}</span>
          <div className="sp-name"><b>{m.name}</b>{m.cd>0&&<span>{`CD ${m.cd}`}</span>}</div>
          <select className="sel" value={plan.freq[i]} onChange={e=>setF(i,e.target.value)} aria-label="Frequency">
            {SKILL_FREQ.filter(f=>!(i===0&&f.k==="never")).map(f=><option key={f.k} value={f.k}>{f.l}</option>)}</select>
          <span className="sp-arrows"><button className="btn btn--icon btn--sm" disabled={rank===0} onClick={()=>move(rank,rank-1)} aria-label="Up">▲</button>
            <button className="btn btn--icon btn--sm" disabled={rank===plan.order.length-1} onClick={()=>move(rank,rank+1)} aria-label="Down">▼</button></span>
        </div>})}
    </div>
    <div className="sp-prev inset">
      <span className="fs-xs c-2">Next 5 turns</span>
      {previewPlan(art,ctx).map((x,k)=><span key={k} className="sp-prev-i" title={x.how==="ai"?"AI decides":""}>
        <span className="medal" style={{width:28,height:28,fontSize:"var(--fs-md)"}}>{mv[x.i]?.icon}</span><span className="fs-xs c-1">{`S${x.i+1}`}</span></span>)}
    </div>
    <div className="row gap-2 mt-4">
      <button className="btn btn--primary f1" onClick={()=>onChange(aiSkillPlan(art))} title="Support skills wait for low HP; attacks fire whenever ready, longest cooldown first">Let the AI arrange</button>
      <button className="btn f1" onClick={()=>onChange(null)} title="Order S1 → S2 → S3, every rule back to AI decides">Reset to default order</button>
    </div>
  </div></div>;
}

