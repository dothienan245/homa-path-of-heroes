// v1.1.6 — choosing an Endless stage: repeat one that was reached (up to 20 wins in a row, a fall ends the series), or climb on from it.
// Repeating leaves the climb where it was. What the boss always drops depends on the last digit of the stage (lootMain in engine/loot.js).
const MAIN_DROPS=[...EQUIP_SLOTS.map(s=>({k:s.id,n:s.name,i:s.icon})),{k:"martial",n:"Martial art",i:"\uE0A1"},{k:"skillbook",n:"Manual",i:SKILLBOOK_ICONS[0]},{k:"stones",n:"Both stones",i:"\uE05F"}];
const FARM_LAPS=[1,5,10,FARM_MAX];
let _farmLast={};   // stage and number of repeats chosen last, for this visit
function StagePick({player,at,onRepeat,onClimb,onClose}){
  const top=farmTop(player),last=at||(_farmLast.cid===player.charId?_farmLast:{});
  const[st,setSt]=useState(()=>Math.min(top,last.st||top));const[laps,setLaps]=useState(last.laps||FARM_MAX);
  const go=n=>setSt(clamp(n|0,1,top)),main=lootMain("endless",st);
  const nearest=k=>{for(let s=top;s>=LOOT_MAIN_FROM;s--)if(lootMain("endless",s)===k)return s;return 0};
  const keep=()=>{_farmLast={cid:player.charId,st,laps}};const row=art=>rarityRow(st,"endless",art);
  const step=(d,l)=><button className="btn sp-st" disabled={d<0?st<=1:st>=top} onClick={()=>go(st+d)} aria-label={l} data-notr>{d>0?`+${d}`:`−${-d}`}</button>;
  return <div className="ovl" onClick={e=>{if(e.target===e.currentTarget)onClose()}}><div className="panel panel--main modal fade-in stp" role="dialog" aria-modal="true" aria-label="Choose a stage">
    <div className="modal-h"><span className="modal-t">Choose a stage</span><HelpBtn k="b:loot"/><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="stp-b">
      <div className="stp-l">
        <div className="stp-n">{step(-10,"10 stages down")}{step(-1,"1 stage down")}<b aria-live="polite">{`Stage ${st}`}</b>{step(1,"1 stage up")}{step(10,"10 stages up")}</div>
        <input type="range" min="1" max={top} value={st} disabled={top<2} onChange={e=>go(+e.target.value)} aria-label="Stage"/>
        <RecPw pw={powerOf(player)} rec={recPower("endless",st)}/>
        <table className="stp-r"><thead><tr><th></th>{["epic","legend","mythic"].map(r=><th key={r}><span className={`hp-r r--${r}`}>{R_NAME[r]}</span></th>)}</tr></thead>
          <tbody>{[["Gear",false],["Martial arts",true]].map(([l,a])=><tr key={l}><th>{l}</th>{row(a).slice(3).map((v,i)=><td key={i} data-notr>{bsPct(v,100)}</td>)}</tr>)}</tbody></table>
      </div>
      {top>=LOOT_MAIN_FROM&&<div className="stp-m"><div className="panel-t">The boss always drops</div>
        <div className="stp-g">{MAIN_DROPS.map(d=>{const s=nearest(d.k);return <button key={d.k} className={`btn stp-d${main===d.k?" is-sel":""}`} aria-pressed={main===d.k} disabled={!s} onClick={()=>go(s)}><span className="item-ic">{d.i}</span><span>{d.n}</span></button>})}</div>
        {!main&&<div className="fs-xs c-2">{`From stage ${LOOT_MAIN_FROM} on`}</div>}</div>}
    </div>
    <div className="stp-f">
      <div className="stp-x"><span className="fs-sm c-2">Repeats</span><div className="seg" role="group" aria-label="Repeats">{FARM_LAPS.map(n=><button key={n} className={`btn${laps===n?" is-sel":""}`} aria-pressed={laps===n} onClick={()=>setLaps(n)} data-notr>{n}</button>)}</div></div>
      <div className="row gap-2"><button className="btn" onClick={e=>{keep();onClimb(st,e)}}>Climb from here</button><button className="btn btn--primary btn-lg" onClick={e=>{keep();onRepeat(st,laps,e)}}>Repeat this stage</button></div>
    </div>
  </div></div>}
// what a series brought: pieces by rarity (from Epic up; the rest as one number), manuals and stones
function FarmHaul({got}){const g=got||{},sum=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);
  const kinds=[["equip","Gear"],["martial","Martial arts"]].filter(([k])=>sum(g[k])>0),mats=[["skillbook","Manuals"],["enhance_stone","Enhance Stone"],["reforge_stone","Reforge Stone"]].filter(([k])=>sum(g[k])>0);
  if(!kinds.length&&!mats.length)return null;
  return <div className="inset fh">{kinds.map(([k,l])=><div key={k} className="fh-r"><b><span>{l}</span> <span data-notr>{sum(g[k])}</span></b>{["mythic","legend","epic"].filter(r=>g[k][r]).map(r=><span key={r} className={`hp-r r--${r}`}><span>{R_NAME[r]}</span><b data-notr>{g[k][r]}</b></span>)}</div>)}
    {mats.length>0&&<div className="fh-r">{mats.map(([k,l])=><span key={k} className="fs-sm"><span>{l}</span> <b data-notr>{sum(g[k])}</b></span>)}</div>}</div>}
function FarmDoneModal({run,onAgain,onPick,onMenu}){const f=run.farm;
  return <div className="ovl"><div className="panel panel--main modal ev fade-in mw-520 fd" role="alertdialog" aria-modal="true" aria-label="Series finished">
    <div className="modal-t mb-2">{f.done===1?`Stage ${run.stage} won`:`Stage ${run.stage} won ${f.done} times`}</div><FarmHaul got={f.got}/>
    <div className="row gap-2 jc-c wrap mt-3"><button className="btn" onClick={onMenu}>☰ Main menu</button><button className="btn" onClick={onPick}>Another stage</button><button className="btn btn--primary btn-lg" autoFocus onClick={onAgain}>{f.n===1?"Repeat once more":`Repeat ${f.n} more`}</button></div>
  </div></div>}
