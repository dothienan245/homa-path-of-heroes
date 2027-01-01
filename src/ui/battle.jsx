// v1.0.3: top navigation icons — one stroke style, coloured by CSS (currentColor) so the whole row matches
const NAV_ICON={
  battle:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M9.5 6.5 13 3h3v3l-3.5 3.5"/><path d="M5 14l4 4"/><path d="M7 17l-3 3"/></svg>,
  gear:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>,
  hero:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-1a7 7 0 0 1 14 0v1"/><path d="M12 11v3"/></svg>,
  arts:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6"/><path d="M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2"/><path d="M8 8h7M8 12h7M8 16h4"/></svg>,
  book:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/></svg>,
  settings:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>,
  menu:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>,
};
// v1.0.8: the battle screen has the same six tabs as the main menu (Factions read-only, Shop buys into this run)
const NAV_TABS=[{k:"battle",l:"Battle",key:"Q"},{k:"hero",l:"Character",key:"W"},{k:"arts",l:"Martial Arts",key:"E"},{k:"faction",l:"Factions",key:"R"},{k:"shop",l:"Shop",key:"T"},{k:"book",l:"Encyclopedia",key:"Y"},{k:"board",l:"Hero Board",key:"U"}];   // v1.1.3b: the Hero Board stays in the bar during battles (view only)
const TAB_KEYS={q:"battle",w:"hero",e:"arts",r:"faction",t:"shop",y:"book",u:"board"};   // v1.0.6: keyboard shortcuts for the main tabs (left-hand row, same order as the bar)
// the key as it stands on the keyboard: a Vietnamese typing tool (Telex) turns W into ư before the page sees it
const tabKey=ev=>{const c=/^Key([A-Z])$/.exec(ev.code||"");const k=c?c[1].toLowerCase():ev.key.toLowerCase();return k==="ư"?"w":k};
const tabIn=(run,t)=>run.replay?t==="battle"||t==="board":run.mode!=="pvp"&&run.mode!=="season"||t==="battle"||t==="board"||t==="book";   // v1.1.4d: a duel and the season boss are fought by a copy; nothing of it can be changed
const TAB_ROW=Object.keys(TAB_KEYS);   // v1.1.3f: the same row opens the tabs of the main menu

// v1.0.4: HP is the only bar in the game
function HpBar({hp,max,shield,h=8,ghost=0}){
  const pct=max>0?Math.max(0,Math.min(100,hp/max*100)):0;
  const g=max>0&&ghost>0?Math.min(pct,ghost/max*100):0;   // v1.0.7 (A2): HP the selected skill would remove
  return <div className="hpbar" style={{height:h}}>
    <div className={`${pct>25?"hp-ok":"hp-low"}`} style={{width:`${pct}%`}}/>
    {g>0&&<div className="ghost" style={{left:`${pct-g}%`,width:`${g}%`}}/>}
    {(shield||0)>0&&<div className="hpbar-sh" style={{width:`${Math.min(100,shield/max*100)}%`}}/>}
  </div>;
}

// v1.0.4: actor card — the only place a unit's HP is shown (left = your side, right = the target)
function ActorCard({side,name,icon,elemId,hp,maxHp,shield,fx,info,acting,sub,ghost,codex}){
  const[open,setOpen]=useState(false);
  return <div ref={holdRef(()=>unitSheet({name,icon,hp,maxHp,shield,info,fx,codex}))} className={`panel actor-card ${side}${acting?" acting":""}`} data-codex={codex}>
    <div className="ac-head">
      <span className={`medal el--${elemId||"none"} medal--36`}>{icon}</span>
      <div className="f1 mw0">
        <div className="ac-name" data-notr={side==="left"?"":undefined}><ElemDot elem={elemId}/><span className="cut">{name}</span></div>
        <div className="ac-sub">{sub||"\u00a0"}</div>
      </div>
      <button className="btn btn--icon ac-i" onClick={()=>setOpen(!open)} aria-label="Info" aria-expanded={open}><span className="ico" aria-hidden="true">{"\uE0A5"}</span></button>
    </div>
    {/* v1.0.6: the HP block holds the unit's effects — chips sit right on top of the bar */}
    <div className="ac-hp">
      <HpBar hp={hp} max={maxHp} shield={shield} h={10} ghost={ghost}/>
      <div className="ac-foot"><div className="ac-nums"><span>{`HP ${Math.ceil(hp)}${(shield||0)>0?` +${Math.round(shield)}`:""} / ${Math.round(maxHp)}`}</span>{ghost>0&&<span className="ghost-txt">{`−${ghost}`}</span>}</div><EffectRow list={fx}/></div>
    </div>
    {open&&<div className="panel ac-pop">{info.map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}
      {codex&&<button className="btn btn--sm cx-open" onClick={()=>openCodex(codex)}>📖 Encyclopedia</button>}</div>}
  </div>;
}

// v1.0.4: CR gauge in the Epic Seven style — round portraits slide along one track towards the turn mark
function CrBar({run}){
  const units=[{key:"player",icon:<HeroFace elem={run.elemId||run.elem?.id}/>,cr:run.pCR||0,pl:true,name:"Player"}];
  run.enemies.forEach(e=>{if(e.hp>0)units.push({key:e.id,icon:foeIcon(e),cr:e.cr||0,pl:false,name:e.name})});
  const next=run.phase==="combat"?predictTurns(run,1)[0]:null;
  // portraits that sit on top of each other are lifted up and down a little
  // portraits that land on the same spot stack sideways, the one acting first in front (like a deck of cards)
  const sorted=[...units].sort((a,b)=>b.cr-a.cr||(a.key===next?-1:b.key===next?1:0));const shift={},z={};let prevP=999,stack=0;
  const gap=typeof window!=="undefined"&&window.innerWidth<720?14:6;   // v1.0.5: a phone track is short, so portraits touch sooner
  sorted.forEach((u,i)=>{const p=Math.max(0,Math.min(100,u.cr));if(prevP-p<gap){stack++}else stack=0;shift[u.key]=stack*-22;z[u.key]=50-i;prevP=p});
  // v1.1.3h: a pile at the start of the track leans to the right instead, so it no longer covers the stage and wave
  const W=typeof window!=="undefined"?Math.max(300,window.innerWidth-260):1000;const over=Math.max(0,...sorted.map(u=>-(shift[u.key]+Math.max(0,Math.min(100,u.cr))/100*W)));if(over>0)sorted.forEach(u=>{if(Math.max(0,u.cr)/100*W<over+30)shift[u.key]+=over});
  return <div className="panel crbar">
    <div className="cr-info">
      <span className="cr-round ph-x">Round {Math.max(1,run._roundNum||1)}</span>
      <span className="cr-stage">{run.mode==="pvp"?`Duel · turn ${(run._playerTurns||0)+1}`:run.mode==="season"?`Season boss · turn ${Math.min(run.sea?.max||SEASON.maxActs,(run._playerTurns||0)+1)}/${run.sea?.max||SEASON.maxActs}`:run.mode.startsWith("hunt_")?`${MODES[run.mode].name} · Wave ${run.wave}/${run.tw}`:`Stage ${run.stage} · Wave ${run.wave}/${run.tw}`}</span>
      {run.replay&&<span className="cr-rp"><b className="rp-t">Replay</b> <span data-notr>{run.replay.name}</span></span>}
      {isMilestoneStage(run.mode,run.stage)&&<span className="ms-tag">Milestone</span>}
    </div>
    <div className="cr-track">
      <div className="cr-line">{[25,50,75].map(t=><span key={t} className="cr-tick" style={{left:`${t}%`}}/>)}</div>
      {units.map(u=>{const p=Math.max(0,Math.min(100,u.cr));
        return <span key={u.key} title={`${u.name} · CR ${Math.floor(u.cr)}`}
          className={`cr-unit ${u.pl?"pl":"en"}${next===u.key?" now":""}${u.cr<0?" low":""}${shift[u.key]!==0?" stk":""}`} tabIndex={0} data-key={u.key}
           style={{left:`calc(18px + (100% - 36px) * ${p/100} + ${shift[u.key]}px)`,zIndex:z[u.key],"--cx-shift":p<7?"16px":p>93?"-20px":"0px"}} onTouchStart={e=>{const t=e.currentTarget;t.classList.add("hold");clearTimeout(t._h)}} onTouchEnd={e=>{const t=e.currentTarget;t._h=setTimeout(()=>t.classList.remove("hold"),900)}}>{u.icon}
          <span className="cr-pct">{Math.floor(u.cr)}</span></span>})}
    </div>
  </div>;
}

// v1.0.7 (A1): what an enemy will do on its next turn. The enemy AI picks without randomness, so this is what it will use
// unless the fight changes first (e.g. its HP drops under 40% and a heal becomes its choice).
function enemyIntent(e,run){
  if(!e||e.hp<=0)return null;if(e.stunned)return{icon:"💫",name:"Stunned",kind:"skip"};
  if(e.hero)return{icon:"⚔",name:"Follows its owner's skill plan",kind:"atk"};
  const skills=e.skills||[{name:"Action",cd:0,mult:1.0,aoe:false}];const cds=e.skillCds||skills.map(()=>0);
  if(e.season&&skills[seasonSkill(e)].open)return{icon:"◯",name:skills[seasonSkill(e)].name,kind:"open",fx:"(takes 50% more damage)"};
  const sk=e.season?skills[seasonSkill(e)]:skills[(e.provoked||0)>0?0:chooseEnemySkill(e,skills,cds)]||skills[0];
  const kind=sk.heal?"heal":sk.buff?"buff":sk.aoe?"aoe":"atk";
  const icon={heal:"✚",buff:"▲",aoe:"✸",atk:"⚔"}[kind];
  const fx=sk.buff&&EFFECTS[sk.buff]?`(${EFFECTS[sk.buff].name})`:sk.heal?`(+${sk.heal}% HP)`:"";
  // v1.0.8: estimated damage to the player and the chance of the effect it carries
  let dmg=null,eff=null;
  if(run&&(sk.mult||0)>0&&!sk.heal&&!sk.buff){
    const cs0=combatStats(run.equips,run.buffs,run.mastery);const mp=martialPassives(run.martial);
    const dr=Math.min(50,cs0.dmgReduce+mp.dmgReduce)/100;
    const def=calcDef(run.equips,run.cl||1,run.buffs,run.mastery)+((run.defBuff||0)>0?(run.defBuffAmt||0):0);
    let a=Math.floor(e.atk*sk.mult*furyMult(run));if(e.enraged)a=Math.floor(a*1.1);if((e.atkUp||0)>0)a=Math.floor(a*1.1);
    if((e.atkDown||0)>0)a=Math.floor(a*(1-(e.atkDownPct||12)/100));
    dmg=Math.max(1,Math.floor(afterDef(a,sk.pierce?0:def)*(1-dr)));
    if(sk.eff&&EFFECTS[sk.eff]){const res=calcEffRes(run.equips,run.buffs,run.mastery);const base=sk.effC||0;
      eff={id:sk.eff,icon:EFFECTS[sk.eff].icon,name:EFFECTS[sk.eff].name,chance:Math.round(Math.max(Math.min(base,15),base-res))}}}
  else if(sk.eff&&EFFECTS[sk.eff])eff={id:sk.eff,icon:EFFECTS[sk.eff].icon,name:EFFECTS[sk.eff].name,chance:null};
  const lethal=dmg!=null&&run&&dmg>=(run.hp+(run.shield||0));
  return{icon,name:sk.name||"Action",mult:(sk.mult||0)>0?`×${sk.mult}`:"",fx,kind,dmg,eff,lethal,dual:!!e.hasDualAtk};
}
// v1.0.8: compact on the battlefield (icon, damage, effect icon); full on the enemy card
function IntentTag({it,soon,full}){if(!it)return null;
  const tip=[`${it.name}${it.mult?" "+it.mult:""}`,it.dmg!=null?`≈${it.dmg} DMG${it.kind==="aoe"?" (all)":""}${it.dual?" · 30% to strike again":""}`:"",
    it.eff?`${it.eff.name}${it.eff.chance!=null?` ${it.eff.chance}%`:""}`:"",it.fx].filter(Boolean).join(" · ");
  return <span className={`intent${soon?" soon":""}${it.lethal?" lethal":""}${full?" full":""}`} title={tip} aria-label={tip}>
  <span>{it.icon}</span>{full&&<span>{it.name}</span>}{it.dmg!=null&&<b>{`≈${tellNum(it.dmg)}`}</b>}{full&&it.dmg!=null&&<span className="fs-xs">DMG</span>}
  {it.eff&&<span className="int-eff"><EffIcon id={it.eff.id}/>{full&&<span>{it.eff.name}</span>}{it.eff.chance!=null&&<span>{`${it.eff.chance}%`}</span>}</span>}
  {full&&it.fx&&<span>{it.fx}</span>}{it.dmg==null&&!full&&it.kind!=="atk"&&<span>{it.name}</span>}</span>}
// v1.1.3d (A): what stands over an enemy's head — HP and effects. The target shows all of them, the others the 3 that matter most.
const FX_ORDER=["stun","provoke","def_break","def_down","shred","def_up","enraged","atk_up","burn","poison","afterimage","heal_block","spd_down","atk_down","revive","reflect","dual_atk","aoe_resist"];
const fxRank=f=>{const i=FX_ORDER.indexOf(f.id);return i<0?99:i};
function FoeHead({e,target,ghost,lethal}){
  const fx=enemyEffects(e).filter(f=>f.id!=="shield").sort((a,b)=>fxRank(a)-fxRank(b));const show=target?fx:fx.slice(0,3),more=fx.length-show.length;
  return <div className={`u-head${target?" is-t":""}`}>
    {lethal&&<span className="u-warn" title="Its next hit can defeat you" aria-label="Its next hit can defeat you">!</span>}
    {target?<div className="uh-n"><span className="uh-w"><ElemDot elem={e.elemId}/><span>{e.name}</span></span><b data-notr>{`${tellNum(e.hp)}${(e.shield||0)>0?` +${tellNum(e.shield)}`:""}`}<span className="uh-mx">{` / ${tellNum(e.maxHp)}`}</span></b></div>:null}
    {target?<HpBar hp={e.hp} max={e.maxHp} shield={e.shield} h={9} ghost={ghost}/>:<div className="uh-b"><ElemDot elem={e.elemId}/><HpBar hp={e.hp} max={e.maxHp} shield={e.shield} h={7} ghost={ghost}/></div>}
    {fx.length>0&&<div className="uh-fx">{show.map(f=><EffectChip key={f.id} fx={f} size={target?undefined:"sm"}/>)}{more>0&&<span className="uh-m" data-notr>+{more}</span>}</div>}
  </div>}
// v1.1.3e: point at an enemy and its information opens right beside it (left of it, or right when there is no room), never over it.
// Read from the top: who it is, what it does next, its numbers, what lies on it.
function FoeTip({e,at,info,intent}){
  const ref=useRef(null);
  useLayoutEffect(()=>{const el=ref.current;if(!el||!at)return;const u=anchorBox(at);if(!u){el.style.visibility="hidden";return}const h=at.querySelector(".u-head")?.getBoundingClientRect(),W=window.innerWidth,H=window.innerHeight,w=el.offsetWidth,t=el.offsetHeight;
    const L=Math.min(u.left,h?h.left:u.left),R=Math.max(u.right,h?h.right:u.right),top=h?h.top:u.top,mid=(top+u.bottom)/2;
    // of the places that touch this enemy without covering it, take the one that hides least of the others
    const rest=[...document.querySelectorAll(".arena2 .unit:not(.dead),.arena2 .u-head,.boss-bar,.skills2,.controls")].filter(x=>x!==at&&!at.contains(x)).map(x=>{const me=x.matches(".unit.left"),pic=me&&x.querySelector(".hero-pic"),b=(pic||x).getBoundingClientRect(),k=pic?b.width*.1:0;return{left:b.left+k,right:b.right-k,top:b.top,bottom:b.bottom,w:me?4:1}});   // a drawn hero fills only the middle of its square
    let best=null;[L-w-12,R+12].forEach(x=>{if(x<6||x+w>W-6)return;[mid-t/2,u.bottom-t*.35,top-t*.65,u.bottom-t,top,top-t*.8,...rest.filter(b=>b.w>1).map(b=>b.top-t-4)].forEach((y0,i)=>{const y=Math.max(6,Math.min(y0,H-t-6));
      const c=rest.reduce((a,b)=>a+Math.max(0,Math.min(b.right,x+w)-Math.max(b.left,x))*Math.max(0,Math.min(b.bottom,y+t)-Math.max(b.top,y))*b.w,0)+i*40;if(!best||c<best.c)best={c,x,y}})});
    if(!best)best={x:Math.max(6,Math.min(L-w-12,W-w-6)),y:Math.max(6,Math.min(mid-t/2,H-t-6))};
    el.style.left=`${Math.round(best.x)}px`;el.style.top=`${Math.round(best.y)}px`;el.style.visibility="visible"});
  const fx=enemyEffects(e).sort((a,b)=>fxRank(a)-fxRank(b)),el=ELEM_MAP[e.elemId];
  return ReactDOM.createPortal(<div className="foe-tip" role="tooltip" ref={ref}>
    <div className="ft-h"><span className={`medal el--${e.elemId||"none"}`}>{el?.icon||"·"}</span><b>{e.name}</b><span className="c-2">{e.isMilestone?"Milestone Boss":e.isBoss?"Boss":e.isElite?"Elite":""}</span></div>
    {intent&&<div className="ft-n"><span className="ft-l">Next turn</span><IntentTag it={intent} full/></div>}
    <div className="ft-s">{!e.season&&<div><span>HP</span><b>{`${tellNum(e.hp)}${(e.shield||0)>0?` +${tellNum(e.shield)}`:""} / ${tellNum(e.maxHp)}`}</b></div>}{info.map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
    {fx.length>0&&<div className="ft-f"><span className="ft-l">Effects</span>{fx.map(f=>{const d=EFFECTS[f.id];return d&&<div key={f.id} className={d.kind==="debuff"?"bad":"good"}><span className="ico"><EffIcon id={f.id}/></span><span>{d.name}</span><b><span data-notr>{f.stacks>1?`×${f.stacks}`:""}</span>{f.turns>0?<span>{`${f.turns} turns`}</span>:null}</b></div>})}</div>}
  </div>,document.body)}
function BossBar({e,run,target,ghost,onPick,lethal}){
  const fx=enemyEffects(e).filter(f=>f.id!=="shield").sort((a,b)=>fxRank(a)-fxRank(b));
  // v1.1.4: one long slim bar in the middle of the top edge, no box: the seal, the name and the numbers over it, effects and the next move under it
  return <div className={`boss-bar${target?" is-t":""}`} onClick={onPick}>
    <span className={`medal bb-seal el--${e.elemId||"none"}`}>{foeIcon(e)}</span>
    <div className="bb-m">
      <div className="bb-h"><b className="bb-n"><ElemDot elem={e.elemId}/><span>{e.name}</span></b>{e.season?<span className="bb-s"><span>Damage</span> <span data-notr>{seasonDmg(run).toLocaleString("en-US")}</span></span>:<span className="bb-s" data-notr>{`${tellNum(e.hp)}${(e.shield||0)>0?` +${tellNum(e.shield)}`:""} / ${tellNum(e.maxHp)}`}</span>}</div>
      {e.season?<div className="bb-round" aria-hidden="true">{SEASON_ORDER.map((s,i)=><i key={i} className={`${s===2?"open":s===3?"big":""}${(e.turnN||0)%SEASON_ORDER.length===i?" on":""}`}/>)}</div>:<HpBar hp={e.hp} max={e.maxHp} shield={e.shield} h={14} ghost={ghost}/>}
      <div className="bb-f"><div className="uh-fx">{fx.map(f=><EffectChip key={f.id} fx={f}/>)}</div>{e.season&&e.turnN>0&&<span className="bb-rise" title="Its damage rises 12% with every turn it takes"><span>{`Boss turn ${e.turnN}`}</span> · <span>{`damage ×${riseOf(e)}`}</span></span>}{run.phase==="combat"&&<span className={`bb-i${lethal?" lethal":""}`}><span>Next turn:</span><IntentTag it={enemyIntent(e,run)} full/></span>}</div>
    </div>
  </div>}
const AUTO_ICON=<svg className="auto-i" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.2-4L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.2 4L20 15"/><path d="M20 20v-5h-5"/></svg>;
// the order Auto casts in: an arrow up and down beside a list, so it is not taken for Settings
const ORDER_ICON=<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4v16"/><path d="M3 7l3-3 3 3"/><path d="M3 17l3 3 3-3"/><path d="M13 6h8"/><path d="M13 12h6"/><path d="M13 18h4"/></svg>;
const FLAG_ICON=<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 21V4"/><path d="M6 5c4-2.4 7 2.4 12 0v8c-5 2.4-8-2.4-12 0"/></svg>;
// một cửa sổ mô tả duy nhất cho một chiêu: lời tả, hồi chiêu và mọi hiệu ứng nằm chung ở đây. Không nhận chuột, nên không bao giờ chắn nút
function SkillTip({m,art,at}){const ref=useRef(null);
  useLayoutEffect(()=>{const el=ref.current,r=anchorBox(at);if(!r){el.style.visibility="hidden";return}const w=el.offsetWidth,h=el.offsetHeight,W=innerWidth;el.style.left=`${Math.round(Math.max(8,Math.min(r.left+r.width/2-w/2,W-w-8)))}px`;el.style.top=`${Math.round(Math.max(8,r.top-h-12))}px`;el.style.visibility="visible"});
  const L=moveEffects(m);
  return ReactDOM.createPortal(<div className="sk-tip" role="tooltip" ref={ref}><div className="st-h"><b>{m.name}</b>{m.cd>0&&<span className="c-2">{`Cooldown ${m.cd}`}</span>}</div><p>{skillText(m,art)}</p>
    {L.length>0&&<ul>{L.map(f=><li key={f.id}><FxMark id={f.id}/><b>{EFFECTS[f.id].name}</b><span>{f.desc||EFFECTS[f.id].desc}</span></li>)}</ul>}</div>,document.body)}
function BattleView({onGiveUp,run,anim,castFx,onSkill,onNext,onTarget,onBreakthrough,onAutoToggle,onAutoSpeed,onHuntReplay,onShowSkillPlan,onPreviewSkill,previewMove,stageBanner,onMenu}){const[skTip,setSkTip]=useState(null);
  const{stage,hp,maxHp,equips,martial,phase,pCR,elem,cl,pills,autoMode,autoSpeed,targetIdx,buffs,mastery,wave,tw}=run;
  const fieldRef=useFieldSize();
  // v1.1.7i: the skills step aside when the wave is over; what was open over them closes with them and does not come back with the next wave
  useEffect(()=>{if(phase!=="combat"){setSkTip(null);onPreviewSkill&&onPreviewSkill(null)}},[phase]);
  const watch=!!run.replay;   // v1.1.4e: a battle being watched can only be watched: no skills, no targets, no Auto; the speed is all there is to choose
  const pReady=pCR>=100;const hasClone=!!(run.clone&&run.clone.hp>0);const heroIc=<HeroFace elem={elem?.id}/>;
  const rr=REALM_RANK(cl);
  const atBreak=cl%10===0&&cl<MAX_CHAR_LV;const pillForRank=pills?.find(p=>p.rank===rr);const canBreak=atBreak&&pillForRank&&run.mode!=="season"&&run.mode!=="pvp";
  const moves=martial?.moves||[DEFAULT_S1];
  const logRef=useRef(null);const[logView,setLogView]=useState("log");
  const[logOpen,setLogOpen]=useState(false); // v1.1.0: on phones the log stays folded until asked for
  // the newest line stands at the bottom and the line on top is a whole one: what is left over goes below the list
  useEffect(()=>{const fit=()=>{const el=logRef.current;if(!el)return;el.style.paddingBottom="";el.scrollTop=el.scrollHeight;const top=el.getBoundingClientRect().top;
    const cut=[...el.children].map(x=>x.getBoundingClientRect()).find(b=>b.top<top-1&&b.bottom>top+3);if(!cut||cut.height>=el.clientHeight)return;
    el.style.paddingBottom=`${parseFloat(getComputedStyle(el).paddingBottom)+cut.bottom-top-3}px`;el.scrollTop=el.scrollHeight};
    fit();const k=requestAnimationFrame(fit);return()=>cancelAnimationFrame(k)},[run.log[run.log.length-1]?.id,logView,logOpen]);   // once more when the words are translated: that changes how the lines wrap
  const tgt=run.enemies[targetIdx]?.hp>0?run.enemies[targetIdx]:run.enemies.find(e=>e.hp>0);
  const cs=combatStats(equips,buffs,mastery);
  const pSpd=run._adjustedPSpd||playerSpdOf(equips,buffs,mastery,martial);
  const pInfo=run.replay?[]:[["ATK",calcAtk(equips,stage,cl,buffs,mastery)],["DEF",calcDef(equips,cl,buffs,mastery)],["SPD",pSpd],["CR",Math.floor(pCR)],
    ["CRT",`${Math.min(100,calcCritR(equips,buffs,mastery))}%`],["CDM",`${calcCritD(equips,buffs,mastery)}%`],
    ["EFF",`${calcEff(equips,buffs,mastery)}%`],["RES",`${calcEffRes(equips,buffs,mastery)}%`],["Dodge",`${cs.dodge}%`],["Counter",`${cs.counter}%`]];
  const eInfo=e=>[["ATK",e.atk],["DEF",e.def||0],["SPD",e.spd],["CR",Math.floor(e.cr||0)],["RES",`${e.res||0}%`],["Element",e.elemId==="void"?"Void":ELEM_MAP[e.elemId]?.name||"—"]];
  const eFlash=run._eFlash;
  const hunt=run.mode?.startsWith?.("hunt_");
  const nextKey=phase==="combat"?predictTurns(run,1)[0]:null;
  // v1.0.7 (A2): HP the skill under the pointer would remove from the target (after its shield)
  const pm=previewMove!=null&&phase==="combat"&&pReady?moves[previewMove]:null;
  // v1.1.7i: on every enemy the skill reaches, each with the share it will really take (a skill on all enemies deals 70% to each)
  const foresee=(m,e)=>{let d=previewDmg(equips,stage,m,martial,e.elemId,elem?.id,maxHp/hpK(run),cl,buffs,mastery,{tgt:e,hpPct:hp/maxHp,atkDown:(run.pfx?.atkDown||0)>0,atkUp:(run.pfx?.atkUp||0)>0});
    if(m.aoe&&m.type!=="detonate")d=Math.floor(d*.7);if(e.hasAoeResist&&(m.aoe||m.semiAoe))d=Math.floor(d*.5);if((e.defBreakTurns||0)>0)d=Math.floor(d*1.5);return d};
  const reach=pm&&pm.power>0&&tgt?reachOf(pm,run.enemies,run.enemies.indexOf(tgt)):[],ghostOf=e=>reach.includes(e)?Math.min(e.hp,Math.max(0,foresee(pm,e)-(e.shield||0))):0;
  const ms=isMilestoneStage(run.mode,stage);
  const bossU=run.enemies.find(e=>e.hp>0&&(e.isBoss||isRival(e)));const inFight=phase==="combat";
  const[tipFoe,setTipFoe]=useState(null);const tf=tipFoe&&run.enemies.find(e=>e.id===tipFoe.id&&e.hp>0);const tipT=useRef(null);
  const foeIn=(e,el)=>{if(byTouch())return;clearTimeout(tipT.current);tipT.current=setTimeout(()=>setTipFoe({id:e.id,el}),180)},foeOut=()=>{clearTimeout(tipT.current);setTipFoe(null)};useEffect(()=>()=>clearTimeout(tipT.current),[]);
  const pw=useMemo(()=>powerOf(run),[run.equips,run.cl,run.buffs,run.martial,run.masteryLv,run.elemId]);
  return(<div className={`battle${watch?" is-watch":""}`} data-speed={autoSpeed===2?2:1}>
    <CrBar run={run}/>
    <div className="battle-main">
      <div className={`battle-left${inFight?"":" is-rest"}`}>
        {/* v1.1.3c: the field has depth — everyone stands on the same ground, staggered from front to back (positions: foeSpot) */}
        <div ref={fieldRef} className={`arena2${run.enemies.some(e=>e.isBoss&&!isRival(e))?" giant":""}`}>
          <div ref={holdRef(()=>unitSheet({name:run.heroName||"Player",icon:heroIc,hp,maxHp,shield:run.shield,info:pInfo,fx:playerEffects(run)}))} data-u="p" className={`unit left player${pReady&&phase==="combat"?" ready":""}`} title={run.heroName||"Player"} style={{"--ucol":elem?.color,...spotStyle(FIELD.hero)}}>
            <div className={`u-sprite an-${anim==="attacking"?"atk":anim==="casting"?"cast":"idle"}`}/>
          </div>
          {hasClone&&<div data-u="clone" className="unit left clone" title={`Shadow · ${run.clone.hp}/${run.clone.maxHp}`} style={{"--ucol":elem?.color,...spotStyle(FIELD.clone)}}>
            <div className="u-head clone-h"><div className="uh-n"><b data-notr>{`${run.clone.hp}${(run.clone.shield||0)>0?` +${run.clone.shield}`:""}/${run.clone.maxHp}`}</b>{run.clone.turnsLeft?<span>{`${run.clone.turnsLeft} turns`}</span>:null}</div><HpBar hp={run.clone.hp} max={run.clone.maxHp} shield={run.clone.shield} h={7}/></div>
            <div className="u-sprite"/>
          </div>}
          {run.enemies.map((e,i)=>{const alive=e.hp>0;const isT=tgt&&e.id===tgt.id;const acted=eFlash&&eFlash.id===e.id;
            return <div key={e.id} data-u={e.id} data-art={e.defId} className={`unit right enemy${e.isBoss?" boss":e.isElite?" elite":""}${FOE_ART[e.defId]&&!isRival(e)?` pic${FOE_ART[e.defId].l?" fly":""}`:""}${isRival(e)?" rival":""}${foeSpot(i,run)[0]>=77?" at-r":""}${isT?" target":""}${acted?" acted":""}${alive?"":" dead"} ${alive&&!watch?"can":""}`} {...keyPick(alive&&!watch&&run.phase==="combat",e.name)} aria-pressed={alive&&!watch?isT:undefined} onClick={()=>alive&&!watch&&onTarget(i)} onMouseEnter={ev=>alive&&foeIn(e,ev.currentTarget)} onMouseLeave={foeOut} data-codex={"en:"+e.defId} ref={holdRef(()=>unitSheet({name:e.name,icon:foeIcon(e),hp:e.hp,maxHp:e.maxHp,shield:e.shield,info:eInfo(e),intent:run.phase==="combat"?enemyIntent(e,run):null,fx:enemyEffects(e),skills:e.skills,codex:codexIndex().map["en:"+e.defId]?"en:"+e.defId:null}))}
              aria-label={e.name} style={{"--ucol":ELEM_MAP[e.elemId]?.color,...foeVars(e),...spotStyle(foeSpot(i,run))}}>
              {alive&&bossU!==e&&<FoeHead e={e} target={isT} ghost={ghostOf(e)} lethal={inFight&&!!enemyIntent(e,run)?.lethal}/>}
              <div className={`u-sprite an-${alive?"idle":"dead"}`}>{isRival(e)||PX_BODY[e.defId]?null:ENEMY_ICON_UNKNOWN}</div>
              {isT&&alive&&inFight&&<span className="tgt-m" aria-hidden="true"/>}
            </div>})}
          <PxField run={run} field={fieldRef}/>
          {/* v1.1.3c: Auto (a turning ring) and the speed sit in the top right corner of the field; Next and the like in the bottom right */}
          <div className="controls" role="group" aria-label="Battle controls">
            {canBreak&&<button onClick={onBreakthrough} className="btn ctl hot" aria-label="Rank-up" title="Rank-up">{pillForRank.icon}</button>}
            {!watch&&<button onClick={onAutoToggle} className={`btn ctl auto${autoMode?" on":""}`} aria-pressed={!!autoMode} aria-label="Auto" aria-keyshortcuts="A" title={autoMode?"Auto is on":"Auto is off"}>{AUTO_ICON}<kbd className="ctl-k" data-notr aria-hidden="true">A</kbd></button>}
            {!watch&&onGiveUp&&["combat","loot_ready"].includes(phase)&&<button onClick={onGiveUp} className="btn ctl quit" aria-label="Give up" title="Give up">{FLAG_ICON}</button>}
            {[1,2].map(sp=><button key={sp} onClick={()=>onAutoSpeed(sp)} className={`btn ctl spd${autoSpeed===sp?" on":""}`} aria-pressed={autoSpeed===sp} title="Battle speed, with Auto or by hand">{sp}×</button>)}
          </div>
          {bossU&&<BossBar e={bossU} run={run} target={tgt===bossU} ghost={ghostOf(bossU)} lethal={inFight&&!!enemyIntent(bossU,run)?.lethal} onPick={()=>watch||onTarget(run.enemies.indexOf(bossU))}/>}
          {tf&&<FoeTip e={tf} at={tipFoe.el} info={eInfo(tf)} intent={inFight?enemyIntent(tf,run):null}/>}
          {stageBanner&&<StageTransition key={`sb${stageBanner.stage}`} stage={stageBanner.stage} mode={stageBanner.mode}/>}
          {phase==="combat"&&wave>0&&run.mode!=="pvp"&&run.mode!=="season"&&<div key={`wb${stage}-${wave}`} className={`wave-banner${wave===tw?" boss":""}`} aria-hidden="true"><span>{wave===tw?(ms?`Wave ${wave}/${tw} · Milestone Boss`:`Wave ${wave}/${tw} · Boss`):`Wave ${wave}/${tw}`}</span></div>}
          {castFx&&<div className="flash" key={"p"+run.combatSeq}><SkIc m={castFx.move}/> {castFx.move.name}</div>}
          {!castFx&&eFlash&&phase==="combat"&&<div className="flash small" key={"e"+eFlash.k}>{eFlash.by}: {eFlash.name}</div>}
        </div>
        <div className="cards">
          <ActorCard side="left" name={run.heroName||"Player"} icon={heroIc} elemId={elem?.id} hp={hp} maxHp={maxHp} shield={run.shield}
            fx={playerEffects(run)} info={pInfo} acting={nextKey==="player"} sub={<>{`Lv.${cl}`}<span className="ph-x"> · </span><span className="ph-x">{REALMS[rr]}</span><span> · </span><b className="c-g" title={pw}>{`Power ${shortPow(pw)}`}</b></>}/>
        </div>
        <div className="skills2" style={{"--ecol":elem?.color}}>
          {moves.filter(Boolean).map((m,mi)=>{const onCd=(m.currentCd||0)>0;
            const cloneLock=m.type==="phantom_s2"&&(!run.clone||run.clone.hp<=0);
            const dis=watch||phase!=="combat"||!pReady||onCd||cloneLock;
            let est="";if(!dis&&m.power>0&&tgt)est=`~${tellNum(foresee(m,tgt))}`
            /* v1.0.9: aria-disabled instead of disabled, so the effect chips inside (and their Encyclopedia button) still answer the pointer */
            return <button key={m.id||mi} onClick={()=>{onPreviewSkill&&onPreviewSkill(null);setSkTip(null);!dis&&onSkill(mi)}} ref={holdRef(()=>skillSheet(m,martial,est))} aria-disabled={dis} tabIndex={watch?-1:undefined} className={`btn skill2${watch?"":dis?" is-dis":" is-rdy"}${onCd?" is-cd":""}`} style={{"--cdp":onCd?Math.round(100*(1-m.currentCd/Math.max(m.cd||1,m.currentCd))):100}} aria-label={m.name}
              onMouseEnter={e=>{onPreviewSkill&&onPreviewSkill(mi);if(!byTouch())setSkTip({mi,el:e.currentTarget})}} onMouseLeave={()=>{onPreviewSkill&&onPreviewSkill(null);setSkTip(null)}} onFocus={e=>{onPreviewSkill&&onPreviewSkill(mi);if(!byTouch()&&e.currentTarget.matches(":focus-visible"))setSkTip({mi,el:e.currentTarget})}} onBlur={()=>{onPreviewSkill&&onPreviewSkill(null);setSkTip(null)}}>
              {!watch&&<span className="sk-key">{mi+1}</span>}
              <span className="sk-icon"><SkIc m={m}/></span>
              {moveEffects(m).length>0&&<span className="sk-fx">{moveEffects(m).map(f=><FxMark key={f.id} id={f.id}/>)}</span>}
              {onCd&&<b className="sk-cdn" data-notr>{m.currentCd}</b>}
              {est&&<span className="sk-dmg" data-notr>{est}</span>}
            </button>})}
          {skTip&&!watch&&phase==="combat"&&moves.filter(Boolean)[skTip.mi]&&<SkillTip m={moves.filter(Boolean)[skTip.mi]} art={martial} at={skTip.el}/>}
          {!watch&&<button onClick={onShowSkillPlan} className={`btn sk-set${skillPlanOf(run.martial,moves.length).freq.some(f=>f!=="ai")?" on":""}`} title="Skill Settings" aria-label="Skill Settings">{ORDER_ICON}</button>}
          {/* v1.1.3d: when the wave is over the way on takes the place of the skills, in the same round shape */}
          {onMenu&&(phase==="hunt_complete"||phase==="loot_ready"&&wave>=tw)&&<button onClick={onMenu} className="btn go2 go2--s" title={hunt?"Go back to the main menu":"Save this run and go back to the main menu"}><span className="sk-icon">☰</span><span className="sk-dmg">Main menu</span></button>}
          {phase==="loot_ready"&&(()=>{const boss=wave===tw-1;return <button onClick={onNext} className={`btn ctl go go2${boss?" boss":""}`}><span className="sk-key in" title="Space" aria-hidden="true">␣</span>
            <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 5l7 7-7 7M12.500 5l7 7-7 7"/></svg>
            <span className="sk-dmg">{boss?"Boss Wave":wave>=tw?(run.farm?"Fight it again":"Next stage"):"Next wave"}</span></button>})()}
          {phase==="hunt_complete"&&<button onClick={onHuntReplay} className="btn ctl go go2"><span className="sk-key in" title="Space" aria-hidden="true">␣</span><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.600-5.900M20 3v5h-5"/></svg><span className="sk-dmg">Replay Hunt</span></button>}
        </div>
      </div>
      <div className={`panel logpanel${logOpen?" open":""}`}>
        <button className="btn log-toggle" aria-expanded={logOpen} aria-label={logOpen?"Hide the log":"Show the log"} title={logOpen?"Hide the log":"Show the log"} onClick={()=>setLogOpen(o=>!o)}>
          <svg className="lt-i" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/></svg>
          <span className="lt-t">{logOpen?"Hide the log":"Show the log"}</span><span className="lt-a" aria-hidden="true">{logOpen?"✕":"▾"}</span></button>
        <div className="log-tabs"><button className="btn btn--ghost log-big" aria-pressed={logOpen} aria-label={logOpen?"Make the log small":"Make the log large"} title={logOpen?"Make the log small":"Make the log large"} onClick={()=>setLogOpen(o=>!o)}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{logOpen?<path d="M3 13l4-4M7 13V9H3M13 3L9 7M9 3v4h4"/>:<path d="M9 7l4-4M9 3h4v4M7 9l-4 4M7 13H3V9"/>}</svg></button>
          <div role="tablist" className="log-tl">
          <button role="tab" aria-selected={logView==="log"} className={`btn btn--ghost log-tab${logView==="log"?" on":""}`} onClick={()=>setLogView("log")}>Log</button>
          <button role="tab" aria-selected={logView==="rep"} className={`btn btn--ghost log-tab${logView==="rep"?" on":""}`} onClick={()=>setLogView("rep")}>{`Report${(run.reports||[]).length?` · ${run.reports.length}`:""}`}</button></div>
        </div>
        {logView==="log"?<div className="log-body" ref={logRef}>
          {run.log.slice(-40).map(l=><div key={l.id} className={`log-l ${l.cls||""}`}>{l.msg}</div>)}
        </div>:<div className="log-body"><BattleReports reports={run.reports||[]} elem={elem?.id}/></div>}
      </div>
    </div>
  </div>)}

