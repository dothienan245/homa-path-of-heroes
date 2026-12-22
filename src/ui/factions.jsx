// ---- Factions (Warframe Syndicates-style). v1.0.7c: whiteboard layout — compact cards; detail in two columns that fit one screen
const FAC_RANK_LV=[10,20,40,70,100];
function FactionView({player,onChangeFaction}){
  const own=player.elemId;const foe=ELEM_COUNTER_MAP[own];const fl=player.factionLevels||{};
  const[sel,setSel]=useState(own);useEffect(()=>setSel(own),[own]);
  const e=ELEM_MAP[sel];const mlv=player.masteryLv||0;const mexp=player.masteryExp||0;const need=mlv<MAX_MASTERY?MASTERY_EXP_FOR(mlv):0;
  const lvOf=id=>id===own?mlv:(fl[id]||0);
  const nextRank=FAC_RANK_LV.find(r=>r>mlv);
  const hatred=FACTION_HATRED[foe]||FACTION_HATRED_FALLBACK;
  const isOwn=sel===own;
  return <div className="fac-screen">
    <div className="fac-cards">{ELEMENTS.map(x=>{const lv=lvOf(x.id);
      return <button key={x.id} className={`btn fac-card el--${x.id}${x.id===sel?" is-sel":""}${x.id===own?" own":""}${x.id===foe?" foe":""}`} onClick={()=>setSel(x.id)} aria-pressed={x.id===sel}>
        {x.id===own&&<span className="fc-own" title="Your faction" aria-label="Your faction">✓</span>}
        <span className="fc-emb">{x.icon}</span>
        <span className="fc-n">{x.name}</span>
        <span className="fc-r">{x.id===own?(getElemTitle(x.id,lv)||"Your faction"):x.id===foe?"Rivalry":"Neutral"}</span>
        <span className="fc-v">{lv>0?`+${lv}`:`${lv}`}</span>
      </button>})}</div>
    <div className={`panel panel--main fac-detail el--${sel}`}>
      <section className="fd-side">
        <span key={sel} className="fd-emb">{e.icon}</span>
        <div className="fd-name">{FACTION_INFO[sel]?.name||`${e.name} Faction`}</div>
        <div className="fs-xs c-2 ta-c">{`${e.name} · ${FACTION_INFO[sel]?.role||""}`}</div>
        <div className="fs-sm c-1 ta-c fd-line">{FACTION_INFO[sel]?.line}</div>
        <div className="fd-rank">{isOwn?(getElemTitle(sel,mlv)||"No rank yet"):sel===foe?"Rivalry — your proficiency lowers some of your stats":"Not joined"}</div>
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
        <div className="panel-t">Ranks</div>
        <div className="fd-ranks">{FAC_RANK_LV.map((r,i)=><div key={r} className={`fd-rk${isOwn&&mlv>=r?" got":""}`}><span className="fs-xs">{`Lv.${r}`}</span><b>{ELEM_TITLES[sel][i]}</b></div>)}</div>
        <div className="panel-t mt-3">Milestones</div>
        <div className="fd-ms">{(e.masteryBonus||[]).map(mb=>{const got=isOwn&&mlv>=mb.lv;return <div key={mb.lv} className={`fd-m${got?" got":""}`}>
          <span className="fd-ml">{`Lv.${mb.lv}`}</span><span className="f1">{mb.desc}</span><span className="fd-st" aria-label={got?"Unlocked":"Locked"}>{got?"✓":"🔒"}</span></div>})}</div>
        {isOwn&&<div className="fd-hat mt-3"><Section title={`Rivalry toward ${ELEM_MAP[foe]?.name}`} open={false}>
          <div className="fs-xs c-2 mb-1">Your proficiency also lowers some of your stats, up to Lv.50.</div>
          <div className="fd-ms">{Object.entries(hatred).map(([lv,d])=>{const on=mlv>=+lv;return <div key={lv} className={`fd-m bad${on?" got":""}`}>
            <span className="fd-ml">{`Lv.${lv}`}</span><span className="f1">{d}</span><span className="fd-st">{on?"●":"○"}</span></div>})}</div>
        </Section></div>}
      </section>
    </div>
  </div>;
}

