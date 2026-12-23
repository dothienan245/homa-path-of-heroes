// v1.0.5: one cell for every item square (equipped slots, bag, art library) — same size, same badges
// v1.1.1b: painted gear. Sets listed here have assets/gear/<set>_<slot>.webp (made from one 3×2 sheet per set by tools/gear_slice.py).
// Gear with art shows the picture on a rarity-coloured fill (the small set badge stays); the rest keeps the glyph.
// v1.1.2d: the first five sets are painted (one picture per piece, tools/gear_import.py)
const GEAR_ART=new Set(["aegis","berserker","dragon","gambler","guardian","immortal","jade","mirage","phantom","phoenix","plain","sage","shadow","warlord"]);
function gearArtOf(set,slot){const k=set||"plain";return GEAR_ART.has(k)&&slot?`assets/gear/${k}_${slot}.webp`:null}
function gearArt(it){if(!it||it.type!=="equip")return null;return gearArtOf(it.setId,it.slot)}
// a small painted icon where a glyph used to stand (tooltips, loot, the upgrade window, the Hero Board)
function GearPic({it,set,slot,size,glyph}){const src=it?gearArt(it):gearArtOf(set,slot);
  return src?<img className="gear-pic" src={src} alt="" draggable={false} decoding="sync" style={size?{width:size,height:size}:undefined}/>:<span data-notr>{glyph}</span>}
// v1.1.3c: the rarity tag gear always had, now on martial arts too
function RarTag({r}){return r&&R_NAME[r]?<span className={`chip cat-b rar-tag r--${r}`}>{R_NAME[r]}</span>:null}
function itemIcon(it){return it.type==="martial"?(it.moves?.[0]?.icon||"📜"):(it.icon||SLOT_ICON[it.slot]||"?")}
// v1.1.3f: a double-click is two clicks on the same item within 0.3 s, timed here. The browser's own count follows a system setting that can be
// close to a second, so two separate clicks could already put a piece on or take it off.
const DBL_MS=300;let lastTap={k:null,t:0};
function isDouble(k,t){if(k!=null&&lastTap.k===k&&t-lastTap.t<=DBL_MS){lastTap={k:null,t:0};return true}lastTap={k,t};return false}
function ItemCell({item,placeholder,sel,pick,dim,onClick,onEnter,onLeave,onContext,drag,onDrop,canDrop,onDouble,up,hold}){
  const[over,setOver]=useState(false);
  const setInfo=item?.setId?SET_MAP[item.setId]:null;
  // v1.0.6: drag a bag item onto its slot (or a worn item back to the bag); double-click equips
  const art=gearArt(item);
  return <div ref={holdRef(()=>item?(hold?hold():itemSheet(item)):null)} className={`icell${item?` r--${item.rarity||"common"}`:" empty"}${art?" has-art":""}${sel?" is-sel":""}${pick?" pick":""}${dim?" dim":""}${over?" drop":""}`}
    onClick={e=>{onClick&&onClick(e);if(onDouble&&isDouble(item?.id,performance.now()))onDouble(e)}} onMouseEnter={onEnter} onMouseLeave={onLeave} onContextMenu={onContext}
    draggable={!!drag} onDragStart={drag?ev=>{ev.dataTransfer.setData("text/plain",JSON.stringify(drag));ev.dataTransfer.effectAllowed="move";window.__homaDrag=drag}:undefined}
    onDragEnd={()=>{window.__homaDrag=null}}
    onDragOver={onDrop?ev=>{if(!canDrop||canDrop(window.__homaDrag)){ev.preventDefault();setOver(true)}}:undefined}
    onDragLeave={onDrop?()=>setOver(false):undefined}
    onDrop={onDrop?ev=>{ev.preventDefault();setOver(false);let d=null;try{d=JSON.parse(ev.dataTransfer.getData("text/plain"))}catch(e){d=window.__homaDrag}if(d)onDrop(d)}:undefined}>
    {item?<React.Fragment>
      {art?<img className="ic-art" src={art} alt="" draggable={false} decoding="sync"/>:<span className="ic-icon">{itemIcon(item)}</span>}
      {(item.level||0)>0&&<span className="ic-lv">+{item.level}</span>}
      {(item.count||0)>1&&<span className="ic-n">×{item.count}</span>}
      {(item.tier||1)>=2&&item.type==="martial"&&<span className="ic-t2" data-notr>T2</span>}
      {item.locked&&<span className="ic-lock">🔒</span>}
      {setInfo&&<span className="ic-set">{setInfo.icon}</span>}{/* v1.1.2d: the set badge stays on painted gear too, like on every other piece */}
      {up&&<span className="bag-up" title="Better than what you wear in this slot" aria-label="Better than equipped">▲</span>}
    </React.Fragment>:<span className="ic-icon ph">{placeholder}</span>}
  </div>;
}
