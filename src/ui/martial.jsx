function MartialPanel({run,onUneq,onLockMartial,onSelMerge,onMerge,onCancelMerge,tip,locked,onReadBook}){
  const{martial,mergeA,mergeB,selMergeSlot}=run;
  return(<div className="card">
    {martial?<div style={{display:"flex",gap:6,marginBottom:4,opacity:locked?.65:1}}>
      <div onClick={()=>!locked&&onUneq()} onMouseEnter={ev=>tip.show(ev,martial)} onMouseLeave={tip.hide}
        style={{width:56,height:56,borderRadius:4,background:"var(--inset)",cursor:locked?"default":"pointer",flexShrink:0,
          border:`1px solid ${R_COLOR[martial.rarity]}`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
        <div className="fs-2xl">{martial.moves[0]?.icon||"📜"}</div>

      </div>
      <div className="f1 mw0">
        <div className="fs-sm c-1 b">{martial.name}</div>
        <div className="row gap-1 wrap mb-1">{(martial.tags||[]).map(t=><Tag key={t} cls={t}>{t.replace("tag-","").toUpperCase()}</Tag>)}</div>
        <div className="fs-xs c-1">{SCALE_DESC[martial.scaleStat]} · {(martial.tier||1)===2?'T2':'T1'} {martial.fusionCount||0}/{MAX_FUSION} · ×{RARITY_MULT[martial.rarity]||1.0}</div>
        {/* v6.6.5: Lock/Equip actions */}
        <div className="row gap-1 mt-1">
          {onLockMartial&&<button onClick={e=>{e.stopPropagation();onLockMartial()}} className="btn" style={{fontSize:"var(--fs-xs)",padding:"2px 6px",color:martial.locked?"var(--hp)":"var(--text-2)"}}>{martial.locked?"🔓 Unlock":"🔒 Lock"}</button>}
          {!locked&&!martial.locked&&<button onClick={onUneq} className="btn" style={{fontSize:"var(--fs-xs)",padding:"2px 6px",color:"var(--danger)"}}>✕ Unequip</button>}
          {martial.locked&&<span style={{fontSize:"var(--fs-xs)",color:"var(--hp)"}}>🔒 Locked</span>}
        </div>
        {martial.moves.map((m,mi)=><div key={m.id} style={{fontSize:"var(--fs-xs)",padding:"3px 5px",marginTop:2,
          background:(m.currentCd||0)>0?"var(--inset)":"var(--inset)",borderRadius:4,
          border:"1px solid var(--line)",opacity:(m.currentCd||0)>0?.45:1}}>
          <div className="row jc-sb ai-c">
            <span className="c-1 b">{m.icon} {m.name}{(m.skillLv||0)>0&&<span style={{color:"var(--gold)",marginLeft:3}}>+{m.skillLv}</span>}</span>
            <span className="row ai-c gap-1"><span style={{fontSize:"var(--fs-xs)",color:(m.currentCd||0)>0?"var(--danger)":"var(--text-2)"}}>CD:{(m.currentCd||0)>0?m.currentCd:m.cd}</span>
              {onReadBook&&mi<3&&(()=>{const n=bookCount(run.inventory,mi+1);const max=(m.skillLv||0)>=15;
                return <button className="btn btn--sm mv-book" disabled={!n||locked||max} onClick={()=>onReadBook(mi+1)}
                  title={max?"This skill is at +15":`Manual ${mi+1}: raises this skill by +1`}><span className="item-ic">{SKILLBOOK_ICONS[mi]}</span>{` ×${n}`}{n>0&&!max&&<span>{" · Read"}</span>}</button>})()}</span>
          </div>
          <div style={{fontSize:"var(--fs-xs)",color:"var(--text)",marginTop:1}}>{skillText(m,run.martial)}</div>
        </div>)}
      </div>
    </div>:<div style={{color:"var(--text-3)",fontSize:"var(--fs-sm)",textAlign:"center",padding:6}}>No martial art</div>}
  </div>)}

