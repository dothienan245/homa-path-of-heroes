// SAVE / LOAD
// v1.0.1: version-independent key, saveVersion field, one shared migration path
const SAVE_KEY="homa_save";
// v1.1.0b: one character per browser again. The character that was open in v1.1.0 becomes the save;
// the other v1.1.0 slots are kept as hidden copies (homa_old_slot_N) and never shown in the game.
(function dropSlots(){try{const ls=localStorage;const raw=ls.getItem("homa_slot");if(raw===null)return;
  const cur=+raw>=1&&+raw<=3?+raw:1;const key=n=>n===1?"homa_save":"homa_save_"+n;
  for(let n=1;n<=3;n++){if(n===cur)continue;const v=ls.getItem(key(n));if(v)ls.setItem("homa_old_slot_"+n,v)}
  if(cur!==1){const v=ls.getItem(key(cur));if(v){ls.setItem("homa_save",v);const b=ls.getItem(key(cur)+":backup");if(b)ls.setItem("homa_save:backup",b);else ls.removeItem("homa_save:backup")}
    else{ls.removeItem("homa_save");ls.removeItem("homa_save:backup")}}
  for(let n=2;n<=3;n++)[":backup",":broken",""].forEach(x=>ls.removeItem(key(n)+x));
  ls.removeItem("homa_slot")}catch(e){}})();
const LEGACY_SAVE_KEYS=["homa_v640","homa_v630","homa_v626"]; // read-only fallbacks, never deleted
const SAVE_VERSION=1;
// v1.1.4 — the new start. Every hero begins again once, because the rules of battle changed. Saves carry the number of their era; one from an earlier era is
// never loaded again: it is set aside untouched under homa_save_1_1_3, and the new hero keeps a memento of the old one.
const OLD_KEY="homa_save_1_1_3",MEMENTO_KEY="homa_memento";
const oldEra=p=>!!(p&&typeof p==="object"&&(p.era||1)<ERA);
const readMemento=()=>{try{return JSON.parse(localStorage.getItem(MEMENTO_KEY)||"null")}catch(e){return null}};
const writeMemento=m=>{try{localStorage.setItem(MEMENTO_KEY,JSON.stringify(m))}catch(e){}return m};
function setAside(key,raw,p){const ls=localStorage;
  try{ls.removeItem(SAVE_KEY+":backup");if(!ls.getItem(OLD_KEY)){ls.removeItem(key);try{ls.setItem(OLD_KEY,raw)}catch(e){ls.setItem(key,raw)}}else ls.removeItem(key)}catch(e){}
  if(!p.elemId||!ELEM_MAP[p.elemId])return null;
  const hn=p.heroName?{name:p.heroName,code:p.heroCode}:heroNameFrom(p.charId||"");
  return writeMemento({name:hn.name,code:String(hn.code||"0000"),elem:p.elemId,cl:p.cl||1,ml:p.masteryLv||0,best:p.achievements?.endlessBest||0,story:!!p.storyCleared,art:p.martial?.name||null,kills:p.achievements?.kills||0,pw:null,ver:"1.1.3"})}
// the Power it had, by the rules it had (the old formula is fetched for this alone)
function mementoPower(done){const m=readMemento();if(!m||m.pw!=null)return;const s=document.createElement("script");s.src="assets/legacy/power-1.1.3.js";
  s.onload=()=>{try{const p=JSON.parse(localStorage.getItem(OLD_KEY));const pw=Math.round(window.POH113.power(p));if(pw>0)done(writeMemento({...m,pw}))}catch(e){}};document.head.appendChild(s)}

// v1.0.4: icons in saves follow the current tables (old saves stored emoji)
function refreshIcons(p){
  const strip=v=>typeof v==="string"?v.replace(/️/g,""):v;
  const findMove=id=>{if(!id)return null;if(id===DEFAULT_S1.id)return DEFAULT_S1;
    if(id.startsWith("t2_")){const q=id.split("_");const lib=T2_SKILL_LIB[q[1]+"_"+q[2]];return lib?lib.find(x=>x.id===id):null}
    for(const sc of MARTIAL_SCHOOLS){const f=(sc.moves||[]).find(x=>x.id===id);if(f)return f}return null};
  const mv=m=>{if(!m)return m;const f=findMove(m.id);return{...m,icon:strip(f?f.icon:m.icon)}};
  const art=a=>a&&a.moves?{...a,moves:a.moves.map(mv),baseMoves:Array.isArray(a.baseMoves)?a.baseMoves.map(mv):a.baseMoves,icon:strip(a.icon)}:a;
  const item=it=>{if(!it||typeof it!=="object")return it;
    if(it.type==="martial")return art(it);
    let ic=it.icon;
    if(it.type==="equip")ic=SLOT_ICON[it.slot]||ic;
    else if(it.subtype==="skillbook")ic=SKILLBOOK_ICONS[(it.tier||1)-1]||ic;
    else if(it.subtype==="pill")ic=PILL_ICONS[it.rank||0]||ic;
    else if(it.subtype==="enhance_stone")ic=makeEnhanceStone().icon;
    else if(it.subtype==="reforge_stone")ic=makeReforgeStone().icon;
    else if(it.subtype==="reset_pill")ic=makeResetPill().icon;
    return{...it,icon:strip(ic)}};
  if(Array.isArray(p.equips))p.equips=p.equips.map(item);
  if(Array.isArray(p.inventory))p.inventory=p.inventory.map(item);
  if(Array.isArray(p.pills))p.pills=p.pills.map(item);
  if(p.martial)p.martial=art(p.martial);
  // v1.1.4: blessings from before the tree are gone; the hero picks again for every rank it has reached
  p.buffs=blessPicks(p.buffs).filter(Boolean).map(n=>({id:n.id}));delete p.breakPick;
  if(p.elemId&&ELEM_MAP[p.elemId])p.elem=ELEM_MAP[p.elemId];
  return p;
}
function migrateSave(raw){
  if(!raw||typeof raw!=="object")return null;
  const p={...raw};
  const from=p.saveVersion||0;
  if(from<1){
    if(!p.masteryLv)p.masteryLv=0;
    if(!p.masteryExp)p.masteryExp=0;
    if(!p.resetPills)p.resetPills=0;
    if(!p.achievements)p.achievements={kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0};
    if(!p.factionLevels){const fl={fire:0,water:0,wood:0,earth:0,metal:0};if(p.elemId&&p.masteryLv){fl[p.elemId]=p.masteryLv||0;const ct=ELEM_COUNTER_MAP[p.elemId];if(ct)fl[ct]=-(p.masteryLv||0)}p.factionLevels=fl}
    if(!p.lockedGear)p.lockedGear={};
    if(!p.dustStore)p.dustStore={helmet:0,weapon:0,armor:0,ring:0,necklace:0,boots:0};
    p.inventory=(Array.isArray(p.inventory)?p.inventory:[]).map(it=>it.id?it:{...it,id:uid()});
    p.equips=(Array.isArray(p.equips)?p.equips:Array(6).fill(null)).map(eq=>eq?(eq.id?eq:{...eq,id:uid()}):null);
  }
  {const seen=new Set();const fix=it=>{if(!it||typeof it!=="object")return it;if(!it.id||seen.has(it.id))it={...it,id:uid()};seen.add(it.id);return it};   // v1.1.2c
    if(p.martial)p.martial=fix(p.martial);if(Array.isArray(p.equips))p.equips=p.equips.map(fix);if(Array.isArray(p.inventory))p.inventory=p.inventory.map(fix)}
  refreshIcons(p);
  // v1.0.9b: saves made before character ids get one; Auto and advisor settings saved without an id belonged to this character (one save per browser)
  if(p.charId&&!p.heroName){const hn=heroNameFrom(p.charId);p.heroName=hn.name;p.heroCode=hn.code}   // v1.1.1: older heroes get their name on first load
  if(!p.charId){p.charId=newCharId();["homa_auto","homa_advisor"].forEach(k=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");
    if(v&&typeof v==="object"&&!v.cid)localStorage.setItem(k,JSON.stringify({...v,cid:p.charId}))}catch(e){}})}
  if(!p.heroName){const hn=heroNameFrom(p.charId);p.heroName=hn.name;p.heroCode=hn.code}
  // v1.0.9: Reset Pills lying in the bag become the counter they are everywhere else
  if(Array.isArray(p.inventory)&&p.inventory.some(x=>x&&x.subtype==="reset_pill")){
    p.resetPills=(p.resetPills||0)+invCount(p.inventory,"reset_pill");p.inventory=p.inventory.filter(x=>!x||x.subtype!=="reset_pill")}
  p.saveVersion=SAVE_VERSION;
  return p;
}
function isPlayerSave(p){return !!(p&&typeof p==="object"&&!oldEra(p)&&p.elemId&&ELEM_MAP[p.elemId]&&!p._pvp)}
// v1.0.9: every save keeps the previous good copy under homa_save:backup
const backupKey=()=>SAVE_KEY+":backup",brokenKey=()=>SAVE_KEY+":broken";
function saveToLS(p){try{const k=SAVE_KEY;const nv=JSON.stringify({...p,era:ERA,saveVersion:SAVE_VERSION,savedAt:Date.now()});const old=localStorage.getItem(k);
  if(old&&old!==nv){try{if(isPlayerSave(JSON.parse(old)))localStorage.setItem(backupKey(),old)}catch(e){}}
  localStorage.setItem(k,nv);return true}catch(e){return false}}
function readBackupSave(){try{const b=localStorage.getItem(backupKey());if(!b)return null;const p=migrateSave(JSON.parse(b));return isPlayerSave(p)?p:null}catch(e){return null}}
// v1.0.9: a save that exists but cannot be read is reported instead of silently opening character creation
function readSave(){let raw=null;try{raw=localStorage.getItem(SAVE_KEY)}catch(e){}
  if(!raw)for(const k of LEGACY_SAVE_KEYS)try{const v=localStorage.getItem(k);if(v&&!localStorage.getItem(OLD_KEY))return{player:null,old:setAside(k,v,JSON.parse(v))}}catch(e){}
  if(raw){try{const o=JSON.parse(raw);if(oldEra(o)&&o.elemId)return{player:null,old:setAside(SAVE_KEY,raw,o)};const p=migrateSave(o);if(isPlayerSave(p))return{player:p}}catch(e){}
    return{player:null,broken:raw,backup:readBackupSave()}}
  return{player:loadFromLS()}}
function loadFromLS(){
  {
    try{const d=localStorage.getItem(SAVE_KEY);if(!d)return null;const p=migrateSave(JSON.parse(d));if(isPlayerSave(p))return p}catch(e){}
  }
  return null;
}
function exportJSON(p){const b=new Blob([JSON.stringify({...p,era:ERA,saveVersion:SAVE_VERSION},null,2)],{type:"application/json"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=`homa_save_${Date.now()}.json`;a.click();URL.revokeObjectURL(u)}
// v1.0.9: Auto and its speed carry over to the next run
// v1.0.9b: Auto belongs to one character (cid); a new or imported character starts with Auto off at 1×
// v1.1.3b: the battle speed you chose stays for the next fights (Auto itself still starts off)
let _speed=null;
function getSpeedPref(){if(_speed===null)try{_speed=localStorage.getItem("homa_speed")==="2"?2:1}catch(e){_speed=1}return _speed}
function setSpeedPref(sp){_speed=sp===2?2:1;try{localStorage.setItem("homa_speed",String(_speed))}catch(e){}}
function startRun(p,mode,stage){const r=newRun(p,mode,stage);r.autoSpeed=getSpeedPref();return r}
function newCharId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function newPlayer(elemId,hero){const cid=newCharId();const hn=hero||heroNameFrom(cid);
  return{era:ERA,memento:readMemento()||undefined,charId:cid,heroName:hn.name,heroCode:hn.code,elemId,elem:ELEM_MAP[elemId]||ELEMENTS[0],cl:1,exp:0,pills:[],buffs:[],storyCleared:false,
    equips:Array(6).fill(null),martial:null,inventory:[],dustStore:{helmet:0,weapon:0,armor:0,ring:0,necklace:0,boots:0},
    masteryLv:0,masteryExp:0,resetPills:0,factionLevels:{fire:0,water:0,wood:0,earth:0,metal:0},lockedGear:{},achievements:{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0},
    essence:0,huntClears:{},endlessMilestone:0};   // v1.0.7: Hunt Essence, best Hunt difficulty cleared per Hunt, last Endless milestone rewarded
}
