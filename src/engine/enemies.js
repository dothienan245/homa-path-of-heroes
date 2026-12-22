function makeEnemy(stage,wave,isBoss,defIdx=0,mode="normal"){
  // v6.4.4.2: Endless mode softer scaling after stage 20
  const em=mode==="endless"?(stage<=20?1+stage*.15:1+20*.15+(stage-20)*.08):1.0+stage*0.05;
  const ss=1+Math.max(0,stage-3)*0.06;
  const def=isBoss?BOSS_DEFS[Math.min(defIdx,9)]:_globalRng.pick(MINION_DEFS);
  const hpB=isBoss?(100+stage*30+wave*8):(42+stage*14+wave*4);
  const atkB=isBoss?(9+stage*4.5+wave*1.3):(5+stage*3.2+wave*.9);
  // v6.6.7: Balanced SPD — no hard/soft cap, tier system handles balance
  const baseSpdRaw=isBoss?(88+stage*4.5+wave*1.0):(75+stage*3.2+wave*0.5);
  const finalSpd=capEnemySpd(Math.floor(baseSpdRaw*def.spdM));   // v1.0.3: soft cap (CR gauge)
  return{id:uid(),isBoss,defId:def.id,name:def.name,color:def.color,
    elemId:BOSS_ELEMS[Math.min(isBoss?defIdx:_globalRng.int(0,4),9)],
    hp:Math.round(hpB*def.hpM*em*ss),maxHp:Math.round(hpB*def.hpM*em*ss),
    atk:Math.round(atkB*def.atkM*em*ss),spd:finalSpd,
    def:Math.round((isBoss?(2+stage*2.5):(1+stage*1.4))*em),
    skills:def.skills||[{name:"Action",cd:0,mult:1.0,aoe:false}],
    skillCds:(def.skills||[{cd:0}]).map(()=>0),
    cr:0,dotTurns:0,dotDmg:0,poisonStacks:0,poisonDur:0,stunned:false,enraged:false,spdDown:0,
    // v6.4.4.2: Shield support for enemies
    // v6.6.5: Endless 30+ bosses get regenerating shield
    shield:isBoss&&mode==="endless"&&stage>=30?Math.round(hpB*def.hpM*em*ss*0.15):0,
    maxShield:isBoss&&mode==="endless"&&stage>=30?Math.round(hpB*def.hpM*em*ss*0.15):0,
    regenShield:isBoss&&mode==="endless"&&stage>=30,defBreakTurns:0};
}
function stageWaves(mode,stage){
  // v6.6.5: Hunt = 5 waves
  if(mode?.startsWith?.("hunt_"))return 5;
  // v6.4.4.2: Endless mode — cap waves at 8 after stage 20, gradual difficulty
  if(mode==="endless"){
    if(stage<=20)return Math.min(6+Math.floor(stage/2),10);
    return Math.min(8+Math.floor((stage-20)/5),10); // slower wave increase after 20
  }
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
    const k=1.3;const mb={...b,hp:Math.round(b.hp*k),maxHp:Math.round(b.maxHp*k),isMilestone:true};
    return[applySpecials(mb,[milestoneSpecial(stage)])]}
  if(wave===tw)return[makeEnemy(stage,wave,true,stage-1,mode)];
  // v6.6.5: Hunt minions/elites scale with hunt difficulty
  const huntEqStage=mode?.startsWith?.("hunt_")?(HUNT_DIFF[huntDiff||0]?.eqStage||10):0;
  const effStage=huntEqStage>0?huntEqStage:stage;
  // v6.6.5: Spawn balance — min 2, max 4 entities (including elite)
  const base=Math.max(2,Math.min(effStage<=3?2:rng(2,3),3));
  const enemies=Array.from({length:base},()=>makeEnemy(effStage,wave,false,0,huntEqStage>0?"endless":mode));
  // Elite spawn: only if current count < 4
  if(effStage>3&&enemies.length<4&&_globalRng.chance(40))enemies.push(makeElite(effStage,wave,stage,mode,huntEqStage));
  return enemies;
}
// v1.0.7: elite creation split out of makeWave (also used by the Escort trial seal)
function makeElite(effStage,wave,stage,mode,huntEqStage){
  {
    const ed=_globalRng.pick(ELITE_DEFS);
    const eqS=huntEqStage||stage;
    const em=mode==="endless"||huntEqStage>0?(eqS<=20?1+eqS*.15:1+20*.15+(eqS-20)*.08):1.0+stage*0.05;
    const ss=1+Math.max(0,eqS-3)*0.06;
    const hpB=70+eqS*22+wave*6;const atkB=7+eqS*4+wave*1.1;
    const baseSpdRaw=82+effStage*3.5;const rawSpd=capEnemySpd(Math.floor(baseSpdRaw*ed.spdM));
    const spdB=rawSpd;
    return({id:uid(),isBoss:false,isElite:true,defId:ed.id,name:ed.name,color:ed.color,
      elemId:BOSS_ELEMS[_globalRng.int(0,4)],
      hp:Math.round(hpB*ed.hpM*em*ss),maxHp:Math.round(hpB*ed.hpM*em*ss),
      atk:Math.round(atkB*ed.atkM*em*ss),spd:spdB,
      def:Math.round((1.5+stage*2)*em),skills:ed.skills,skillCds:ed.skills.map(()=>0),
      cr:0,dotTurns:0,dotDmg:0,poisonStacks:0,poisonDur:0,stunned:false,enraged:false,spdDown:0,
      shield:0,maxShield:0,defBreakTurns:0});
  }
}

