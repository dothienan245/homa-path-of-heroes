// v1.1.4: profile pictures: the portraits of the five factions, and the reward of the season. The choice is part of the hero card, so the Hero Board shows it.
// id "f:" faction · "s:" season reward (only its winner has it, the server checks). A locked picture says on itself what opens it.
const AVATARS=[...["fire","water","wood","metal","earth"].map(e=>({id:"f:"+e,elem:e,name:`${ELEM_MAP[e].name} Faction`,need:`🔒 ${ELEM_MAP[e].name} proficiency 10`,how:`${ELEM_MAP[e].name} proficiency 10`,ok:p=>p.elemId===e||facStanding(p,e)>=10})),
  {id:"s:s1",art:"season_1",name:"First place",need:"🔒 First place against the season boss",how:"First place, season boss",ok:p=>seaLeft()<=0&&BOARD.won(p.charId)}];
const AVATAR_MAP=Object.fromEntries(AVATARS.map(a=>[a.id,a]));
const avatarOf=(id,elem)=>AVATAR_MAP[id]||AVATAR_MAP["f:"+elem]||null;
// what the player really wears: the season picture stays shut until the season is over (23:59:59 on its last day in Vietnam) and only its winner has it
const myAvatar=p=>p.av&&AVATAR_MAP[p.av]&&/^s:/.test(p.av)&&!AVATAR_MAP[p.av].ok(p)?null:p.av;
function Avatar({av,elem}){const a=avatarOf(av,elem);return a&&a.art?<img className="hero-por" src={`assets/avatar/${a.art}.webp`} alt="" draggable={false}/>:<HeroPortrait elem={a?a.elem:elem}/>}
// the same picture in a round frame
function AvatarFace({av,elem}){const a=avatarOf(av,elem);return a&&a.art?<img className="hero-face" src={`assets/avatar/${a.art}_face.webp`} alt="" draggable={false}/>:<HeroFace elem={a?a.elem:elem}/>}
function AvatarModal({player,onPick,onClose,flash}){const cur=avatarOf(myAvatar(player),player.elemId)?.id;
  return <div className="ovl" onClick={e=>{if(e.target===e.currentTarget)onClose()}}><div className="panel panel--main modal fade-in av-m" role="dialog" aria-modal="true" aria-label="Profile picture">
    <div className="modal-h"><span className="modal-t">Profile picture</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="av-g">{AVATARS.map(a=>{const ok=a.ok(player);
      return <button key={a.id} className={`btn av-c${a.id===cur?" is-sel":""}${ok?"":" off"}`} aria-pressed={a.id===cur} aria-disabled={!ok} aria-label={a.name} title={ok?a.name:a.need} onClick={()=>ok?onPick(a.id):flash(a.need)}>
        <Avatar av={a.id} elem={player.elemId}/>{!ok&&<span className="av-k"><i aria-hidden="true">🔒</i><span>{a.how}</span></span>}</button>})}</div>
  </div></div>}
