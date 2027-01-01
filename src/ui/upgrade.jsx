// v1.1.4: one window for everything that is done to a piece of gear. Left: the piece, its level and the stones. Right: its lines.
// Reforge turns one line of a +15 piece into a stat of your choice and says beforehand what it can become. v1.1.5: the quality behind that range is only
// a number the game counts with; it is not shown.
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
  return <Win title={is15?"Enhance and reforge":"Upgrade"} label="Upgrade" size="l" cls="up-modal" help={is15?(line>=0||item.enhanced?"b:reforge":"b:enhance"):"b:upgrade"} onClose={onClose}><div className="upb">
    <div className="upb-l"><div className="upb-h"><DetHead it={item} worn={source==="equip"}/></div>
      <div className="upb-lv"><span className="fs-sm">{`Level ${lv} / ${max}`}</span><span className="bar"><i style={{width:`${lv/max*100}%`}}/></span><span className="fs-xs c-2"><span>Dust</span> <b data-notr>{dust}</b></span></div>
      {lv<max?<div className="upb-b">{steps.map(to=>{const c=costTo(to);return <button key={to} className="btn btn--sm" disabled={locked||dust<c} onClick={()=>goTo(to)}><b data-notr>{`+${to}`}</b><span className="fs-xs c-2" data-notr>{` ${c}💠`}</span></button>})}</div>
        :<div className="upb-e"><div className="mw0"><b className="fs-sm">{item.enhanced?"Enhanced ✦":"Enhance"}</b><span className="fs-xs c-2">{item.enhanced?"Every line is 8% higher":"Every line +8%, once"}</span></div>
          {!item.enhanced&&is15&&<button className="btn btn--sm" disabled={locked||nE<cost} onClick={()=>onEnhance(eq,inv)}><span className="item-ic">{"\uE05F"}</span> <span>Enhance</span> <b data-notr>{`${nE}/${cost}`}</b></button>}</div>}
      {is15&&<div className="upb-r fs-xs c-2">{item.rfK?`This line changes only between ${STAT_LABEL[item.rfK[0]]} and ${STAT_LABEL[item.rfK[1]]}`:line>=0&&item.allSubStats[line]?`Choose with care: later the line only changes between ${STAT_LABEL[item.allSubStats[line].key]} and the stat you pick now.`:taken?"Only the line you already reforged can change again.":"Pick a line on the right to reforge it. One line per piece."}</div>}
    </div>
    <div className="upb-s">
      <div className="wb-m"><span>{STAT_LABEL[item.mainStat]}</span><b data-notr>{r1(mainStatValue(item))}</b></div>
      {(item.allSubStats||[]).map((s,i)=>{const can=rf(i);
        return <button key={i} className={`upl${line===i?" on":""}${i>=vis?" off":""}`} disabled={!can} aria-pressed={line===i} onClick={()=>{setLine(line===i?-1:i);setLast(null)}}>
          {i<vis?<React.Fragment><span className="upl-n">{STAT_LABEL[s.key]}</span><span className="upl-r" data-notr aria-label={`${s.rolls||0} upgrades`}>{"•".repeat(s.rolls||0)}</span>{can&&<span className="upl-i ico" aria-hidden="true">{"\uE060"}</span>}<b className="upl-v" data-notr>{r1(subStatValue(item,s))}</b></React.Fragment>
            :<span className="c-2">Shows at +12</span>}</button>})}
      {line>=0&&item.allSubStats[line]&&(()=>{const s=item.allSubStats[line];return <div className="upr inset">
        <div className="fs-sm row jc-sb gap-2 wrap"><b>Turn it into</b><span><span className="item-ic">{"\uE060"}</span> <b data-notr>{nR}</b></span></div>
        {last&&last.i===line&&<div className="fs-sm" role="status"><span data-notr>{`${STAT_LABEL[last.key]} ${r1(last.val)} → `}</span><b data-notr>{`${STAT_LABEL[s.key]} ${r1(subStatValue(item,s))}`}</b></div>}
        <div className="upr-g">{ALL_STATS.filter(k=>canReforge(item,line,k)).map(k=>{const[lo,hi]=reforgeRange(item,line,k),e=item.enhanced?ENHANCE_K:1;return <button key={k} className={`btn btn--sm${k===s.key?" is-same":""}`} disabled={locked||nR<1} onClick={()=>reforge(k)}><span data-notr>{STAT_LABEL[k]}</span><span className="fs-xs c-2" data-notr>{lo===hi?r1(lo*e):`${r1(lo*e)}–${r1(hi*e)}`}</span></button>})}</div></div>})()}
    </div></div></Win>}

// v1.1.7k: up to twenty pieces of gear raised in one go. Every chosen piece says how far it will come with the dust there is, so nothing has to be reckoned beforehand
function BulkUpModal({run,locked,onRun,onClose}){
  const[pick,setPick]=useState([]),[to,setTo]=useState(15),[kind,setKind]=useState("all"),[dry,setDry]=useState(false);useEffect(()=>setDry(false),[pick,to,kind]);
  const all=useMemo(()=>{const can=e=>e&&e.type==="equip"&&(e.level||0)<(RARITY_CONFIG[e.rarity]?.maxLv||15),r=e=>RARITIES.indexOf(e.rarity);
    return[...run.equips.filter(can).map(e=>({e,worn:1})),...run.inventory.filter(can).sort((a,b)=>!a.locked!==!b.locked?a.locked?-1:1:r(b)-r(a)||(b.level||0)-(a.level||0)||calcGearScore(b)-calcGearScore(a)).map(e=>({e}))]},[run.equips,run.inventory]);
  const ids=new Set(all.map(x=>x.e.id)),on=pick.filter(id=>ids.has(id)),list=all.filter(x=>kind==="all"||x.e.slot===kind),seen=usePortions(list.length),plan=bulkPlan(run,on,to),at=new Map(plan.list.map(x=>[x.id,x]));
  const count={};all.forEach(x=>{count[x.e.slot]=(count[x.e.slot]||0)+1});const full=on.length>=BULK_MAX;
  // only pieces the dust can still raise are added for the player
  const grow=L=>{const o=[...on];let n=plan.n;for(const x of L){if(o.length>=BULK_MAX)break;if(o.includes(x.e.id))continue;const k=bulkPlan(run,[...o,x.e.id],to).n;if(k>n){o.push(x.e.id);n=k}}return o};
  const more=L=>{const o=grow(L);if(o.length>on.length)setPick(o);else setDry(true)},short=EQUIP_SLOTS.filter(s=>(plan.need[s.id]||0)>(plan.use[s.id]||0));
  return <Win title="Upgrade many" label="Upgrade many pieces" size="l" cls="bu-modal" help="b:upgrade" onClose={onClose} note={<span className="bu-n"><b data-notr>{`${on.length} / ${BULK_MAX}`}</b> <span>chosen</span></span>}
    foot={<React.Fragment><button className="btn" disabled={!on.length} onClick={()=>setPick([])}>Clear choice</button><button className="btn btn--primary" disabled={locked||!plan.n} onClick={()=>onRun(on,to,plan.n)}>{plan.n?`Upgrade ${plan.n} pieces`:"Upgrade"}</button></React.Fragment>}>
    <div className="bu"><div className="bu-l"><SlotSeg value={kind} count={count} onPick={setKind}/>
        <div className="row gap-1"><button className="btn btn--sm f1" disabled={full||!all.some(x=>x.worn&&!on.includes(x.e.id))} onClick={()=>more(all.filter(x=>x.worn))}>Add worn pieces</button><button className="btn btn--sm f1" disabled={full||!list.some(x=>!on.includes(x.e.id))} onClick={()=>more(list)}>{`Fill up to ${BULK_MAX}`}</button></div>
        {list.length?<div className="bag-grid bu-g">{list.slice(0,seen).map(({e,worn})=>{const p=at.get(e.id);return <div key={e.id} className={`bu-c${p?" on":""}${p&&p.to<p.want?" short":""}`}><ItemCell item={e} sel={!!p} dim={full&&!p} hold={()=>itemSheet(e)} onClick={()=>setPick(p?on.filter(x=>x!==e.id):full?on:[...on,e.id])}/>
            {worn&&!p&&<span className="bu-w">Worn</span>}{p&&<span className="bu-t" data-notr>{p.to>p.from?`+${p.from}→${p.to}`:`+${p.from}`}</span>}</div>})}</div>
          :<div className="bag-empty">Nothing here can be upgraded further.</div>}</div>
      <div className="bu-r"><div className="fs-sm b">Upgrade to</div><div className="seg bu-to" role="group" aria-label="Upgrade to">{[3,6,9,12,15].map(l=><button key={l} className={`btn btn--sm${to===l?" is-sel":""}`} aria-pressed={to===l} onClick={()=>setTo(l)} data-notr>{`+${l}`}</button>)}</div>
        <div className="bu-d"><div className="bu-dh fs-xs c-2"><span>Dust</span><span>Used</span><span>Left</span></div>{EQUIP_SLOTS.map(s=>{const u=plan.use[s.id]||0,lack=short.includes(s);return <div key={s.id} className={lack?"lack":""} title={s.name}><span className="ico" data-notr>{s.icon}</span><b data-notr>{u||"–"}</b><span data-notr>{(run.dustStore[s.id]||0)-u}</span></div>})}</div>
        <div className="fs-xs c-2 bu-s" role="status">{dry?"No dust left for another piece here.":short.length?"Not enough dust for some pieces. Those chosen first go first, and each rises as far as the dust lasts.":"Each piece rises to the chosen level, or to the highest its rarity allows."}</div></div></div></Win>}
