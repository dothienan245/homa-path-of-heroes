// v1.1.4 — the Martial Arts screen, rebuilt after the approved mock-up. Left: the store. Right: one art, its three skills and, for the chosen skill, all six
// upgrade branches before they are reached. The Auto order and Fusion are tabs of their own. On phones the store is a tab too, and nothing scrolls but the store.
const BR_LV=[5,10,15];
const artMeta=(a,power)=>[SCALE_DESC[a.scaleStat],(a.tier||1)>=2?"Fused":null].filter(Boolean);
function SkillPick({art,sel,onSel}){return <div className="ma-sk" role="tablist" aria-label="Skills">{art.moves.map((m,i)=><button key={m.id||i} role="tab" aria-selected={sel===i} className={`btn ma-s${sel===i?" is-sel":""}`} onClick={()=>onSel(i)}>
  <span className="ma-si">{m.icon}</span><span className="ma-sn"><b className="cut">{m.name}</b><span className="fs-xs c-2">{m.cd?`S${i+1} · cooldown ${m.cd}`:`S${i+1} · no cooldown`}</span></span><b className="ma-lv" data-notr>{`+${m.skillLv||0}`}</b></button>)}</div>}
// the chosen skill: what it does, what the next level brings, and the two branches of the next milestone, each with the skill as it would be then (v1.1.4b)
function SkillPage({run,art,i,worn,locked,onRead,use}){
  const m=art.moves[i],lv=m.skillLv||0,tb=martialBranches(art)?.[i]||{},n=bookCount(run.inventory,i+1),nx=BR_LV.find(l=>l>lv);
  const pw=v=>String(Math.round(v*100)/100);
  // a branch already passed is described from the skill as it was when it was chosen, the others from the skill as it is
  const before=useMemo(()=>{const b=baseMoveFor({s:art.schoolId,a:art.schoolIdA},i,moveKeyOf(m,i)),o={};if(b)BR_LV.forEach(L=>{if(lv>=L)o[L]=levelMove(b,i,L,Object.fromEntries(Object.entries(m.br||{}).filter(([k])=>+k<L)),martialBranches(art))});return o},[m,art.id]);
  const next=useMemo(()=>{if(!nx)return null;let b={...m};for(let L=lv+1;L<=nx;L++)b={...b,skillLv:L,...(b.power?{power:+(b.power*1.08).toFixed(3)}:{})};return{b,after:(tb[nx]||[]).map(o=>o.f({...b}))}},[m,nx,art.id]);
  return <div className="ma-pg">
    <div className="ma-in"><p className="ma-tx">{skillText(m,art)}</p>
      <dl className="ma-dl">{m.power>0&&<div><dt>Power</dt><dd data-notr>{`×${pw(m.power)}`}{worn&&lv<15&&<span className="up">{` → ×${pw(m.power*1.08)}`}</span>}</dd></div>}
        <div><dt>Target</dt><dd>{m.aoe?"All enemies":m.semiAoe?`Up to ${m.semiAoe} enemies`:m.type==="buff_def"||m.type==="def_shield"?"Yourself":"One enemy"}</dd></div>
        <div><dt>Cooldown</dt><dd>{m.cd?`${m.cd} turns`:"None"}</dd></div></dl>
      {worn?<div className="ma-rd"><button className="btn btn--primary mv-book" disabled={!n||locked||lv>=15} onClick={()=>onRead(i+1)}>{lv>=15?"This skill is at +15":`Read a manual: +${lv} → +${lv+1}`}</button>
          <span className="fs-xs c-2">{lv>=15?"":nx===lv+1&&n>0?`${n} manuals for S${i+1} · a branch comes with +${nx}`:n?`${n} manuals for S${i+1}`:`No manuals for S${i+1}. Taking arts apart gives manuals.`}</span></div>:use}</div>
    <div className="ma-br" role="group" aria-label="Upgrade branches">{BR_LV.map(L=>{const st=lv>=L?"got":nx===L?"next":"far";return <div key={L} className={`ma-row ${st}`}><span className="ma-l" data-notr>{`+${L}`}</span>
      {st==="far"?<div className="ma-far"><span aria-hidden="true">🔒</span><span>{`Shown once the skill reaches +${L-5}`}</span></div>
      :(tb[L]||[]).filter(o=>st==="next"||!m.br?.[L]||m.br[L]===o.n).map((o,k)=>{const on=m.br?.[L]===o.n;return <div key={o.n} className={`ma-o${on?" on":""}`}><b>{o.n}</b><span>{branchText(o,st==="next"?next.b:before[L]||m)}</span>
        {on&&<span className="ma-ok">Chosen</span>}{st==="next"&&<span className="ma-pv"><span className="ma-pl">{`The skill at +${L}`}</span><span>{skillText(next.after[k],art)}</span></span>}</div>})}</div>})}</div></div>}
// Fusion: what may come out, with the real chances. Skill k is replaced with the chance that it is among the 1–3 new ones, then one of its list at random
const FUSE_NEW=(.55*1+.35*2+.10*3)/3;
function FusionPage({run,locked,onSelMerge,onMerge,onCancelMerge,picker}){
  const{mergeA:A,mergeB:B,selMergeSlot:sel}=run;const[ask,setAsk]=useState(false);useEffect(()=>setAsk(false),[A?.id,B?.id]);
  const pool=useMemo(()=>{if(!A||!B)return null;const f=a=>MARTIAL_SCHOOLS.findIndex(s=>s.id===a.schoolId);const L=getT2Skills(f(A),f(B))||[];return[0,1,2].map(k=>L.filter(s=>s.parentA.slot===k))},[A?.id,B?.id]);
  const slot=(a,k,l)=><button className={`btn fu-s${a?` cat-b r--${a.rarity}`:""}${sel===k?" is-sel":""}`} disabled={locked} onClick={()=>onSelMerge(sel===k?null:k)}><span className="fs-xs c-2">{l}</span>{a?<React.Fragment><span className="ma-si">{a.moves[0].icon}</span><b className="cut">{a.name}</b><span className="fs-xs">{R_NAME[a.rarity]}</span></React.Fragment>:<b className="c-2">{sel===k?"Pick an art from the store":"Choose"}</b>}</button>;
  return <div className="fu"><div className="fu-t"><div className="fu-2">{slot(A,0,"Main art")}<span className="fu-p" aria-hidden="true">+</span>{slot(B,1,"Second art")}</div>
      <ul className="fu-r fs-sm"><li>The result keeps the main art's skills; one to three of them become fused skills.</li><li>Its rarity is the lower of the two. Skill levels start again at +0.</li><li className="c-d">8% of fusions fail, and both arts are lost.</li></ul>
      <div className="row gap-2">{A&&B&&(ask?<React.Fragment><button className="btn btn--danger f1" disabled={locked} onClick={()=>{setAsk(false);onMerge()}}>Yes, use up both arts</button><button className="btn" onClick={()=>setAsk(false)}>No</button></React.Fragment>:<button className="btn btn--primary f1" disabled={locked} onClick={()=>setAsk(true)}>Fuse</button>)}{(A||B)&&!ask&&<button className="btn" onClick={onCancelMerge}>Put back</button>}</div></div>
    <div className="fu-o">{sel!=null&&picker?picker:pool?pool.map((L,k)=><div key={k} className="fu-k"><div className="fs-sm"><b data-notr>{`S${k+1}`}</b> <span className="c-2">{`${Math.round(FUSE_NEW*100)}% to become one of these`}</span></div>
        {L.map(s=><button key={s.id} className="btn fu-c" onClick={()=>openCodex("sk:"+s.id)} title={trText(skillText(s,A))}><span className="ma-si">{s.icon}</span><span className="fs-xs">{`Power ×${(s.power||0).toFixed(2)}`}{s.aoe?<span> · All</span>:null}</span></button>)}</div>):<div className="ma-none">Choose two arts to see what can come out.</div>}</div></div>}
function ArtsView({run,locked,tip,onEquip,onUneq,onLock,onLockInv,onRead,onPickMerge,onSelMerge,onMerge,onCancelMerge,onPlan,onBulkSell,onAutoDis,onDismantle,ctx}){
  const phone=useMedia(PHONE_Q),inv=run.inventory||[],worn=run.martial;const[tab,setTab]=useState("skill");const[selId,setSelId]=useState(null);const[sk,setSk]=useState(0);const[clean,setClean]=useState(false);
  const[school,setSchool]=useState(""),[tier,setTier]=useState(""),[rar,setRar]=useState("");const pick=run.selMergeSlot;
  const all=inv.filter(x=>x.type==="martial"),F={school:a=>!school||a.schoolId===school||a.schoolIdA===school||a.schoolIdB===school,tier:a=>!tier||String(a.tier||1)===tier,rar:a=>!rar||a.rarity===rar};
  const pass=(a,but)=>Object.keys(F).every(k=>k===but||F[k](a)),tally=(but,of)=>{const c={};all.forEach(a=>{if(pass(a,but))c[of(a)]=(c[of(a)]||0)+1});return c};
  const list=all.filter(a=>pass(a)&&(pick==null||!fusionBlock(a))).sort((a,b)=>RARITIES.indexOf(b.rarity)-RARITIES.indexOf(a.rarity)||(b.tier||1)-(a.tier||1)||String(a.name).localeCompare(String(b.name)));
  const idx=inv.findIndex(x=>x.id===selId&&x.type==="martial"),shown=idx>=0?inv[idx]:null,art=!phone&&shown||worn;const rarN=tally("rar",a=>a.rarity);
  useEffect(()=>{if(pick!=null)setTab("fuse")},[pick]);useEffect(()=>{setSk(0)},[art?.id]);
  const tabs=[["skill","Raise skills"],["auto","Auto order"],["fuse","Fusion"],...(phone?[["store",`Store ${all.length}/${BAG_CAP.martial}`]]:[])];
  const dirty=school||tier||rar,cell=a=>{const i=inv.indexOf(a);return <ItemCell key={a.id} item={a} sel={selId===a.id} pick={pick!=null} hold={()=>itemSheet(a)} onEnter={e=>tip.show(e,a)} onLeave={tip.hide}
      onDouble={()=>{if(!locked&&pick==null)onEquip(i)}} onContext={e=>{e.preventDefault();if(!locked)onDismantle(i)}} onClick={()=>{tip.hide();if(pick!=null){if(!locked)onPickMerge(i);return}setSelId(selId===a.id?null:a.id);if(!phone)setTab("skill")}}/>};
  const grid=list.length||(!dirty&&worn&&pick==null)?<div className="bag-grid ma-grid">{!dirty&&worn&&pick==null&&!phone&&<div className="ma-w"><ItemCell item={worn} sel={!shown} hold={()=>itemSheet(worn)} onClick={()=>{setSelId(null);setTab("skill")}}/><span className="ma-wt">Worn</span></div>}{list.map(cell)}</div>
    :<div className="bag-empty">{all.length?"No art matches these filters.":"No spare martial arts. Arts you take off or find appear here."}</div>;
  const filters=<div className="bag-f ma-f"><PickList value={school} onPick={setSchool} label="Filter by school" options={OPT.school()}/><PickList value={rar} onPick={setRar} label="Filter by rarity" options={OPT.rarity("All rarities",rarN)}/>
      <PickList value={tier} onPick={setTier} label="Filter by tier" options={OPT.tier()}/><button className="btn btn--sm" disabled={!dirty} onClick={()=>{setSchool("");setTier("");setRar("")}}>↺ Reset</button></div>;
  const cleaner=clean?<CleanBar run={run} arts locked={locked} init={{school,tier,max:"rare"}} onRun={onBulkSell} onAutoDis={onAutoDis} onClose={()=>setClean(false)}/>:null;
  // an art of the store: what it would do for the hero, and what can be done with it
  const pd=shown?powerOf({...run,martial:shown})-powerOf(run):0;
  const use=shown&&<div className="ma-rd"><div className="row jc-sb ai-c gap-2"><span className="fs-sm">If worn</span><b className={pd>0?"up":pd<0?"dn":"c-2"}><span>Power</span> <span data-notr>{pd?`${pd>0?"+":"−"}${Math.abs(pd)}`:"="}</span></b></div>
      <div className="row gap-2"><button className="btn btn--primary f1" disabled={locked} onClick={()=>{onEquip(idx);setSelId(null);if(phone)setTab("skill")}}>Wear</button><button className={`btn${shown.locked?" c-hp":""}`} disabled={locked} onClick={()=>onLockInv(idx)}>{shown.locked?"🔓 Unlock":"🔒 Lock"}</button>
        <button className="btn btn--danger" disabled={locked||shown.locked} onClick={()=>onDismantle(idx)}>Take apart</button></div></div>;
  const head=art&&<div className="ma-h"><span className={`art-tile cat-b r--${art.rarity}`}>{art.moves[0]?.icon}</span><div className="mw0 f1"><div className="ma-n"><b className="cut">{art.name}</b>{shown&&!phone&&<span className="wb-w">In the store</span>}</div>
      <div className="fs-sm ma-m"><RarTag r={art.rarity}/>{artMeta(art).map(t=><span key={t}>{t}</span>)}</div></div></div>;
  const seg=<div className="seg ma-tabs" role="tablist">{(shown&&!phone?tabs.slice(0,1):tabs).map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} className={`btn${tab===k?" is-sel":""}`} onClick={()=>{setTab(k);if(k!=="fuse"&&pick!=null)onSelMerge(null)}}>{l}</button>)}<HelpBtn k={{auto:"b:auto",fuse:"c:fusion",store:"b:bag"}[tab]||"b:arts"}/></div>;
  const acts=!phone&&art&&(shown?<button className="btn" onClick={()=>setSelId(null)}>← Worn art</button>:<div className="row gap-2"><button className={`btn${art.locked?" c-hp":""}`} onClick={onLock}>{art.locked?"🔓 Unlock":"🔒 Lock"}</button><button className="btn btn--danger" disabled={locked} onClick={onUneq}>✕ Unequip</button></div>);
  const body=tab==="store"?<div className="ma-st"><div className="ma-sl">{filters}{cleaner||<div className="ma-sc">{grid}</div>}</div><div className="well ma-det">{shown?<React.Fragment><div className="ma-n"><b className="cut">{shown.name}</b></div><div className="fs-xs ma-m"><RarTag r={shown.rarity}/>{artMeta(shown).map(t=><span key={t}>{t}</span>)}</div>
          <div className="ma-mv">{shown.moves.map((m,i)=><div key={i}><span className="ma-si">{m.icon}</span><span className="cut">{m.name}</span><b data-notr>{`+${m.skillLv||0}`}</b></div>)}</div>{use}</React.Fragment>:<React.Fragment><div className="ma-none">Choose an art to see it here.</div>{!clean&&<button className="btn" onClick={()=>setClean(true)}>🗑 Bulk dismantle</button>}</React.Fragment>}</div></div>
    :tab==="fuse"?<FusionPage run={run} locked={locked} onSelMerge={onSelMerge} onMerge={onMerge} onCancelMerge={onCancelMerge} picker={phone?<div className="ma-sc">{grid}</div>:null}/>
    :!art?<div className="ma-none">{phone?"No martial art worn. Pick one from the store.":"No martial art worn. Pick one on the left."}</div>
    :tab==="auto"?<SkillPlan art={worn} onChange={onPlan} ctx={ctx}/>
    :<div className="ma-bd"><SkillPick art={art} sel={Math.min(sk,art.moves.length-1)} onSel={setSk}/><SkillPage run={run} art={art} i={Math.min(sk,art.moves.length-1)} worn={!shown||phone} locked={locked} onRead={onRead} use={use}/></div>;
  return <div className={`ma${phone?" ph":""}`}>
    {!phone&&<div className="panel ma-left"><div className="ma-lh"><b className="panel-t">Art store</b><span className="fs-sm" data-notr><b>{all.length}</b>{` / ${BAG_CAP.martial}`}</span></div><span className="bar"><i style={{width:`${Math.min(100,all.length/BAG_CAP.martial*100)}%`}}/></span>
      {filters}{pick!=null&&<div className="ma-pk fs-sm" role="status">Choose the art to fuse.</div>}{cleaner}<div className="ma-sc">{grid}</div>
      <div className="ma-lf"><span className="fs-sm c-2"><span>Manuals</span> {[1,2,3].map(t=><b key={t} className="c-1" data-notr>{` S${t} ×${bookCount(inv,t)}`}</b>)}</span>{!clean&&<button className="btn btn--sm" onClick={()=>setClean(true)}>🗑 Bulk dismantle</button>}</div></div>}
    <div className="panel ma-main"><div className="ma-top">{head||<div className="f1"/>}{seg}{acts}</div>{body}</div></div>}
