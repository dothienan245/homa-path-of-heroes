// ═══════════════════════════════════════════
// v1.1.4 SEASON BOSS — one boss for the whole season. It cannot fall; what counts is the damage dealt to it before the hero does.
// Its element is Void: no element is strong or weak against it. Its five shackles hold every kind of control once per round of five turns,
// so no style can keep it still, and none is useless. Every hero meets the same boss: its strength does not follow the hero's level.
// ═══════════════════════════════════════════
const SEASON={id:"s1",boss:"boss_season",name:"Primal Hollow",end:1800032400000,   // midnight after 15 January 2027 in Vietnam
  hp:1e12,atk:600,def:500,spd:130,grow:1.12,maxTurns:80,from:20};
// the skills, always in the same order
const SEASON_SKILLS=[
  {name:"Shattering Hoof",cd:0,mult:1,aoe:false},
  {name:"Night Mane",cd:0,mult:.8,aoe:false,eff:"spd_down",effC:60},
  {name:"Open Ring",cd:0,mult:0,open:true,aoe:false},
  {name:"All Returns to Nothing",cd:0,mult:1.5,pierce:true,aoe:false}];
const SEASON_ORDER=[0,1,0,2,3];
const SHACKLED=["stun","spd_down","atk_down","cr_delay","def_break"];
const seasonSkill=e=>SEASON_ORDER[(e.turnN||0)%SEASON_ORDER.length];      // what it does on its next turn
function seasonBoss(){return{id:"season",defId:SEASON.boss,name:SEASON.name,color:"#7a5fc0",elemId:"void",isBoss:true,season:true,hp:SEASON.hp,maxHp:SEASON.hp,atk:SEASON.atk,spd:SEASON.spd,def:SEASON.def,
  skills:SEASON_SKILLS,skillCds:SEASON_SKILLS.map(()=>0),cr:0,dotTurns:0,dotDmg:0,poisonStacks:0,poisonDur:0,stunned:false,enraged:false,spdDown:0,shield:0,maxShield:0,defBreakTurns:0,turnN:0,rise:1,held:{}}}
// the hero is built from a card, exactly as the server does it when it fights the battle again
function newSeason(player,opt={}){
  const seed=opt.seed>>>0||1;seedBattle(seed);const card=opt.card||heroCard(player),P=heroFromCard(card);if(!P||!P.martial)return null;
  const{elemId,elem,cl,masteryLv,equips,martial,buffs}=P,m=getMasteryBonuses(P.elemId,P.masteryLv||0),maxHp=calcMaxHp(P.equips,1,P.cl,P.buffs,m),cs=combatStats(P.equips,P.buffs,m),sh=cs.shieldPct?Math.floor(maxHp*cs.shieldPct/100):0;
  const pSpd=playerSpdOf(P.equips,P.buffs,m,P.martial),b=seasonBoss(),c=initCR(pSpd,[b]);
  return resolveEnemyPhase({...player,elemId,elem,cl,masteryLv,equips,martial,buffs,mastery:m,mode:"season",stage:1,wave:1,tw:1,hp:maxHp,maxHp,shield:sh,maxShield:sh,pfx:makePfx(cs),enemies:c.enemies,pCR:c.pCR,phase:"combat",
    defBuff:0,defBuffAmt:0,reflectActive:false,dodge:0,clone:null,targetIdx:0,pendingLoot:[],mergeA:null,mergeB:null,selMergeSlot:null,combatSeq:0,_roundNum:0,_lastActor:null,_adjustedPSpd:pSpd,_undyingStage:null,_reviveStage:null,
    martial:{...P.martial,moves:P.martial.moves.map(x=>x&&{...x,currentCd:0})},autoMode:false,autoSpeed:1,reports:[],
    sea:{card,seed,sid:opt.sid||null,acts:""},log:[{id:uid(),msg:`✦ ${SEASON.name} cannot fall. Deal as much damage as you can`,cls:"sys"}],...freshCounts(c.enemies)})}
const seasonDmg=s=>{const e=s.enemies&&s.enemies[0];return e?e.maxHp-e.hp:0};
function seasonOver(s){return{...s,phase:"season_end",autoMode:false,seaResult:{dmg:seasonDmg(s),turns:s._playerTurns||0}}}
// after every action: the battle ends when the hero falls or the turn limit is reached
function seasonStep(s){return s.phase==="dead"||(s.phase==="combat"&&(s.enemies[0].turnN||0)>=SEASON.maxTurns)?seasonOver(s):s}
function replaySeason({card,seed,acts}){
  if(typeof acts!=="string"||!/^[0-2]{0,400}$/.test(acts))return{error:"acts"};
  let s=newSeason({},{card,seed});if(!s)return{error:"card"};s=seasonStep(s);
  for(let i=0;i<acts.length;i++){if(s.phase!=="combat")return{error:"extra"};const r=executeSkill(s,+acts[i]);if(r===s)return{error:"skill",at:i};s=r}
  return s.phase==="season_end"?{ok:true,res:s.seaResult}:{error:"unfinished"}}
