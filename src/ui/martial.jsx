function MartialPanel({run,onUneq,onLockMartial,onSelMerge,onMerge,onCancelMerge,tip,locked,onReadBook}){
  const{martial,mergeA,mergeB,selMergeSlot}=run;
  return(<div className="card">
    {martial?<div className={`row gap-2 mb-1${locked?" dim45":""}`}>
      <div className={`art-tile cat-b r--${martial.rarity}${locked?" is-off":""}`} onClick={()=>!locked&&onUneq()} onMouseEnter={ev=>tip.show(ev,martial)} onMouseLeave={tip.hide}
        >
        <div className="fs-2xl">{martial.moves[0]?.icon||"📜"}</div>

      </div>
      <div className="f1 mw0">
        <div className="fs-sm c-1 b row gap-1 ai-c wrap"><span>{martial.name}</span><RarTag r={martial.rarity}/></div>
        <div className="row gap-1 wrap mb-1">{(martial.tags||[]).map(t=><Tag key={t} cls={t}>{t.replace("tag-","").toUpperCase()}</Tag>)}</div>
        <div className="fs-xs c-1">{SCALE_DESC[martial.scaleStat]} · {(martial.tier||1)===2?'T2':'T1'} {martial.fusionCount||0}/{MAX_FUSION} · ×{RARITY_MULT[martial.rarity]||1.0}</div>
        {/* v6.6.5: Lock/Equip actions */}
        <div className="row gap-1 mt-1">
          {onLockMartial&&<button onClick={e=>{e.stopPropagation();onLockMartial()}} className={`btn btn--s ${martial.locked?"c-hp":"c-2"}`}>{martial.locked?"🔓 Unlock":"🔒 Lock"}</button>}
          {!locked&&<button onClick={onUneq} className="btn btn--s c-d">✕ Unequip</button>}
          {martial.locked&&<span className="fs-xs c-hp" title="Cannot be dismantled">🔒 Locked</span>}
        </div>
        {martial.moves.map((m,mi)=><div className={`line-in bd${(m.currentCd||0)>0?" dim45":""}`} key={m.id}>
          <div className="row jc-sb ai-c">
            <span className="c-1 b">{m.icon} {m.name}{(m.skillLv||0)>0&&<span className="c-g ml-1">+{m.skillLv}</span>}</span>
            <span className="row ai-c gap-1"><span className={`fs-xs ${(m.currentCd||0)>0?"c-d":"c-2"}`}>CD:{(m.currentCd||0)>0?m.currentCd:m.cd}</span>
              {onReadBook&&mi<3&&(()=>{const n=bookCount(run.inventory,mi+1);const max=(m.skillLv||0)>=15;
                return <button className="btn btn--sm mv-book" disabled={!n||locked||max} onClick={()=>onReadBook(mi+1)}
                  title={max?"This skill is at +15":`Manual ${mi+1}: raises this skill by +1`}><span className="item-ic">{SKILLBOOK_ICONS[mi]}</span>{` ×${n}`}{n>0&&!max&&<span>{" · Read"}</span>}</button>})()}</span>
          </div>
          <div className="fs-xs c-1">{skillText(m,run.martial)}</div>
        </div>)}
      </div>
    </div>:<div className="none-t">No martial art</div>}
  </div>)}

