// ---- v1.1.1 Hero Board (Bảng Anh Hùng): top 10 of the season, Power recomputed here from each card, a duel against any entry
function CardGear({eq,open}){return <span className="hb-gear">{EQUIP_SLOTS.map((sd,i)=>{const e=(eq||[]).find(x=>x&&x.sl===sd.id);
  return <span key={sd.id} className={`hb-gi${e?"":" empty"} ${e?` cat-b r--${e.r}`:""}`} title={e?`${R_LONG[e.r]} ${sd.name} +${e.lv}`:sd.name}>
    <span className="hb-gic" data-notr>{sd.icon}</span>{e?.set&&<span className="hb-gset" data-notr>{SET_MAP[e.set]?.icon}</span>}{e&&<span className="hb-glv">{`+${e.lv}`}</span>}</span>})}</span>}
// v1.1.2c: the board shows what a hero has earned — slot, rarity, enhancement and set — never the numbers a duel is decided by
function CardGearDetail({eq}){return <div className="hb-gd">{EQUIP_SLOTS.map(sd=>{const e=(eq||[]).find(x=>x&&x.sl===sd.id);
  if(!e)return <div key={sd.id} className="hb-gdi hb-gdx"><span data-notr className="hb-gdic">{sd.icon}</span><span className="fs-xs c-2">Empty</span></div>;
  return <div key={sd.id} className={`hb-gdi cat-b r--${e.r}`} title={`${R_LONG[e.r]} ${sd.name} +${e.lv}`}>
    <ItemCell item={{type:"equip",slot:e.sl,setId:e.set,rarity:e.r,level:e.lv,icon:sd.icon}} hold={()=>null}/>
    {e.set?<span className="fs-xs c-2 hb-gds" title={SET_MAP[e.set]?.name}><span data-notr>{SET_MAP[e.set]?.icon}</span> <span>{SET_MAP[e.set]?.name}</span></span>:<span className="fs-xs c-2 hb-gds">No set</span>}</div>})}</div>}
// sets a hero wears: "Flame ×4"
function cardSets(eq){const n={};(eq||[]).forEach(e=>{if(e&&e.set)n[e.set]=(n[e.set]||0)+1});return Object.entries(n).sort((a,b)=>b[1]-a[1])}
// v1.1.2e: one look for a hero's sets on the list and in the details: the set badge and the count, the name on hover
function SetChips({eq,limit}){const sets=cardSets(eq);if(!sets.length)return <span className="fs-xs c-2 hb-sets">No set</span>;
  const shown=limit&&sets.length>limit?sets.slice(0,limit-1):sets,more=sets.length-shown.length;
  return <span className="hb-sets">{shown.map(([k,n])=><span key={k} className="hb-setc" title={SET_MAP[k]?.name}><span data-notr>{SET_MAP[k]?.icon||""}</span><span>{`×${n}`}</span></span>)}
    {more>0&&<span className="hb-setc c-2" title={sets.slice(shown.length).map(([k,n])=>`${SET_MAP[k]?.name} ×${n}`).join(", ")}>{`+${more}`}</span>}</span>}
function SkillOrder({art}){const m=artFromCard(art);if(!m)return null;const plan=skillPlanOf(m,m.moves.length);
  return <span className="hb-skills" aria-label="Skill order">{plan.order.map((i,n)=><React.Fragment key={i}>{n>0&&<span className="hb-arr" aria-hidden="true">›</span>}
    <span className={`hb-sk${plan.freq[i]==="never"?" off":""}`} title={`S${i+1} ${m.moves[i]?.name||""}${m.moves[i]?.skillLv?` +${m.moves[i].skillLv}`:""}`}>{m.moves[i]?.icon}</span></React.Fragment>)}</span>}
// v1.1.2: the Hero Board is the 7th tab of the main menu — a list on the left, the chosen hero on the right (a sheet on narrow screens)
function BoardRow({x,rank,sel,onOpen,mine}){
  const m=useMemo(()=>artFromCard(x.card?.art),[x.card]);const pw=x.pw;const el=ELEM_MAP[x.elem];
  return <button className={`btn btn--ghost hb-row${rank>=1&&rank<=3?` hb-top3 hb-r${rank}`:""}${sel?" sel":""}${mine?" mine":""}`} onClick={onOpen} aria-pressed={sel}>
      <span className="hb-rank"><i>{rank}</i></span>
      <span className={`hb-el el--${x.elem}`} title={el?`${el.name} Faction`:undefined}><AvatarFace av={x.card?.av} elem={x.elem}/></span>
      <span className="hb-who"><b data-notr>{x.name} <span className="c-2 hb-code">{`#${x.code}`}</span></b><span className="fs-xs c-2"><HeroTitle cl={x.cl} elem={x.elem}/>{mine&&<span>{" · You"}</span>}<BoardMark why={x.why} cls="hb-unv"/></span></span>
      <span className="hb-num hb-lv"><b>{x.cl||1}</b></span>
      <span className="hb-art"><span className="hb-arts"><span className="fs-xs c-1 hb-artn">{m?.name}</span><RarTag r={m?.rarity}/></span><span className="hb-arts"><SetChips eq={x.card?.eq}/></span></span>
      <span className="hb-num"><b>{x.best||"—"}</b></span>
      <span className="hb-num hb-sea"><b data-notr>{x.sea?fmtDmg(x.sea):"—"}</b></span>
      <span className="hb-num"><b className="c-g">{pw}</b></span>
  </button>}
// v1.1.6h: gear that came with a file is lawful, only its battle is not known; it says so without a warning. "Unverified" is left for what nobody can tell
const BoardMark=({why,cls})=>!why?null:why==="file"?<span className="c-2"> · <span>From a file</span></span>:<span className={cls} title={`Unverified: ${BOARD_WHY[why]||why}`}> · ⚠ <span>Unverified</span></span>;
// v1.1.6e: on a computer the first three stand on a podium over the table; phones, tablets and short lists keep them as rows
function Podium({rows,sel,myHid,onOpen}){return <div className="pod">{rows.map((x,i)=>{const m=artFromCard(x.card?.art);
  return <button key={x.hid} className={`btn pod-c hb-r${i+1}${sel===x.hid?" sel":""}${x.hid===myHid?" mine":""}`} onClick={()=>onOpen(x.hid)} aria-pressed={sel===x.hid} aria-label={`#${i+1} ${x.name}`}>
    <span className={`pod-p el--${x.elem}`}><Avatar av={x.card?.av} elem={x.elem}/></span><span className="pod-m hb-top3"><span className="hb-rank"><i>{i+1}</i></span></span>
    <span className="pod-t"><b title={x.name} data-notr>{x.name}</b><span className="fs-xs pod-h"><HeroTitle cl={x.cl} elem={x.elem}/>{x.hid===myHid&&<span>{" · You"}</span>}<BoardMark why={x.why} cls="pod-w"/></span>
      <b className="pod-d" data-notr>{fmtDmg(x.sea)}</b><span className="fs-xs">{m?.name}</span><SetChips eq={x.card?.eq}/></span></button>})}</div>}
function HeroDetail({x,mine,me,canFight,locked,onChallenge,onWatch,onReport,onClose,docked}){
  const m=useMemo(()=>artFromCard(x.card?.art),[x.card]);const[ask,setAsk]=useState(false);if(!x.card)return <div className="c-2 fs-sm">This card cannot be read.</div>;
  const pw=x.pw;const old=mine&&me&&(me.elemId!==x.elem||(me.cl||1)!==(x.cl||1)||me.martial?.name!==m?.name);const el=ELEM_MAP[x.elem];
  // v1.1.6b: on a phone the sheet is a window like every other
  const win=onClose&&!docked,name=<span data-notr>{x.name} <span className="c-2 hb-code">{`#${x.code}`}</span></span>;
  const acts=<React.Fragment>
      {!mine&&<button className="btn btn--sm" onClick={()=>setAsk(true)}>Report cheating</button>}<span className="f1"/>
      {x.sea>0&&onWatch&&<button className="btn" disabled={locked} onClick={ev=>onWatch(x,ev)}>▶ Watch boss battle</button>}
      {!mine&&<button className="btn btn--primary hb-fight" disabled={!canFight||locked} onClick={onChallenge} title={locked?"Locked during another battle.":undefined}>{locked?"🔒 Challenge":"⚔ Challenge"}</button>}</React.Fragment>;
  const body=<div className="hb-det">
    <div className="hb-dh"><span className={`hb-por el--${x.elem}`} title={el?`${el.name} Faction`:undefined}><Avatar av={x.card?.av} elem={x.elem}/></span>
      <div className="hb-dm">{!win&&<div className="row gap-2 ai-c"><b className="fs-lg can-copy f1 mw0">{name}</b>{onClose&&<button className="btn btn--icon" data-close data-dock="" onClick={onClose} aria-label="Close">✕</button>}</div>}
        <div className="fs-xs c-2"><HeroTitle cl={x.cl} elem={x.elem}/></div>
        <div className="fs-sm c-2"><span>Total Power</span> <b className="c-g fs-lg">{pw}</b></div>
        <div className="hb-stats"><span><span>Level</span><b>{x.cl||1}</b></span><span><span>Endless best</span><b>{x.best||"—"}</b></span><span><span>Boss damage</span><b data-notr>{x.sea?fmtDmg(x.sea):"—"}</b></span>
          <span><span>Sets</span><SetChips eq={x.card?.eq}/></span></div></div></div>
    {old&&<div className="fs-xs c-2 hb-old">Your hero as of its last logged clear.</div>}
    {x.why==="file"&&<div className="fs-xs c-2">Part of this gear came with a save file, before files were taken out of the game. It is lawful.</div>}
    {x.why&&x.why!=="file"&&<div className="fs-xs c-w hb-unvb"><span>⚠ </span><b>Unverified</b>{" · "}<span>{BOARD_WHY[x.why]||x.why}</span>{mine&&<React.Fragment>{" · "}<span>{BOARD_NEXT[x.why]||"It stays on the board until it is checked."}</span></React.Fragment>}</div>}
    {m&&<div className="fs-sm hb-dart"><div className="row gap-1 ai-c wrap"><b>{m.name}</b><RarTag r={m.rarity}/><span className="chip">{(m.tier||1)===2?"T2":"T1"}</span></div>
      <div className="hb-dsk">{(m.moves||[]).map((mv,i)=>mv&&<span key={i} className="hb-sk2"><span className="hb-sk">{mv.icon}</span><span className="fs-xs">{`${mv.name} +${mv.skillLv||0}`}</span></span>)}</div></div>}
    <CardGearDetail eq={x.card?.eq}/>
    {!win&&<div className="row gap-2 ai-c hb-dact">{acts}</div>}
  </div>;
  const sure=ask&&<ConfirmModal title="Report this hero for cheating?" confirmLabel="Report cheating" onCancel={()=>setAsk(false)} onConfirm={()=>{setAsk(false);onReport()}}><p>{name}</p><p>Three reports from different players mark a hero as unverified until it is checked.</p></ConfirmModal>;
  return <React.Fragment>{win?<Win title={name} size="l" cls="hb-sheetp hb-one" label={x.name} onClose={onClose} foot={acts}>{body}</Win>:body}{sure}</React.Fragment>}
// the part of a build the server refused, in words a player knows
const badPart=w=>/skill|martial/.test(w)?"Martial Art":/gear|stat|enhance/.test(w)?"Gear":"Hero";
// v1.1.6c: what takes the mark away
const BOARD_NEXT={"source":"The server checks every midnight. Play on: when a whole day is in order, the mark goes.","no clears":"The mark goes with the next logged clear of Endless stage 20 or higher, or after a day in order.","older save":"The mark goes when the next Endless clears are logged.","imported save":"It is being checked automatically.","failed check":"The mark goes once that gear is replaced."};
const BOARD_WHY={"source":"gear that did not drop in the game","no clears":"no Endless clear on record yet","older save":"an older save","imported save":"an imported save","failed check":"gear that cannot exist in the game","reports":"reports from players","power mismatch":"Power does not match its build"};
// v1.1.7d: when the season opened and when it closes, in the time of Vietnam, beside its name. The line between the dates fills as the days go by; small screens keep the dates alone
const viDay=t=>{const d=new Date(t+7*36e5),z=n=>String(n).padStart(2,"0");return`${z(d.getUTCDate())}/${z(d.getUTCMonth()+1)}/${d.getUTCFullYear()}`};
function SeasonDates(){const now=BOARD.now(),{start,end}=SEASON,D=864e5,all=Math.round((end-start)/D),over=now>=end,w=clamp((now-start)/(end-start)*100,0,100),text=over?"The season is over":`Day ${clamp(Math.floor((now-start)/D)+1,1,all)} of ${all}`;
  return <span className="hb-dates" title="Vietnam time (UTC+7)"><b data-notr>{viDay(start)}</b><span className="hb-dw"><span className="hb-db" style={{"--w":`${w}%`}} aria-hidden="true"/><span className="hb-dn">{text}</span></span><b data-notr>{viDay(end-1)}</b></span>}
function HeroBoardView({player,onChallenge,onSeason,onWatch,flash,locked,paused,onRecover}){
  const shut=locked||!!paused;   // v1.1.4b: one battle at a time — also when it waits on the main menu
  const[seaT,setSeaT]=useState(null);const[sel,setSel]=useState(null);
  // v1.1.4c: one thing is open at a time, the boss or a hero, and a second click closes it. Beside the list where there is room, over the screen on a phone
  const narrow=useMedia("(max-width:700px),(max-height:500px)"),toggle=id=>setSel(s=>s===id?null:id),close=()=>setSel(null),wide=useMedia("(min-width:1101px) and (min-height:501px)");
  const[busy,setBusy]=useState(false);const[mine,setMine]=useState(()=>BOARD.published(player.charId));const[bad,setBad]=useState(()=>BOARD.bad(player.charId));const[waits,setWaits]=useState(false);
  const best=player.achievements?.endlessBest||0;const l2=BOARD.on();const pw=pvpPower(player);const myHid=BOARD.hid(player.charId);
  const off=BOARD.off(player.charId),odd=!off&&BOARD.odd(player.charId);
  const canFight=l2&&best>=PVP_RULES.boardFrom;
  // v1.1.5: the 20 heroes with the most damage; the answer is kept until the minute is over (BOARD.board), so opening the tab again asks nothing
  const load=useCallback(()=>{BOARD.board().then(d=>{setSeaT(d||{error:true});if(d?.over&&d.first&&d.first===BOARD.hid(player.charId))BOARD.setWon(d.first)})},[player.charId]);
  useEffect(()=>{load()},[load]);
  const[again,setAgain]=useState(false),retry=()=>{setAgain(true);load();setTimeout(()=>setAgain(false),3000)};   // v1.1.6e: once in three seconds at most
  // the open board follows the clock of the server: a new list every minute, as long as somebody is there. After half an hour without a touch it rests; the next touch brings the newest one
  useEffect(()=>{let t=0,touch=Date.now(),rest=false;const next=()=>{clearTimeout(t);t=setTimeout(()=>{rest=document.hidden||Date.now()-touch>18e5;if(!rest)load();next()},BOARD.boardNext())},
      wake=()=>{touch=Date.now();if(rest&&!document.hidden){rest=false;load()}},vis=()=>{if(!document.hidden){rest=true;wake()}},ev=["pointerdown","pointermove","keydown","wheel","touchstart"];
    next();ev.forEach(k=>document.addEventListener(k,wake,{passive:true}));document.addEventListener("visibilitychange",vis);return()=>{clearTimeout(t);ev.forEach(k=>document.removeEventListener(k,wake));document.removeEventListener("visibilitychange",vis)}},[load]);
  // v1.1.3h: opening the tab sends the hero as it is now; new pieces show after they have cleared an Endless stage
  useEffect(()=>{if(locked)return;let on=true;BOARD.refresh(player).then(j=>{if(!on||!j)return;setBad(BOARD.bad(player.charId));setWaits(!!(j.ok&&j.wait));if(j.ok){setMine(BOARD.published(player.charId));load()}});return()=>{on=false}},[player.charId]);
  // v1.1.2c: no Publish button — a hero who shares detailed play data is entered on its first Endless 20 clear and updated after new bests
  const enroll=()=>{setBusy(true);BOARD.publish(player).then(j=>{setBusy(false);setBad(BOARD.bad(player.charId));if(j?.ok){setMine(BOARD.published(player.charId));load()}
    else if(j?.error!=="card")flash(j?.error==="stage"?"Your next Endless clear (stage 20 or higher) enters your hero":"The Hero Board cannot be reached")})};
  const down=seaT&&(seaT.error||!Array.isArray(seaT.top)),rows=useMemo(()=>(seaT?.top||[]).filter(x=>x.sea>0).slice(0,20),[seaT]);
  const rankOf=x=>{const i=rows.findIndex(y=>y.hid===x.hid);return i<0?x.rank||null:i+1};
  const pod=wide&&rows.length>2;const showBoss=sel==="boss",why=shut?"Locked during another battle.":best<SEASON.from?`Opens when you clear Endless stage ${SEASON.from}.`:!player.martial?"Wear a martial art first.":null;
  const seaRow=rows.findIndex(x=>x.hid===myHid),own0=BOARD.sea(player.charId),own=own0&&BOARD.off(player.charId)?{...own0,rank:null}:own0,seaMe=seaRow>=0?{best:own&&!own.old?Math.max(rows[seaRow].sea,own.best):rows[seaRow].sea,rank:seaRow+1}:own;
  // below the twentieth place the own hero still has its line under the table
  const me=useMemo(()=>{if(seaRow>=0||!seaMe||!l2)return null;const b=seaMe.card,c=b?{...b,av:player.av||null}:heroCard(player);return{hid:myHid,name:player.heroName,code:player.heroCode,elem:c.elem,cl:c.cl||1,best,pw:b?pvpPower(heroFromCard(b)):pw,sea:seaMe.best,rank:seaMe.rank>20?seaMe.rank:null,card:c}},[seaRow,seaMe?.best,seaMe?.rank,player,l2]);
  const cur=sel&&sel!=="boss"?rows.find(x=>x.hid===sel)||(me&&me.hid===sel?me:null):null;
  const seaOpen=best>=SEASON.from&&!!player.martial;
  const bossCard=onClose=><SeasonDetail player={player} onFight={onSeason} canFight={seaOpen} locked={shut} why={why} me={seaMe} over={!!seaT?.over} firstName={seaT?.top?.[0]?.name} onClose={onClose} paused={paused}/>;
  const status=mine?(seaRow>=0?`rank ${seaRow+1}`:mine.status==="wait"?"appears after your next logged clear":seaMe?(seaMe.rank?`rank ${seaMe.rank}`:"on the board"):"not yet in the ranking: fight the season boss"):null;
  const detail=cur&&<HeroDetail x={cur} me={player} mine={cur.hid===myHid} canFight={canFight} locked={shut} onChallenge={()=>onChallenge(cur)} onWatch={onWatch}
    onReport={()=>BOARD.report(cur.hid,"player report").then(()=>flash("Thank you — the entry will be checked"))} onClose={close} docked/>;
  return <div className="hb-tab">
    <div className="hb-top"><b className="fs-xl">Hero Board</b><span className="hb-sn">{`Season ${SEASON.id.slice(1)}`}</span><SeasonDates/>
      {l2&&!off&&best>=PVP_RULES.boardFrom&&<span className="hb-mine">
        <span className="fs-sm">{mine?<React.Fragment>{"Your entry: "}<b>{status}</b><BoardMark why={mine.why} cls="c-w"/></React.Fragment>:null}</span>
        {!mine&&<button className="btn btn--sm" disabled={busy} onClick={enroll}>Enter now</button>}
        </span>}
      {!locked&&onRecover&&<button className="btn btn--sm" onClick={onRecover}>Recovery code</button>}</div>
    {best<PVP_RULES.boardFrom&&<div className="inset hb-me"><span className="fs-sm">{`Clear Endless stage ${PVP_RULES.boardFrom} to join the board, duel and fight the season boss. Your best: ${best}.`}</span></div>}
    {off&&<div className="inset hb-me fs-sm" role="status"><span className="f1"><b className="c-w">⚠ </b><span>{SEASON_OFF[off]}</span>{off==="network"&&<b data-notr>{` ${dayOf(BOARD.netTill(player.charId))}`}</b>}{off==="pause"&&<React.Fragment>{" "}<span>Until</span> <b data-notr>{dayOf(BOARD.offTill(player.charId))}</b></React.Fragment>}</span></div>}
    {odd&&<div className="inset hb-me fs-sm" role="status"><span className="f1"><b className="c-w">⚠ </b><b>Gear of unknown origin:</b> {oddNames(odd).map((n,i)=><React.Fragment key={n}>{i>0&&", "}<span>{n}</span></React.Fragment>)}. <span>Endless clears and season boss battles count again once you wear other gear.</span></span></div>}
    {!off&&!odd&&BOARD.redo(player.charId)>0&&<div className="inset hb-me fs-sm" role="status"><span className="f1">{`Endless ${BOARD.redo(player.charId)} is not counted yet: the server could not check that battle, for example because gear was changed on the way. Clear it again, or a higher stage.`}</span></div>}
    {!off&&!odd&&(bad!=null||waits)&&<div className="inset hb-me fs-sm" role="status">{bad!=null?<span className="f1"><b className="c-w">⚠ </b><span>Your entry still shows an older build: the server did not accept a part of the new one.</span>{" "}<b>{badPart(bad)}</b></span>
      :<span>Your new gear shows on the board after it has cleared an Endless stage.</span>}</div>}
    {paused&&<div className="inset hb-me" role="status"><span className="fs-sm f1"><b>An unfinished battle is waiting.</b> <span>The season boss and duels open again once it is finished or abandoned.</span></span>
      <button className="btn btn--sm btn--primary" onClick={paused.resume}>⚔ Resume Battle</button><button className="btn btn--sm" onClick={paused.abandon}>Abandon it</button></div>}
    {narrow&&<div className="sea-b"><span className="sea-f"><img src={`${foeSrc(SEASON.boss,"void")}_face.webp`} alt="" draggable={false}/></span>
      <p><b>{SEASON.name}</b> <span className="c-2 fs-sm"><span>Season boss</span> · <SeasonLeft/></span></p>
      <span className="fs-sm sea-me">{seaMe?<React.Fragment><span>Your best:</span> <b data-notr>{fmtDmg(seaMe.best)}</b></React.Fragment>:why&&!paused&&!locked?<span className="c-2">{why}</span>:null}</span>
      <span className="row gap-2"><button className={`btn sea-tg${showBoss?" is-sel":""}`} aria-expanded={showBoss} onClick={()=>toggle("boss")}><span>Details</span><span className="chev" aria-hidden="true"/></button>
        <button className="btn btn--primary" disabled={!seaOpen||shut} onClick={onSeason}>{!seaOpen||shut?"🔒 Fight":seaVerb()}</button></span></div>}
    {/* v1.1.5: the boss stands beside the table; a hero that is opened takes its place until it is closed */}
    <div className={`hb-grid${narrow?"":" two"}`}>
      {!narrow&&(cur?<div className="panel hb-detp">{detail}</div>:bossCard())}
      <div className="panel hb-listp">
        <div className="hb-cap fs-sm">{seaT?.t&&<span className="c-2">{`Updated at ${new Date(seaT.t).toTimeString().slice(0,5)}`}{!!seaT.late&&<span className="c-w">{" · "}<span>the server cannot be reached now</span></span>}</span>}</div>
        {pod&&<Podium rows={rows.slice(0,3)} sel={cur&&cur.hid} myHid={myHid} onOpen={toggle}/>}
        {(!pod||rows.length>3)&&<div className="hb-colh fs-xs c-2" aria-hidden="true"><span className="ta-c">Rank</span><span/><span>Hero</span><span className="ta-c">Level</span><span>Martial Art · sets</span><span className="ta-c">Endless</span><span className="ta-c">Boss damage</span><span className="ta-c">Total Power</span></div>}
        <div className="hb-list">
          {!seaT&&<div className="c-2 fs-sm ta-c hb-empty">Loading…</div>}
          {down&&<div className="c-2 fs-sm ta-c hb-empty" role="status"><p>The Hero Board cannot be reached right now.</p><button className="btn mt-2" disabled={again} onClick={retry}>{again?"Trying…":"Try again"}</button></div>}
          {seaT&&!down&&!rows.length&&<div className="c-2 fs-sm ta-c hb-empty">Nobody has fought the season boss yet.</div>}
          {(pod?rows.slice(3):rows).map(x=><BoardRow key={x.hid} x={x} rank={rankOf(x)} sel={cur&&cur.hid===x.hid} mine={x.hid===myHid} onOpen={()=>toggle(x.hid)}/>)}
        </div>
        {me&&<div className="hb-own"><BoardRow x={me} rank={me.rank||"—"} sel={cur&&cur.hid===me.hid} mine onOpen={()=>toggle(me.hid)}/></div>}
        {locked?<div className="fs-xs c-2 mt-2 ph-x">A battle is in progress: you can look, but duels and the season boss are locked.</div>:null}
      </div>
    </div>
    {sel&&narrow&&(showBoss?bossCard(close):cur&&<HeroDetail x={cur} me={player} mine={cur.hid===myHid} canFight={canFight} locked={shut} onChallenge={()=>{close();onChallenge(cur)}} onWatch={onWatch&&((x,ev)=>{close();onWatch(x,ev)})} onClose={close}
          onReport={()=>BOARD.report(cur.hid,"player report").then(()=>flash("Thank you — the entry will be checked"))}/>)}
  </div>}
// v1.1.3b: during a battle the board is drawn from the hero as it was when the tab opened, so a running Auto fight does not reload it
const HeroBoardInRun=React.memo(HeroBoardView);
const DUEL_CHECK={wait:"The server is checking this duel…",ok:"✓ Checked by the server and recorded",no:"This duel could not be checked, so it was not recorded",off:"Practice duel: not recorded"};
function PvpResultModal({run,onBoard,onAgain,onMenu,check}){const r=run.pvpResult||{};const g=run.enemies?.[0];const f=run._fx||newFx();const[tab,setTab]=useState("sum");
  const tot=k=>{const o=f[k],s=Object.values(f.sk[k]).reduce((a,x)=>({dmg:a.dmg+x.dmg,heal:a.heal+x.heal}),{dmg:0,heal:0});
    return{dmg:s.dmg+(o.burn||0)+(o.poison||0)+(o.counter||0)+(o.reflect||0),heal:s.heal+(o.regen||0)}};const P=tot("p"),G=tot("e");const them=g?.name?.split(" #")[0]||"Opponent";
  const rows=[["Damage dealt",P.dmg,G.dmg],["Healing",P.heal,G.heal],["Turns",r.turns||0,r.gTurns||0],["HP left",`${Math.round((r.hpA||0)*100)}%`,`${Math.round((r.hpD||0)*100)}%`]];
  const pts=run._duelHp||[];const W=320,H=70;const line=i=>pts.map((x,k)=>`${(k/Math.max(1,pts.length-1)*W).toFixed(1)},${(H-x[i]*H).toFixed(1)}`).join(" ");
  return <Win title={r.win?"Victory":"Defeat"} size="l" cls="pvp-rep" role="alertdialog" foot={<React.Fragment>{onMenu&&<button className="btn" onClick={onMenu}>Main menu</button>}<button className="btn" onClick={onAgain}>Fight again</button><button className="btn btn--primary" onClick={onBoard}>Back to the Hero Board</button></React.Fragment>}>
    <div className="fs-sm c-2 mb-2"><span data-notr>{g?.name}</span>{` · ${r.why}`}</div>
    <div className="seg mb-2" role="tablist">{[["sum","Summary"],["skills","Skills"],["fx","Effects"],["log","Battle log"]].map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} className={`btn btn--sm${tab===k?" is-sel":""}`} onClick={()=>setTab(k)}>{l}</button>)}</div>
    {tab==="sum"&&<div className="pvp-2">
      <table className="sum-table pvp-sum"><thead><tr><th></th><th>You</th><th data-notr>{them}</th></tr></thead>
        <tbody>{rows.map(([l,a,b])=><tr key={l}><td>{l}</td><td>{typeof a==="number"?tellNum(a):a}</td><td>{typeof b==="number"?tellNum(b):b}</td></tr>)}</tbody></table>
      {pts.length>1&&<figure className="pvp-hp"><svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="HP after each of your turns">
        <polyline points={line(0)} fill="none" stroke="var(--hp)" strokeWidth="2"/><polyline points={line(1)} fill="none" stroke="var(--danger)" strokeWidth="2" strokeDasharray="4 3"/></svg>
        <figcaption className="fs-xs c-2"><span className="pvp-k you"/>You <span className="pvp-k them"/>Opponent · HP after each of your turns</figcaption></figure>}
    </div>}
    {tab==="skills"&&<div className="pvp-sk"><div><div className="panel-t">You</div><SkillTable sk={f.sk.p}/></div><div><div className="panel-t" data-notr>{them}</div><SkillTable sk={f.sk.e}/></div></div>}
    {tab==="fx"&&<FxTable fx={f} them={them}/>}
    {tab==="log"&&<LogLines log={run.log||[]}/>}
    {check&&<div className={`pvp-chk${check==="ok"?" ok":""}`} role="status">{DUEL_CHECK[check]}</div>}
  </Win>}

