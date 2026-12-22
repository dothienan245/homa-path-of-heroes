// v6.6.5: Standalone Fusion Lab component
function FusionBox({run,onSelMerge,onMerge,onCancelMerge,locked}){
  const{martial,mergeA,mergeB,selMergeSlot,inventory}=run;
  const artInv=(inventory||[]).filter(it=>it.type==="martial");
  if(!martial&&artInv.length<2)return <div className="none-t">Need 2+ martial arts to fuse</div>;
  // T2 preview
  const idxA=mergeA?MARTIAL_SCHOOLS.findIndex(s=>s.id===mergeA.schoolId):-1;
  const idxB=mergeB?MARTIAL_SCHOOLS.findIndex(s=>s.id===mergeB.schoolId):-1;
  const preview=idxA>=0&&idxB>=0?(T2_SKILL_LIB[`${Math.min(idxA,idxB)}_${Math.max(idxA,idxB)}`]||[]):[];
  return(<div className="fs-xs">
    <div className="row gap-1 mb-1">
      {[{label:"Art A",art:mergeA,slot:0},{label:"Art B",art:mergeB,slot:1}].map(({label,art,slot})=>
        <div className={`fuse-slot${art?` cat-b r--${art.rarity||"common"}`:""}${locked?" is-off":""}`} key={label} onClick={()=>!locked&&!art&&onSelMerge(slot)}
          >
          {art?<div><span className="fs-sm">{art.moves?.[0]?.icon}</span><div className="fs-xs c-1">{art.name}</div>
            <div className="mt-1"><RarTag r={art.rarity}/></div></div>
            :<div className="c-1 fs-xs">{label} (click)</div>}
        </div>)}
    </div>
    {mergeA&&mergeB&&<div className="mb-1">
      <div className="g-3 scroll-120">
        {preview.slice(0,9).map((sk,si)=>{
          const slot=sk.parentA?.slot||0;const slotRate=[55,35,10][slot]||33;
          const sameSlot=preview.filter(s=>(s.parentA?.slot||0)===slot).length;
          const rate=Math.round(slotRate/Math.max(1,sameSlot));
          // v1.1.3c: each line is translated on its own; as one block it stayed half English
          const tip=[sk.name,`Power ×${(sk.power||0).toFixed(2)} · Cooldown ${sk.cd||0} · ${sk.aoe?"All enemies":sk.semiAoe?`Semi-AoE (${sk.semiAoe})`:"One enemy"}`,skillText(sk)].map(trText).join("\n");
          return <div className="fuse-pre" key={sk.id} title={tip}
            >
            <div className="fs-lg">{sk.icon}</div>
            <div className="fs-xs c-1 b">{rate}%</div>
          </div>})}
      </div>
    </div>}
    <div className="row gap-1 ai-c">
      {mergeA&&mergeB&&!locked&&<button onClick={onMerge} className="btn btn--icon fs-lg">⚗</button>}
      {(mergeA||mergeB)&&<button onClick={onCancelMerge} className="btn btn-xs">✕ Cancel</button>}
    </div>
    {selMergeSlot!==null&&<div className="mt-1 fs-xs c-1">Select an art from inventory →</div>}
  </div>)
}

