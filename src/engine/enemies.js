function enemyScale(S,mode){
  const C=ENEMY_CURVE;
  if(mode==="normal"){const k=(1+S*.05)*(1+Math.max(0,S-3)*.06);return{hp:k*(1+C.storyHp*(S-1)),atk:k*(1+C.storyAtk*(S-1))}}
  return{hp:(C.hp[0]*S+C.hp[1]*S*S)/((62+S*14)*.573),atk:(C.atk[0]+C.atk[1]*S+C.atk[2]*S*S)/((9.5+S*3.2)*.951)}}
const enemyDefEm=(S,mode)=>mode==="normal"?1+S*.05:S<=20?1+S*.15:4+(S-20)*.08;
function makeEnemy(stage,wave,isBoss,defIdx=0,mode="normal"){
  const em=enemyDefEm(stage,mode),sc=enemyScale(stage,mode);
  // v1.1.4: in Endless the ten bosses take turns, each time with another element (it used to be the tenth boss for ever)
  const def=isBoss?BOSS_DEFS[mode==="endless"?defIdx%10:Math.min(defIdx,9)]:_globalRng.pick(MINION_DEFS);
  const B=isBoss?ENEMY_BASE.boss:ENEMY_BASE.minion,at=b=>b[0]+stage*b[1]+wave*b[2];
  const maxHp=Math.round((isBoss?at(B.hp)*ENEMY_CURVE.bossHp:at(B.hp))*def.hpM*sc.hp);
  const atk=Math.round((isBoss?at(B.atk)*ENEMY_CURVE.bossAtk:at(B.atk))*def.atkM*sc.atk);
  const shield=isBoss&&mode==="endless"&&stage>=BOSS_SHIELD_FROM?Math.round(maxHp*BOSS_SHIELD):0;   // v6.6.5: Endless 30+ bosses get a regenerating shield
  // v6.6.7: Balanced SPD — no hard/soft cap, tier system handles balance
  const baseSpdRaw=at(B.spd);
  const finalSpd=capEnemySpd(Math.floor(baseSpdRaw*def.spdM));   // v1.0.3: soft cap (CR gauge)
  return{id:uid(),isBoss,defId:def.id,name:def.name,color:def.color,
    elemId:isBoss?stageBossElem(stage,mode):BOSS_ELEMS[_globalRng.int(0,4)],
    hp:maxHp,maxHp,atk,spd:finalSpd,
    def:Math.round((B.def[0]+stage*B.def[1])*em),
    skills:def.skills||[{name:"Action",cd:0,mult:1.0,aoe:false}],
    skillCds:(def.skills||[{cd:0}]).map(()=>0),
    cr:0,dotTurns:0,dotDmg:0,poisonStacks:0,poisonDur:0,stunned:false,enraged:false,spdDown:0,
    shield,maxShield:shield,regenShield:shield>0,defBreakTurns:0};
}
// which boss waits at the end of a stage, and its element (also used to load its picture in time)
function stageBossElem(stage,mode){const i=stage-1;return mode==="endless"?BOSS_ELEMS[(i+Math.floor(i/10)*2)%5]:BOSS_ELEMS[Math.min(i,9)]}
const stageBossId=(stage,mode)=>BOSS_DEFS[mode==="endless"?(stage-1)%10:Math.min(stage-1,9)].id;
const furyMult=s=>s&&s.mode==="season"?s.enemies?.[0]?.rise||1:s&&s.mode!=="pvp"&&(s._playerTurns||0)>=FURY_FROM?1+FURY_STEP*(s._playerTurns-FURY_FROM+1):1;
function stageWaves(mode,stage){
  // v6.6.5: Hunt = 5 waves
  if(mode?.startsWith?.("hunt_"))return 5;
  if(mode==="endless")return 5;   // v1.1.4: fewer waves (it was 6 to 10), each one weighs more
  return Math.min(4+Math.floor((stage-1)/2),7);
}
// v1.0.7: Endless milestone boss — every 10th stage the boss carries one special (rotating) and +30% HP
function isMilestoneStage(mode,stage){return mode==="endless"&&stage>0&&stage%10===0}
function milestoneSpecial(stage){return MILESTONE_SPECIALS[(Math.floor(stage/10)-1)%MILESTONE_SPECIALS.length]}
function makeWave(stage,wave,tw,mode,huntDiff,hunt){
  // v6.6.5: Hunt boss wave uses makeHuntBoss with proper difficulty
  if(wave===tw&&mode?.startsWith?.("hunt_")){
    const modeInfo=MODES[mode];const huntIdx=modeInfo?.huntIdx||0;
    const huntGroup=HUNT_GROUPS[huntIdx];
    if(huntGroup){const out=[sealBoss(makeHuntBoss(huntGroup,huntDiff||0,stage,hunt),hunt?.seals)];
      if(hunt?.seals?.includes("escort"))out.push(makeElite(HUNT_DIFF[huntDiff||0]?.eqStage||10,wave,stage,mode,HUNT_DIFF[huntDiff||0]?.eqStage||10));
      return out}
  }
  if(wave===tw&&isMilestoneStage(mode,stage)){const b=makeEnemy(stage,wave,true,stage-1,mode);
    const k=MILESTONE_HP;const mb={...b,hp:Math.round(b.hp*k),maxHp:Math.round(b.maxHp*k),isMilestone:true};
    return[applySpecials(mb,[milestoneSpecial(stage)])]}
  if(wave===tw)return[makeEnemy(stage,wave,true,stage-1,mode)];
  // v6.6.5: Hunt minions/elites scale with hunt difficulty
  const huntEqStage=mode?.startsWith?.("hunt_")?(HUNT_DIFF[huntDiff||0]?.eqStage||10):0;
  const effStage=huntEqStage>0?huntEqStage:stage;
  // v6.6.5: Spawn balance — min 2, max 4 entities (including elite)
  const base=Math.max(2,Math.min(effStage<=3?2:rng(2,3),3));
  const enemies=Array.from({length:base},()=>makeEnemy(effStage,wave,false,0,huntEqStage>0?"endless":mode));
  // Elite spawn: only if current count < 4
  if(effStage>=ELITE_FROM&&enemies.length<4&&_globalRng.chance(ELITE_CHANCE))enemies.push(makeElite(effStage,wave,stage,mode,huntEqStage));
  return enemies;
}
// v1.0.7: elite creation split out of makeWave (also used by the Escort trial seal)
function makeElite(effStage,wave,stage,mode,huntEqStage){
  {
    const ed=_globalRng.pick(ELITE_DEFS),E=ENEMY_BASE.elite;
    const eqS=huntEqStage||stage;
    const m2=huntEqStage>0?"endless":mode,em=enemyDefEm(eqS,m2),sc=enemyScale(eqS,m2);
    const maxHp=Math.round((E.hp[0]+eqS*E.hp[1]+wave*E.hp[2])*ed.hpM*sc.hp);
    const baseSpdRaw=E.spd[0]+effStage*E.spd[1];const rawSpd=capEnemySpd(Math.floor(baseSpdRaw*ed.spdM));
    const spdB=rawSpd;
    return({id:uid(),isBoss:false,isElite:true,defId:ed.id,name:ed.name,color:ed.color,
      elemId:BOSS_ELEMS[_globalRng.int(0,4)],
      hp:maxHp,maxHp,atk:Math.round((E.atk[0]+eqS*E.atk[1]+wave*E.atk[2])*ed.atkM*sc.atk),spd:spdB,
      def:Math.round((E.def[0]+stage*E.def[1])*em),skills:ed.skills,skillCds:ed.skills.map(()=>0),
      cr:0,dotTurns:0,dotDmg:0,poisonStacks:0,poisonDur:0,stunned:false,enraged:false,spdDown:0,
      shield:0,maxShield:0,defBreakTurns:0});
  }
}

