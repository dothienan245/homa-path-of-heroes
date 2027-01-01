// v1.1.4 — the Martial Arts screen. Left: the store. Right: one art. v1.1.5: its three skills are three flows of khí, inked as far as their level goes; at +5,
// +10 and +15 a flow parts and runs on through the branch that was chosen. Under them the chosen skill and one milestone in words. The Auto order and Fusion are tabs of their own. On phones the store is a tab too, and nothing scrolls but the store.
const BR_LV=[5,10,15];
const artMeta=(a,power)=>[SCALE_DESC[a.scaleStat],(a.tier||1)>=2?"Fused":null].filter(Boolean);
const FL_SP=1.5,flX=l=>.03+l/15*.9;   // how far before and after a milestone the flow is parted; where a level lies on the box
function SkillFlow({art,i,sel,look,onSel}){
  const m=art.moves[i],lv=m.skillLv||0,tb=martialBranches(art)?.[i]||{},nx=BR_LV.find(l=>l>lv);const[ref,b]=useBox();
  const side=L=>(tb[L]||[]).findIndex(o=>o.n===m.br?.[L]),up=b?Math.min(b.h*(b.h<110?.21:.245),74):0,mid=b?b.h/2:0;   // the chosen branch: 0 above, 1 below, -1 none yet
  return <div className={`ma-fl${sel?" is-sel":""}`} onClick={()=>onSel(i)}>
    <button role="tab" aria-selected={sel} className={`btn ma-s${sel?" is-sel":""}`} onClick={e=>{e.stopPropagation();onSel(i)}}><span className="ma-si"><SkIc m={m}/></span>
      <span className="ma-sn"><b data-notr>{trText(m.name).replace("·","·\u200b")}</b>{m.cd>0&&<span className="fs-xs c-2">{`cooldown ${m.cd}`}</span>}</span></button>
    <div className="ma-cv" ref={ref}>{b&&<PxDraw cell={b.h<70?2:3} dep={[lv,mid,up,JSON.stringify(m.br||{})].join()} draw={pxFlow(b,lv,side,mid,up)}/>}
      {b&&BR_LV.map(L=>{const st=lv>=L?"got":nx===L?"next":"far",c=side(L);return <button key={L} className={`ma-gate ${st}${sel&&look===L?" on":""}`} style={{left:`${flX(L)*100}%`}} disabled={st==="far"} title={st==="far"?`Shown once the skill reaches +${L-5}`:undefined}
          aria-label={`+${L}`} onClick={e=>{e.stopPropagation();onSel(i,L)}}><span className="ma-gl" data-notr>{`+${L}`}</span>
        {[0,1].map(k=>{const o=(tb[L]||[])[k];return <React.Fragment key={k}><i className={`ma-nd${c===k?" on":""}`} style={{top:mid+(k?up:-up)}}/>
          {o&&st!=="far"&&<span className={`ma-nn${c===k?" on":""}${k?" dn":""}`} style={{top:mid+(k?up:-up)}}>{o.n}</span>}</React.Fragment>})}</button>})}</div>
    <b className="ma-lv" data-notr>{`+${lv}`}</b></div>}
// the chosen skill: what it does, what the next level brings, and the two branches of one milestone (the next one, or a passed one that was clicked), each with its own effect only
function SkillPage({run,art,i,look,worn,locked,onRead,use}){
  const m=art.moves[i],lv=m.skillLv||0,tb=martialBranches(art)?.[i]||{},n=bookCount(run.inventory,i+1),nx=BR_LV.find(l=>l>lv),L=look||nx||15,past=lv>=L;
  const pw=v=>String(Math.round(v*100)/100);
  // a branch already passed is described from the skill as it was when it was chosen, the others from the skill as it is
  const from=useMemo(()=>{if(past){const b=baseMoveFor({s:art.schoolId,a:art.schoolIdA},i,moveKeyOf(m,i));return b?levelMove(b,i,L,Object.fromEntries(Object.entries(m.br||{}).filter(([k])=>+k<L)),martialBranches(art)):m}
    let b={...m};for(let l=lv+1;l<=L;l++)b={...b,skillLv:l,...(b.power?{power:+(b.power*1.08).toFixed(3)}:{})};return b},[m,L,art.id]);
  return <div className="ma-pg">
    <div className="ma-in"><p className="ma-tx ph-x">{skillText(m,art)}</p>
      {m.power>0&&lv<15&&worn&&<div className="ma-dl fs-sm"><span className="c-2">Power</span> <b data-notr>{`×${pw(m.power)}`}<span className="up">{` → ×${pw(m.power*1.08)}`}</span></b></div>}
      {worn?<div className="ma-rd"><button className="btn btn--primary mv-book" disabled={!n||locked||lv>=15} onClick={()=>onRead(i+1)}>{lv>=15?"This skill is at +15":`Read a manual: +${lv} → +${lv+1}`}</button>
          <span className="fs-xs c-2">{lv>=15?"":locked?<Ph l="Manuals are read outside battles." s="After the battle"/>:!n?<Ph l={`No manuals for S${i+1}. Taking arts apart gives manuals.`} s={`No manuals for S${i+1}`}/>:nx===lv+1?<Ph l={`${n} manuals for S${i+1} · a branch comes with +${nx}`} s={`${n} manuals for S${i+1}`}/>:`${n} manuals for S${i+1}`}</span></div>:use}</div>
    <div className={`ma-row ${past?"got":"next"}`} role="group" aria-label="Upgrade branches">{(tb[L]||[]).map(o=>{const on=m.br?.[L]===o.n;return <div key={o.n} className={`ma-o${on?" on":past?" no":""}`}><b><span className="ma-l" data-notr>{`+${L}`}</span><span>{o.n}</span></b><span>{branchText(o,from)}</span>
        {on&&<span className="ma-ok">Chosen</span>}</div>})}</div></div>}
// Fusion: what may come out, with the real chances. Skill k is replaced with the chance that it is among the 1–3 new ones, then one of its list at random
const FUSE_NEW=(.55*1+.35*2+.10*3)/3,pw2=v=>String(Math.round(v*100)/100);
// v1.1.7j: the three fused skills are shown one after the other on a small field before the arts are used up. It is drawn by the same code as a battle (pxStage); a press shows one again, with its sound
function FusionTry({run,moves}){
  const ref=useRef(null),st=useRef(null),timer=useRef(0),[at,setAt]=useState(0),key=moves.map(m=>m.id).join();
  const play=(i,loud)=>{const s=st.current,m=moves[i],k=skillPic(m);clearTimeout(timer.current);if(!s||!k)return;setAt(i);if(!document.hidden){s.stage.set(s.run,[{u:"foe",k,l:"hit",sub:skillSub(m)}],false);if(loud)SFX.show(m)}
    if(!fxStill())timer.current=setTimeout(()=>s.next((i+1)%3),loud?2600:2000)};
  useLayoutEffect(()=>{const stage=pxStage(ref.current.querySelector("canvas"),ref.current),run1={mode:"normal",stage:3,elemId:run.elemId,targetIdx:0,enemies:[{id:"foe",defId:"archer",elemId:"metal",hp:1,skillCds:[]}]};
    st.current={stage,run:run1};stage.set(run1,null,true);const off=PXLOOK.on(()=>stage.sky());return()=>{off();clearTimeout(timer.current);stage.stop();st.current=null}},[run.elemId]);
  useEffect(()=>{if(st.current)st.current.next=i=>play(i)});
  useEffect(()=>{clearTimeout(timer.current);timer.current=setTimeout(()=>st.current?.next(0),500)},[key,run.elemId]);
  return <div className="fu-v"><div className="fu-vs" ref={ref} data-bare="1"><canvas className="px-field" aria-hidden="true"/><i className="unit" data-u="p"/><i className="unit" data-u="foe"/></div>
    <div className="fu-vb" role="group" aria-label="See the fused skills">{moves.map((m,i)=><button key={i} className={`btn${at===i?" is-sel":""}`} title={m.name} aria-label={`See fused skill ${i+1}`} onClick={()=>play(i,true)}><span data-notr>{`▶ S${i+1}`}</span></button>)}</div></div>}
function FusionPage({run,locked,onSelMerge,onMerge,onCancelMerge,onOpen,picker}){
  const{mergeA:A,mergeB:B,selMergeSlot:sel}=run;const[ask,setAsk]=useState(false);useEffect(()=>setAsk(false),[A?.id,B?.id]);
  // v1.1.7e: the outcome is told where the choice was made (it was only written in the log, which this screen does not show)
  const had=useRef(null),[out,setOut]=useState(null),arts=r=>[r.martial,...(r.inventory||[])].filter(x=>x?.type==="martial");
  const fuse=()=>{setAsk(false);had.current=new Set([A.id,B.id,...arts(run).map(x=>x.id)]);onMerge()};
  useEffect(()=>{if(A||B){if(!had.current)setOut(null);return}if(!had.current)return;const old=had.current;had.current=null;const now=arts(run),art=now.find(x=>!old.has(x.id));
    setOut(art?{art}:now.length>=old.size?{back:1}:{lost:1})},[A?.id,B?.id]);
  const kept=[A,B].filter(x=>x?.locked).map(x=>x.name);
  const pool=useMemo(()=>{if(!A||!B)return null;const f=a=>MARTIAL_SCHOOLS.findIndex(s=>s.id===a.schoolId);const L=getT2Skills(f(A),f(B))||[];return[0,1,2].map(k=>L.filter(s=>s.parentA.slot===k))},[A?.id,B?.id]);
  const slot=(a,k,l)=><button className={`btn fu-s${a?` cat-b r--${a.rarity}`:""}${sel===k?" is-sel":""}`} disabled={locked} onClick={()=>onSelMerge(sel===k?null:k)}><span className="fs-xs c-2">{l}</span>{a?<React.Fragment><span className="ma-si"><SkIc m={a.moves[0]}/></span><b className="cut">{a.name}</b><span className="fs-xs">{R_NAME[a.rarity]}</span></React.Fragment>:<b className="c-2">{sel===k?"Pick an art from the store":"Choose"}</b>}</button>;
  return <div className="fu"><div className="fu-t"><div className="fu-2">{slot(A,0,"Main art")}<span className="fu-p" aria-hidden="true">+</span>{slot(B,1,"Second art")}</div>
      <ul className="fu-r fs-sm"><li className="ph-x">The result keeps the main art's skills; one to three of them become fused skills.</li><li className="ph-x">A fused skill hits harder and takes one effect from the second art.</li><li><Ph l="Its rarity is the lower of the two. Skill levels start again at +0." s="Skills go back to +0, the lower rarity counts"/></li><li className="c-d"><Ph l="8% of fusions fail, and both arts are lost." s="8% fail and lose both arts"/></li>{kept.length>0&&<li className="c-d"><b>{kept.join(", ")}</b> <span>is locked. Fusing uses it up all the same.</span></li>}</ul>
      <div className="row gap-2">{A&&B&&(ask?<React.Fragment><button className="btn btn--danger f1" disabled={locked} onClick={fuse}>Yes, use up both arts</button><button className="btn" onClick={()=>setAsk(false)}>No</button></React.Fragment>:<button className="btn btn--primary f1" disabled={locked} onClick={()=>setAsk(true)}>Fuse</button>)}{(A||B)&&!ask&&<button className="btn" onClick={onCancelMerge}>Put back</button>}</div>{pool&&pool.every(L=>L.length)&&<FusionTry run={run} moves={pool.map(L=>L[0])}/>}</div>
    <div className="fu-o">{sel!=null&&picker?picker:pool?pool.map((L,k)=><div key={k} className="fu-k"><div className="fs-sm"><b data-notr>{`S${k+1}`}</b> <span className="ma-si"><SkIc m={L[0]}/></span> <span className="c-2">{`${Math.round(FUSE_NEW*100)}% to be fused`}</span>{L[0]?.power>0&&<span className="fu-w"><span className="c-2">Power</span> <b data-notr>{`${SCHOOL_MAP[A.schoolId].moves[k].power>0?`×${pw2(SCHOOL_MAP[A.schoolId].moves[k].power)} → `:""}×${pw2(L[0].power)}`}</b></span>}</div>
        {L.map(s=><button key={s.id} className="btn fu-c" onClick={()=>openCodex("t2:"+s.id)} title={trText(skillText(s,A))}><span className="ma-si">{MARTIAL_SCHOOLS[s.parentB.school].moves[s.parentB.slot].icon}</span><span className="fs-xs">{riderText(s)||"More power, no added effect"}</span></button>)}</div>):out?<div className="ma-none fu-out" role="status">{out.art?<div><span className={`art-tile cat-b r--${out.art.rarity}`}><SkIc m={out.art.moves[0]}/></span><b className="fs-lg">{out.art.name}</b><span className="fs-sm"><RarTag r={out.art.rarity}/></span><span>The fusion worked. The new art is in the store.</span><button className="btn btn--primary" onClick={()=>onOpen(out.art.id)}>See the new art</button></div>
        :<div><b className="fs-lg">{out.lost?"The fusion failed":"These two arts cannot be fused"}</b><span>{out.lost?"Both arts are lost.":"Both arts are back in the store."}</span></div>}</div>:<div className="ma-none"><Ph l="Choose two arts to see what can come out." s="Choose two arts"/></div>}</div></div>}
function ArtsView({run,fresh,locked,tip,onEquip,onUneq,onLock,onLockInv,onRead,onPickMerge,onSelMerge,onMerge,onCancelMerge,onPlan,onBulkSell,onAutoDis,onDismantle}){
  const phone=useMedia(PHONE_Q),inv=run.inventory||[],worn=run.martial;const[tab,setTab]=useState("skill");const[selId,setSelId]=useState(null);const[sk,setSk]=useState(0),[look,setLook]=useState(null);const[clean,setClean]=useState(false),[fOpen,setFOpen]=useState(false);
  const[school,setSchool]=useState(""),[tier,setTier]=useState(""),[rar,setRar]=useState("");const pick=run.selMergeSlot;
  const other=kitIds(run),all=inv.filter(x=>x.type==="martial"),F={school:a=>!school||a.schoolId===school||a.schoolIdA===school||a.schoolIdB===school,tier:a=>!tier||String(a.tier||1)===tier,rar:a=>!rar||a.rarity===rar};
  const pass=(a,but)=>Object.keys(F).every(k=>k===but||F[k](a)),tally=(but,of)=>{const c={};all.forEach(a=>{if(pass(a,but))c[of(a)]=(c[of(a)]||0)+1});return c};
  const list=all.filter(a=>pass(a)&&(pick==null||!fusionBlock(a))).sort((a,b)=>RARITIES.indexOf(b.rarity)-RARITIES.indexOf(a.rarity)||(b.tier||1)-(a.tier||1)||String(a.name).localeCompare(String(b.name)));
  const idx=inv.findIndex(x=>x.id===selId&&x.type==="martial"),shown=idx>=0?inv[idx]:null,art=!phone&&shown||worn;const rarN=tally("rar",a=>a.rarity);
  useEffect(()=>{if(pick!=null)setTab("fuse")},[pick]);useEffect(()=>{setSk(0);setLook(null)},[art?.id]);
  const tabs=[["skill","Raise skills"],["auto",phone?"Auto":"Auto order"],["fuse","Fusion"],...(phone?[["store",`Store ${all.length}/${BAG_CAP.martial}`]]:[])];
  const dirty=school||tier||rar,cell=a=>{const i=inv.indexOf(a);return <ItemCell key={a.id} item={a} kit={other.has(a.id)?3-kitNo(run):null} sel={selId===a.id} pick={pick!=null} hold={()=>itemSheet(a)} onEnter={e=>tip.show(e,a)} onLeave={tip.hide}
      onDouble={()=>{if(!locked&&pick==null)onEquip(i)}} onContext={e=>{e.preventDefault();if(!locked)onDismantle(i)}} onClick={()=>{tip.hide();if(pick!=null){if(!locked)onPickMerge(i);return}setSelId(selId===a.id?null:a.id);if(!phone)setTab("skill")}}/>};
  const grid=list.length||(!dirty&&worn&&pick==null)?<div className="bag-grid ma-grid">{!dirty&&worn&&pick==null&&!phone&&<div className="ma-w"><ItemCell item={worn} sel={!shown} hold={()=>itemSheet(worn)} onClick={()=>{setSelId(null);setTab("skill")}}/><span className="ma-wt" role="img" title="In use" aria-label="In use">✓</span></div>}{list.map(cell)}</div>
    :<div className="bag-empty">{all.length?"No art matches these filters.":"No spare martial arts. Arts you take off or find appear here."}</div>;
  const filters=<div className="bag-f ma-f"><PickList value={school} onPick={setSchool} label="Filter by school" options={OPT.school()}/><PickList value={rar} onPick={setRar} label="Filter by rarity" options={OPT.rarity("All rarities",rarN)}/>
      <PickList value={tier} onPick={setTier} label="Filter by tier" options={OPT.tier()}/><button className="btn btn--sm" disabled={!dirty} aria-label="↺ Reset" title={phone?"↺ Reset":undefined} onClick={()=>{setSchool("");setTier("");setRar("")}}>{phone?"↺":"↺ Reset"}</button></div>;
  const cleaner=clean?<CleanBar run={run} arts locked={locked} init={{school,tier,max:"rare"}} onRun={onBulkSell} onAutoDis={onAutoDis} onClose={()=>setClean(false)}/>:null;
  // an art of the store: what it would do for the hero, and what can be done with it
  const pd=shown?powerOf({...run,martial:shown})-powerOf(run):0;
  const use=shown&&<div className="ma-rd"><div className="row jc-sb ai-c gap-2"><span className="fs-sm ph-x">If you use it</span><b className={pd>0?"up":pd<0?"dn":"c-2"}><span>Total Power</span> <span data-notr>{pd?`${pd>0?"+":"−"}${Math.abs(pd)}`:"="}</span></b></div>
      <div className="row gap-2"><button className="btn btn--primary f1" disabled={locked} onClick={()=>{onEquip(idx);setSelId(null);if(phone)setTab("skill")}}>Use</button><button className={`btn${shown.locked?" c-hp":""}`} disabled={locked} onClick={()=>onLockInv(idx)}>{shown.locked?"🔓 Unlock":"🔒 Lock"}</button>
        <button className="btn btn--danger" disabled={locked||shown.locked||other.has(shown.id)} onClick={()=>onDismantle(idx)}>Take apart</button></div></div>;
  const head=art&&<div className="ma-h"><span className={`art-tile cat-b r--${art.rarity}`}><SkIc m={art.moves[0]}/></span><div className="mw0 f1"><div className="ma-n"><b className="cut">{art.name}</b>{shown&&!phone&&<span className="wb-w">In the store</span>}</div>
      <div className="fs-sm ma-m"><RarTag r={art.rarity}/>{artMeta(art).map(t=><span key={t}>{t}</span>)}</div></div></div>;
  const seg=<div className="seg ma-tabs" role="tablist">{(shown&&!phone?tabs.slice(0,1):tabs).map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} className={`btn${tab===k?" is-sel":""}`} onClick={()=>{setTab(k);if(k!=="fuse"&&pick!=null)onSelMerge(null)}}>{l}</button>)}<HelpBtn k={{auto:"b:auto",fuse:"c:fusion",store:"b:bag"}[tab]||"b:arts"}/></div>;
  const acts=!phone&&art&&(shown?<button className="btn" onClick={()=>setSelId(null)}>← Art in use</button>:<div className="row gap-2"><button className={`btn${art.locked?" c-hp":""}`} onClick={onLock}>{art.locked?"🔓 Unlock":"🔒 Lock"}</button><button className="btn btn--danger" disabled={locked} onClick={onUneq}>✕ Unequip</button></div>);
  const at=Math.min(sk,(art?.moves.length||1)-1);
  const body=tab==="store"?<div className="ma-st"><div className="ma-sl">{fresh}{filters}{cleaner||<div className="ma-sc">{grid}</div>}</div><div className="well ma-det">{shown?<React.Fragment><div className="ma-n"><b className="cut">{shown.name}</b></div><div className="fs-xs ma-m"><RarTag r={shown.rarity}/>{artMeta(shown).map(t=><span key={t}>{t}</span>)}</div>
          <div className="ma-mv">{shown.moves.map((m,i)=><div key={i}><span className="ma-si"><SkIc m={m}/></span><span className="cut">{m.name}</span><b data-notr>{`+${m.skillLv||0}`}</b></div>)}</div>{use}</React.Fragment>:<React.Fragment><div className="ma-none"><Ph l="Choose an art to see it here." s="Choose an art"/></div>{!clean&&<button className="btn" onClick={()=>setClean(true)}>🗑 Bulk dismantle</button>}</React.Fragment>}</div></div>
    :tab==="fuse"?<FusionPage run={run} locked={locked} onSelMerge={onSelMerge} onMerge={onMerge} onCancelMerge={onCancelMerge} onOpen={id=>{setSelId(id);setTab(phone?"store":"skill")}} picker={phone?<div className="ma-sc">{grid}</div>:null}/>
    :!art?<div className="ma-none">{phone?"No martial art worn. Pick one from the store.":"No martial art worn. Pick one on the left."}</div>
    :tab==="auto"?<SkillPlan art={worn} onChange={onPlan} run={run}/>
    :<div className="ma-bd"><div className="ma-sk" role="tablist" aria-label="Skills">{art.moves.map((m,i)=><SkillFlow key={i} art={art} i={i} sel={i===at} look={look||BR_LV.find(l=>l>(m.skillLv||0))||15} onSel={(k,L)=>{setSk(k);setLook(L||null)}}/>)}</div>
        <SkillPage run={run} art={art} i={at} look={look} worn={!shown||phone} locked={locked} onRead={k=>{setLook(null);onRead(k)}} use={use}/></div>;
  return <div className={`ma el--${run.elemId}${phone?" ph":""}`}>
    {!phone&&<div className="panel ma-left"><div className="ma-lh"><b className="panel-t">Art store</b>{fresh}<span className="fs-sm" data-notr><b>{all.length}</b>{` / ${BAG_CAP.martial}`}</span><FilterBtn open={fOpen} dirty={!!dirty} n={[school,tier,rar].filter(Boolean).length} onClick={()=>setFOpen(!fOpen)}/></div>
      {fOpen&&filters}{pick!=null&&<div className="ma-pk fs-sm" role="status">Choose the art to fuse.</div>}{cleaner}<div className="ma-sc">{grid}</div>
      <div className="ma-lf"><span className="fs-sm c-2"><span>Manuals</span> {[1,2,3].map(t=><b key={t} className="c-1" data-notr>{` S${t} ×${bookCount(inv,t)}`}</b>)}</span>{!clean&&<button className="btn btn--sm" onClick={()=>setClean(true)}>🗑 Bulk dismantle</button>}</div></div>}
    <div className="panel ma-main"><div className="ma-top">{head||<div className="f1"/>}{seg}{acts}</div>{body}</div></div>}
