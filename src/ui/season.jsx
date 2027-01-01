// v1.1.4: the season boss on the Hero Board: who it is, how the battle works, the skills in their order, the deadline and the reward
// v1.1.7c: numbers go on after millions: M, B (a thousand M), T (a thousand B). Three digits at least, and never "1000M"
const BIG_UNITS=[[1e12,"T"],[1e9,"B"],[1e6,"M"]];
function bigNum(n){const u=BIG_UNITS.find(([v])=>n>=v*.9995);if(!u)return null;const x=n/u[0];return`${x.toFixed(x>=99.95?0:x>=9.995?1:2)}${u[1]}`}
// a number in full as long as it is short enough to be read at a glance (seven digits)
const tellNum=n=>n>=1e7?bigNum(n):String(n);
const shortPow=n=>bigNum(n)||(n>=1e5?`${Math.floor(n/1e3)}K`:String(n));   // v1.1.6h: where there is little room (the card in a battle)
const fmtDmg=n=>bigNum(n)||(n>=1e4?`${Math.round(n/1e3)}K`:String(n||0));
// v1.1.7d: what the boss deals now against its first turn, and how a battle ended. The growth ends most of them long before a limit does, and nothing on the screen said so
const riseOf=e=>{const r=(e&&e.rise)||1;return r>=1e4?fmtDmg(r):r>=100?String(Math.round(r)):r>=10?r.toFixed(0):r.toFixed(1)};
const seaEnd=run=>{const e=(run.enemies||[])[0]||{},n=e.turnN||0;return run.replay&&run.hp>0?null:!(run.hp>0)?`You fell on turn ${n} of the boss, when its damage stood at ×${riseOf(e)}`:(run.sea?.acts||"").length>=(run.sea?.max||SEASON.maxActs)?`You used all ${run.sea?.max||SEASON.maxActs} turns. The boss had taken ${n}`:null};
const seaLeft=()=>Math.max(0,SEASON.end-BOARD.now()),seaVerb=()=>seaLeft()>0?"⚔ Fight":"Practise";   // v1.1.6g: after the deadline nothing is recorded, and the button says so
function SeasonLeft(){const[,tick]=useState(0);useEffect(()=>{const id=setInterval(()=>tick(n=>n+1),30e3);return()=>clearInterval(id)},[]);
  const ms=seaLeft(),d=Math.floor(ms/864e5),h=Math.floor(ms/36e5)%24,m=Math.floor(ms/6e4)%60;
  return <span>{ms<=0?"The season is over":d>0?`${d} days ${h} hours left`:`${h} hours ${m} minutes left`}</span>}
const SEASON_TEXT={
  who:"A creature from the bottom of the Rift, with no face and a ring of antler that closes on nothing. Each of the five factions once forged a shackle to hold it. All five are broken.",
  how:[["Cannot fall",`It has no end. The battle lasts until you fall, at most ${SEASON.maxActs} turns of yours. Your score is the damage you dealt.`],
    ["Void","No faction is strong or weak against it."],
    ["Five Broken Shackles","Stun, SPD Down, ATK Down, CR Delay and DEF Break each work on it once every five of its turns."],
    ["Growing","Its damage rises 12% with every turn it takes: ×10 after 20 turns, ×164 after 45."]]};
const SEASON_WHAT=["Attack ×1","Attack ×0.8, 60% chance of SPD Down","Attack ×1","Does not attack. Takes 50% more damage until its next turn","Attack ×1.5, ignores DEF"];
function SeasonOrder({at}){return <ol className="so-l">{SEASON_ORDER.map((s,i)=><li key={i} className={at===i?"on":s===2?"open":""}><b>{SEASON_SKILLS[s].name}</b><span>{SEASON_WHAT[i]}</span></li>)}</ol>}
// v1.1.7i: the picture as a card in the hand: the mouse, a finger or the arrow keys tilt it, and its four layers slide apart so it has depth. Light runs over the golden frame only.
// Nothing is drawn while it lies still
const TILT_M=9;   // cells the three layers of the picture are wider than the card on each side
function TiltCard(){const box=useRef(null),st=useRef({x:0,y:0,vx:0,vy:0,tx:0,ty:0,raf:0,drag:null,keys:{}}),[b,set]=useState(null);
  useLayoutEffect(()=>{const el=box.current,f=()=>{const w=el.clientWidth,h=el.clientHeight;w&&h&&set(o=>o&&o[0]===w&&o[1]===h?o:[w,h])};f();if(typeof ResizeObserver==="undefined")return;const o=new ResizeObserver(f);o.observe(el);return()=>o.disconnect()},[]);
  useLayoutEffect(()=>{if(!b)return;const d=window.devicePixelRatio||1,z=Math.max(1,Math.round(b[0]*d/150)),W=Math.ceil(b[0]*d/z-.01),H=Math.ceil(b[1]*d/z-.01),el=box.current,L=PXV.card(W,H,TILT_M);
    el.querySelectorAll("canvas").forEach((c,i)=>{const s=L[i],m=i<3?TILT_M:0;c.width=s.width;c.height=s.height;c.style.cssText=`width:${s.width*z/d}px;height:${s.height*z/d}px;left:${-m*z/d}px;top:${-m*z/d}px`;c.getContext("2d").drawImage(s,0,0)});
    el.style.setProperty("--cell",`${z/d}px`);el.style.setProperty("--fr",`url(${L[3].toDataURL()})`)},[b]);
  const still=()=>fxStill(),go=()=>{const s=st.current;if(!s.raf)s.raf=requestAnimationFrame(step)};
  const step=()=>{const s=st.current,el=box.current;s.raf=0;if(!el)return;
    if(still()||s.drag){s.x+=(s.tx-s.x)*(still()?1:.45);s.y+=(s.ty-s.y)*(still()?1:.45);s.vx=s.vy=0}else{s.vx=(s.vx+(s.tx-s.x)*.085)*.8;s.vy=(s.vy+(s.ty-s.y)*.085)*.8;s.x+=s.vx;s.y+=s.vy}
    const on=Math.abs(s.tx-s.x)+Math.abs(s.ty-s.y)+Math.abs(s.vx)+Math.abs(s.vy)>.02;if(!on){s.x=s.tx;s.y=s.ty}
    el.style.setProperty("--ry",s.x.toFixed(2));el.style.setProperty("--rx",s.y.toFixed(2));el.style.setProperty("--k",Math.min(1,Math.abs(s.x)/9).toFixed(2));if(on)go()};
  const aim=(x,y)=>{const s=st.current;s.tx=Math.max(-42,Math.min(42,x));s.ty=Math.max(-22,Math.min(22,y));go()};
  useEffect(()=>{const s=st.current,T=[];if(!still())[[-20,5,220],[13,-3,620],[0,0,1040]].forEach(([x,y,t])=>T.push(setTimeout(()=>{if(!s.used)aim(x,y)},t)));   // it sways once, to say that it can be tilted
    return()=>{T.forEach(clearTimeout);cancelAnimationFrame(s.raf);s.raf=0}},[]);
  const down=e=>{if(e.button)return;const s=st.current;s.used=1;s.drag={x:e.clientX,y:e.clientY,a:s.x,b:s.y,w:box.current.offsetWidth};try{e.currentTarget.setPointerCapture(e.pointerId)}catch(x){}go()};
  const move=e=>{const s=st.current,g=s.drag;if(g){aim(g.a+(e.clientX-g.x)/g.w*80,g.b-(e.clientY-g.y)/g.w*56);return}if(e.pointerType!=="mouse")return;s.used=1;const r=e.currentTarget.getBoundingClientRect();aim(((e.clientX-r.left)/r.width-.5)*34,-((e.clientY-r.top)/r.height-.5)*22)};
  const up=()=>{st.current.drag=null;aim(0,0)};
  const key=(e,on)=>{const k=e.key;if(!/^Arrow(Left|Right|Up|Down)$/.test(k))return;e.preventDefault();e.stopPropagation();const s=st.current;s.used=1;s.keys[k]=on;const q=n=>s.keys["Arrow"+n]?1:0;aim((q("Right")-q("Left"))*30,(q("Up")-q("Down"))*18)};
  return <div className="tc-w"><div className="tc-h" tabIndex={0} role="img" aria-label="Picture for first place. The arrow keys tilt it" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={()=>{if(!st.current.drag)aim(0,0)}} onKeyDown={e=>key(e,true)} onKeyUp={e=>key(e,false)} onBlur={()=>{st.current.keys={};aim(0,0)}}>
    <div className="tc" ref={box}><div className="tc-p"><canvas className="l0"/><canvas className="l1"/><canvas className="l2"/><canvas className="l3"/><i className="tc-s"/><i className="tc-g"/></div></div></div></div>}
// v1.1.7h: the picture for first place, seen large and as the table shows it, before anybody has won it
function SeasonPrize({player,mini,children}){const[open,set]=useState(false);
  return <React.Fragment><button className={`btn ${mini?"sea-mini":"sea-w"}`} aria-haspopup="dialog" aria-label={mini?"Reward for first place":undefined} title="View the picture" onClick={()=>set(true)}>{children||<AvatarFace av="s:s1" elem={player.elemId}/>}</button>
    {open&&<Win title="Picture for first place" size="l" cls="sea-see" onClose={()=>set(false)}><TiltCard/>
      <div className="see-t"><p>Goes to whoever is first against the season boss when the season ends.</p>
        <div><div className="fs-sm c-2">On the Hero Board</div><div className="see-r hb-top3 hb-r1"><span className="hb-rank"><i>1</i></span><span className="see-f"><AvatarFace av="s:s1" elem={player.elemId}/></span><b data-notr>{player.heroName}</b></div></div><p className="fs-sm c-2">Drag to tilt the picture</p></div></Win>}</React.Fragment>}
function SeasonDetail({player,onFight,canFight,locked,why,me,over,firstName,onClose,paused}){
  const reward=<SeasonPrize player={player}><span className="sea-wp"><Avatar av="s:s1" elem={player.elemId}/></span><span className="f1"><b>Reward for first place</b>
      <span className="fs-sm">{over?(firstName?<React.Fragment><span>First place:</span> <b data-notr>{firstName}</b></React.Fragment>:"Nobody fought it this season."):"A profile picture of its own"}</span></span><span className="chev" aria-hidden="true"/></SeasonPrize>;
  // v1.1.5: beside the table the boss stands in its own place; onClose = the window of a phone
  if(!onClose)return <div className="panel sea-p"><div className="sea-sc"><PxCover/><div className="sea-t"><div className="row ai-c gap-2"><b>{SEASON.name}</b><HelpBtn k="b:season"/></div><span className="fs-sm"><span>Season boss</span> · <SeasonLeft/></span></div></div>
    <div className="sea-bd"><SeasonOrder/>{reward}</div><SeasonFight {...{onFight,canFight,locked,me,why:paused?null:why}}/></div>;
  const act=<button className="btn btn--primary hb-fight" disabled={!canFight||locked} onClick={onFight}>{locked||!canFight?"🔒 Fight":seaVerb()}</button>;
  return <Win title={SEASON.name} size="xl" cls="hb-sheetp" help="b:season" head={<span className="fs-sm c-2"><SeasonLeft/></span>} onClose={onClose} foot={act} note={<SeasonBest me={me} why={why}/>}>
    <div className="sea-px"><span className="sea-cv"><PxCover/></span><div className="sea-2"><SeasonOrder/>{reward}</div></div></Win>}
// v1.1.6g: the winner hears of it on the main menu. The picture used to wait until the Hero Board tab was opened
function WonModal({player,onClose,onPicture}){return <Win title="First place of the season" size="s" role="alertdialog" onClose={onClose} foot={<React.Fragment><button className="btn" onClick={onClose}>Close</button><button className="btn btn--primary" onClick={onPicture}>Choose a picture</button></React.Fragment>}>
  <div className="row gap-3 ai-c"><span className="sea-wp won-pic"><Avatar av="s:s1" elem={player.elemId}/></span><p className="f1"><b data-notr className="mb-1">{`${player.heroName} #${player.heroCode}`}</b><br/><span>Nobody dealt more damage to the season boss. The picture for first place is yours.</span></p></div></Win>}
function SeasonBest({me,why}){return <React.Fragment>{me?<React.Fragment><span>Your best:</span> <b className="c-g" data-notr>{me.best.toLocaleString("en-US")}</b>{me.rank?<span>{` · rank ${me.rank}`}</span>:null}</React.Fragment>:"No battle recorded yet."}{why&&<span className="fs-xs c-2 sea-pub">{why}</span>}</React.Fragment>}
function SeasonFight({onFight,canFight,locked,why,me}){return <div className="row gap-2 ai-c hb-dact"><span className="fs-sm f1"><SeasonBest me={me} why={why}/></span>
    <button className="btn btn--primary hb-fight" disabled={!canFight||locked} onClick={onFight}>{locked||!canFight?"🔒 Fight":seaVerb()}</button></div>}
const SEASON_CHECK={wait:"The server is checking this battle…",ok:"✓ Checked by the server and recorded",no:"This battle could not be checked, so it was not recorded",off:"Practice battle: not recorded",keep:"Kept on this device: the server cannot be reached now, it is sent again on its own",
  same:"✓ Fought again on this device: the same damage as on the board",diff:"⚠ Fought again on this device: the damage is not the one on the board"};
const SEASON_OFF={entry:"This hero was taken off the Hero Board.",replay:"Battles of this hero ended differently when the server fought them again, so it is not on the Hero Board.",clock:"The clock of this browser ran faster than time, so this hero is not on the Hero Board.",forged:"A save in this browser was edited, so this hero is not on the Hero Board.",network:"Somebody on this network was taken off the board for editing saves again and again. New heroes from here can enter it in a few days; you can play on until then.",source:"This hero wears gear that did not drop for it. Put on other gear and the battles count again.",locked:"This browser or network was caught cheating again, so the browser stays off the Hero Board for the rest of the season.",ticket:"The server is not ready for this hero yet. Try again in a minute.",pause:"Battles of this hero ended differently again and again, so it is off the Hero Board for a week.",progress:"The level or the upgrades of this hero do not match the battles it has won, so it is not on the Hero Board.",over:"The season is over.",net:"The Hero Board cannot be reached.",owner:"This hero is kept by another browser. Take it back with the recovery code.",card:"The server did not accept a part of this build.",version:"Reload the page to get the newest version.",held:"Several battles could not be checked today. They are recorded again tomorrow.",late:"A battle has to end within eight hours.",closed:"Another battle was started before this one was sent."};
function SeasonResultModal({run,check,why,saved,onAgain,onBoard,onMenu}){const r=run.seaResult||{};const f=run._fx||newFx();const[tab,setTab]=useState("sum");const end=seaEnd(run);
  const tot=Object.values(f.sk.p).reduce((a,x)=>a+x.dmg,0),rows=[["Skills",tot],["Burn and poison",(f.p.burn||0)+(f.p.poison||0)],["Counter and reflect",(f.p.counter||0)+(f.p.reflect||0)]].filter(x=>x[1]>0);
  return <Win title={run.replay?<span data-notr>{`${run.replay.name} #${run.replay.code}`}</span>:SEASON.name} label="Battle over" cls="pvp-rep" role="alertdialog" foot={<React.Fragment><button className="btn" onClick={onMenu}>Main menu</button><button className="btn" disabled={check==="wait"} onClick={onAgain}>{run.replay?"Watch again":"Fight again"}</button><button className="btn btn--primary" onClick={onBoard}>Back to the Hero Board</button></React.Fragment>}>
    <div className="ta-c"><div className="sea-num c-g" data-notr>{r.dmg.toLocaleString("en-US")}</div><div className="fs-sm">{`damage in ${r.turns} turns`}</div>{end&&<div className="fs-sm">{end}</div>}</div>
    <div className="seg mb-2 mt-2" role="tablist">{[["sum","Summary"],["skills","Skills"],["log","Battle log"]].map(([k,l])=><button key={k} role="tab" aria-selected={tab===k} className={`btn btn--sm${tab===k?" is-sel":""}`} onClick={()=>setTab(k)}>{l}</button>)}</div>
    {tab==="sum"&&<div className="sea-bars">{rows.map(([l,v])=><div key={l}><span>{l}</span><i style={{"--w":`${v/Math.max(1,...rows.map(x=>x[1]))*100}%`}}/><b data-notr>{fmtDmg(v)}</b></div>)}</div>}
    {tab==="skills"&&<SkillTable sk={f.sk.p}/>}
    {tab==="log"&&<LogLines log={run.log||[]}/>}
    {check&&<div className={`pvp-chk${check==="ok"||check==="same"?" ok":""}`} role="status">{SEASON_CHECK[check]}{(check==="off"||check==="no")&&SEASON_OFF[why]?<span className="c-2">{" · "}<span>{SEASON_OFF[why]}</span></span>:null}
      {check==="ok"&&saved&&<span>{" · "}<span>{saved.best===r.dmg?"New best":"Your best:"}</span>{saved.best!==r.dmg&&<b data-notr> {saved.best.toLocaleString("en-US")}</b>}{saved.rank?<span>{` · rank ${saved.rank}`}</span>:null}</span>}</div>}
  </Win>}
