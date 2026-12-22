const STAT_FULL={HP:"Health",ATK:"Attack",DEF:"Defense",SPD:"Speed",CRT:"Crit Rate",CDM:"Crit Damage",EFF:"Effectiveness",RES:"Effect Resistance"};
// v1.1.2f: every number a fight uses, as rows (name on the left, value on the right). Secondary stats show only when the hero has them.
const STAT_EXTRA=[["dmgPct","Damage Bonus"],["pierce","Armor Penetration"],["lifesteal","Lifesteal"],["dmgReduce","Damage Reduction"],["dodge","Dodge"],
  ["counter","Counter Chance"],["reflect","Reflect"],["hpRegen","HP Regen per Turn"],["shieldPct","Starting Shield"],["healPow","Healing Bonus"],["dotDmg","Damage over Time"],
  ["burnDmg","Burn Damage"],["elemCrit","Element Crit"],["defAtk","DEF to ATK"],["highHpAtk","ATK at High HP"],["armorShred","Armor Shred"],["defBreak","DEF Break"],
  ["dualAtk","Double Strike"],["extraTurn","Extra Turn"],["fortify","Fortify"],["nullifyOnDodge","Nullify on Dodge"],["dotSlow","Slow from DoT"],["debuffDur","Debuff Duration"],["burnTaken","Burn Taken"]];
function statRows({equips,stage=1,cl=1,buffs,mastery,martial}){
  const cs=combatStats(equips,buffs,mastery),mp=martialPassives(martial);
  const core=[["HP",calcMaxHp(equips,stage,cl,buffs,mastery),"hp"],["ATK",calcAtk(equips,stage,cl,buffs,mastery),"atk"],["DEF",calcDef(equips,cl,buffs,mastery),"def"],
    ["SPD",playerSpdOf(equips,buffs,mastery,martial),"spd"],["CRT",Math.min(calcCritR(equips,buffs,mastery),100),"critR","%"],["CDM",calcCritD(equips,buffs,mastery),"critD","%"],
    ["EFF",calcEff(equips,buffs,mastery),"eff","%"],["RES",calcEffRes(equips,buffs,mastery),"effRes","%"]].map(([k,v,id,u])=>({id,label:STAT_FULL[k],v:Math.round(v),u:u||""}));
  const ex={...cs,dmgReduce:Math.min(50,cs.dmgReduce+mp.dmgReduce),counter:clamp(cs.counter+mp.counterChance,0,100)};
  const extra=STAT_EXTRA.map(([id,label])=>({id,label,v:Math.round((ex[id]||0)*10)/10,u:"%"})).filter(r=>r.v);
  return{core,extra}}
function StatRows({P,pre}){const{core,extra}=statRows(P);const pv={};if(pre){const q=statRows(pre);[...q.core,...q.extra].forEach(r=>pv[r.id]=r.v)}
  const row=r=>{const d=pre?Math.round(((pv[r.id]||0)-r.v)*10)/10:0;
    return <div key={r.id} className="stl-r"><span className="stl-k">{r.label}</span><span className="stl-v">{`${r.v}${r.u}`}{d!==0&&<span className="stl-d" style={{color:d>0?"var(--hp)":"var(--danger)"}}>{`${d>0?"+":""}${d}${r.u}`}</span>}</span></div>};
  return <div className="stl">{core.map(row)}{extra.length>0&&<div className="stl-h fs-xs c-2">Combat</div>}{extra.map(row)}</div>}
function StatsPanel({run,hoverEquip,showLv=true}){
  const{equips,stage,martial,cl,buffs,mastery,elemId,masteryLv}=run;
  const calc=(eq)=>({hp:calcMaxHp(eq,stage,cl,buffs,mastery),atk:calcAtk(eq,stage,cl,buffs,mastery),def:calcDef(eq,cl,buffs,mastery),
    spd:calcSpd(eq,buffs,mastery),critR:Math.min(calcCritR(eq,buffs,mastery),100),critD:calcCritD(eq,buffs,mastery),
    eff:calcEff(eq,buffs,mastery),effRes:calcEffRes(eq,buffs,mastery),cp:powerOf({...run,equips:eq})});
  const cur=calc(equips);
  let pre=null,hoverPre=null;
  if(hoverEquip&&hoverEquip.type==="equip"){const si=EQUIP_SLOTS.findIndex(sl=>sl.id===hoverEquip.slot);
    if(si>=0){const te=[...equips];te[si]=hoverEquip;pre=calc(te);hoverPre=te}}
  const{activeNames}=getSetBonuses(equips);
  // v6.4.4.2: Dynamic max references for bar scaling
  // v6.6.5: Extended stats display
  const maxRefs={};
  const rows=[{l:"HP",v:cur.hp,c:"var(--text)",k:"hp",max:maxRefs.hp},{l:"ATK",v:cur.atk,c:"var(--text)",k:"atk",max:maxRefs.atk},
    {l:"DEF",v:cur.def,c:"var(--text)",k:"def",max:maxRefs.def},{l:"SPD",v:cur.spd,c:"var(--text)",k:"spd",max:maxRefs.spd},
    {l:"CRT",v:`${cur.critR}%`,c:"var(--text)",k:"critR",n:cur.critR,max:maxRefs.critR},
    {l:"CDM",v:`${cur.critD}%`,c:"var(--text)",k:"critD",n:cur.critD,max:maxRefs.critD},
    {l:"EFF",v:`${cur.eff}%`,c:"var(--text)",k:"eff",n:cur.eff,max:maxRefs.eff},
    {l:"RES",v:`${cur.effRes}%`,c:"var(--text)",k:"effRes",n:cur.effRes,max:maxRefs.effRes}];
  return(<div className="fs-md">
    {/* CP Summary */}
    <div className="row ai-c jc-sb mb-1">
      <span className="fs-xs c-g b">{`Power ${cur.cp}`}</span>
      {showLv&&<span className="fs-xs c-1">Lv.{run.cl||1} · {REALMS[REALM_RANK(run.cl||1)]}</span>}
    </div>
    {activeNames.length>0&&<div className="row gap-1 wrap mb-1">
      {activeNames.map((n,i)=><span key={i} style={{fontSize:"var(--fs-xs)",color:"var(--text)",background:"var(--inset)",border:"1px solid var(--line)",borderRadius:4,padding:"1px 5px",fontWeight:600}}>{n}</span>)}</div>}
    {/* v1.1.2f: all fight numbers as rows */}
    <StatRows P={{equips,stage,cl,buffs,mastery,martial}} pre={hoverPre?{equips:hoverPre,stage,cl,buffs,mastery,martial}:null}/>
    {/* Base stats breakdown */}
    <div style={{display:"flex",gap:4,marginTop:5,paddingTop:4,borderTop:"1px solid var(--line)",flexWrap:"wrap"}}>
      <span className="fs-xs c-3">Base: HP {Math.floor(250+(run.stage||1)*18)} ATK {Math.floor(12+(run.stage||1)*3.5)} SPD 100</span>
      <span className="fs-xs c-3">Gear: +{Math.round((getEquipStats(equips).atkPct||0))}%ATK +{Math.round((getEquipStats(equips).hpPct||0))}%HP</span>
    </div>
  </div>)}

function PathPanel({run,onChangeElem,onBreakthrough}){
  const[pathTip,setPathTip]=useState(null);const[pathTipPos,setPathTipPos]=useState({x:0,y:0});
  const{elemId,masteryLv=0,masteryExp=0,resetPills=0,phase,cl,exp,pills}=run;
  const rr=REALM_RANK(cl||1);const expNeed=EXP_FOR(cl||1);
  const atBreak=(cl||1)%10===0&&(cl||1)<MAX_CHAR_LV;const pillForRank=pills?.find(p=>p.rank===rr);const canBreak=atBreak&&pillForRank;
  const el=ELEM_MAP[elemId];const mlv=masteryLv||0;const mexp=masteryExp||0;
  const needExp=mlv<MAX_MASTERY?MASTERY_EXP_FOR(mlv):0;
  return(<div style={{fontSize:"var(--fs-sm)"}}>
    {/* Realm & Breakthrough */}
    <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6,padding:"4px 8px",background:"var(--inset)",borderRadius:8}}>
      <div style={{width:6,height:6,borderRadius:"50%",background:C.gold,boxShadow:`0 0 5px ${C.gold}`}}/>
      <div className="f1">
        <div className="fs-sm c-g b">{REALMS[rr]}<span> · </span>{`Lv.${cl||1}`}</div>
        <div className="fs-xs c-1 mt-1">EXP {(cl||1)<MAX_CHAR_LV?`${exp||0} / ${expNeed}`:"MAX"} · Proficiency Lv.{mlv}{mlv<MAX_MASTERY?` (${mexp} / ${needExp})`:""}</div>
        {(cl||1)<MAX_CHAR_LV&&<div className="fs-xs c-2 mt-1"><span className="item-ic">{PILL_ICONS[rr]}</span>{` ${PILL_NAMES[rr]} ×${pillCount(run,rr)} · `}{`rank-up at Lv.${(rr+1)*10}`}</div>}
      </div>
      {canBreak&&<button onClick={onBreakthrough} className="btn btn--sm">{pillForRank.icon} Rank-up</button>}
    </div>
    {/* Node tooltip */}
    {pathTip&&<div style={{position:"fixed",zIndex:9999,left:Math.min(pathTipPos.x+12,window.innerWidth-260),top:Math.max(8,pathTipPos.y-8),
      pointerEvents:"none",background:"var(--inset)",border:"1px solid "+(pathTip.color||"var(--line)")+"44",borderRadius:8,
      padding:"8px 10px",maxWidth:250,boxShadow:"none"}}>
      <div className="fs-xs c-1 b mb-1">{pathTip.label}</div>
      <div className="fs-xs c-1">{pathTip.desc}</div>
    </div>}
    {/* v6.6.5: 5 GONFALON FLAGS */}
    {el&&(()=>{
      const fl=run.factionLevels||{fire:0,water:0,wood:0,earth:0,metal:0};
      const counteredElem=ELEM_COUNTER_MAP[elemId];
      // v1.0.1: single shared table (FACTION_HATRED, module level)
      const NEG_DESC=FACTION_HATRED[counteredElem]||FACTION_HATRED_FALLBACK;
      const FlagSVG=({eData,level,isActive,isCountered})=>{
        const lv=level||0;const col=eData?.color||"#888";
        const tipLines=[];
        if(isActive&&lv>0){(eData.masteryBonus||[]).filter(mb=>lv>=mb.lv).forEach(mb=>tipLines.push("Lv."+mb.lv+": "+mb.desc))}
        if(isCountered&&lv<0){const absLv=Math.abs(lv);Object.entries(NEG_DESC).filter(([k])=>absLv>=parseInt(k)).forEach(([k,d])=>tipLines.push("Lv."+k+": "+d))}
        const tipText=tipLines.join("\n")||(lv>0?"Favor — no milestones reached yet":lv<0?"Rivalry — no penalties yet":"Neutral faction");
        return(<div style={{display:"flex",cursor:"help",flex:1,minWidth:0}}
          onMouseEnter={ev=>{setPathTip({label:`${eData?.icon||""} ${eData?.name||""} ${lv>=0?"+"+lv:lv}`,desc:tipText,color:col});setPathTipPos({x:ev.clientX,y:ev.clientY})}}
          onMouseLeave={()=>setPathTip(null)}
          onClick={ev=>{ev.stopPropagation();setPathTip(t=>t&&t.label.includes(eData?.name)?null:{label:`${eData?.icon||""} ${eData?.name||""} ${lv>=0?"+"+lv:lv}`,desc:tipText,color:col});setPathTipPos({x:ev.clientX,y:ev.clientY})}}>
          {/* v1.0.6: a tap shows the same milestones the mouse shows on hover */}
          {/* v1.0.5: faction tag in the Kim Dạ kit — element shows only in the frame, text stays one colour */}
          <div className={`fac el--${eData.id}${isActive?" on":""}${isCountered?" foe":""}`}>
            <span className="fac-i">{eData?.icon}</span>
            <span className="fac-v">{lv>=0?"+"+lv:lv}</span>
            <span className="fac-n">{eData?.name}</span>
          </div>
        </div>)};
      return(<div className="row col gap-1 mt-1">
        <div style={{display:"flex",alignItems:"center",gap:4,padding:"3px 6px",background:"var(--inset)",borderRadius:4}}>
          <span className="fs-md">{el.icon}</span>
          <span className="fs-xs c-1 b">{`${el.name} Faction`}</span>
          <div className="f1"/>
          {resetPills>0&&phase!=="combat"&&<button onClick={onChangeElem} className="btn" style={{fontSize:"var(--fs-xs)",padding:"1px 5px"}}>🔮 Change</button>}
        </div>
        <div style={{display:"flex",justifyContent:"space-between",gap:4,padding:"8px 4px"}}>
          {ELEMENTS.map(e=><FlagSVG key={e.id} eData={e} level={fl[e.id]||0} isActive={e.id===elemId} isCountered={e.id===counteredElem}/>)}
        </div>
      </div>)})()}
  </div>)}

