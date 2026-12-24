// v1.0.7: the one place a run is turned back into the saved character (arts in the fusion slots are returned first)
function runToPlayer(run0){
  const run=returnMergeSlots(run0);
  const ach={...(run.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};
  if(run.mode==="endless")ach.endlessBest=Math.max(ach.endlessBest||0,run.stage||0);
  return{charId:run.charId,heroName:run.heroName,heroCode:run.heroCode,boardChain:run.boardChain||null,_imported:run._imported||undefined,elemId:run.elemId,elem:run.elem,cl:run.cl,exp:run.exp,pills:run.pills||[],gold:run.gold,
    buffs:run.buffs,storyCleared:run.storyCleared||run.phase==="victory",equips:run.equips,martial:run.martial,
    inventory:run.inventory,dustStore:run.dustStore,masteryLv:run.masteryLv||0,masteryExp:run.masteryExp||0,
    resetPills:run.resetPills||0,lockedGear:run.lockedGear||{},factionLevels:run.factionLevels||{fire:0,water:0,wood:0,earth:0,metal:0},
    achievements:ach,essence:run.essence||0,huntClears:run.huntClears||{},endlessMilestone:run.endlessMilestone||0,endlessAt:run.mode==="endless"&&!run.farm?run.stage:run.endlessAt,storyAt:run.mode==="normal"?storyNow(run):run.storyAt,autoDis:run.autoDis||{},memento:run.memento||undefined,av:run.av||undefined};
}
// v1.0.7: the hub's Character and Martial Arts tabs work on a "camp" run (no enemies) built from the character
// v1.1.4e: where Endless goes on: the stage the last Endless battle stood at, also after a new start from Stage 1. The best stage is a record and stays one
// Story goes on the same way; once its last stage is won it begins at Stage 1 again
const storyNow=r=>r.phase==="victory"||r.stage>=10&&r.wave>=r.tw&&(r.phase==="loot"||r.phase==="loot_ready")?1:r.stage;
// v1.1.5: Story is played through once. When its last stage is won it closes: its rewards are meant for the way up, not to be collected again and again
const storyShut=(p,mode)=>mode==="normal"&&!!p?.storyCleared;
const storyFrom=p=>Math.min(10,Math.max(1,p.storyAt||1));
const endlessFrom=p=>Math.max(1,p.endlessAt||p.achievements?.endlessBest||1);
function campRun(p){
  const mastery=getMasteryBonuses(p.elemId,p.masteryLv||0);const maxHp=calcMaxHp(p.equips,1,p.cl||1,p.buffs,mastery);
  return{...p,mode:"camp",stage:1,wave:0,tw:0,hp:maxHp,maxHp,enemies:[],pCR:0,phase:"camp",mastery,pendingLoot:[],
    mergeA:null,mergeB:null,selMergeSlot:null,log:[],autoMode:false,autoSpeed:1,targetIdx:0,shield:0,maxShield:0,pfx:makePfx(combatStats(p.equips,p.buffs,mastery))};
}
function newRun(player,mode="normal",startStage=1){
  // v6.6.7: Deterministic seed — same player+mode+stage+userSeed = same RNG sequence
  seedBattle(hash32(`HOMA:${_userDefinedSeed}:${player.elemId||"x"}:${mode}:${startStage}:${player.cl||1}:${(player.equips||[]).filter(Boolean).length}`));
  // v6.6.5: Allow starting from a specific stage (endless continue)
  const hunt=mode.startsWith("hunt_")?{...(player._hunt||{seals:[]}),el:_globalRng.pick(BOSS_ELEMS)}:player._hunt||null;   // the boss of a hunt comes in a random element
  const stage=startStage,wave=1,tw=stageWaves(mode,stage);const enemies=makeWave(stage,wave,tw,mode,player._huntDiff||0,hunt);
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
    shield:shieldAmt,maxShield:shieldAmt,huntDiff:player._huntDiff||0,hunt,combatSeq:0,_roundNum:0,_lastActor:null,pfx:makePfx(cs0),_adjustedPSpd:adjustedPSpd,
    log:[{id:uid(),msg:`✦ ${MODES[mode]?.name} begins — Stage ${stage}`,cls:"sys"}],autoMode:false,autoSpeed:1, // v1.1.0: each new run starts with Auto off at 1×
    ...freshCounts(crE)};
  // v1.0.3: CR gauge decides who acts first
  return resolveEnemyPhase(run);
}
// v1.1.6: a cleared Endless stage fought again and again, up to 20 wins in a row. It stands beside the climb: endlessAt stays where it was (see runToPlayer),
// a fall ends the series, and gear can be changed on the way
const FARM_MAX=20;
const farmTop=p=>Math.max(1,p.achievements?.endlessBest||1,p.endlessAt||1);
function farmRun(p,stage,laps){const r=newRun(p,"endless",clamp(stage|0,1,farmTop(p)));return{...r,farm:{id:uid(),n:clamp(laps|0,1,FARM_MAX),done:0,got:{}}}}
// v1.1.4: the step to the next wave or stage, moved here from the screen so the game, the tests and the simulations share it.
// Between two waves the hero rests: half of max HP comes back.
const WAVE_REST=0.5;
function nextWave(s){
  let{stage,wave,tw,mode}=s;const cl=s.cl||1;wave++;const newStage=wave>tw;
  if(newStage&&mode?.startsWith?.("hunt_"))return{...s,phase:"hunt_complete",wave:tw,log:[...s.log.slice(-60),{id:uid(),msg:`🏆 Hunt Complete! Tap Replay to run again.`,cls:"merge"}]};   // v6.6.5: one repeatable stage
  if(newStage&&mode==="normal"&&stage>=10)return{...s,phase:"victory",storyCleared:true};
  const lap=newStage&&s.farm;if(lap&&lap.done>=lap.n)return{...s,phase:"farm_done",wave:tw};
  if(lap){wave=1;tw=stageWaves(mode,stage);seedBattle(_globalRng.int(1,2e9))}   // the same stage, another battle
  else if(newStage){stage++;wave=1;tw=stageWaves(mode,stage)}
  const cs=combatStats(s.equips,s.buffs,s.mastery),maxHp=calcMaxHp(s.equips,stage,cl,s.buffs,s.mastery);
  const v=applyWaveSpdVariance(makeWave(stage,wave,tw,mode,s.huntDiff||0,s.hunt||null),playerSpdOf(s.equips,s.buffs,s.mastery,s.martial));
  const c=initCR(v.adjustedPSpd,v.enemies),sh=cs.shieldPct?Math.floor(maxHp*cs.shieldPct/100):0;
  const ns={...s,stage,wave,tw,maxHp,hp:newStage?maxHp:Math.min(maxHp,s.hp+Math.floor(maxHp*WAVE_REST)),enemies:c.enemies,pCR:c.pCR,phase:newStage&&!lap?"transition":"combat",
    martial:s.martial?{...s.martial,moves:s.martial.moves.map(m=>({...m,currentCd:0}))}:null,   // v6.3: skills are ready at the start of every wave
    shield:sh,maxShield:sh,defBuff:0,defBuffAmt:0,reflectActive:false,dodge:0,targetIdx:0,_roundNum:0,_lastActor:null,pfx:makePfx(cs),combatSeq:0,clone:null,_adjustedPSpd:v.adjustedPSpd,...freshCounts(c.enemies),
    pendingLoot:[],log:[...s.log.slice(-60),{id:uid(),msg:lap?`🔁 Repeat ${lap.done+1}/${lap.n}`:newStage?"--- Stage "+stage+" ---":`⚔ Wave ${wave}`,cls:"sys"}]};
  if(newStage&&!lap)return ns;
  const r=resolveEnemyPhase(ns);return r.phase==="combat"?checkCleared(r):r;   // v1.1.4: a counter or a reflected hit can end the wave before your first turn; it used to hang there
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
  const fl={...(s.factionLevels||{fire:0,water:0,wood:0,earth:0,metal:0})};fl[s.elemId]=mlv;return{...s,masteryLv:mlv,masteryExp:mexp,mastery,factionLevels:fl,log};
}

