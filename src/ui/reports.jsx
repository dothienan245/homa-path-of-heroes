// Battle reports. One report = one wave (cleared, or the wave you fell in); a duel shows the same tables for both sides.
// v1.1.3: Summary · Skills · Effects, from the counts the engine keeps (engine/tally.js)
function RepTable({rows}){return <table className="sum-table"><thead><tr><th></th><th>DMG Dealt</th><th>DMG Taken</th><th>Healed</th><th>Turns</th></tr></thead>
  <tbody>{rows.map((r,i)=><tr key={i}><td><span className="rep-ic">{r.icon}</span> {r.name}</td><td>{tellNum(r.dmg)}</td><td>{tellNum(r.recv)}</td><td>{tellNum(r.heal)}</td><td>{r.turns}</td></tr>)}</tbody></table>}
// each skill: times used, damage, its share of all skill damage, healing
function SkillTable({sk}){const rows=Object.entries(sk||{}).sort((a,b)=>b[1].dmg-a[1].dmg||b[1].n-a[1].n);const tot=rows.reduce((a,[,x])=>a+x.dmg,0);
  if(!rows.length)return <div className="fs-sm c-2 rep-none">No skill was used.</div>;
  return <table className="sum-table"><thead><tr><th>Skill</th><th>Uses</th><th>Damage</th><th>Share</th><th>Healing</th></tr></thead>
    <tbody>{rows.map(([n,x])=><tr key={n}><td>{n}</td><td>{x.n}</td><td title={x.dmg>=1e7?x.dmg.toLocaleString("en-US"):undefined}>{tellNum(x.dmg)}</td><td>{tot?`${Math.round(x.dmg/tot*100)}%`:"—"}</td><td>{x.heal?tellNum(x.heal):"—"}</td></tr>)}</tbody></table>}
const FX_ROWS=[   // [label, how to read it from one side's counters]
  ["Critical hits",o=>o.hit?`${o.crit||0} / ${o.hit}`:null],["Burn damage",o=>o.burn],["Poison damage",o=>o.poison],["Shield absorbed",o=>o.shield],["Taken by the Shadow",o=>o.clone],
  ["Attacks dodged",o=>o.dodge],["Counter-attacks",o=>o.counterN?`${o.counterN} · ${o.counter||0}`:null],["Damage reflected",o=>o.reflect],["Dual Attacks",o=>o.dual],["Extra turns",o=>o.extra],
  ["Effects blocked by Fortify",o=>o.fortify],["Revived",o=>o.revive],["Regeneration",o=>o.regen],["Turns lost to Stun",o=>o.skip]];
// effects each side tried to land (landed / tried), then everything else that happened; rows with nothing on either side are left out
function FxTable({fx,them}){const p=fx?.p||{},e=fx?.e||{};
  const ids=Object.keys(EFFECTS).filter(id=>EFFECTS[id].kind!=="buff"&&[p,e].some(o=>o["land:"+id]||o["res:"+id]));
  const cell=(o,id)=>{const a=o["land:"+id]||0,b=o["res:"+id]||0;return a+b?`${a} / ${a+b}`:"—"};
  const more=FX_ROWS.map(([l,f])=>[l,f(p),f(e)]).filter(r=>r[1]||r[2]);
  if(!ids.length&&!more.length)return <div className="fs-sm c-2 rep-none">Nothing to count in this battle.</div>;
  return <table className="sum-table"><thead><tr><th>Effects landed / tried</th><th>You</th><th data-notr={them?"":undefined}>{them||"Enemies"}</th></tr></thead>
    <tbody>{ids.map(id=><tr key={id}><td><span className="rep-ic" data-notr>{EFFECTS[id].icon}</span> <span>{EFFECTS[id].name}</span></td><td>{cell(p,id)}</td><td>{cell(e,id)}</td></tr>)}
      {more.map(([l,a,b],i)=><tr key={l} className={i===0&&ids.length?"rep-cut":undefined}><td>{l}</td><td>{a||"—"}</td><td>{b||"—"}</td></tr>)}</tbody></table>}
function RepTabs({tab,setTab,tabs}){return <div className="seg rep-tabs" role="tablist">{tabs.map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} className={`btn btn--sm${tab===k?" is-sel":""}`} onClick={()=>setTab(k)}>{l}</button>)}</div>}
function WaveReport({r,elem}){const[tab,setTab]=useState("sum");
  const rows=[{icon:<HeroFace elem={elem}/>,name:"Player",dmg:r.dmg,recv:r.recv,heal:r.heal,turns:r.turns},...(r.enemies||[]).map(e=>({icon:foeIcon(e),name:e.name,dmg:e.dmg,recv:e.recv,heal:0,turns:e.turns}))];
  return <div className="rep-w"><RepTabs tab={tab} setTab={setTab} tabs={[["sum","Summary"],["skills","Skills"],["fx","Effects"]]}/>
    {tab==="sum"?<RepTable rows={rows}/>:tab==="skills"?<SkillTable sk={r.fx?.sk?.p}/>:<FxTable fx={r.fx}/>}</div>}
// the Report tab next to the battle log: newest first, the current stage summed at the top
function BattleReports({reports,elem}){
  const[open,setOpen]=useState(null);
  if(!reports.length)return <div className="fs-sm c-2 rep-none">Each wave adds a report here.</div>;
  const last=reports[reports.length-1];const same=reports.filter(r=>r.stage===last.stage&&r.mode===last.mode);
  const sum=k=>same.reduce((a,r)=>a+(r[k]||0),0);
  return <div className="reps">
    <div className="inset rep-sum"><b>{`Stage ${last.stage} · ${same.length} wave${same.length>1?"s":""}`}</b>
      <span>{`DMG dealt ${sum("dmg")} · taken ${sum("recv")} · healed ${sum("heal")} · ${sum("turns")} turns`}</span></div>
    {[...reports].reverse().map(r=><div key={r.k} className="rep">
      <button className={`sect-h rep-h${open===r.k?" open":""}`} aria-expanded={open===r.k} onClick={()=>setOpen(open===r.k?null:r.k)}>
        <span>{`Stage ${r.stage} · Wave ${r.wave}/${r.tw}`}</span>{r.lost&&<span className="c-d">Fallen</span>}<span className="rep-q">{`${tellNum(r.dmg)} / ${tellNum(r.recv)}`}</span><span className="chev"/></button>
      {open===r.k&&<div className="rep-b"><WaveReport r={r} elem={elem}/>
        {!r.lost&&<div className="fs-xs c-2 mt-1">{[`+${r.exp} EXP`,`+${r.mastery||0} Proficiency`,r.ess?`+${r.ess} Trophies`:null,...(r.loot||[]).map(l=>l.n)].filter(Boolean).join(" · ")}</div>}</div>}
    </div>)}
  </div>;
}
