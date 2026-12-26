// v1.1.6d — where every piece comes from. The server gives each hero a ticket: a number (s) from which all chance of the next battles and drops follows. The browser fights
// and draws by it; the server can draw the same piece again from the ticket and the list of won waves (log). So a piece written into a save by hand has no place on any ticket.
//   tk = {k: number of the ticket, s: its seed, n: drops so far, b: battles so far, log: what was won, bs: the latest whole battles, cs: the hero cards they were fought with,
//         nx: the next ticket, waiting for the next battle, pv: the one before, when it grew after it was reported}
// A piece carries o = "ticket.drop.place" and q = the seed of its upgrades and reforges: their results are fixed from the start, loading a save again changes nothing.
// Without a ticket (play data not shared) everything works as before and pieces carry nothing.
let _drop=null;
function withDice(seed,fn){const g=_globalRng;_globalRng=createRNG(seed>>>0);try{return fn()}finally{_globalRng=g}}
function withDrop(seed,fn){const d=_drop;_drop={seed:seed>>>0,j:0};try{return withDice(seed,fn)}finally{_drop=d}}
const seedOf=(...a)=>parseInt(cyrb53(a.join(":"),11).slice(-8),16)>>>0;
const diceOf=(q,what)=>createRNG(seedOf(q,what));
// one line of the log: "mode|stage|difficulty|set|boss|seals:first wave-last wave*times". A purchase: "$rarity|slot|set*times"
const battleKey=(mode,stage,diff,h)=>mode.startsWith("hunt_")?[mode,stage,diff||0,h?.set||"",h?.boss||0,(h?.seals||[]).join("+")].join("|"):`${mode}|${stage}`;
function readKey(t){const[mode,st,d,set,boss,seals]=t.split("|"),stage=+st;if(!MODES[mode]||mode==="pvp"||!whole(stage,1,1e5)||mode==="normal"&&stage>10)return null;if(!mode.startsWith("hunt_"))return{mode,stage,diff:0,hunt:null};
  const g=HUNT_GROUPS.find(x=>x.id===mode),sl=seals?seals.split("+"):[];if(!g||stage!==1||!whole(+d,0,3)||set&&!g.sets.includes(set)||!g.bosses[+boss]||new Set(sl).size!==sl.length||sl.some(x=>!HUNT_SEALS.some(y=>y.id===x)))return null;
  return{mode,stage,diff:+d,hunt:{set:set||null,boss:+boss,seals:sl}}}
// the log as single drops. Long repeats stay one entry: {b (battle) or buy, w first wave, c waves, x times, n number of its first drop}
function readLog(log){const out=[];let n=0;if(!Array.isArray(log)||log.length>4000)return null;
  for(const t of log){const m=/^(\$)?([a-z0-9_|+]+?)(?::(\d+)-(\d+))?(?:\*(\d+))?$/i.exec(String(t));if(!m)return null;const x=+(m[5]||1);if(!whole(x,1,1e5))return null;
    if(m[1]){const[r,sl,set]=m[2].split("|");if(!["epic","legend","mythic"].includes(r)||!EQUIP_SLOTS.some(s=>s.id===sl)||!SET_MAP[set])return null;out.push({buy:{rarity:r,slot:sl,setId:set},c:1,x,n});n+=x;continue}
    const b=readKey(m[2]),a=+m[3],z=+m[4];if(!b||!whole(a,1,9)||!whole(z,a,stageWaves(b.mode,b.stage)))return null;out.push({b,w:a,c:z-a+1,x,n});n+=(z-a+1)*x}
  return{list:out,n}}
// SRC_VER goes up whenever drops, upgrades, reforges, fusing or the waves change: pieces of older tickets are then only looked up, not drawn again
const SRC_VER=1,ticketVer=()=>`${ENGINE_VER}/${SRC_VER}`;
const newTicket=(k,s,rate)=>({k,s,rate,v:ticketVer(),n:0,b:0,log:[],bs:[],cs:[]});
const thisVer=t=>t&&t.s&&t.v!==ticketVer()&&t.v!=="mix"?{...t,v:"mix",bs:[],cs:[]}:t;   // begun under other rules
// what the server answered to a report of ticket "sent": the next ticket waits until the next battle begins
function takeTicket(t,j,sent){if(!j||!j.ok||!j.s)return t;if(!t||!t.s)return newTicket(j.k,j.s,j.rate);if(t.pv&&t.pv.k===sent)return{...t,pv:null};
  return t.k!==sent||t.k===j.k?t:{...t,nx:{k:j.k,s:j.s,rate:j.rate},told:j.done===sent?j.n||0:t.n,bs:[],cs:[]}}   // without "done" the server had finished with that ticket long ago (an older save): nothing more is told of it
// the ticket that counts for what happens next: the waiting one takes over, and what the old one gave after it was reported is kept to be told
function turnTicket(t0){const t=thisVer(t0);if(!t||!t.nx)return t;const{nx,told}=t;return{...newTicket(nx.k,nx.s,nx.rate),pv:t.n>(told||0)?{k:t.k,n:t.n,log:t.log}:null}}
// ---- battles
const BATTLES_KEPT=30;   // v1.1.6h: all of a parcel (it was 12), for the server fights every one of them again
const buildSig=s=>{const c=heroCard(s);return`${cardHash(c)}:${c.buffs.join()}:${c.elem}`};
// does the card build the same skills the hero fights with? A save older than today's tables may carry other numbers: such a battle could not be fought again
// by the server, and that is no fault of the player. It is told as one that cannot be checked
let _plainKey=null,_plain=true;
function plainHero(s,c){const key=JSON.stringify([c,(s.martial?.moves||[]).map(m=>MOVE_CMP.map(k=>m?.[k]))]);if(key===_plainKey)return _plain;_plainKey=key;
  let h=null;try{h=heroFromCard(JSON.parse(c))}catch(e){}return _plain=!!h?.martial&&!!s.martial&&s.martial.moves.length===h.martial.moves.length&&s.martial.moves.every((m,i)=>MOVE_CMP.every(k=>{const x=m[k],y=h.martial.moves[i][k];return typeof x==="number"||typeof y==="number"?Math.abs((+x||0)-(+y||0))<1e-6:!x&&!y||JSON.stringify(x)===JSON.stringify(y)}))}
// a battle begins: its own seed, from the ticket or, without one, from the ordinary dice
function openBattle(s,mode,stage,fix){
  const t=turnTicket(s.tk),sd=t&&t.s?seedOf(t.s,"b",t.b):_globalRng.int(1,2e9);
  const c=t&&t.s?JSON.stringify({...heroCard(s),name:undefined,code:undefined,av:undefined}):null,bt={sd,a:"",w:0,...(t&&t.s?{i:t.b,n0:t.n,c,src:sourcesOf(s),l:[s.cl||1,s.exp||0,s.masteryLv||0,s.masteryExp||0],sig:buildSig(s),f:fix||null,...(plainHero(s,c)?null:{x:2})}:{})};
  seedBattle(sd);return{tk:t&&t.s?{...t,b:t.b+1}:t||null,bt}}
const waveDice=(s,w,fn)=>withDice(seedOf(s.bt.sd,"w",w),fn);
const actKey=(mi,t)=>(mi+3*t).toString(36);
// what a won wave gives. The place in the log and the marks on the pieces belong together
function drawDrop(t,fn){const n=t.n,g=withDrop(seedOf(t.s,"d",n),fn);const mark=(it,j)=>it.type==="equip"||it.type==="martial"?{...it,o:`${t.k}.${n}.${j}`,q:seedOf(t.s,"d",n,j)}:it;return{...g,loots:g.loots.map(mark)}}
function addLog(log,key,w){const L=[...log],last=L[L.length-1];
  if(w==null){const m=last&&/^(\$[^*]+)(?:\*(\d+))?$/.exec(last);if(m&&m[1]===`$${key}`)L[L.length-1]=`$${key}*${+(m[2]||1)+1}`;else L.push(`$${key}`);return L}
  const m=last&&/^(.+):(\d+)-(\d+)(?:\*(\d+))?$/.exec(last);
  if(m&&m[1]===key&&!m[4]&&+m[3]===w-1){L[L.length-1]=`${key}:${m[2]}-${w}`;   // the battle goes on; is it the same as the one before?
    const p=L.length>1&&/^(.+?)(?:\*(\d+))?$/.exec(L[L.length-2]);if(p&&p[1]===L[L.length-1]&&w>=LOG_TW(key)){L.pop();L[L.length-1]=`${p[1]}*${+(p[2]||1)+1}`}return L}
  L.push(`${key}:${w}-${w}`);if(w>=LOG_TW(key)){const p=L.length>1&&/^(.+?)(?:\*(\d+))?$/.exec(L[L.length-2]);if(p&&p[1]===L[L.length-1]){L.pop();L[L.length-1]=`${p[1]}*${+(p[2]||1)+1}`}}return L}
const LOG_TW=key=>{const b=readKey(key);return b?stageWaves(b.mode,b.stage):1};
// genLoot with the ticket kept in step
function lootOf(s){const t=thisVer(s.tk);if(!t||!t.s)return{...genLoot(s),tk:t||null};
  const key=battleKey(s.mode,s.stage,s.huntDiff,s.hunt),g=drawDrop(t,()=>genLoot(s));let bt=s.bt,bs=t.bs,cs=t.cs;
  // v1.1.6g: every build that won something is told with where its pieces come from, also when the battle was left or lost later on
  if(t.v!=="mix"){const same=!!bt&&bt.i!=null&&buildSig(s)===bt.sig,i=same?bt.c:JSON.stringify({...heroCard(s),name:undefined,code:undefined,av:undefined}),h=seedOf(i);if(!cs.some(c=>c.h===h))cs=[...cs,{h,i,s:same?bt.src:sourcesOf(s)}]}
  if(bt&&bt.i!=null&&s.wave===s.tw&&t.v!=="mix"){   // a whole battle, kept for the server to fight again; one with a change of gear on the way only says so
    const r=bt.x||buildSig(s)!==bt.sig?{i:bt.i,x:bt.x||1}:{i:bt.i,n0:bt.n0,k:key,l:bt.l,a:bt.a,f:bt.f||undefined};
    if(!r.x)r.c=seedOf(bt.c);
    bs=[...bs,r].slice(-BATTLES_KEPT)}
  if(cs.length>BATTLES_KEPT){const used=new Set(bs.map(x=>x.c));let over=cs.length-BATTLES_KEPT;cs=cs.filter(c=>used.has(c.h)||over--<=0)}
  return{...g,tk:{...t,n:t.n+1,log:addLog(t.log,key,s.wave),bs,cs}}}
// a piece bought in the shop is a drop like any other
function buyGear(p,o){const t=turnTicket(p.tk),make=()=>({loots:[makeEquip(1,"endless",o)]});if(!t||!t.s)return{item:make().loots[0],tk:t||null};
  return{item:drawDrop(t,make).loots[0],tk:{...t,n:t.n+1,log:addLog(t.log,`${o.rarity}|${o.slot}|${o.setId}`)}}}
// ---- the same step for a series in the background and for the server: one action, one answer of the enemies, or the way to the next wave
function stepRun(s,pick,collect){
  if(s.phase==="loot")return collect(s);if(s.phase==="loot_ready"||s.phase==="transition")return s.phase==="transition"?resolveEnemyPhase({...s,phase:"combat"}):nextWave(s);
  if(s.phase!=="combat")return s;if(!s.enemies.some(e=>e.hp>0))return checkCleared(s);
  if(s.pCR<100){const r=resolveEnemyPhase(s);return r.phase==="combat"?checkCleared(r):r}
  const c=pick(s);return c?executeSkill({...s,targetIdx:c.targetIdx},c.mi):s}
// fights a battle again from its ticket: {ok, w: waves won}
// v1.1.6e: in parts. replayOpen gives the first state, replayPart plays on for at most n skills: {s, at: skills used, w: waves won} go in again until done.
// Between two parts the state may travel as JSON (replayPack): what the battle does not need stays out of it
function replayOpen(ts,r,card){
  const k=readKey(String(r.k||""));if(!k||typeof r.a!=="string"||!/^[0-9a-z]{0,3000}$/.test(r.a)||!Array.isArray(r.l)||r.l.length!==4||!r.l.every(v=>typeof v==="number"&&v>=0&&v<1e9)||!whole(r.i,0,1e6)||!whole(r.n0,0,1e6))return{why:"form"};
  const h=heroFromCard({...card,cl:r.l[0],ml:r.l[2]});if(!h||!h.martial)return{why:"card"};
  return{s:newRun({...h,exp:r.l[1],masteryExp:r.l[3],tk:{...newTicket(0,ts),n:r.n0,b:r.i},_huntDiff:k.diff,_hunt:k.hunt&&{...k.hunt,...(BOSS_ELEMS.includes(r.f)?{fix:r.f}:{})}},k.mode,k.stage),at:0,w:0}}
function replayPart(o,acts,n=1/0){let{s,at,w}=o;const from=at,end=(ok,why)=>({done:1,ok,w,at,why:why||null});
  for(let g=0;g<20000;g++){
    if(s.phase==="loot"){w++;if(w>=s.tw)return end(at===acts.length,at===acts.length?null:"extra");s={...s,phase:"loot_ready",pendingLoot:[]};continue}
    if(s.phase!=="combat"&&s.phase!=="loot_ready")return end(false,s.phase);
    if(s.phase==="combat"&&at-from>=n)return{s,at,w};
    // no skill left to use (parseInt(undefined,36) is a number!), or one that is not allowed now: such a battle was not fought
    let used=false,no=false;const z=stepRun(s,()=>{used=true;if(at>=acts.length){no=true;return null}const c=parseInt(acts[at++],36);return{mi:c%3,targetIdx:Math.floor(c/3)}},x=>x);
    if(no)return end(false,"short");if(z===s||used&&z.phase==="combat"&&z.combatSeq===s.combatSeq&&z.wave===s.wave)return end(false,"skill");s=z}
  return end(false,"long")}
function replayBattle(ts,r,card){const o=replayOpen(ts,r,card);if(!o.s)return{ok:false,w:0,why:o.why};const e=replayPart(o,r.a);return{ok:e.ok,w:e.w,why:e.why}}
const PACK_OUT=["log","reports","inventory","_waveEnemies","_entityStats","_enemyDmgRecv","_enemyTurns","_fx","pendingLoot","_eFlash"];
const replayPack=o=>JSON.stringify({...o,s:{...o.s,...Object.fromEntries(PACK_OUT.map(k=>[k,undefined])),tk:{...o.s.tk,log:[],bs:[],cs:[]},bt:{...o.s.bt,a:"",c:null}}});
const replayOpenPack=t=>{const o=JSON.parse(t);return{...o,s:{...o.s,log:[],reports:[],inventory:[],pendingLoot:[],...freshCounts(o.s.enemies),_playerTurns:o.s._playerTurns||0}}};
// ---- upgrades and reforges: with q the result is fixed, without it (older pieces) it is drawn
function upGear(e){const cfg=RARITY_CONFIG[e.rarity];if(!cfg||(e.level||0)>=cfg.maxLv)return null;const nLv=(e.level||0)+1,d=e.q!=null?diceOf(e.q,`u${nLv}`):{int:rng};
  const u={...e,level:nLv,cp:Math.round(e.cp*1.07)},vis=getVisibleSubCount(u);
  if(e.rarity==="epic"&&nLv===12){   // the hidden fourth line shows, with a fresh value; this does not count as a roll
    if(u.allSubStats.length>=4){const sr=BASE_SUB[e.rarity][u.allSubStats[3]?.key]||[5,9];u.allSubStats=[...u.allSubStats];u.allSubStats[3]={...u.allSubStats[3],val:d.int(sr[0],sr[1]),rolls:0}}}
  else if(cfg.milestones.includes(nLv)&&vis>0&&u.allSubStats.length>0){const i=d.int(0,Math.min(vis,u.allSubStats.length)-1),x=u.allSubStats[i],sr=STAT_INCREASE[x?.key]||[5,9];
    u.allSubStats=[...u.allSubStats];u.allSubStats[i]={...x,val:x.val+d.int(sr[0],sr[1]),rolls:(x.rolls||0)+1}}
  return u}
function rfGear(e,i,key){const n=(e.rfN||0)+1;return{...reforgeLine(e,i,key,e.q!=null?diceOf(e.q,`r${n}`).next():_globalRng.next()),...(e.q!=null?{rfN:n}:{})}}
// two arts become one: with both seeds known the outcome is fixed as well
function fuseArts(a,b){if(a?.q==null||b?.q==null||fusionBlock(a)||fusionBlock(b)){const r=fuseSchools(a,b);return r.success?{...r,result:{...r.result,o:undefined,q:undefined,from:[originOf(a),originOf(b)]}}:r}
  const q=seedOf(a.q,b.q,"f"),r=withDice(q,()=>fuseSchools(a,b));return r.success?{...r,result:{...r.result,o:undefined,q,from:[originOf(a),originOf(b)]}}:r}
// ---- where does it come from: a place on a ticket, two arts that were fused, or the key of a piece that was there before tickets
const oldKey=it=>it?seedOf("old",it.id,it.rarity,it.type==="equip"?`${it.slot}|${it.mainStat}|${it.setId||""}`:`${it.schoolId}|${it.tier||1}`).toString(36):"-";
const originOf=it=>it?.from?{f:it.from}:it?.o?it.o:"~"+oldKey(it);
const sourceOf=it=>!it?null:it.type==="equip"?{o:originOf(it),i:it.reforgedSub??undefined,r:it.rfN||undefined,k:it.o&&it.reforgedSub!=null?it.rfK:undefined}:{o:originOf(it)};
// v1.1.6g: the six pieces and the art of a hero, in the order of its card
const sourcesOf=p=>[...Array.from({length:6},(_,i)=>sourceOf((p.equips||[])[i])),sourceOf(p.martial)];
// v1.1.6g: what a log earned and spent in Trophies, and how many waves it holds. ms = the last milestone stage already paid for
function trophies(log,ms=0){let got=0,spent=0,w=0;for(const e of log.list){if(e.buy){spent+=SHOP_PRICE[e.buy.rarity]*e.x;continue}w+=e.c*e.x;
    if(e.w+e.c<=stageWaves(e.b.mode,e.b.stage))continue;   // not won to the end
    if(e.b.hunt)got+=e.x*((HUNT_ESSENCE[e.b.diff]||1)+e.b.hunt.seals.length);else if(isMilestoneStage(e.b.mode,e.b.stage)&&e.b.stage>ms){got+=milestoneEss(e.b.stage);ms=e.b.stage}}
  return{got,spent,w,ms}}
// the piece a ticket really gave. log = readLog of that ticket
function pieceOf(ts,log,n,j){const x=log.list.find(e=>n>=e.n&&n<e.n+e.c*e.x);if(!x)return null;
  const make=x.buy?()=>({loots:[makeEquip(1,"endless",x.buy)]}):()=>{const w=x.w+(n-x.n)%x.c;return genLoot({mode:x.b.mode,stage:x.b.stage,wave:w,tw:stageWaves(x.b.mode,x.b.stage),huntDiff:x.b.diff,hunt:x.b.hunt,cl:1})};
  return drawDrop({k:0,s:ts,n},make).loots[j]||null}
// is what the card shows (e: gear, a: art) the piece b after its upgrades?
function sameGear(e,src,b){if(!b||b.type!=="equip"||e.sl!==b.slot||e.r!==b.rarity||e.ms!==b.mainStat||(e.set||null)!==(b.setId||null))return false;let u=b;for(let L=0;L<e.lv;L++){u=upGear(u);if(!u)return false}
  if(!Array.isArray(e.sub)||e.sub.length!==u.allSubStats.length)return false;
  if(src.i!=null){const x=u.allSubStats[src.i],s=e.sub[src.i];if(!x||!s||e.lv<15||!whole(src.r,1,2000))return false;const[lo,hi]=lineRange(e.r,s[0],x.rolls||0),q=lineQuality(e.r,x);
    u={...u,allSubStats:u.allSubStats.map((y,i)=>i===src.i?{...y,key:s[0],val:Math.floor(lo+(hi-lo)*q*diceOf(b.q,`r${src.r}`).next())}:y)}}
  return u.allSubStats.every((y,i)=>{const s=e.sub[i];return s[0]===y.key&&s[1]===y.val&&(s[2]||0)===(y.rolls||0)})}
