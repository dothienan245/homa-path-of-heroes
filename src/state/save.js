// SAVE / LOAD
// v1.0.1: version-independent key, saveVersion field, one shared migration path
const SAVE_KEY="homa_save";
const SAVE_VERSION=1;
// v1.1.4 — the new start. Every hero begins again once, because the rules of battle changed. Saves carry the number of their era; whatever is left of an
// earlier one is deleted before the game starts (first script of src/page.html), and a save file of an earlier era is not loaded.
const oldEra=p=>!!(p&&typeof p==="object"&&(p.era||1)<ERA);
const eraNoteDue=()=>{try{return localStorage.getItem("homa_era_note")==="1"}catch(e){return false}},eraNoteDone=()=>{try{localStorage.setItem("homa_era_note","0")}catch(e){}};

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
  rebalanceSave(p);   // v1.1.5b: old fused arts come apart
  refreshIcons(p);
  // v1.0.9b: saves made before character ids get one; Auto and advisor settings saved without an id belonged to this character (one save per browser)
  if(p.charId&&!p.heroName){const hn=heroNameFrom(p.charId);p.heroName=hn.name;p.heroCode=hn.code}   // v1.1.1: older heroes get their name on first load
  if(!p.charId){p.charId=newCharId();["homa_auto","homa_advisor"].forEach(k=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");
    if(v&&typeof v==="object"&&!v.cid)localStorage.setItem(k,JSON.stringify({...v,cid:p.charId}))}catch(e){}})}
  if(!p.heroName){const hn=heroNameFrom(p.charId);p.heroName=hn.name;p.heroCode=hn.code}
  // v1.0.9: Reset Pills lying in the bag become the counter they are everywhere else
  if(Array.isArray(p.inventory)&&p.inventory.some(x=>x&&x.subtype==="reset_pill")){
    p.resetPills=(p.resetPills||0)+invCount(p.inventory,"reset_pill");p.inventory=p.inventory.filter(x=>!x||x.subtype!=="reset_pill")}
  delete p.memento;p.saveVersion=SAVE_VERSION;
  return p;
}
function isPlayerSave(p){return !!(p&&typeof p==="object"&&!oldEra(p)&&p.elemId&&ELEM_MAP[p.elemId]&&!p._pvp)}
// v1.0.9: every save keeps the previous good copy under homa_save:backup
const backupKey=()=>SAVE_KEY+":backup",brokenKey=()=>SAVE_KEY+":broken";
// v1.1.4d: the game saves all the time now, so the copy moves on once a minute (and at once when another hero takes the place)
let _copied=0;
function saveToLS(p,at=Date.now()){try{const k=SAVE_KEY,{savedAt,...q}=p;const nv=JSON.stringify({...q,era:ERA,bal:BAL,saveVersion:SAVE_VERSION,savedAt:at});const old=localStorage.getItem(k);
  if(old&&old!==nv&&(at-_copied>6e4||!old.includes(`"charId":"${p.charId}"`))){try{if(isPlayerSave(JSON.parse(old))){localStorage.setItem(backupKey(),old);_copied=at}}catch(e){}}
  try{localStorage.setItem(k,nv)}catch(e){localStorage.removeItem(backupKey());localStorage.setItem(k,nv)}   // no room left: the hero comes before its copy
  return true}catch(e){return false}}
// v1.1.4d — the snapshot. While a battle runs, the hero (bag, gear, arts, blessings, money) is written as soon as something of it changes, and the battle itself
// (stage, wave, HP, enemies, cooldowns, the seed) goes into its own small key. Whatever closes the page, the main menu offers to go on from the same turn.
// A battle belongs to the save it was written with (at); beside any other save it is dropped, and the hero alone counts.
const RUN_KEY="homa_run",RUN_LIVE=["combat","loot_ready","transition","dead"];
const ownRun=r=>!!r&&r.mode!=="camp"&&r.mode!=="pvp"&&r.mode!=="season"&&!r.replay;      // duels and the season boss are fought by a copy of the hero
let _disk=null;                                                                          // {p, at}: the hero as it was last written
const artKeyOf=m=>JSON.stringify(m,(k,v)=>k==="currentCd"?undefined:v);
function sameHero(a,b){return Object.keys(b).every(k=>a[k]===b[k]||k!=="inventory"&&k!=="equips"&&(k==="martial"?artKeyOf(a[k])===artKeyOf(b[k]):JSON.stringify(a[k])===JSON.stringify(b[k])))}
function heroOfRun(run){const r=run.phase==="loot"?takeLoot(run):run;return{hero:runToPlayer(r),r:returnMergeSlots(r)}}   // loot still on the table goes into the bag
// p: the hero; r: its battle, if one is open; live: written during play, so an unchanged hero is not written again
function saveGame(p,r,live){
  const at=Date.now();
  if(!(live&&_disk&&sameHero(_disk.p,p)&&(localStorage.getItem(SAVE_KEY)||"").endsWith(`"savedAt":${_disk.at}}`))){if(!saveToLS(p,at))return false;_disk={p,at}}
  try{
    if(!r||!ownRun(r)||!RUN_LIVE.includes(r.phase)||storyShut(r,r.mode)){localStorage.removeItem(RUN_KEY);return true}
    const rest={...r};Object.keys(p).forEach(k=>delete rest[k]);rest.log=(r.log||[]).slice(-20);
    localStorage.setItem(RUN_KEY,JSON.stringify({at:_disk.at,cid:p.charId,eng:ENGINE_VER,seed:r._seed??_battleSeed,cds:(r.martial?.moves||[]).map(m=>m?.currentCd||0),run:rest}))}
  catch(e){try{localStorage.removeItem(RUN_KEY)}catch(x){}}
  return true}
// v1.1.4e: nothing of a deleted hero stays in the browser
function wipeHero(cid){try{[SAVE_KEY,backupKey(),brokenKey(),RUN_KEY].forEach(k=>localStorage.removeItem(k));_disk=null;_copied=0;
  ["homa_auto","homa_advisor"].forEach(k=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");if(v&&v.cid===cid)localStorage.removeItem(k)}catch(e){}});
  const s=JSON.parse(localStorage.getItem("homa_seen")||"null");if(s&&s.c&&s.c[cid]){delete s.c[cid];localStorage.setItem("homa_seen",JSON.stringify(s))}}catch(e){}TEL.dropChar(cid)}
// v1.1.7d: a stage that is won is finished, also when the battle screen has already opened the next one: nothing of that has been fought, so it is no battle to go on with.
// It used to wait as an "unfinished battle" and kept the Character and Martial Arts tabs, duels and the season boss closed
const notBegun=r=>!r.farm&&(r.mode==="normal"||r.mode==="endless")&&(r.phase==="transition"||r.phase==="combat"&&r.wave===1&&!r._playerTurns);
const settleRun=r0=>{let r=r0.phase==="loot"?takeLoot(r0):r0;if(r.phase==="loot_ready"&&r.wave>=r.tw)r=nextWave(r);
  return{hero:runToPlayer(r),r:["combat","loot_ready","transition"].includes(r.phase)&&!notBegun(r)?r:null}};
const saveRun=run=>{const{hero,r}=heroOfRun(run);return saveGame(hero,r,true)};
// the battle that belongs to this hero, ready to go on; null when there is none or it does not fit
function readRun(p){try{const d=JSON.parse(localStorage.getItem(RUN_KEY)||"null");if(!d||!p)return null;const r=d.run;
  if(d.at!==p.savedAt||d.cid!==p.charId||d.eng!==ENGINE_VER||!ownRun(r)||storyShut(p,r.mode)||!RUN_LIVE.includes(r.phase)||!MODES[r.mode]||!(r.stage>0)||r.farm&&!(r.farm.n>0&&r.farm.done>=0)||!(r.maxHp>0)||!Array.isArray(r.enemies)||!r.enemies.length)return null;
  const{savedAt,saveVersion,era,bal,...hero}=p;const m=hero.martial;
  return{...r,...hero,martial:m&&m.moves?{...m,moves:m.moves.map((x,i)=>x&&{...x,currentCd:d.cds?.[i]||0})}:m,_seed:d.seed>>>0}}catch(e){return null}}
function readBackupSave(){try{const b=localStorage.getItem(backupKey());if(!b)return null;const p=migrateSave(JSON.parse(b));return isPlayerSave(p)?p:null}catch(e){return null}}
// v1.0.9: a save that exists but cannot be read is reported instead of silently opening character creation
function readSave(){let raw=null;try{raw=localStorage.getItem(SAVE_KEY)}catch(e){}
  if(raw){try{const o=JSON.parse(raw);if(oldEra(o))return{player:null};const p=migrateSave(o);if(isPlayerSave(p)){const r=readRun(p);if(!r||r.phase==="dead")return{player:p,run:r};const z=settleRun(r);return z.r?{player:p,run:r}:{player:z.hero}}}catch(e){}
    return{player:null,broken:raw,backup:readBackupSave()}}
  return{player:loadFromLS()}}
function loadFromLS(){
  {
    try{const d=localStorage.getItem(SAVE_KEY);if(!d)return null;const p=migrateSave(JSON.parse(d));if(isPlayerSave(p))return p}catch(e){}
  }
  return null;
}
// v1.0.9: Auto and its speed carry over to the next run
// v1.0.9b: Auto belongs to one character (cid); a new or imported character starts with Auto off at 1×
// v1.1.3b: the battle speed you chose stays for the next fights (Auto itself still starts off)
let _speed=null;
function getSpeedPref(){if(_speed===null)try{_speed=localStorage.getItem("homa_speed")==="2"?2:1}catch(e){_speed=1}return _speed}
function setSpeedPref(sp){_speed=sp===2?2:1;try{localStorage.setItem("homa_speed",String(_speed))}catch(e){}}
function startRun(p,mode,stage){const r=newRun(p,mode,stage);r.autoSpeed=getSpeedPref();return r}
function newCharId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function newPlayer(elemId,hero){const cid=newCharId();const hn=hero||heroNameFrom(cid);
  return{era:ERA,bal:BAL,charId:cid,heroName:hn.name,heroCode:hn.code,elemId,elem:ELEM_MAP[elemId]||ELEMENTS[0],cl:1,exp:0,pills:[],buffs:[],storyCleared:false,
    equips:Array(6).fill(null),martial:null,inventory:[],dustStore:{helmet:0,weapon:0,armor:0,ring:0,necklace:0,boots:0},
    masteryLv:0,masteryExp:0,resetPills:0,factionLevels:{fire:0,water:0,wood:0,earth:0,metal:0},lockedGear:{},achievements:{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0},
    essence:0,huntClears:{},endlessMilestone:0};   // v1.0.7: Hunt Essence, best Hunt difficulty cleared per Hunt, last Endless milestone rewarded
}
