// v1.1.7g: the hero is drawn by faction (px-kit.js); the round frame shows the head of the same drawing
function HeroFace({elem,flip}){return <PxFace art="hero" elem={elem} flip={flip}/>}
// the painted portrait (px-portraits.js): the main menu, the profile pictures and the hero details of the Hero Board
function HeroPortrait({elem}){return <PxPortrait elem={elem}/>}
// the round picture of anyone on the other side: a rival hero has a face, the rest their glyph
const isRival=e=>!!(e&&(e.hero||e.defId==="hero"));
function foeIcon(e){return isRival(e)?<HeroFace elem={e.elemId} flip/>:PX_BODY[e.defId]?<PxFace art={e.defId} elem={e.elemId}/>:ENEMY_ICON_UNKNOWN}
// the element beside a name, now that nothing on the ground shows it
function ElemDot({elem}){const x=elem==="void"?{name:"Void",icon:"◯"}:ELEM_MAP[elem];return x?<span className={`el-dot el--${elem}`} title={x.name} role="img" aria-label={x.name}>{x.icon}</span>:null}
// v1.1.3g: one title for a hero on every screen: the rank by level and the faction. Both are part of the card on the Hero Board, so a profile
// and its entry always agree, and the words match the picture. (The old title followed the martial art: a Wood hero could be a "Flame" fighter.)
function HeroTitle({cl,elem}){return <React.Fragment><span>{REALMS[REALM_RANK(cl||1)]}</span>{FACTION_INFO[elem]&&<React.Fragment><span> · </span><span>{FACTION_INFO[elem].name}</span></React.Fragment>}</React.Fragment>}
