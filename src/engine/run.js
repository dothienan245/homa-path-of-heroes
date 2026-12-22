// v1.0.7: the one place a run is turned back into the saved character (arts in the fusion slots are returned first)
function runToPlayer(run0){
  const run=returnMergeSlots(run0);
  const ach={...(run.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};
  if(run.mode==="endless")ach.endlessBest=Math.max(ach.endlessBest||0,run.stage||0);
  return{charId:run.charId,heroName:run.heroName,heroCode:run.heroCode,boardChain:run.boardChain||null,_imported:run._imported||undefined,elemId:run.elemId,elem:run.elem,cl:run.cl,exp:run.exp,pills:run.pills||[],gold:run.gold,
    buffs:run.buffs,storyCleared:run.storyCleared||run.phase==="victory",equips:run.equips,martial:run.martial,
    inventory:run.inventory,dustStore:run.dustStore,masteryLv:run.masteryLv||0,masteryExp:run.masteryExp||0,
    resetPills:run.resetPills||0,lockedGear:run.lockedGear||{},factionLevels:run.factionLevels||{fire:0,water:0,wood:0,earth:0,metal:0},
    achievements:ach,essence:run.essence||0,huntClears:run.huntClears||{},endlessMilestone:run.endlessMilestone||0,
    breakPick:run.breakPick||undefined};   // v1.1.3c: blessings offered for a rank-up that was put off
}
// v1.0.7: the hub's Character and Martial Arts tabs work on a "camp" run (no enemies) built from the character
function campRun(p){
  const mastery=getMasteryBonuses(p.elemId,p.masteryLv||0);const maxHp=calcMaxHp(p.equips,1,p.cl||1,p.buffs,mastery);
  return{...p,mode:"camp",stage:1,wave:0,tw:0,hp:maxHp,maxHp,enemies:[],pCR:0,phase:"camp",mastery,pendingLoot:[],
    mergeA:null,mergeB:null,selMergeSlot:null,log:[],autoMode:false,autoSpeed:1,targetIdx:0,shield:0,maxShield:0,pfx:makePfx(combatStats(p.equips,p.buffs,mastery))};
}
function newRun(player,mode="normal",startStage=1){
  // v6.6.7: Deterministic seed — same player+mode+stage+userSeed = same RNG sequence
  seedBattle(hash32(`HOMA:${_userDefinedSeed}:${player.elemId||"x"}:${mode}:${startStage}:${player.cl||1}:${(player.equips||[]).filter(Boolean).length}`));
  // v6.6.5: Allow starting from a specific stage (endless continue)
  const stage=startStage,wave=1,tw=stageWaves(mode,stage);const enemies=makeWave(stage,wave,tw,mode,player._huntDiff||0,player._hunt||null);
  const mastery=getMasteryBonuses(player.elemId,player.masteryLv||0);
  const pSpd=playerSpdOf(player.equips,player.buffs,mastery,player.martial);
  const{adjustedPSpd,enemies:spdEnemies}=applyWaveSpdVariance(enemies,pSpd);
  const{pCR,enemies:crE}=initCR(adjustedPSpd,spdEnemies);
  const maxHp=calcMaxHp(player.equips,stage,player.cl,player.buffs,mastery);
  const cs0=combatStats(player.equips,player.buffs,mastery);   // v1.0.2: shield from sets, buffs and Earth mastery
  const shieldAmt=cs0.shieldPct?Math.floor(maxHp*cs0.shieldPct/100):0;
  const run={...player,mode,stage,wave,tw,hp:maxHp,maxHp,enemies:crE,pCR,phase:"combat",mastery,clone:null,
    martial:player.martial?{...player.martial,moves:player.martial.moves.map(m=>m&&{...m,currentCd:0})}:player.martial,   // v1.1.1b: every new run (and Try again) starts with all skills ready
    pendingLoot:[],mergeA:null,mergeB:null,selMergeSlot:null,
    defBuff:0,defBuffAmt:0,reflectActive:false,dodge:false,targetIdx:0,
    shield:shieldAmt,maxShield:shieldAmt,huntDiff:player._huntDiff||0,hunt:player._hunt||null,combatSeq:0,_roundNum:0,_lastActor:null,pfx:makePfx(cs0),_adjustedPSpd:adjustedPSpd,
    log:[{id:uid(),msg:`✦ ${MODES[mode]?.name} begins — Stage ${stage}`,cls:"sys"}],autoMode:false,autoSpeed:1, // v1.1.0: each new run starts with Auto off at 1×
    ...freshCounts(crE)};
  // v1.0.3: CR gauge decides who acts first
  return resolveEnemyPhase(run);
}
function applyExp(s,gain){
  if(s.cl>=MAX_CHAR_LV)return s;let exp=s.exp+gain,cl=s.cl,log=[...s.log],maxHp=s.maxHp,hp=s.hp;
  while(cl<MAX_CHAR_LV){
    if(cl%10===0)break;
    const need=EXP_FOR(cl);if(exp<need)break;
    exp-=need;cl++;
    const nm=calcMaxHp(s.equips,s.stage,cl,s.buffs,s.mastery);hp=Math.min(hp+(nm-maxHp),nm);maxHp=nm;
    log=[...log.slice(-60),{id:uid(),msg:`✦ Lv.${cl} — ${REALMS[REALM_RANK(cl)]}`,cls:"merge"}];sfx("levelUp");
  }
  return{...s,cl,exp,hp,maxHp,log};
}
function applyMasteryExp(s,gain){
  if(!s.elemId||(s.masteryLv||0)>=MAX_MASTERY)return s;
  let mlv=s.masteryLv||0,mexp=(s.masteryExp||0)+gain,log=[...s.log];
  while(mlv<MAX_MASTERY){
    const need=MASTERY_EXP_FOR(mlv);if(mexp<need)break;
    mexp-=need;mlv++;
    const isMilestone=mlv%10===0;
    const el=ELEM_MAP[s.elemId];
    const bonus=(el?.masteryBonus||[]).find(mb=>mb.lv===mlv);
    if(isMilestone&&bonus){
      log=[...log.slice(-60),{id:uid(),msg:`⚡ ${ELEM_ICON[s.elemId]} Proficiency Rank-up Lv.${mlv}! ${bonus.desc}`,cls:"merge"}];
    }else{
      log=[...log.slice(-60),{id:uid(),msg:`${ELEM_ICON[s.elemId]} Proficiency Lv.${mlv}`,cls:"merge"}];
    }
  }
  const mastery=getMasteryBonuses(s.elemId,mlv);
  const fl={...(s.factionLevels||{fire:0,water:0,wood:0,earth:0,metal:0})};fl[s.elemId]=mlv;const ct2=ELEM_COUNTER_MAP[s.elemId];if(ct2)fl[ct2]=Math.max(-50,-mlv);return{...s,masteryLv:mlv,masteryExp:mexp,mastery,factionLevels:fl,log};
}

