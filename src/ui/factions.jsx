// ---- Factions (Warframe Syndicates-style). v1.0.7c: whiteboard layout — compact cards; detail in two columns that fit one screen
const FAC_RANK_LV=[10,20,40,70,100];
// v1.1.4: a faction only gives. The opposing faction no longer costs stats; what is left between two factions is the element: who hits whom harder.
// The screen says each thing once: relations in the ring, ranks and gains on one stem of ten steps
const elemPct=m=>`${m>1?"+":"−"}${Math.round(Math.abs(m-1)*100)}%`;   // the texts read the engine's own numbers
const facStanding=(p,id)=>id===p.elemId?p.masteryLv||0:Math.max(0,(p.factionLevels||{})[id]||0);
// how your hits land on the other element, once you are of this one
function ElemHits({elem}){const me=ELEM_MAP[elem];
  return <div className="fd-rel" aria-label="Element"><span className="rv-up"><span>{`Counters ${ELEM_MAP[me.counters].name}`}</span><b data-notr>{elemPct(ELEM_UP)}</b></span><span className="rv-dn"><span>{`Weak to ${ELEM_MAP[me.weakTo].name}`}</span><b data-notr>{elemPct(ELEM_DOWN)}</b></span></div>}
const facName=id=>FACTION_INFO[id]?.name||`${ELEM_MAP[id].name} Faction`;
function FactionView({player,onChangeFaction,onNews}){
  const own=player.elemId;
  const[sel,setSel]=useState(own);useEffect(()=>{setSel(own);setAsk(false)},[own]);const[ask,setAsk]=useState(false);
  const e=ELEM_MAP[sel],isOwn=sel===own,lv=facStanding(player,sel),exp=player.masteryExp||0,need=lv<MAX_MASTERY?MASTERY_EXP_FOR(lv):0,need0=(player.masteryLv||0)<MAX_MASTERY?1:0;
  const next=(e.masteryBonus||[]).find(m=>m.lv>lv)?.lv,stones=player.resetPills||0;
  return <div className="fac-screen">
    <div className="fac-l"><FacRing own={own} sel={sel} onSel={setSel} player={player}/>{onNews&&<button className="btn btn--sm fac-news" onClick={onNews} aria-label="Five new factions in season 2"><span className="ph-x">Five new factions in season 2</span><span className="ph-o" aria-hidden="true">Season 2</span></button>}</div>
    <div className={`panel fac-detail el--${sel}`}>
      <div className="fd-id"><div className="fd-t"><div className="fd-name">{facName(sel)}</div><div className="fs-sm c-2">{FACTION_INFO[sel]?.role}</div></div>
        <div className="fd-lv">{(isOwn||lv>0)&&<React.Fragment><b><Ph l={`Proficiency Lv.${lv}`} s={`Lv.${lv}`}/></b><span>{getElemTitle(sel,lv)}</span></React.Fragment>}</div><HelpBtn k="b:prof"/></div>
      {isOwn?<div className="fd-xp"><div className="fd-bar" role="progressbar" aria-valuenow={exp} aria-valuemax={need||1}><div style={{width:`${need?Math.min(100,exp/need*100):100}%`}}/></div><span className="fs-xs c-2" data-notr>{need?`${exp} / ${need}`:"MAX"}</span></div>
        :<div className="fd-join">{onChangeFaction?<button className="btn btn--primary" disabled={!stones} onClick={()=>setAsk(true)}><Ph l={`Join · 1 Attunement Stone (have ${stones})`} s={`Join · 1 stone (have ${stones})`}/></button>
            :<span className="fs-sm c-2">Change faction from the main menu.</span>}
          {onChangeFaction&&!stones?<span className="fs-sm c-2 fd-get"><Ph l="The Shop sells the stone, and bosses drop it." s="Sold in the Shop"/></span>:<span className="fs-xs c-2">Each faction keeps the level you reached in it.</span>}</div>}
      <FacSpine sel={sel} lv={lv} next={isOwn?next:null}/>
    </div>
    {/* v1.1.7f: the stone is dear and the points toward the next level do not come back, so it asks first */}
    {ask&&!isOwn&&<ConfirmModal title="Change faction?" danger={false} confirmLabel="Change" onCancel={()=>setAsk(false)} onConfirm={()=>onChangeFaction(sel)}>
      <p className="mb-2"><span>{facName(own)}</span> <span data-notr>→</span> <b>{facName(sel)}</b></p><p>{`Takes 1 Attunement Stone. You keep level ${player.masteryLv||0} in your old faction.`}{" "}{exp>0&&need0>0?<b>{`The ${exp} points toward the next level are lost.`}</b>:null}</p></ConfirmModal>}
  </div>;
}
// v1.1.5: the five factions stand in the ring of the elements; an arrow points at the one it counters. The two arrows of the chosen faction carry the numbers.
const FR_ORDER=["fire","earth","metal","water","wood"];
function FacRing({own,sel,onSel,player}){const[ref,b]=useBox();
  const P=useMemo(()=>{if(!b)return null;const cx=b.w/2,cy=b.h*.545,r=Math.min(b.w*.36,b.h*.39),z=Math.max(46,Math.min(104,b.h*.155,b.w*.19)),at={};FR_ORDER.forEach((e,i)=>{const a=-Math.PI/2+i*2*Math.PI/5;at[e]=[cx+r*1.08*Math.cos(a),cy+r*Math.sin(a)]});return{at,z,f:z/104}},[b&&b.w,b&&b.h]);
  const lines=useMemo(()=>P&&ELEMENTS.map((e,i)=>{const a=P.at[e.id],c=P.at[e.counters],l=Math.hypot(c[0]-a[0],c[1]-a[1]),ux=(c[0]-a[0])/l,uy=(c[1]-a[1])/l,c1=P.z/2+10*P.f,c2=P.z/2+22*P.f,up=e.id===sel,dn=e.counters===sel,k=up||dn,Q=[];
    for(let t=0;t<=52;t++){const u=c1+(l-c1-c2)*t/52,q=Math.sin(Math.PI*t/52)*11*P.f;Q.push([a[0]+ux*u-uy*q,a[1]+uy*u+ux*q])}
    const T=Q[52],s=(k?17:11)*P.f,M=Q[up?20:26];return{id:e.id,cls:up?"up":dn?"dn":"",m:k?M:null,t:up?`Counters ${ELEM_MAP[e.counters].name}`:`Weak to ${e.name}`,d:inkBrush(Q,(k?13:6)*P.f,(k?6:3)*P.f,i+2,.4,9),h:`M${T[0]+ux*s*1.1} ${T[1]+uy*s*1.1}L${T[0]-uy*s*.72} ${T[1]+ux*s*.72}L${T[0]+uy*s*.72} ${T[1]-ux*s*.72}Z`}}),[P,sel]);
  return <div className="panel fac-ring" ref={ref} style={P?{"--z":`${P.z}px`}:undefined}>
    {lines&&<Ink>{lines.map(x=><g key={x.id} className={`fr-l ${x.cls}`}><path d={x.d}/><path d={x.h}/></g>)}</Ink>}
    {lines&&lines.map(x=>x.m&&<span key={x.id} className={`fr-n ${x.cls}`} title={trText(x.t)} style={{left:x.m[0],top:x.m[1]}}>{elemPct(x.cls==="up"?ELEM_UP:ELEM_DOWN)}</span>)}
    {P&&ELEMENTS.map(x=>{const l=facStanding(player,x.id),[left,top]=P.at[x.id];return <button key={x.id} className={`fac-card el--${x.id}${x.id===sel?" is-sel":""}${x.id===own?" own":""}${x.id===FR_ORDER[0]?" top":""}`} style={{left,top}} onClick={()=>onSel(x.id)} aria-pressed={x.id===sel}>
      <span className="fc-emb">{x.icon}{x.id===own&&<span className="fc-own" title="Your faction" aria-label="Your faction">✓</span>}</span><span className="fc-n"><b>{x.name}</b>{l>0&&<span className="fc-v">{`Lv.${l}`}</span>}</span></button>})}</div>}
// the ten steps of a faction on one inked stem, coloured as far as the proficiency goes
function FacSpine({sel,lv,next}){const e=ELEM_MAP[sel],[ref,b]=useBox();
  const d=useMemo(()=>{if(!b)return null;const X=b.h>380?26:15,f=b.h>380?1:.5,y=l=>b.h*(l/10-.5)/10,pt=(p,q)=>{const P=[];for(let k=0;k<=60;k++){const v=p+(q-p)*k/60;P.push([X+Math.sin(v/9)*2*f,v])}return P},at=Math.min(100,lv);
    return{rest:inkBrush(pt(y(Math.max(6,at)),y(100)),4*f,3*f,7,.4,8),done:at>=6?inkBrush(pt(y(6),y(at)),13*f,8*f,5,.4,8):null}},[b&&b.w,b&&b.h,lv]);
  return <div className="fd-ms" ref={ref}>{d&&<Ink><path className="ink-1" d={d.rest}/>{d.done&&<path className="ink-c" d={d.done}/>}</Ink>}
    {(e.masteryBonus||[]).map(mb=>{const got=lv>=mb.lv,ri=FAC_RANK_LV.indexOf(mb.lv);return <div key={mb.lv} className={`fd-m${got?" got":""}${mb.lv===next?" next":""}${ri<0?" sm":""}`}><span className="fd-ml">{mb.lv}</span><span className="fd-mt">{mb.desc}</span>{ri>=0&&mb.lv===(next||0)&&<b>{ELEM_TITLES[sel][ri]}</b>}</div>})}</div>}
