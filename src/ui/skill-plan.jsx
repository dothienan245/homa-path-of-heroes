// ===== v1.0.5: Skill Settings. v1.1.6: one AI everywhere =====
// "AI decides" is the only AI (autoChoose): the button gives it every skill, and the preview asks it as well. Only skills with a rule of their own have an order.
const orderedPlan=plan=>{const ruled=f=>f!=="ai"&&f!=="never";return{rules:plan.order.filter(i=>ruled(plan.freq[i])),rest:plan.order.filter(i=>!ruled(plan.freq[i])).sort((a,b)=>a-b)}};
// the next 5 turns as Auto would play them now: cooldowns run down and the damage dealt so far is taken off; what the enemies do is not foreseen
function previewPlan(art,run){
  const out=[],n=(art?.moves||[]).filter(Boolean).length;if(!n)return out;
  let s={...run,martial:{...art,moves:art.moves.map(m=>m&&{...m})}};if(!(s.enemies||[]).some(e=>e.hp>0))s=previewFoe(s);
  for(let t=0;t<5;t++){const c=autoChoose(s),m=s.martial.moves[c.mi];out.push({i:c.mi,how:skillPlanOf(s.martial,n).freq[c.mi]==="ai"?"ai":"rule"});
    const cs=combatStats(s.equips,s.buffs,s.mastery),hit=e=>m.power>0?previewDmg(s.equips,s.stage,m,s.martial,e.elemId,s.elem?.id||s.elemId,s.maxHp/hpK(s),s.cl||1,s.buffs,s.mastery,{tgt:e,cs,hpPct:s.hp/s.maxHp})*(m.aoe?.7:1):0;
    const enemies=s.enemies.map((e,i)=>e.hp>0&&(m.aoe||i===c.targetIdx)?{...e,hp:Math.max(1,e.hp-hit(e))}:e);
    s={...s,enemies,targetIdx:c.targetIdx,martial:{...s.martial,moves:s.martial.moves.map((x,i)=>x&&{...x,currentCd:i===c.mi?x.cd||0:Math.max(0,(x.currentCd||0)-1)})}}}
  return out;
}
// outside a battle the preview needs somebody to fight: the boss of the stage the hero stands before
function previewFoe(s){const live=(s.mode==="endless"||s.mode==="normal")&&s.stage>0,endless=live?s.mode==="endless":!!s.storyCleared,mode=endless?"endless":"normal",stage=live?s.stage:endless?endlessFrom(s):storyFrom(s),tw=stageWaves(mode,stage);
  const mastery=s.mastery||getMasteryBonuses(s.elemId,s.masteryLv||0),maxHp=calcMaxHp(s.equips,stage,s.cl||1,s.buffs,mastery);return{...s,mode,stage,wave:tw,tw,mastery,maxHp,hp:maxHp,targetIdx:0,enemies:[{...makeEnemy(stage,tw,true,0,mode),id:"preview"}]}}
function SkillPlanModal(p){return <div className="ovl" onClick={p.onClose}><div className="panel panel--main modal fade-in mw-520" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">Skill Settings</span><button className="btn btn--icon" data-close onClick={p.onClose} aria-label="Close">✕</button></div><SkillPlan {...p}/></div></div>}
function SkillPlan({art,onChange,run}){
  const mv=(art.moves||[]).filter(Boolean),raw=skillPlanOf(art,mv.length),{rules,rest}=orderedPlan(raw),plan={order:[...rules,...rest],freq:raw.freq};
  const prev=useMemo(()=>previewPlan(art,run),[art,run.enemies,run.hp,run.equips,run.stage]);
  const[drag,setDrag]=useState(null);const listRef=useRef(null);
  const move=(from,to)=>{if(to<0||to>=rules.length||from>=rules.length||from===to)return;const o=[...plan.order];const[x]=o.splice(from,1);o.splice(to,0,x);onChange({...plan,order:o})};
  const setF=(i,f)=>{const fr=[...plan.freq];fr[i]=f;onChange({...plan,freq:fr})};
  // drag with the mouse or a finger: the row follows the pointer and drops at the row under it
  const onDown=(e,rank)=>{e.preventDefault();const rows=[...listRef.current.querySelectorAll(".sp-row")];const h=rows[0].getBoundingClientRect().height+8;
    const y0=e.clientY;setDrag({rank,dy:0});
    const mvH=ev=>setDrag({rank,dy:ev.clientY-y0});
    const up=ev=>{window.removeEventListener("pointermove",mvH);window.removeEventListener("pointerup",up);
      const to=Math.max(0,Math.min(rules.length-1,rank+Math.round((ev.clientY-y0)/h)));setDrag(null);move(rank,to)};
    window.addEventListener("pointermove",mvH);window.addEventListener("pointerup",up)};
  return <div className="sp-body">
    <div ref={listRef} className="sp-list">
      {plan.order.map((i,rank)=>{const m=mv[i];if(!m)return null;const dragging=drag&&drag.rank===rank,ruled=rank<rules.length;
        return <div key={i} className={`sp-row inset${dragging?" dragging":""}`} style={dragging?{transform:`translateY(${drag.dy}px)`}:null}>
          {ruled&&rules.length>1?<span className="sp-grip" onPointerDown={e=>onDown(e,rank)} title="Drag">☰</span>:null}
          <span className="sp-n">{ruled?rank+1:""}</span>
          <span className="medal medal--32">{m.icon}</span>
          <div className="sp-name"><b>{m.name}</b>{m.cd>0&&<span>{`CD ${m.cd}`}</span>}</div>
          <select className="sel" value={plan.freq[i]} onChange={e=>setF(i,e.target.value)} aria-label="Frequency">
            {SKILL_FREQ.filter(f=>!(i===0&&f.k==="never")).map(f=><option key={f.k} value={f.k}>{f.l}</option>)}</select>
          <span className={`sp-arrows${ruled&&rules.length>1?"":" off"}`}><button className="btn btn--icon btn--sm" disabled={!ruled||rank===0} onClick={()=>move(rank,rank-1)} aria-label="Up">▲</button>
            <button className="btn btn--icon btn--sm" disabled={!ruled||rank===rules.length-1} onClick={()=>move(rank,rank+1)} aria-label="Down">▼</button></span>
        </div>})}
    </div>
    <div className="sp-prev inset">
      <span className="fs-xs c-2">Next 5 turns</span>
      {prev.map((x,k)=><span key={k} className="sp-prev-i" title={x.how==="ai"?"AI decides":""}>
        <span className="medal medal--28">{mv[x.i]?.icon}</span><span className="fs-xs c-1">{`S${x.i+1}`}</span></span>)}
    </div>
    <div className="row gap-2 mt-4">
      <button className="btn btn--primary f1" disabled={plan.freq.every(f=>f==="ai")} onClick={()=>onChange(null)} title="Every skill back to AI decides">Let the AI decide everything</button>
    </div>
  </div>;
}

