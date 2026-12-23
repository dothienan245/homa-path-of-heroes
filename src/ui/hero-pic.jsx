// v1.1.3c: the hero is drawn by faction. assets/hero/<element>_idle.webp is the waiting pose (3:4, feet on one line) and
// <element>_face.webp the head for round frames; both are made by tools/hero_import.py. A faction without a picture keeps the glyph.
const HERO_ART=new Set(["metal","wood","water","fire","earth"]);
const HERO_GLYPH="🧙";
function HeroPic({elem,flip,cls}){return HERO_ART.has(elem)?<img className={`hero-pic${flip?" flip":""}${cls?" "+cls:""}`} src={`assets/hero/${elem}_idle.webp`} alt="" decoding="sync" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
function HeroFace({elem,flip}){return HERO_ART.has(elem)?<img className={`hero-face${flip?" flip":""}`} src={`assets/hero/${elem}_face.webp`} alt="" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
// v1.1.3h: the painted portrait, ink on paper. Only the main menu and the hero details of the Hero Board show it; everywhere else it is the figure
function HeroPortrait({elem}){return HERO_ART.has(elem)?<img className="hero-por" src={`assets/hero/${elem}_portrait.webp`} alt="" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
// the round picture of anyone on the other side: a rival hero has a face, the rest their glyph
const isRival=e=>!!(e&&(e.hero||e.defId==="hero"));
const foeSrc=(id,elem)=>{const a=FOE_ART[id];return a?`assets/foe/${id}_${a.e.includes(elem)?elem:a.e[0]}`:null};
// a picture that is still on its way fades in instead of popping up
function FoePic({e}){const[ok,setOk]=useState(false);const ref=useRef(null);const src=`${foeSrc(e.defId,e.elemId)}.webp`;
  useLayoutEffect(()=>{setOk(!!(ref.current&&ref.current.complete&&ref.current.naturalWidth))},[src]);
  return <img ref={ref} className={`foe-pic${ok?"":" wait"}`} src={src} alt="" draggable={false} onLoad={()=>setOk(true)}/>}
// v1.1.3h: pictures of the coming waves are fetched one after another while a battle runs, the boss of the stage first, so no wave waits for its pictures.
// Not on a slow or metered connection: there each picture comes when it is needed.
// v1.1.4c: pictures the tabs show stay loaded and decoded while the game is open, so a tab opened again has them in its first frame.
// Only what this hero owns is kept (84 small gear pictures at most), plus the few of the battle that is on.
const _kept=new Map();let _battle=[];
const holdPic=s=>{const i=new Image();i.src=s;i.decode&&i.decode().catch(()=>{});return i};
function keepPics(list){[...new Set(list)].forEach(s=>{if(s&&!_kept.has(s))_kept.set(s,holdPic(s))})}
function keepBattlePics(list){const L=[...new Set(list)].filter(Boolean),old=new Map(_battle);_battle=L.map(s=>[s,old.get(s)||holdPic(s)])}
const _warm=new Set();let _warmQ=[],_warmOn=false;
function warmFoes(run){const c=typeof navigator!=="undefined"&&navigator.connection;if(run.mode==="pvp"||run.mode==="season"||c&&(c.saveData||/2g|3g/.test(c.effectiveType||"")))return;
  const L=[],put=(id,el)=>{const s=foeSrc(id,el);if(s)[".webp","_face.webp"].forEach(x=>{if(!_warm.has(s+x)){_warm.add(s+x);L.push(s+x)}})};
  if(run.mode?.startsWith?.("hunt_")){const g=HUNT_GROUPS.find(x=>x.id===run.mode);if(g)put(huntBossOf(g,run.stage||1,run.hunt||run._hunt).id,run.hunt?.el||BOSS_ELEMS[(run.stage||1)%5])}
  else put(stageBossId(run.stage||1,run.mode),stageBossElem(run.stage||1,run.mode))
  MINION_DEFS.forEach(d=>FOE_ALL.forEach(x=>put(d.id,x)));if((run.stage||1)>3||run.mode!=="normal")ELITE_DEFS.forEach(d=>FOE_ALL.forEach(x=>put(d.id,x)));
  _warmQ=_warmQ.concat(L);const next=()=>{const s=_warmQ.shift();if(!s){_warmOn=false;return}const i=new Image();i.onload=i.onerror=next;i.src=s};if(!_warmOn){_warmOn=true;setTimeout(next,600)}}
function foeIcon(e){return isRival(e)?<HeroFace elem={e.elemId} flip/>:FOE_ART[e.defId]?<img className="hero-face" src={`${foeSrc(e.defId,e.elemId)}_face.webp`} alt="" draggable={false}/>:(ENEMY_EMOJI[e.defId]||ENEMY_ICON_UNKNOWN)}
// the element beside a name, now that nothing on the ground shows it
function ElemDot({elem}){const x=elem==="void"?{name:"Void",icon:"◯"}:ELEM_MAP[elem];return x?<span className={`el-dot el--${elem}`} title={x.name} role="img" aria-label={x.name}>{x.icon}</span>:null}
// v1.1.3g: one title for a hero on every screen: the rank by level and the faction. Both are part of the card on the Hero Board, so a profile
// and its entry always agree, and the words match the picture. (The old title followed the martial art: a Wood hero could be a "Flame" fighter.)
function HeroTitle({cl,elem}){return <React.Fragment><span>{REALMS[REALM_RANK(cl||1)]}</span>{FACTION_INFO[elem]&&<React.Fragment><span> · </span><span>{FACTION_INFO[elem].name}</span></React.Fragment>}</React.Fragment>}
