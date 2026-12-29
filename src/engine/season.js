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
    sea:{card,seed,sid:opt.sid||null,...(opt.max>SEASON.maxActs?{max:opt.max}:null),acts:""},log:[{id:uid(),msg:`✦ ${SEASON.name} cannot fall. Deal as much damage as you can`,cls:"sys"}],...freshCounts(c.enemies)})}
const seasonDmg=s=>{const e=s.enemies&&s.enemies[0];return e?e.maxHp-e.hp:0};
function seasonOver(s){return{...s,phase:"season_end",autoMode:false,seaResult:{dmg:seasonDmg(s),turns:s._playerTurns||0}}}
// after every action: the battle ends when the hero falls or has used all its turns
// v1.1.7d: until then it also ended when the boss had taken 80 turns (pastTurns), a stop nobody was told of and only Void heroes lived to see. Battles that ended that way,
// on record or sent by a tab that is still open, are fought again to the same end (seasonPart)
function seasonStep(s){return s.phase==="dead"||(s.phase==="combat"&&s.sea.acts.length>=(s.sea.max||SEASON.maxActs))?seasonOver(s):s}
// v1.1.6j: in parts, for a long battle takes more than the server may work at once. seasonOpen gives the first state, seasonPart fights on for at most n skills; between two parts the state
// may travel as JSON (seasonPack). A fast hero uses many hundred skills before the last turn of the boss: a battle of 605 was refused while the limit stood at 400
// v1.1.7: the hero has SEASON.maxActs turns. One that keeps pushing the boss back meets it seldom, and lawful battles of thousands of turns were won by patience alone. Those already
// on the board stay as they are; to watch one of them its own length is passed (opt.max). The server never passes it. seasonCut: what counts of a longer battle, from a game that is still open
const SEASON_ACTS={test:a=>typeof a==="string"&&a.length<=SEASON.maxActs&&/^[0-2]*$/.test(a)};
function seasonOpen({card,seed}){const s=newSeason({},{card,seed});return s?{s:seasonStep(s),at:0}:{why:"card"}}
function seasonPart(o,acts,n=1/0){let{s,at}=o;const z=Math.min(acts.length,at+n);if(at&&s.sea.acts.length!==at)s={...s,sea:{...s.sea,acts:acts.slice(0,at)}};   // seasonPack leaves the skills out
  for(;at<z;at++){if(s.phase!=="combat")return{done:1,error:"extra"};const r=executeSkill(s,+acts[at]);if(r===s)return{done:1,error:"skill",at};s=r}
  if(at===acts.length&&s.phase==="combat"&&s.enemies[0].turnN>=SEASON.pastTurns)s=seasonOver(s);
  return at<acts.length?{s,at}:s.phase==="season_end"?{done:1,ok:true,res:s.seaResult}:{done:1,error:"unfinished"}}
const seasonCut=a=>String(a||"").slice(0,SEASON.maxActs);
const seasonPack=o=>JSON.stringify({s:{...o.s,log:[],reports:[],sea:{...o.s.sea,acts:""}},at:o.at});
function replaySeason({card,seed,acts}){
  if(typeof acts!=="string"||!SEASON_ACTS.test(acts))return{error:"acts"};
  const o=seasonOpen({card,seed});if(!o.s)return{error:"card"};const{ok,res,error,at}=seasonPart(o,acts);return ok?{ok,res}:at==null?{error}:{error,at}}
