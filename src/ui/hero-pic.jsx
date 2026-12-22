// v1.1.3c: the hero is drawn by faction. assets/hero/<element>_idle.webp is the waiting pose (3:4, feet on one line) and
// <element>_face.webp the head for round frames; both are made by tools/hero_import.py. A faction without a picture keeps the glyph.
const HERO_ART=new Set(["metal","wood","water","fire","earth"]);
const HERO_GLYPH="🧙";
function HeroPic({elem,flip,cls}){return HERO_ART.has(elem)?<img className={`hero-pic${flip?" flip":""}${cls?" "+cls:""}`} src={`assets/hero/${elem}_idle.webp`} alt="" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
function HeroFace({elem,flip}){return HERO_ART.has(elem)?<img className={`hero-face${flip?" flip":""}`} src={`assets/hero/${elem}_face.webp`} alt="" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
// v1.1.3h: the painted portrait, ink on paper. Only the main menu and the hero details of the Hero Board show it; everywhere else it is the figure
function HeroPortrait({elem}){return HERO_ART.has(elem)?<img className="hero-por" src={`assets/hero/${elem}_portrait.webp`} alt="" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
// the round picture of anyone on the other side: a rival hero has a face, the rest their glyph
const isRival=e=>!!(e&&(e.hero||e.defId==="hero"));
// v1.1.3g: painted enemies, made by tools/foe_import.py: e = the elements there is a picture for, r = width / height, h = height on the field in
// percent of its height. A grown person is 42, so h also says how big the enemy is in this world. An enemy without a picture keeps its glyph.
// v1.1.3h: common monsters and elites come in every element. Elites are people, so they are as tall as the hero (the Shadow Blade crouches); animals and
// spirits keep the size of their kind. l = how far above the ground it hovers, in the same percent.
const FOE_ALL=["fire","water","wood","metal","earth"];
const FOE_ART={
  sprite:{e:FOE_ALL,r:1.062,h:17,l:9},leech:{e:FOE_ALL,r:1.048,h:22},bat:{e:FOE_ALL,r:1.122,h:22,l:11},hawk:{e:FOE_ALL,r:.989,h:24,l:9},shade:{e:FOE_ALL,r:1.191,h:24},
  serpent:{e:FOE_ALL,r:1.028,h:26},nightmare:{e:FOE_ALL,r:.982,h:29,l:5},golem:{e:FOE_ALL,r:.968,h:33},archer:{e:FOE_ALL,r:.783,h:41},
  e_assassin:{e:FOE_ALL,r:1.054,h:35},e_mage:{e:FOE_ALL,r:.728,h:41},e_healer:{e:FOE_ALL,r:.493,h:43},e_knight:{e:FOE_ALL,r:.747,h:44},
  wolf:{e:["fire"],r:1.164,h:58},tiger:{e:["water"],r:1.002,h:62},wraith:{e:["wood"],r:.865,h:68},wind:{e:["metal"],r:.958,h:68},dragon:{e:["earth"],r:1.188,h:70},
  thunder_g:{e:["fire"],r:.822,h:76},phoenix:{e:["water"],r:.983,h:74},celestial:{e:["wood"],r:.495,h:78},void_g:{e:["metal"],r:.959,h:77},ancient:{e:["earth"],r:.921,h:82}};
const foeSrc=(id,elem)=>{const a=FOE_ART[id];return a?`assets/foe/${id}_${a.e.includes(elem)?elem:a.e[0]}`:null};
// a picture that is still on its way fades in instead of popping up
function FoePic({e}){const[ok,setOk]=useState(false);const ref=useRef(null);const src=`${foeSrc(e.defId,e.elemId)}.webp`;
  useLayoutEffect(()=>{setOk(!!(ref.current&&ref.current.complete&&ref.current.naturalWidth))},[src]);
  return <img ref={ref} className={`foe-pic${ok?"":" wait"}`} src={src} alt="" draggable={false} onLoad={()=>setOk(true)}/>}
const foeVars=e=>{const a=FOE_ART[e.defId];return a&&!isRival(e)?{"--fh":a.h,"--ar":a.r,"--lf":Math.round((a.l||0)/a.h*1000)/1000}:null};
// v1.1.3h: pictures of the coming waves are fetched one after another while a battle runs, the boss of the stage first, so no wave waits for its pictures.
// Not on a slow or metered connection: there each picture comes when it is needed.
const _warm=new Set();let _warmQ=[],_warmOn=false;
function warmFoes(run){const c=typeof navigator!=="undefined"&&navigator.connection;if(run.mode==="pvp"||c&&(c.saveData||/2g|3g/.test(c.effectiveType||"")))return;
  const L=[],put=(id,el)=>{const s=foeSrc(id,el);if(s)[".webp","_face.webp"].forEach(x=>{if(!_warm.has(s+x)){_warm.add(s+x);L.push(s+x)}})};
  if(!run.mode?.startsWith?.("hunt_")){const i=Math.min((run.stage||1)-1,9);put(BOSS_DEFS[i].id,BOSS_ELEMS[i])}
  MINION_DEFS.forEach(d=>FOE_ALL.forEach(x=>put(d.id,x)));if((run.stage||1)>3||run.mode!=="normal")ELITE_DEFS.forEach(d=>FOE_ALL.forEach(x=>put(d.id,x)));
  _warmQ=_warmQ.concat(L);const next=()=>{const s=_warmQ.shift();if(!s){_warmOn=false;return}const i=new Image();i.onload=i.onerror=next;i.src=s};if(!_warmOn){_warmOn=true;setTimeout(next,600)}}
function foeIcon(e){return isRival(e)?<HeroFace elem={e.elemId} flip/>:FOE_ART[e.defId]?<img className="hero-face" src={`${foeSrc(e.defId,e.elemId)}_face.webp`} alt="" draggable={false}/>:(ENEMY_EMOJI[e.defId]||ENEMY_ICON_UNKNOWN)}
// the element beside a name, now that nothing on the ground shows it
function ElemDot({elem}){const x=ELEM_MAP[elem];return x?<span className={`el-dot el--${elem}`} title={x.name} role="img" aria-label={x.name}>{x.icon}</span>:null}
// v1.1.3g: one title for a hero on every screen: the rank by level and the faction. Both are part of the card on the Hero Board, so a profile
// and its entry always agree, and the words match the picture. (The old title followed the martial art: a Wood hero could be a "Flame" fighter.)
function HeroTitle({cl,elem}){return <React.Fragment><span>{REALMS[REALM_RANK(cl||1)]}</span>{FACTION_INFO[elem]&&<React.Fragment><span> · </span><span>{FACTION_INFO[elem].name}</span></React.Fragment>}</React.Fragment>}
// where everyone stands: x = distance from the own edge of the field (%), d = depth (0 front, 1 back).
// Units are staggered from front to back, so a full wave needs half the width it took side by side and no tag covers a neighbour.
const FOE_SPOTS={1:[[22,.4]],2:[[29,.08],[14,.72]],3:[[37,0],[12,.36],[25,.8]],4:[[43,0],[20,.5],[31.5,1],[9.3,.16]]};
function foeSpot(i,n,run){
  if(n===2&&run.enemies[0]?.isBoss)return[[30,.12],[11,0]][i];
  if(n===1&&run.enemies[0]?.isBoss)return[23,.1];   // v1.1.3g: a boss stands close and tall
  if(n===1&&isRival(run.enemies[0]))return[22,0];   // v1.1.3d: a rival hero stands in front, clear of its bar at the top
  const t=FOE_SPOTS[Math.min(4,Math.max(1,n))];return t[i]||[8+(i*11)%34,(i*.37)%1]}
const spotStyle=([x,d],z)=>({"--x":x,"--d":d,zIndex:z!=null?z:20-Math.round(d*10)});
// the ground: lines that run to one point far away, and rows that get closer together with distance
const FLOOR_LINES=(()=>{const v=[];for(let i=-14;i<=14;i++)v.push(`M${(500+i*13).toFixed(1)} 0L${500+i*105} 100`);
  const h=[];for(let k=1;k<=6;k++)h.push(`M0 ${(100*Math.pow(k/6.6,1.9)).toFixed(1)}H1000`);return v.join("")+h.join("")})();
const ArenaGround=React.memo(function ArenaGround(){return <div className="ar-bg" aria-hidden="true"><div className="ar-hills"/>
  <div className="ar-floor"><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><path d={FLOOR_LINES} fill="none" vectorEffect="non-scaling-stroke"/></svg></div></div>});
