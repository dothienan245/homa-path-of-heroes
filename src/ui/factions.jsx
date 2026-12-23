// ---- Factions (Warframe Syndicates-style). v1.0.7c: whiteboard layout — compact cards; detail in two columns that fit one screen
const FAC_RANK_LV=[10,20,40,70,100];
// v1.1.4: a faction only gives. The opposing faction no longer costs stats; what is left between two factions is the element: who hits whom harder.
// The screen says each thing once: relations on the cards, ranks and gains in one list of ten steps
const elemPct=m=>`${m>1?"+":"−"}${Math.round(Math.abs(m-1)*100)}%`;   // the texts read the engine's own numbers
const facStanding=(p,id)=>id===p.elemId?p.masteryLv||0:Math.max(0,(p.factionLevels||{})[id]||0);
// how your hits land on the other element, once you are of this one
function ElemHits({elem}){const me=ELEM_MAP[elem];
  return <div className="fd-rel" aria-label="Element"><span className="rv-up"><span>{`Counters ${ELEM_MAP[me.counters].name}`}</span><b data-notr>{elemPct(ELEM_UP)}</b></span><span className="rv-dn"><span>{`Weak to ${ELEM_MAP[me.weakTo].name}`}</span><b data-notr>{elemPct(ELEM_DOWN)}</b></span></div>}
function FactionView({player,onChangeFaction}){
  const own=player.elemId,me=ELEM_MAP[own];
  const[sel,setSel]=useState(own);useEffect(()=>setSel(own),[own]);
  const e=ELEM_MAP[sel],isOwn=sel===own,lv=facStanding(player,sel),exp=player.masteryExp||0,need=lv<MAX_MASTERY?MASTERY_EXP_FOR(lv):0;
  const next=(e.masteryBonus||[]).find(m=>m.lv>lv)?.lv,stones=player.resetPills||0;
  return <div className="fac-screen">
    <div className="fac-cards">{ELEMENTS.map(x=>{const l=facStanding(player,x.id),up=me?.counters===x.id,dn=me?.weakTo===x.id;
      return <button key={x.id} className={`btn fac-card el--${x.id}${x.id===sel?" is-sel":""}${x.id===own?" own":""}`} onClick={()=>setSel(x.id)} aria-pressed={x.id===sel}>
        {x.id===own&&<span className="fc-own" title="Your faction" aria-label="Your faction">✓</span>}
        <span className="fc-emb">{x.icon}</span>
        <span className="fc-n">{x.name}</span>
        <span className={`fc-r${up?" up":dn?" dn":""}`}>{x.id===own?"Your faction":up?`Your hits ${elemPct(ELEM_UP)}`:dn?`Your hits ${elemPct(ELEM_DOWN)}`:""}</span>
        <span className="fc-v">{l>0?`Lv.${l}`:""}</span>
      </button>})}</div>
    <div className={`panel panel--main fac-detail el--${sel}`}>
      <section className="fd-side">
        <div className="fd-id"><span key={sel} className="fd-emb">{e.icon}</span>
          <div className="fd-t"><div className="fd-name">{FACTION_INFO[sel]?.name||`${e.name} Faction`}</div><div className="fs-xs c-2">{FACTION_INFO[sel]?.role}</div></div><HelpBtn k="b:prof"/></div>
        {(isOwn||lv>0)&&<div className="fd-lv"><b>{`Proficiency Lv.${lv}`}</b><span>{getElemTitle(sel,lv)}</span></div>}
        {isOwn&&<React.Fragment><div className="fd-bar" role="progressbar" aria-valuenow={exp} aria-valuemax={need||1}><div style={{width:`${need?Math.min(100,exp/need*100):100}%`}}/></div>
          <div className="fs-xs c-2 fd-x">{need?`${exp} / ${need}`:"MAX"}</div></React.Fragment>}
        <ElemHits elem={sel}/>
        <p className="fs-sm c-1 fd-line">{FACTION_INFO[sel]?.line}</p>
        {!isOwn&&<div className="fd-join">{onChangeFaction?<button className="btn btn--primary" disabled={!stones} onClick={()=>onChangeFaction(sel)}>{`Join · 1 Attunement Stone (have ${stones})`}</button>
            :<span className="fs-xs c-2">Change faction from the main menu.</span>}
          <span className="fs-xs c-2">Each faction keeps the level you reached in it.</span></div>}
      </section>
      <section className="fd-main">
        <div className="fd-ms">{(e.masteryBonus||[]).map(mb=>{const got=lv>=mb.lv,ri=FAC_RANK_LV.indexOf(mb.lv);
          return <div key={mb.lv} className={`fd-m${got?" got":""}${isOwn&&mb.lv===next?" next":""}`}><span className="fd-ml">{mb.lv}</span>
            <span className="fd-mt">{ri>=0&&<b>{ELEM_TITLES[sel][ri]}</b>}<span>{mb.desc}</span></span><span className="fd-st" aria-label={got?"Unlocked":"Locked"}>{got?"✓":""}</span></div>})}</div>
      </section>
    </div>
  </div>;
}
