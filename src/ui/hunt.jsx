// ---- Hunt preparation (D8 choose set, D10 boss mechanics + trial seals)
function HuntPrepModal({groupId,player,onStart,onClose,onGear}){
  const g=HUNT_GROUPS.find(x=>x.id===groupId);const m=MODES[groupId];
  const[diff,setDiff]=useState(()=>Math.max(0,Math.min(3,(player.huntClears?.[groupId]??-1)+1)));
  const[set,setSet]=useState(g.sets[0]);const[boss,setBoss]=useState(0);const[seals,setSeals]=useState([]);
  const togSeal=id=>setSeals(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
  const b=g.bosses[boss];const w=HUNT_RARITY[diff];const tot=w.reduce((a,x)=>a+x,0);
  const ess=HUNT_ESSENCE[diff]+seals.length;const cnt=diff>=2?"2–3":"1–2";
  return <div style={OVL} onClick={onClose}><div className="panel panel--main modal fade-in hunt-prep" style={{maxWidth:860}} onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">{`${m.name} · Preparation`}</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="hp-grid">
      <section>
        <div className="panel-t">1 · Set to hunt</div>
        <div className="hp-sets">{g.sets.map(sid=>{const st=SET_MAP[sid];return <button key={sid} className={`btn hp-set${set===sid?" is-sel":""}`} onClick={()=>setSet(sid)}>
          <span className="fs-lg">{st.icon}</span><span className="ta-l"><b>{st.name}</b><span className="fs-xs c-2 hp-sd">{`2: ${st.b2?.desc||"—"}`}</span><span className="fs-xs c-2 hp-sd">{`4: ${st.b4?.desc||"—"}`}</span></span></button>})}</div>
        <div className="panel-t mt-3">2 · Difficulty</div>
        <div className="seg wrap">{HUNT_DIFF.map((d,i)=><button key={d.id} className={`btn${diff===i?" is-sel":""}`} onClick={()=>setDiff(i)}>{d.name}</button>)}</div>
        <div className="fs-xs c-2 mt-1">{`Enemies ${HUNT_DIFF[diff].desc}`}</div>
        <div className="hp-rar mt-2">{RARITIES.map((r,i)=>w[i]>0&&<span key={r} className={`hp-r r--${r}`}><span>{R_NAME[r]}</span><b>{`${Math.round(w[i]/tot*100)}%`}</b></span>)}</div>
        {diff<2&&<div className="fs-xs c-2 mt-1">Legendary and Mythic drop only from Hard.</div>}
      </section>
      <section>
        <div className="panel-t">3 · Boss</div>
        <div className="seg wrap mb-2">{g.bosses.map((x,i)=><button key={x.id} className={`btn${boss===i?" is-sel":""}`} onClick={()=>setBoss(i)}>{x.name}</button>)}</div>
        <div className="inset hp-boss">{(b.specials||[]).map(sp=>{const d=BOSS_SPECIALS[sp];return <div key={sp} className="hp-sp">
          <EffectChip fx={{id:d.fx,turns:0,desc:d.desc}}/><div><b>{d.name}</b><div className="fs-xs c-2">{d.desc}</div><div className="fs-xs"><span className="c-g">Prepare: </span>{d.prep}</div></div></div>})}</div>
        <div className="panel-t mt-3">4 · Trial seals (optional)</div>
        <div className="hp-seals">{HUNT_SEALS.map(sl=><button key={sl.id} className={`btn hp-seal${seals.includes(sl.id)?" is-sel":""}`} onClick={()=>togSeal(sl.id)} aria-pressed={seals.includes(sl.id)}>
          <span className="fs-md">{sl.icon}</span><span className="ta-l"><b>{sl.name}</b><span className="fs-xs c-2 hp-sd">{sl.desc}</span></span></button>)}</div>
        <div className="fs-xs c-2 mt-1">Each seal: +1 Trophies and +4% to raise each drop one rarity.</div>
      </section>
    </div>
    <div className="hp-foot">
      <div className="hp-rew"><RecPw pw={powerOf(player)} rec={recPower("endless",HUNT_DIFF[diff].eqStage)}/><span>Reward on victory:</span> <b>{`${cnt} items`}</b> · <b>{`${SET_MAP[set].name} set`}</b> · <b className="c-g">{`+${ess} Trophies`}</b></div>
      <div className="row gap-2">
        <button className="btn" onClick={onGear}>Check gear</button>
        <button className="btn btn--primary btn-lg" data-vt="mode" onClick={e=>onStart({diff,set,boss,seals},e)}>Start Hunt</button>
      </div>
    </div>
  </div></div>;
}

