// ---- Factions (Warframe Syndicates-style). v1.0.7c: whiteboard layout — compact cards; detail in two columns that fit one screen
const FAC_RANK_LV=[10,20,40,70,100];
// v1.1.3h: a hero's standing with a faction. The opposing faction is always the one the own faction counters, as far below zero as the own proficiency is
// above it (to 50). The saved numbers kept the old opponent below zero after a change of faction and showed 0 for the new one, while the losses already applied.
function facStanding(p,id){const lv=p.masteryLv||0;return id===p.elemId?lv:id===ELEM_COUNTER_MAP[p.elemId]?-Math.min(50,lv):Math.max(0,(p.factionLevels||{})[id]||0)}
const RIVAL_L={atkPct:"ATK",hpPct:"HP",defPct:"DEF",spd:"SPD",critR:"CRT",critD:"CDM",eff:"EFF",effRes:"RES",pierce:"Pierce",lifesteal:"Lifesteal",dmgReduce:"Damage reduction",counterChance:"Counter",hpRegen:"HP Regen",healPow:"Healing",
  dotDmg:"Damage over time",dmgPct:"All damage",defAtk:"DEF→ATK",burnTaken:"Burn damage taken",debuffDur:"Debuff duration"};
const rivalV=(k,v)=>v?`${v>0?"+":"−"}${Math.abs(v)}${k==="spd"?"":k==="debuffDur"?" turn":"%"}`:"–";
// what the opposing faction costs: the sum now and at most, stat by stat (the steps add up). elem = whose losses, lv = the proficiency they are counted at
function RivalBox({elem,lv,mode}){
  const foe=ELEM_COUNTER_MAP[elem],me=ELEM_MAP[elem],him=ELEM_MAP[foe],cap=Math.min(50,lv);const now=getHatredPenalties(elem,lv),max=getHatredPenalties(elem,50);
  const next=[10,20,30,40,50].find(m=>m>lv),steps=FACTION_HATRED[foe]||FACTION_HATRED_FALLBACK;
  return <section className={`rival el--${foe}`} aria-label="Opposing faction">
    <div className="rv-h"><span className="rv-e" data-notr aria-hidden="true">{him.icon}</span><div className="mw0"><div className="panel-t">{mode==="join"?"Opposing faction if you join":"Opposing faction"}</div><b>{FACTION_INFO[foe].name}</b></div></div>
    <div className="rv-c"><div className="rv-l">
    <p className="fs-sm rv-t">{`${me.name} counters ${him.name}, so the two factions stand against each other. As your proficiency with ${me.name} grows, some of your own stats go down, until Lv.50.`}</p>
    <div className="fs-xs c-2 rv-n">{next?<span>{`Next step at Lv.${next}: `}<span>{steps[next]}</span></span>:<span>All five steps are reached; it will not get worse.</span>}</div>
    <div className="fs-xs c-2">The losses count in every battle, not only against that faction. A stat that is already 0 cannot go lower.</div>
    <div className="rv-hit"><b className="fs-sm">Your hits</b><span className="rv-up"><span>{`on ${him.name}`}</span> <b data-notr>+28%</b></span><span className="rv-dn"><span>{`on ${ELEM_MAP[me.weakTo].name}`}</span> <b data-notr>−20%</b><span>, CRT −20%</span></span>
      <span className="fs-xs c-2">Monsters hit you equally hard, whatever their faction.</span></div>
    </div><table className="rv-tb"><thead><tr><th>Stat</th><th>{`Now · Lv.${cap}`}</th><th>Most · Lv.50</th></tr></thead>
      <tbody>{Object.keys(max).map(k=><tr key={k} className={now[k]?"on":""}><td>{RIVAL_L[k]||k}</td><td data-notr={k==="debuffDur"?undefined:true}>{rivalV(k,now[k])}</td><td data-notr={k==="debuffDur"?undefined:true}>{rivalV(k,max[k])}</td></tr>)}</tbody></table></div>
  </section>}
function FactionView({player,onChangeFaction}){
  const own=player.elemId;const foe=ELEM_COUNTER_MAP[own];
  const[sel,setSel]=useState(own);useEffect(()=>setSel(own),[own]);
  const e=ELEM_MAP[sel];const mlv=player.masteryLv||0;const mexp=player.masteryExp||0;const need=mlv<MAX_MASTERY?MASTERY_EXP_FOR(mlv):0;
  const lvOf=id=>facStanding(player,id);
  const nextRank=FAC_RANK_LV.find(r=>r>mlv);
  const isOwn=sel===own;
  return <div className="fac-screen">
    <div className="fac-cards">{ELEMENTS.map(x=>{const lv=lvOf(x.id);
      return <button key={x.id} className={`btn fac-card el--${x.id}${x.id===sel?" is-sel":""}${x.id===own?" own":""}${x.id===foe?" foe":""}`} onClick={()=>setSel(x.id)} aria-pressed={x.id===sel}>
        {x.id===own&&<span className="fc-own" title="Your faction" aria-label="Your faction">✓</span>}
        <span className="fc-emb">{x.icon}</span>
        <span className="fc-n">{x.name}</span>
        <span className="fc-r">{x.id===own?(getElemTitle(x.id,lv)||"Your faction"):x.id===foe?"Opposing":"Neutral"}</span>
        <span className="fc-v">{lv>0?`+${lv}`:`${lv}`}</span>
      </button>})}</div>
    <div className={`panel panel--main fac-detail el--${sel}`}>
      <section className="fd-side">
        <span key={sel} className="fd-emb">{e.icon}</span>
        <div className="fd-name">{FACTION_INFO[sel]?.name||`${e.name} Faction`}</div>
        <div className="fs-xs c-2 ta-c">{`${e.name} · ${FACTION_INFO[sel]?.role||""}`}</div>
        <div className="fs-sm c-1 ta-c fd-line">{FACTION_INFO[sel]?.line}</div>
        <div className="fd-rank">{isOwn?(getElemTitle(sel,mlv)||"No rank yet"):sel===foe?"Your opposing faction":"Not joined"}</div>
        <div className="fd-stand"><span className="fs-xs c-2">Standing</span><b>{lvOf(sel)>0?`+${lvOf(sel)}`:lvOf(sel)}</b></div>
        {isOwn&&<React.Fragment>
          <div className="fd-bar" role="progressbar" aria-valuenow={mexp} aria-valuemax={need||1}><div style={{width:`${need?Math.min(100,mexp/need*100):100}%`}}/></div>
          <div className="fs-xs c-2 ta-c">{mlv<MAX_MASTERY?`Proficiency Lv.${mlv} · ${mexp} / ${need} to Lv.${mlv+1}`:"Proficiency MAX"}</div>
          {nextRank&&<div className="fs-xs c-2 ta-c">{`Next rank at Lv.${nextRank}`}</div>}
        </React.Fragment>}
        <div className="fd-rel fs-sm c-2">{"Counters "}<b className="c-1">{ELEM_MAP[e.counters]?.name}</b>{" · Weak to "}<b className="c-1">{ELEM_MAP[e.weakTo]?.name}</b></div>
        <div className="fs-xs c-1 ta-c">{e.desc}</div>
        {!isOwn&&<div className="col gap-1 ai-c mt-2"><span className="fs-xs c-2">{`Attunement Stones: ${player.resetPills||0}`}</span>
          {onChangeFaction?<button className="btn btn--sm" disabled={!(player.resetPills>0)} onClick={()=>onChangeFaction(sel)}>Join this faction (1 Attunement Stone)</button>
            :<span className="fs-xs c-2">Change faction from the main menu.</span>}</div>}
      </section>
      <section className="fd-main">
        {sel===foe&&<RivalBox elem={own} lv={mlv} mode="own"/>}
        <div className="panel-t">Ranks</div>
        <div className="fd-ranks">{FAC_RANK_LV.map((r,i)=><div key={r} className={`fd-rk${isOwn&&mlv>=r?" got":""}`}><span className="fs-xs">{`Lv.${r}`}</span><b>{ELEM_TITLES[sel][i]}</b></div>)}</div>
        <div className="panel-t mt-3">Milestones</div>
        <div className="fd-ms">{(e.masteryBonus||[]).map(mb=>{const got=isOwn&&mlv>=mb.lv;return <div key={mb.lv} className={`fd-m${got?" got":""}`}>
          <span className="fd-ml">{`Lv.${mb.lv}`}</span><span className="f1">{mb.desc}</span><span className="fd-st" aria-label={got?"Unlocked":"Locked"}>{got?"✓":"🔒"}</span></div>})}</div>
        {sel!==foe&&<RivalBox elem={sel} lv={isOwn?mlv:Math.max(0,lvOf(sel))} mode={isOwn?"own":"join"}/>}
      </section>
    </div>
  </div>;
}

