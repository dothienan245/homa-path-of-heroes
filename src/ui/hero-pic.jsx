// v1.1.3c: the hero is drawn by faction. assets/hero/<element>_idle.webp is the waiting pose (3:4, feet on one line) and
// <element>_face.webp the head for round frames; both are made by tools/hero_import.py. A faction without a picture keeps the glyph.
const HERO_ART=new Set(["metal","wood","water","fire","earth"]);
const HERO_GLYPH="🧙";
function HeroPic({elem,flip,cls}){return HERO_ART.has(elem)?<img className={`hero-pic${flip?" flip":""}${cls?" "+cls:""}`} src={`assets/hero/${elem}_idle.webp`} alt="" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
function HeroFace({elem,flip}){return HERO_ART.has(elem)?<img className={`hero-face${flip?" flip":""}`} src={`assets/hero/${elem}_face.webp`} alt="" draggable={false}/>:<span data-notr>{HERO_GLYPH}</span>}
// the round picture of anyone on the other side: a rival hero has a face, the rest their glyph
const isRival=e=>!!(e&&(e.hero||e.defId==="hero"));
// v1.1.3g: painted enemies, made by tools/foe_import.py: e = the elements there is a picture for, r = width / height, h = height on the field in
// percent of its height. A grown person is 42, so h also says how big the enemy is in this world. An enemy without a picture keeps its glyph.
const FOE_ART={
  wolf:{e:["fire"],r:1.164,h:58},tiger:{e:["water"],r:1.002,h:62},wraith:{e:["wood"],r:.865,h:68},wind:{e:["metal"],r:.958,h:68},dragon:{e:["earth"],r:1.188,h:70},
  thunder_g:{e:["fire"],r:.822,h:76},phoenix:{e:["water"],r:.983,h:74},celestial:{e:["wood"],r:.495,h:78},void_g:{e:["metal"],r:.959,h:77},ancient:{e:["earth"],r:.921,h:82}};
const foeSrc=(id,elem)=>{const a=FOE_ART[id];return a?`assets/foe/${id}_${a.e.includes(elem)?elem:a.e[0]}`:null};
function FoePic({e}){return <img className="foe-pic" src={`${foeSrc(e.defId,e.elemId)}.webp`} alt="" draggable={false}/>}
function foeIcon(e){return isRival(e)?<HeroFace elem={e.elemId} flip/>:FOE_ART[e.defId]?<img className="hero-face" src={`${foeSrc(e.defId,e.elemId)}_face.webp`} alt="" draggable={false}/>:(ENEMY_EMOJI[e.defId]||ENEMY_ICON_UNKNOWN)}
// the element beside a name, now that nothing on the ground shows it
function ElemDot({elem}){const x=ELEM_MAP[elem];return x?<span className={`el-dot el--${elem}`} title={x.name} role="img" aria-label={x.name}>{x.icon}</span>:null}
// v1.1.3g: one title for a hero on every screen: the rank by level and the faction. Both are part of the card on the Hero Board, so a profile
// and its entry always agree, and the words match the picture. (The old title followed the martial art: a Wood hero could be a "Flame" fighter.)
function HeroTitle({cl,elem}){return <React.Fragment><span>{REALMS[REALM_RANK(cl||1)]}</span>{FACTION_INFO[elem]&&<React.Fragment><span> · </span><span>{FACTION_INFO[elem].name}</span></React.Fragment>}</React.Fragment>}
// where everyone stands: x = distance from the own edge of the field (%), d = depth (0 front, 1 back).
// Units are staggered from front to back, so a full wave needs half the width it took side by side and no tag covers a neighbour.
const FOE_SPOTS={1:[[22,.4]],2:[[29,.08],[14,.72]],3:[[37,0],[12,.42],[24,1]],4:[[43,0],[20,.3],[31,.72],[8,1]]};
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
