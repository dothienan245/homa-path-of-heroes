// v1.1.4: one window for everything that is done to a piece of gear. Left: the piece, its level and the stones. Right: its lines.
// A +15 piece shows how good each line is; Reforge turns one of them into a stat of your choice and says beforehand what it can become.
function UniversalUpgradeBox({item,source,idx,run,onUpgrade,onEnhance,onReforge,onClose,locked}){
  const[line,setLine]=useState(-1);const[last,setLast]=useState(null);   // last = what the line was before the latest reforge
  const cfg=item?.type==="equip"?RARITY_CONFIG[item.rarity]:null;
  useEffect(()=>{setLine(-1);setLast(null)},[item?.id]);
  if(!cfg)return null;
  const max=cfg.maxLv||15,lv=item.level||0,dust=run.dustStore[item.slot]||0,eq=source==="equip"?idx:null,inv=source==="inv"?idx:null;
  const vis=getVisibleSubCount(item),is15=lv>=15,nE=invCount(run.inventory,"enhance_stone"),nR=invCount(run.inventory,"reforge_stone"),cost=enhanceCost(item);
  const costTo=to=>{let c=0;for(let l=lv+1;l<=to;l++)c+=DUST_COST[l];return c};
  const steps=[lv+1,[3,6,9,12,15].find(m=>m>lv+1&&m<=max),max>lv+1?max:null].filter((x,i,a)=>x&&x<=max&&a.indexOf(x)===i);
  const goTo=to=>{for(let i=lv;i<to;i++)onUpgrade(eq,inv)};
  const taken=item.reforgedSub!=null,rf=i=>is15&&!locked&&i<vis&&(!taken||item.reforgedSub===i);
  const reforge=k=>{const s=item.allSubStats[line];setLast({i:line,key:s.key,val:subStatValue(item,s)});onReforge(eq,line,k,inv)};
  const pct=v=>Math.round(v*100);
  return <div className="upb">
    <button onClick={onClose} className="btn btn--icon btn--sm bag-dx" data-close aria-label="Close">✕</button>
    <div className="upb-l"><div className="upb-h"><DetHead it={item} worn={source==="equip"}/><HelpBtn k={is15?(line>=0||item.enhanced?"b:reforge":"b:enhance"):"b:upgrade"}/></div>
      <div className="upb-lv"><span className="fs-sm">{`Level ${lv} / ${max}`}</span><span className="bar"><i style={{width:`${lv/max*100}%`}}/></span><span className="fs-xs c-2"><span>Dust</span> <b data-notr>{dust}</b></span></div>
      {lv<max?<div className="upb-b">{steps.map(to=>{const c=costTo(to);return <button key={to} className="btn btn--sm" disabled={locked||dust<c} onClick={()=>goTo(to)}><b data-notr>{`+${to}`}</b><span className="fs-xs c-2" data-notr>{` ${c}💠`}</span></button>})}</div>
        :<div className="upb-e"><div className="mw0"><b className="fs-sm">{item.enhanced?"Enhanced ✦":"Enhance"}</b><span className="fs-xs c-2">{item.enhanced?"Every line is 8% higher":"Every line +8%, once"}</span></div>
          {!item.enhanced&&is15&&<button className="btn btn--sm" disabled={locked||nE<cost} onClick={()=>onEnhance(eq,inv)}><span className="item-ic">{"\uE05F"}</span> <span>Enhance</span> <b data-notr>{`${nE}/${cost}`}</b></button>}</div>}
      {is15&&<div className="upb-r fs-xs c-2">{taken?"Only the line you already reforged can change again.":"Pick a line on the right to reforge it. One line per piece."}</div>}
    </div>
    <div className="upb-s">
      <div className="wb-m"><span>{STAT_LABEL[item.mainStat]}</span><b data-notr>{r1(mainStatValue(item))}</b></div>
      {(item.allSubStats||[]).map((s,i)=>{const q=is15?lineQuality(item.rarity,s):null,can=rf(i);
        return <button key={i} className={`upl${line===i?" on":""}${i>=vis?" off":""}`} disabled={!can} aria-pressed={line===i} onClick={()=>{setLine(line===i?-1:i);setLast(null)}}>
          {i<vis?<React.Fragment><span className="upl-n">{STAT_LABEL[s.key]}</span><b className="upl-v" data-notr>{r1(subStatValue(item,s))}</b><span className="upl-r" data-notr aria-label={`${s.rolls||0} upgrades`}>{"•".repeat(s.rolls||0)}</span>
            {q!=null&&<span className="upl-q" title="How good the line is, between the least and the most it could be"><i style={{width:`${pct(q)}%`}}/><b data-notr>{`${pct(q)}%`}</b></span>}{can&&<span className="upl-i ico" aria-hidden="true">{"\uE060"}</span>}</React.Fragment>
            :<span className="c-2">Shows at +12</span>}</button>})}
      {line>=0&&item.allSubStats[line]&&(()=>{const s=item.allSubStats[line],c=reforgeCeil(item,line);return <div className="upr inset">
        <div className="fs-sm row jc-sb gap-2 wrap"><span><b>Turn it into</b> <span className="c-2">{`Quality 0–${pct(c)}%`}</span></span><span><span className="item-ic">{"\uE060"}</span> <b data-notr>{nR}</b></span></div>
        {last&&last.i===line&&<div className="fs-sm" role="status"><span data-notr>{`${STAT_LABEL[last.key]} ${r1(last.val)} → `}</span><b data-notr>{`${STAT_LABEL[s.key]} ${r1(subStatValue(item,s))}`}</b></div>}
        <div className="upr-g">{ALL_STATS.filter(k=>canReforge(item,line,k)).map(k=>{const[lo,hi]=reforgeRange(item,line,k),e=item.enhanced?ENHANCE_K:1;return <button key={k} className={`btn btn--sm${k===s.key?" is-same":""}`} disabled={locked||nR<1} onClick={()=>reforge(k)}><span data-notr>{STAT_LABEL[k]}</span><span className="fs-xs c-2" data-notr>{lo===hi?r1(lo*e):`${r1(lo*e)}–${r1(hi*e)}`}</span></button>})}</div></div>})()}
    </div></div>}
