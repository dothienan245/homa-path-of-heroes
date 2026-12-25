const HUB_TABS=[{k:"home",l:"Adventure",s:"Play",i:"\uE052"},{k:"hero",l:"Character",s:"Hero",i:"\uE0A0"},{k:"arts",l:"Martial Arts",s:"Arts",i:"\uE0A1"},
  {k:"faction",l:"Factions",s:"Factions",i:"\uE0A2"},{k:"shop",l:"Shop",s:"Shop",i:"\uE0A3"},{k:"book",l:"Encyclopedia",s:"Codex",i:"\uE0A4"},
  {k:"board",l:"Hero Board",s:"Board",i:"🏆"}];   // v1.1.2: the Hero Board is a tab of the main menu (v1.1.3b: battles show it too, view only)
function invCount(inv,sub){return(inv||[]).filter(x=>x.subtype===sub).reduce((a,x)=>a+(x.count||1),0)}
// v1.0.9: books, stones and pills are counted the same way wherever they show (Items bag, where they are used, Shop)
function bookCount(inv,tier){return(inv||[]).filter(x=>x.subtype==="skillbook"&&x.tier===tier).reduce((a,x)=>a+(x.count||1),0)}
function pillCount(p,rank){return(p.pills||[]).filter(x=>x.rank===rank).length}
function ownedMat(p,k){const inv=p.inventory||[];return k==="enhance"?invCount(inv,"enhance_stone"):k==="reforge"?invCount(inv,"reforge_stone")
  :k==="reset"?(p.resetPills||0)+invCount(inv,"reset_pill"):/^sb[123]$/.test(k)?bookCount(inv,+k[2]):0}
// v1.1.5d: the game has a newer version than this tab. Loading again keeps the hero and the battle (both are saved when the page closes)
function NewVer(){const[v,setV]=useState(NEWER.get);useEffect(()=>NEWER.on(setV),[]);
  return v?<button className="btn btn--sm new-ver" onClick={()=>location.reload()}>New version · Reload</button>:null}
function CurrencyBar({p}){
  return <div className="cur-bar">
    <span className="cur" title="Trophies — spend it in the Shop"><span className="cur-i">✦</span><b>{p.essence||0}</b><span className="cur-l">Trophies</span></span>
  </div>;
}
// v1.1.5: a place to go, as a picture: its name, the sets it gives and how far the hero got there (n of of)
function ModeCard({mode,bg,locked,done,onClick,n,of,children}){const m=MODES[mode];
  return <button className={`btn mode-card${done?" done":locked?" locked":""}`} data-mode={mode} disabled={locked||done} onClick={e=>onClick(e)} style={{"--cat":m.color,...placeBg(bg,true)}} data-vt={mode.startsWith("hunt_")?undefined:"mode"}>
    <span className="mc-p" aria-hidden="true">{locked&&<span className="mc-lk">🔒</span>}{done&&<span className="mc-lk ok">✓</span>}</span>
    <span className="mc-b"><span className="mc-n">{m.name}</span>{children}
      {of>0&&<span className="mc-pp" aria-hidden="true">{Array.from({length:of},(_,i)=><i key={i} className={i<n?"on":""}/>)}</span>}</span>
  </button>;
}
// v1.1.5: the road. What lies behind is inked, the hero stands where the next battle is, the next boss waits ahead and the rest is only dotted.
// Endless counts its milestones, Story its ten stages. Places are shares of the box, so every screen shows the same road.
const RD_K=[[-.03,1],[.1,.86],[.235,.77],[.375,.8],[.5,.71],[.625,.55],[.745,.53],[.84,.44],[.905,.36],[.95,.33]],RD_LINE=inkLine(RD_K,20),rdAt=k=>RD_LINE[Math.round(k*20)];
function Road({story,at,elem,children}){
  const[ref,b]=useBox();const step=story?1:10,base=story?at-1:Math.floor((at-1)/10)*10,next=base+step;
  const here=3.98+(story?.12:(at-base-1)/9*.42),past=[0,1,2].map(i=>base-i*step).filter(n=>n>0),ahead=[1,2].map(i=>next+i*step).filter(n=>!story||n<=10),boss=BOSS_DEFS[(next-1)%10];
  const px=(k,st)=>{const[x,y]=rdAt(k);return{left:`${x*100}%`,top:`${y*100}%`,...st}},sm=b&&(b.h<300||b.w<560);
  const art=useMemo(()=>{if(!b)return null;const P=RD_LINE.map(([x,y])=>[x*b.w,y*b.h]),i0=Math.round(here*20),S=Math.max(.42,Math.min(1.15,b.h/500)),far=[],end=Math.round((ahead.length>1?8.9:ahead.length?7.4:5.4)*20);
    for(let i=i0+2;i<Math.min(end,P.length-3);i+=5)far.push(inkBrush(P.slice(i,i+4),Math.max(3,(15-(i-i0)*.08)*S*.62),Math.max(2.4,(15-(i-i0)*.08)*S*.55),i,.3));
    return{way:inkBrush(P.slice(0,i0+1),30*S,13*S,3,.3,9),far}},[b&&b.w,b&&b.h,here,ahead.length]);
  return <section ref={ref} className={`panel road${sm?" sm":""}`} style={placeBg(story?"story":"endless")} aria-label={MODES[story?"normal":"endless"].name}>
    {art&&<Ink><path className="ink-0" d={art.way}/>{art.far.map((d,i)=><path key={i} className="ink-1" d={d}/>)}</Ink>}
    {past.map((n,i)=><span key={n} className="rd-n done" style={px(3.45-i*1.15)}>{n}</span>)}
    {ahead.map((n,i)=><span key={n} className="rd-n far" style={px(7+i*1.2)}>{n}</span>)}
    <span className="rd-n boss" style={px(5.4)}><img src={`${foeSrc(boss.id)}_face.webp`} alt="" draggable={false}/></span>
    <span className="rd-l" style={px(5.4)}><b>{`Stage ${next}`}</b><span>{boss.name}</span></span>
    <span className="rd-h" style={px(here)}><span className="rd-f">{`Stage ${at}`}</span><HeroPic elem={elem}/></span>
    {children}</section>}
function HubHome({player,hasPausedRun,at,onResume,onAbandon,onMode,onPick,onHunt,onSave,onImport,onExport,onChangelog,onBoard,onRecover,onBless,onAvatar,flash}){
  // v1.0.7c: whiteboard proportions — character 1/3 with a large figure, Adventure 2/3 with modes 2 × 3 filling the column
  const best=player.achievements?.endlessBest||0;const from=endlessFrom(player),sAt=storyFrom(player);
  const cta=hasPausedRun?{t:"⚔ Resume Battle",f:onResume}:!player.storyCleared?{t:sAt>1?`Continue Story · Stage ${sAt}`:"Start Story",f:e=>onMode("normal",e)}:{t:`Continue Endless · Stage ${from}`,f:e=>onMode("endless",e)};
  const mastery=getMasteryBonuses(player.elemId,player.masteryLv||0);
  const stats=[["HP",calcMaxHp(player.equips,1,player.cl||1,player.buffs,mastery)],["ATK",calcAtk(player.equips,1,player.cl||1,player.buffs,mastery)],
    ["DEF",calcDef(player.equips,player.cl||1,player.buffs,mastery)],["SPD",playerSpdOf(player.equips,player.buffs,mastery,player.martial)]];
  const latest=CHANGE_LOGS[0];const pw=powerOf(player);
  return <div className="hub-home">
    <aside className="panel panel--main hub-char">
      <div className="panel-t">Character</div>
      <div className="hc-top">
        <div className="hc-fig"><Avatar av={myAvatar(player)} elem={player.elemId}/><button className="btn btn--icon hc-av" onClick={onAvatar} aria-label="Change picture" title="Change picture"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V6.500A2.500 2.500 0 0 1 6.500 4H18M15 1l3 3-3 3M20 15v2.500a2.500 2.500 0 0 1-2.500 2.500H6M9 23l-3-3 3-3"/><circle cx="12" cy="10.500" r="2.200"/><path d="M8 16.200c.6-2 2-3 4-3s3.400 1 4 3"/></svg></button></div>
        <div className="hc-info">
          <div className="hc-name can-copy" data-notr>{player.heroName||"—"} <span className="c-2 hc-code">{`#${player.heroCode||"0000"}`}</span></div>
          <div className="fs-sm c-1 hc-title ph-x"><HeroTitle cl={player.cl} elem={player.elemId}/></div>
          <div className="fs-sm c-2">{`Lv.${player.cl}`}</div>
          <div className="fs-sm c-2"><b className="c-g">{`Power ${powerOf(player)}`}</b></div>
          <div className="fs-sm c-2 ph-x">{`Proficiency Lv.${player.masteryLv||0}`}</div>
          <div className="mt-1"><ElemBadge elemId={player.elemId}/></div>
          {player.martial&&<div className="fs-sm c-1 mt-1 hc-artl">{player.martial.moves?.[0]?.icon} {player.martial.name} <RarTag r={player.martial.rarity}/></div>}
        </div>
      </div>
      {blessMissing(player)>0&&!hasPausedRun&&<button className="btn btn--sm btn--primary hc-bless" onClick={onBless}>{`${blessMissing(player)} blessings to choose`}</button>}
      <CloudNote cid={player.charId} onOpen={onRecover} flash={flash}/>
      <div className="ph-x"><StatRows P={{equips:player.equips,stage:1,cl:player.cl||1,buffs:player.buffs,mastery,martial:player.martial}}/></div>
      <div className="hc-io">
        <button onClick={onSave} className="btn btn--sm">💾 Save</button>
        <FileButton label="📥 Import" onText={t=>{let p=null;try{p=JSON.parse(t)}catch(ex){}onImport(p)}}/>
        <button onClick={onExport} className="btn btn--sm">📤 Export</button>
        <button onClick={onRecover} className="btn btn--sm hc-rc">Recovery code</button>
      </div>
      <button className="btn btn--sm hc-news ph-x" onClick={onChangelog}>{`What's new · ${latest.ver}`}</button>
    </aside>
    <main className="hub-adv">
      <Road story={!player.storyCleared} at={player.storyCleared?from:sAt} elem={player.elemId}>
        <div className="rd-t"><b className="rd-m"><span>{MODES[player.storyCleared?"endless":"normal"].name}</span><HelpBtn k="b:start"/></b>
          {player.storyCleared?<React.Fragment><span className="fs-sm">{`Best Stage ${Math.max(1,best)}`}</span><RecPw pw={pw} rec={recPower("endless",from<best?from:best+1)}/></React.Fragment>
            :<span className="mc-rec near">{`Recommended ~${recPower("normal",sAt)} · you ${pw}`}</span>}</div>
        <div className="rd-c">
          {hasPausedRun?<div className="rd-w fs-sm"><span className="c-2">An unfinished battle is waiting.</span>{at&&<span className="rd-wa"><b>{`Stage ${at.stage}`}</b> <span>·</span> <b>{MODES[at.mode]?.name}</b></span>}
              <button className="btn btn--sm" onClick={onAbandon}>Abandon it</button></div>
            :player.storyCleared&&<button className="btn btn--sm mc-best" onClick={onPick}>Choose a stage</button>}
          <button className="btn hub-cta" data-mode={hasPausedRun?"resume":player.storyCleared?"endless":"normal"} onClick={e=>cta.f(e)} data-vt="mode">{cta.t}</button></div>
      </Road>
      <div className="hub-modes">
        {player.storyCleared?<ModeCard mode="normal" bg="story" done n={10} of={10} onClick={()=>{}}><span className="mc-x">Cleared</span></ModeCard>
          :<ModeCard mode="endless" bg="endless" locked onClick={()=>{}}><span className="mc-x">Clear Story first</span></ModeCard>}
        {HUNT_GROUPS.map((g,i)=>{const c=player.huntClears?.[g.id];
          return <ModeCard key={g.id} mode={g.id} bg={["lair","palace","spire","abyss"][i]} locked={!player.storyCleared} n={(c??-1)+1} of={player.storyCleared?HUNT_DIFF.length:0} onClick={()=>onHunt(g.id)}>
            {!player.storyCleared?<span className="mc-x">Clear Story first</span>:<span className="mc-sets" data-notr title={c!=null&&c>=0?trText(`Best clear: ${HUNT_DIFF[c].name}`):undefined}>{g.sets.map(sid=><span key={sid} title={trText(SET_MAP[sid]?.name)}>{SET_MAP[sid]?.icon}</span>)}</span>}
          </ModeCard>})}
      </div>
    </main>
  </div>;
}

// v1.1.1b: the first time a kind of item is found, a short card says what it is for (once per browser)
const FIRST_FIND={
  equip:{icon:"⚔",t:"Gear",d:"Your hero wears six pieces: helmet, sword, armour, ring, amulet and boots. Open the Character tab, pick a piece and press Equip. ▲ means it suits you better than what you wear."},
  set:{icon:"◈",t:"Set gear",d:"This piece belongs to a set. Two pieces of one set already give a bonus; the more you wear, the stronger it gets."},
  martial:{icon:"📜",t:"Martial art",d:"Three new skills to fight with. Try the art in the Martial Arts tab, or fuse two arts there into a stronger one."},
  skillbook:{icon:"📗",t:"Manual",d:"Read it and one of your skills grows stronger. The number on the book says which skill it is for. You read it in the Martial Arts tab."},
  pill:{icon:"🏅",t:"Rank crest",d:"Every 10 levels your hero stops growing until you rank up, and this crest is what it takes. Each rank-up also lets you choose a blessing."},
  reset_pill:{icon:"🔮",t:"Attunement Stone",d:"Use it when you want to join another faction. You do that in the Factions tab."},
  enhance_stone:{icon:"🔨",t:"Enhance Stone",d:"For gear that has reached +15: every stat on it grows by 8%. Each piece takes this only once."},
  reforge_stone:{icon:"🔁",t:"Reforge Stone",d:"For gear that has reached +15: swap a stat you do not need for one you do."},
};
function findKey(it){if(!it)return null;if(it.type==="equip")return it.setId?"set":"equip";if(it.type==="martial")return"martial";return FIRST_FIND[it.subtype]?it.subtype:null}
function FirstFindModal({k,onClose}){const f=FIRST_FIND[k];if(!f)return null;
  return <Win title={<React.Fragment><span>New find:</span> <span>{f.t}</span></React.Fragment>} label={f.t} size="s" onClose={onClose} foot={<button className="btn btn--primary" onClick={onClose} autoFocus>Got it</button>}>
    <div className="win-lead"><span className="win-i" aria-hidden="true">{f.icon}</span><div className="lh-15">{f.d}</div></div></Win>}
function RecPw({pw,rec}){const c=pw>=rec?"ok":pw>=rec*0.85?"near":"low";
  return <span className={`mc-rec ${c}`}>{`Recommended ~${rec} · you ${pw}`}</span>}
