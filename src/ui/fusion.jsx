// v6.6.5: Standalone Fusion Lab component
function FusionBox({run,onSelMerge,onMerge,onCancelMerge,locked}){
  const{martial,mergeA,mergeB,selMergeSlot,inventory}=run;
  const artInv=(inventory||[]).filter(it=>it.type==="martial");
  if(!martial&&artInv.length<2)return <div style={{fontSize:"var(--fs-xs)",color:"var(--text)",textAlign:"center",padding:8}}>Need 2+ martial arts to fuse</div>;
  // T2 preview
  const idxA=mergeA?MARTIAL_SCHOOLS.findIndex(s=>s.id===mergeA.schoolId):-1;
  const idxB=mergeB?MARTIAL_SCHOOLS.findIndex(s=>s.id===mergeB.schoolId):-1;
  const preview=idxA>=0&&idxB>=0?(T2_SKILL_LIB[`${Math.min(idxA,idxB)}_${Math.max(idxA,idxB)}`]||[]):[];
  return(<div className="fs-xs">
    <div className="row gap-1 mb-1">
      {[{label:"Art A",art:mergeA,slot:0},{label:"Art B",art:mergeB,slot:1}].map(({label,art,slot})=>
        <div key={label} onClick={()=>!locked&&!art&&onSelMerge(slot)}
          style={{flex:1,padding:"6px 4px",background:"var(--inset)",border:`1px solid ${art?`var(--r-${art.rarity||"common"})`:"var(--line)"}`,
            borderRadius:4,textAlign:"center",cursor:locked?"default":"pointer",minHeight:40}}>
          {art?<div><span className="fs-sm">{art.moves?.[0]?.icon}</span><div className="fs-xs c-1">{art.name}</div>
            <div className="fs-xs c-1">{R_NAME[art.rarity]}</div></div>
            :<div className="c-1 fs-xs">{label} (click)</div>}
        </div>)}
    </div>
    {mergeA&&mergeB&&<div className="mb-1">
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:3,maxHeight:120,overflowY:"auto"}}>
        {preview.slice(0,9).map((sk,si)=>{
          const slot=sk.parentA?.slot||0;const slotRate=[55,35,10][slot]||33;
          const sameSlot=preview.filter(s=>(s.parentA?.slot||0)===slot).length;
          const rate=Math.round(slotRate/Math.max(1,sameSlot));
          const tags=genSkillTags(sk);
          const tip=`${sk.name}\nPower: x${(sk.power||0).toFixed(2)} | CD: ${sk.cd||0}\n${sk.aoe?"AoE":sk.semiAoe?"Semi-AoE("+sk.semiAoe+")":"Single"}\n${sk.eff?"Effect: "+sk.eff:""}\nTags: ${tags.join(", ")}\n${skillText(sk)}`;
          return <div key={sk.id} title={tip}
            style={{padding:"5px 3px",background:"var(--inset)",borderRadius:4,border:"1px solid var(--line)",textAlign:"center",cursor:"help",minHeight:44}}>
            <div className="fs-lg">{sk.icon}</div>
            <div className="fs-xs c-1 b">{rate}%</div>
          </div>})}
      </div>
    </div>}
    <div className="row gap-1 ai-c">
      {mergeA&&mergeB&&!locked&&<button onClick={onMerge} className="btn" style={{width:36,height:36,padding:0,fontSize:"var(--fs-lg)",display:"flex",alignItems:"center",justifyContent:"center"}}>⚗</button>}
      {(mergeA||mergeB)&&<button onClick={onCancelMerge} className="btn btn-xs">✕ Cancel</button>}
    </div>
    {selMergeSlot!==null&&<div className="mt-1 fs-xs c-1">Select an art from inventory →</div>}
  </div>)
}

