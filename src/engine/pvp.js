// ═══════════════════════════════════════════
// v1.1.1 HERO BOARD + PVP DUEL
// A hero card holds ids and rolled numbers only. Whoever loads it rebuilds the hero with the version they run,
// so an old card is fought with the current rules, and no stat can be typed into a card.
// ═══════════════════════════════════════════
const PVP_SEASON="1.1.5b";   // the lists begin again with every balance of the battle; v1.1.5b: fused skills and branches
const ENGINE_VER="1.1.5b";   // the server replays a duel only when both sides run the same engine
// v1.1.4: a duel follows the ordinary battle rules. Only HP is larger, for both, so it is not decided by the first hit. What is measured against HP
// (heals, shields, the Clone) grows with it; damage does not. Fury works as in every battle, for both sides, and a duel that still goes on ends at maxTurns.
// How much larger follows the average level of the two (×16 at Lv.100, ×5–6 at Lv.50): damage grows faster than HP, so a duel takes about as many turns at every level.
const PVP_RULES={hpMul:16,maxTurns:100,boardFrom:20};
const duelHp=(a,b)=>{const l=(a+b)/200;return Math.max(3,Math.round(PVP_RULES.hpMul*l*Math.sqrt(l)*2)/2)};
const hpK=s=>s&&s.mode==="pvp"?s.hk||1:1;
function cyrb53(str,seed=0){let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;for(let i=0;i<str.length;i++){const ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return(4294967296*(2097151&h2)+(h1>>>0)).toString(16).padStart(14,"0")}
function hash28(str){return cyrb53(str,1)+cyrb53(str,7)}
// one move as a key: T1 moves by slot, T2 moves by their two parents (fusion gives T2 moves a new id)
function moveKeyOf(m,i){return m&&m.parentA&&m.parentB?`t2:${m.parentA.school}:${m.parentB.school}:${m.parentA.slot}:${m.parentB.slot}`:`t1:${i}`}
function artKey(m){return{s:m.schoolId,a:m.schoolIdA||null,b:m.schoolIdB||null,t:m.tier||1,f:m.fusionCount||0,r:m.rarity,lv:m.level||0}}
function baseMoveFor(art,i,key){
  if(key.startsWith("t2:")){const[,a,b,sa,sb]=key.split(":").map(Number);const pick=getT2Skills(a,b).find(x=>x.parentA.school===a&&x.parentB.school===b&&x.parentA.slot===sa&&x.parentB.slot===sb);
    return pick?{...pick,cd:i===0?0:pick.cd}:null}
  const sc=SCHOOL_MAP[art.a||art.s];return sc&&sc.moves[i]?{...sc.moves[i]}:null}
function levelMove(base,i,lv,picks,tbl){let m={...base,currentCd:0,skillLv:0};
  for(let L=1;L<=lv;L++){m={...m,skillLv:L,power:+(m.power*1.08).toFixed(3)};const opts=tbl?.[i]?.[L];
    if(opts){const p=opts.find(o=>o.n===picks?.[L]);if(p)m={...p.f(m),br:{...(m.br||{}),[L]:p.n}}}}
  return m}
const MOVE_CMP=["power","cd","aoe","spdBonus","bonusCrit","bonusCritD","bonusEff","crDelay","multiDebuff","dualAtkBonus","lifestealBonus","counterChance","dmgReduce","selfHeal","healPct","regen","defShred","atkDebuff","provoke","taunt","cleanse","burnDur","poisonDur","defIgnore","crPush","revive","detonates","healOnKill","eff2","eff2Chance","eff3","eff3Chance","keepPoison","debuffMult","hpScale","defScale"];
// saves made before v1.1.1 did not record which upgrade branch was picked: find the picks that rebuild the saved move
function inferPicks(base,i,lv,tbl,saved){const levels=Object.keys(tbl?.[i]||{}).map(Number).filter(L=>L<=lv).sort((a,b)=>a-b);
  if(!levels.length)return{};let best=null,bestD=1e9;const n=levels.length;
  for(let mask=0;mask<(1<<n)*(n?1:1);mask++){const picks={};let ok=true;levels.forEach((L,j)=>{const o=tbl[i][L][(mask>>j)&1];if(!o)ok=false;else picks[L]=o.n});if(!ok)continue;
    const m=levelMove(base,i,lv,picks,tbl);let d=0;MOVE_CMP.forEach(k=>{const a=m[k],b=saved[k];if(a===b)return;if(typeof a==="number"||typeof b==="number")d+=Math.abs((+a||0)-(+b||0))/Math.max(1,Math.abs(+b||0));else d+=1});
    if(d<bestD){bestD=d;best=picks}}
  return best||{}}
function heroCard(p){const m=p.martial;let art=null;
  if(m){const tbl=martialBranches(m);
    art={...artKey(m),plan:m.plan?{order:[...(m.plan.order||[])],freq:[...(m.plan.freq||[])]}:null,
      mv:(m.moves||[]).map((x,i)=>{if(!x)return null;const k=moveKeyOf(x,i);const base=baseMoveFor(artKey(m),i,k);
        const lv=Math.max(0,Math.min(15,x.skillLv|0));const br=x.br||(base?inferPicks(base,i,lv,tbl,x):{});return{k,lv,br}})}}
  return{v:1,season:PVP_SEASON,...(p.av?{av:p.av}:null),name:p.heroName||"",code:p.heroCode||"",elem:p.elemId,cl:p.cl||1,ml:p.masteryLv||0,
    buffs:blessPicks(p.buffs).filter(Boolean).map(n=>n.id),art,
    eq:(p.equips||[]).map(e=>e?{sl:e.slot,r:e.rarity,ms:e.mainStat,lv:e.level||0,en:e.enhanced?1:0,set:e.setId||null,
      sub:(e.allSubStats||[]).map(s=>[s.key,s.val,s.rolls||0])}:null)}}
// v1.1.2: the build hash leaves out level and proficiency — levelling after a clear does not make the build "unseen"
// v1.1.4: blessings are left out too — they can be changed for free between battles
function cardHash(c){const{elem,art,eq}=c;const a=art?{...art,plan:undefined}:null;return hash28(JSON.stringify({elem,art:a,eq}))}
// v1.1.2: one fingerprint per gear piece and one for the art; the server accepts a published piece it has seen in a logged clear
function cardFps(c){return[...(c.eq||[]).map(e=>e?hash28(JSON.stringify(e)).slice(0,12):"-"),c.art?hash28(JSON.stringify({...c.art,plan:undefined})).slice(0,12):"-"]}
const R_LONG={common:"Common",uncommon:"Uncommon",rare:"Rare",epic:"Epic",legend:"Legendary",mythic:"Mythic"};
function artFromCard(a){if(!a)return null;const sc=SCHOOL_MAP[a.s];if(!sc)return null;
  const art={id:uid(),type:"martial",schoolId:a.s,schoolIdA:a.a||undefined,schoolIdB:a.b||undefined,tier:a.t||1,fusionCount:a.f||0,rarity:RARITIES.includes(a.r)?a.r:"common",
    level:Math.max(0,a.lv|0),scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],color:sc.color,cp:0};
  if((a.t||1)>=2&&a.b){const nA=SCHOOL_MAP[a.a||a.s]?.name?.split(" ")[0]||"",nB=SCHOOL_MAP[a.b]?.name?.split(" ")[0]||"";art.name=(a.a||a.s)===a.b?`${nA} Mastery`:`${nA}·${nB}`}else art.name=sc.name;
  const own=(a.mv||[]).slice(0,3).map((x,i)=>x?baseMoveFor(a,i,String(x.k||"")):null),tbl=martialBranches({...art,moves:own});   // a fused skill has a branch of its own at +10
  art.moves=(a.mv||[]).slice(0,3).map((x,i)=>{const base=own[i];if(!base)return null;
    return{...levelMove(base,i,Math.max(0,Math.min(15,x.lv|0)),x.br||{},tbl),id:uid()}});
  if(art.moves.some(x=>!x))return null;art.baseMoves=art.moves.map(m=>({...m}));
  if(a.plan)art.plan={order:(a.plan.order||[]).filter(i=>i>=0&&i<3),freq:(a.plan.freq||[]).slice(0,3)};
  return art}
function heroFromCard(c){if(!c||!ELEM_MAP[c.elem])return null;
  const equips=(c.eq||[]).slice(0,6).map(e=>{if(!e||!SLOT_MAIN[e.sl])return null;const sd=EQUIP_SLOTS.find(x=>x.id===e.sl);
    return{id:uid(),type:"equip",slot:e.sl,slotName:sd?.name,rarity:e.r,icon:SLOT_ICON[e.sl],displayName:`${R_LONG[e.r]||""} ${sd?.name||""}`.trim(),mainStat:e.ms,mainVal:0,
      allSubStats:(e.sub||[]).slice(0,4).map(([k,v,r])=>({key:k,val:+v||0,rolls:r|0})),level:Math.max(0,Math.min(15,e.lv|0)),cp:R_CP[e.r]||1,setId:e.set||undefined,enhanced:!!e.en,locked:false}});
  while(equips.length<6)equips.push(null);
  const martial=artFromCard(c.art);
  const buffs=blessProblem(c.buffs||[],c.cl)?[]:(c.buffs||[]).map(id=>({id}));
  return{charId:"card",heroName:String(c.name||"").slice(0,40),heroCode:String(c.code||"").slice(0,4),elemId:c.elem,elem:ELEM_MAP[c.elem],cl:Math.max(1,Math.min(MAX_CHAR_LV,c.cl|0)),
    masteryLv:Math.max(0,Math.min(MAX_MASTERY,c.ml|0)),buffs,equips,martial,factionLevels:{},achievements:{},pills:[],inventory:[]}}

// ---- duel: the ghost is a hero seen as an enemy unit; when it acts, the real engine runs a mirrored state
function heroView(P,prev){const m=P.mastery||getMasteryBonuses(P.elemId,P.masteryLv||0);const cs=combatStats(P.equips,P.buffs,m);const mp=martialPassives(P.martial);
  const pfx=P.pfx||{};const cl=P.cl||1;
  return{...(prev||{}),id:prev?.id||"hero",hero:true,name:P.heroName||"Hero",defId:"hero",elemId:P.elemId,isBoss:false,isElite:false,skills:[],
    hp:P.hp,maxHp:P.maxHp,atk:calcAtk(P.equips,1,cl,P.buffs,m),def:calcDef(P.equips,cl,P.buffs,m)+((P.defBuff||0)>0?(P.defBuffAmt||0):0),
    spd:Math.floor(playerSpdOf(P.equips,P.buffs,m,P.martial)*(P.spdVar||1)),res:calcEffRes(P.equips,P.buffs,m),shield:P.shield||0,
    dr:Math.min(50,cs.dmgReduce+mp.dmgReduce),dodgeP:cs.dodge,dg:typeof P.dodge==="number"?P.dodge:(P.dodge?1:0),refl:cs.reflect||0,lowGuard:cs.lowGuard,nthHit:cs.nthHit,hitN:pfx.hitN||0,crHit:cs.crHit,fort:(pfx.fortify||0)>0,
    reflAct:!!P.reflectActive,reflPct:P.reflectPct||28,ctr:clamp(cs.counter+mp.counterChance,0,100),
    stunned:!!pfx.stun,cT:0,cHit:0,cOn:(P.clone?.hp||0)>0,afterimageStacks:pfx.aiS||0,afterimageDur:pfx.aiD||0,...(pfx.v||{}),dotTurns:pfx.burnTurns||0,poisonStacks:pfx.poisonStacks||0,poisonDur:pfx.poisonDur||0,
    dotDmg:Math.max(pfx.burnTurns>0?pfx.burnDmg||0:0,pfx.poisonStacks>0?pfx.poisonDmg||0:0),spdDown:pfx.spdDown||0,atkDown:pfx.atkDown||0,healBlock:pfx.healBlock||0}}
const HERO_DEB=["defDown","defDownTurns","defBreakTurns","shred"];   // weakening effects that stay on a hero between two actions of the opponent
// the Clone stands in front of its hero, in a duel as in every battle
function cloneTakes(c,d){d=Math.max(1,Math.floor(d*(1-(c.dmgReduce||0)/100)));if(c.immortality&&d>=c.hp)return{...c,hp:Math.max(1,Math.floor(c.maxHp*(c.immortalHealPct||0)/100)),immortality:false};
  return d>=c.hp?null:{...c,hp:c.hp-d}}
// what an action did to a hero seen as a unit, written back into its player-shaped state
function mergeView(P,v,before){const pfx={...(P.pfx||{})};
  if(v.stunned)pfx.stun=true;if(v.hitN)pfx.hitN=v.hitN;pfx.aiS=v.afterimageStacks||0;pfx.aiD=v.afterimageDur||0;
  pfx.v={};HERO_DEB.forEach(k=>{if(v[k])pfx.v[k]=v[k]});
  if((v.dotTurns||0)>(before.dotTurns||0)||v.dotDmg>(before.dotDmg||0)&&v.dotTurns>0){pfx.burnTurns=v.dotTurns;pfx.burnDmg=Math.max(pfx.burnDmg||0,v.dotDmg||0)}
  if((v.poisonStacks||0)!==(before.poisonStacks||0)||(v.poisonDur||0)>(before.poisonDur||0)){pfx.poisonStacks=v.poisonStacks||0;pfx.poisonDur=v.poisonDur||0;pfx.poisonDmg=Math.max(pfx.poisonDmg||0,v.dotDmg||0)}
  ["spdDown","atkDown","healBlock"].forEach(k=>{if((v[k]||0)>(before[k]||0))pfx[k]=v[k]});
  return{...P,...(v.cT>0&&P.clone?{clone:cloneTakes(P.clone,v.cT)}:null),hp:v.hp,shield:v.shield||0,pfx,dodge:v.dg,reflectActive:!!v.reflAct,_crShift:(v.cr||0)-(before.cr||0)}}
function pvpStartCR(a,b){const f=Math.max(1,a,b);return[Math.floor(60*a/f),Math.floor(60*b/f)]}
function newDuel(player,card,opt={}){
  const g0=heroFromCard(card);if(!g0||!g0.martial)return null;
  const seed=opt.seed>>>0||1;seedBattle(seed);
  const atk=opt.atk||heroCard(player),a0=heroFromCard(atk);if(!a0)return null;const hk=duelHp(a0.cl,g0.cl);
  const prep=P0=>{const P={...P0,hk,buffs:P0.buffs||[]};const m=getMasteryBonuses(P.elemId,P.masteryLv||0);const buffs=P.buffs;
    const maxHp=calcMaxHp(P.equips,1,P.cl||1,buffs,m)*hk;const cs=combatStats(P.equips,buffs,m);
    return{...P,buffs,mastery:m,maxHp,hp:maxHp,shield:cs.shieldPct?Math.floor(maxHp*cs.shieldPct/100):0,pfx:makePfx(cs),defBuff:0,defBuffAmt:0,reflectActive:false,dodge:0,clone:null,
      martial:P.martial?{...P.martial,moves:P.martial.moves.map(x=>x&&{...x,currentCd:0})}:P.martial}};
  // the challenger is rebuilt from a card too, exactly as the server does it
  const{elemId,elem,cl,masteryLv,equips,martial,buffs}=a0;const me=prep({...player,elemId,elem,cl,masteryLv,equips,martial,buffs});const gh=prep(g0);
  const pSpd=playerSpdOf(me.equips,me.buffs,me.mastery,me.martial),gSpd=playerSpdOf(gh.equips,gh.buffs,gh.mastery,gh.martial);
  // SPD differs a little in every battle (0–5%), here too
  const va=1+combatInt(0,50)/1000,vb=1+combatInt(0,50)/1000,aSpd=Math.floor(pSpd*va);gh.spdVar=vb;
  const[pc,gc]=pvpStartCR(aSpd,Math.floor(gSpd*vb));
  {const cs=combatStats(gh.equips,gh.buffs,gh.mastery);gh.dodge=cs.dodgeFirst||0;gh.pfx={...gh.pfx,begun:1}}
  const gv={...heroView(gh),id:"ghost",cr:gc,name:`${gh.heroName} #${gh.heroCode}`};
  const run={...me,mode:"pvp",stage:1,wave:1,tw:1,enemies:[gv],ghost:{...gh,_playerTurns:0},pCR:pc,phase:"combat",pendingLoot:[],mergeA:null,mergeB:null,selMergeSlot:null,
    targetIdx:0,maxShield:me.shield,combatSeq:0,_roundNum:0,_lastActor:null,_adjustedPSpd:aSpd,autoMode:false,autoSpeed:1,
    pvp:{card,atk,seed,did:opt.did||null,acts:"",defHash:opt.hid||null,season:PVP_SEASON,startCR:[pc,gc],t0:opt.now||0,first:null},
    log:[{id:uid(),msg:`⚔ Duel with ${gh.heroName} #${gh.heroCode} — HP ×${hk}`,cls:"sys"}],
    ...freshCounts([]),_duelHp:[],reports:[]};
  return resolveEnemyPhase(run)}
// the ghost's turn: build the mirrored state (ghost as the player, the real player as the target), run the real skill code, copy the results back
function ghostAct(state,cur,gv){
  let g={...state.ghost};
  // what the player's hits did to the ghost
  g=mergeView(g,gv,heroView(g));
  // effects that ran down on the ghost at the start of its turn
  g.pfx={...g.pfx,stun:false,burnTurns:gv.dotTurns||0,poisonStacks:gv.poisonStacks||0,poisonDur:gv.poisonDur||0,spdDown:gv.spdDown||0,atkDown:gv.atkDown||0,healBlock:gv.healBlock||0};
  if(g.clone){const tl=(g.clone.turnsLeft||0)-1;g={...g,clone:tl>0&&g.clone.hp>0&&(g._playerTurns||0)>0?{...g.clone,turnsLeft:tl}:null}}
  if((cur.pfx?.aiD||0)>0){const n=cur.pfx.aiD-1;cur={...cur,pfx:{...cur.pfx,aiD:n,aiS:n>0?cur.pfx.aiS:0}}}
  if(g.martial)g={...g,martial:{...g.martial,moves:g.martial.moves.map(m=>m&&{...m,currentCd:Math.max(0,(m.currentCd||0)-1)})}};
  if((g.defBuff||0)>0)g.defBuff--;
  const gcs=combatStats(g.equips,g.buffs,g.mastery);const regen=gcs.hpRegen+(((g.pfx?.regenTurns)||0)>0?(g.pfx.regenPct||0):0);
  if(regen>0&&g.hp<g.maxHp&&!((g.pfx?.healBlock||0)>0)){const h=Math.min(g.maxHp-g.hp,Math.floor(g.maxHp*regen/100*(1+gcs.healPow/100)));g.hp+=h;fxAdd(false,"regen",h)}
  if(gcs.lowHeal>0&&!g.pfx?.lowHealed&&g.hp<g.maxHp*.5){const h=(g.pfx?.healBlock||0)>0?0:Math.min(g.maxHp-g.hp,Math.floor(g.maxHp*gcs.lowHeal/100*(1+gcs.healPow/100)));g.pfx={...g.pfx,lowHealed:1};if(h>0){g.hp+=h;fxAdd(false,"regen",h)}}
  if(g.pfx)g.pfx={...g.pfx,regenTurns:Math.max(0,(g.pfx.regenTurns||0)-1),fortify:Math.max(0,(g.pfx.fortify||0)-1),atkUp:Math.max(0,(g.pfx.atkUp||0)-1)};
  const before=heroView(cur),pv={...before,id:"you"};
  const M={...g,mode:"pvp",_mirror:true,_defender:cur,stage:1,enemies:[pv],targetIdx:0,log:[],phase:"combat",pCR:100,combatSeq:(state.combatSeq||0)*31+977+(g._playerTurns||0),_pvpTurn:Math.max(state._playerTurns||0,g._playerTurns||0)};
  const ac=autoChoose(M);_fxFlip=true;const r=_executeSkill({...M,targetIdx:0},ac.mi);_fxFlip=false;_fxSkill=null;
  const v2=r.enemies[0];const mv=g.martial?.moves?.[ac.mi];
  const nextCur=mergeView(cur,v2,pv);
  const ng={...r,_mirror:undefined,_defender:undefined,enemies:undefined,log:undefined,_playerTurns:(g._playerTurns||0)+1};
  const nv={...heroView(ng,gv),name:gv.name,cr:Math.max(0,r.pCR||0)};
  return{cur:nextCur,ghost:ng,gv:nv,log:r.log||[],name:mv?.name||"Attack",dealt:Math.max(0,(before.hp+before.shield)-(v2.hp+(v2.shield||0)))}}
function duelOver(s,win,why){const g=s.ghost||{};const pp=s.hp/Math.max(1,s.maxHp),gp=(s.enemies[0]?.hp||0)/Math.max(1,s.enemies[0]?.maxHp||1);
  return{...s,phase:"pvp_end",autoMode:false,pvpResult:{win:!!win,why,turns:s._playerTurns||0,gTurns:g._playerTurns||0,hpA:+pp.toFixed(3),hpD:+gp.toFixed(3),first:s.pvp?.first||null},
    log:[...s.log.slice(-60),{id:uid(),msg:win?`🏆 Victory — ${why}`:`✖ Defeat — ${why}`,cls:"merge"}]}}
// the defender's own revives: Undying first, then Rebirth / Phoenix Blood of the art (before v1.1.4 only the challenger could revive)
function ghostRevive(s){const gv=s.enemies[0],g=s.ghost;if(!gv||!g||gv.hp>0)return s;const cs=combatStats(g.equips,g.buffs,g.mastery);let hp=0,mark={},name="";
  if(cs.undying>0&&!g._undy){hp=Math.max(1,Math.floor(g.maxHp*cs.undying/100));mark={_undy:1};name="Undying"}
  else if(martialPassives(g.martial).revive&&!g._reb){hp=Math.floor(g.maxHp*0.3);mark={_reb:1};name="Rebirth"}
  if(!hp)return s;return{...s,ghost:{...g,...mark,hp},enemies:[{...gv,hp}],log:[...s.log.slice(-60),{id:uid(),msg:`🔥 ${gv.name}: ${name}! ${hp} HP`,cls:"boss"}]}}
function pvpCheckEnd(s0){if(s0.mode!=="pvp"||s0.phase!=="combat")return s0;const s=ghostRevive(s0);const gv=s.enemies[0];
  if(!gv||gv.hp<=0)return duelOver(s,true,"the ghost falls");
  if(s.hp<=0)return duelOver(s,false,"you fall");
  const mt=PVP_RULES.maxTurns;if((s._playerTurns||0)>=mt&&((s.ghost?._playerTurns)||0)>=mt){const pp=s.hp/s.maxHp,gp=gv.hp/gv.maxHp;
    return duelOver(s,pp>gp,pp>gp?"more HP left at the turn limit":"turn limit: the defender keeps the tie")}
  return s}

// Power on the Hero Board and in duels: the same number as on the main menu (v1.1.4)
function pvpPower(p){return p?powerOf(p):0}
// Fights a finished duel again from its seed and the skills the challenger pressed. The server records only what comes out of this.
function replayDuel({atk,def,seed,acts}){
  if(typeof acts!=="string"||!/^[0-2]{0,400}$/.test(acts))return{error:"acts"};
  let s=newDuel({},def,{atk,seed});if(!s)return{error:"card"};
  for(let i=0;i<acts.length;i++){if(s.phase!=="combat")return{error:"extra"};
    const r=executeSkill(s,+acts[i]);if(r===s)return{error:"skill",at:i};s=r}
  return s.phase==="pvp_end"?{ok:true,res:s.pvpResult,fx:s._fx}:{error:"unfinished"}}
