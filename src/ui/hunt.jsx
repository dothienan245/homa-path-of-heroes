// ---- Hunt preparation (D8 choose set, D10 boss mechanics + trial seals)
let _huntLaps=FARM_MAX;   // repeats chosen last, for this visit
function HuntPrepModal({groupId,player,onStart,onRepeat,onClose,onGear}){
  const g=HUNT_GROUPS.find(x=>x.id===groupId);const m=MODES[groupId];
  const[diff,setDiff]=useState(()=>Math.max(0,Math.min(3,(player.huntClears?.[groupId]??-1)+1)));
  const[set,setSet]=useState(g.sets[0]);const[boss,setBoss]=useState(0);const[seals,setSeals]=useState([]);
  const[laps,setLaps]=useState(_huntLaps),open=huntOpen(player,groupId,diff);const togSeal=id=>setSeals(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
  const b=g.bosses[boss];const w=HUNT_RARITY[diff];const tot=w.reduce((a,x)=>a+x,0);
  const ess=HUNT_ESSENCE[diff]+seals.length;const cnt=diff>=2?"2–3":"1–2";
  const foot=<React.Fragment><button className="btn" onClick={onGear}>Check gear</button>
        {open?<div className="stp-x hp-lap"><span className="fs-sm c-2">Repeats</span><div className="seg" role="group" aria-label="Repeats">{FARM_LAPS.map(n=><button key={n} className={`btn${laps===n?" is-sel":""}`} aria-pressed={laps===n} onClick={()=>setLaps(_huntLaps=n)} data-notr>{n}</button>)}</div></div>:<span className="fs-sm c-2 hp-lap" title="Win this difficulty once to repeat it"><Ph l="Win this difficulty once to repeat it" s="Win once to repeat"/></span>}
        <button className={`btn${open?"":" btn--primary"}`} data-vt="mode" onClick={e=>onStart({diff,set,boss,seals},e)}>Start Hunt</button>
        {open&&<button className="btn btn--primary" onClick={e=>onRepeat({diff,set,boss,seals},laps,e)}>Repeat this Hunt</button>}</React.Fragment>;
  return <Win title={m.name} size="l" cls="hunt-prep" help="c:hunt" onClose={onClose} foot={foot} note={<span className="hp-rew"><b>{`${cnt} items`}</b><span className="ph-x"> · <b>{`${SET_MAP[set].name} set`}</b></span> · <b className="c-g">{`+${ess} Trophies`}</b></span>}>
    <div className="hp-grid">
      <section>
        <div className="panel-t">1 · Difficulty</div>
        <div className="seg wrap">{HUNT_DIFF.map((d,i)=><button key={d.id} className={`btn${diff===i?" is-sel":""}`} onClick={()=>setDiff(i)}>{d.name}</button>)}</div>
        <div className="hp-pw"><div className="mt-2"><RecPw pw={powerOf(player)} rec={recPower("endless",HUNT_DIFF[diff].eqStage)}/></div>
        <div className="hp-rar mt-2">{RARITIES.map((r,i)=>w[i]>0&&<span key={r} className={`hp-r r--${r}`}><span>{R_NAME[r]}</span><b>{`${Math.round(w[i]/tot*100)}%`}</b></span>)}</div></div>
        <div className="panel-t mt-3">2 · Set to hunt</div>
        <div className="hp-sets">{g.sets.map(sid=>{const st=SET_MAP[sid];return <button key={sid} className={`btn hp-set${set===sid?" is-sel":""}`} aria-pressed={set===sid} onClick={()=>setSet(sid)}>
          <span className="fs-lg">{st.icon}</span><b>{st.name}</b></button>})}</div>
        <div className="inset hp-steps" aria-live="polite"><SetSteps st={SET_MAP[set]}/></div>
      </section>
      <section>
        <div className="panel-t">3 · Boss</div>
        <div className="seg wrap mb-2">{g.bosses.map((x,i)=><button key={x.id} className={`btn${boss===i?" is-sel":""}`} onClick={()=>setBoss(i)}><span className="hp-bf">{foeIcon({defId:x.id})}</span><span>{x.name}</span></button>)}</div>
        <div className="inset hp-boss">{(b.specials||[]).map(sp=>{const d=BOSS_SPECIALS[sp];return <div key={sp} className="hp-sp">
          <EffectChip fx={{id:d.fx,turns:0,desc:d.desc}}/><div><b>{d.name}</b></div></div>})}</div>
        <div className="panel-t mt-3">4 · Trial seals</div>
        <div className="hp-seals">{HUNT_SEALS.map(sl=><button key={sl.id} title={sl.desc} className={`btn hp-seal${seals.includes(sl.id)?" is-sel":""}`} onClick={()=>togSeal(sl.id)} aria-pressed={seals.includes(sl.id)} ref={holdRef(()=>({title:sl.name,icon:sl.icon,text:sl.desc,codex:"c:hunt"}))}>
          <span className="fs-md">{sl.icon}</span><span className="ta-l"><b>{sl.name}</b></span></button>)}</div>
      </section>
    </div>
  </Win>;
}

