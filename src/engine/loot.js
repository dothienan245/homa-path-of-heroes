function genLoot(s){
  // v6.6.5: Hunt mode — only drop on final wave (boss), only equipment from group + rare stones
  const isHunt=s.mode?.startsWith?.("hunt_");
  const boss=s.wave===s.tw;
  if(isHunt&&!boss){
    // Non-boss hunt waves: NO drops at all, only gold/exp
    const modeInfo=MODES[s.mode]||MODES.normal;
    const gold=Math.floor((rng(2,5))*(modeInfo.goldMult||1));
    const expGain=Math.floor((rng(5,12))*(modeInfo.expMult||1));
    const masteryGain=Math.floor(4+1*3);
    return{loots:[],gold,expGain,masteryGain};
  }
  if(isHunt&&boss){
    // Boss wave: use makeHuntLoot — equipment from group + very rare stones only
    const modeInfo=MODES[s.mode]||MODES.normal;
    const huntIdx=modeInfo.huntIdx||0;
    const diffIdx=s.huntDiff||0;
    const huntGroup=HUNT_GROUPS[huntIdx];
    const loots=huntGroup?makeHuntLoot(huntGroup,diffIdx,s.stage,s.hunt):[];
    const gold=Math.floor((rng(8,18))*(modeInfo.goldMult||1));
    const expGain=Math.floor((rng(15,35))*(modeInfo.expMult||1));
    const masteryGain=Math.floor(8+s.stage*3);
    return{loots,gold,expGain,masteryGain};
  }
  // Normal / Endless loot (unchanged)
  const loots=[];const lr=lootRNG(s.stage,s.wave);const itemCount=lr.chance(65)?1:2;
  for(let i=0;i<itemCount;i++){
    const roll=lr.next()*100;
    if(roll<65.5)loots.push(makeEquip(s.stage,s.mode));
    else if(roll<87.5)loots.push(makeMartialItem(s.stage,s.mode));
    else if(roll<89)loots.push(makeEnhanceStone());
    else if(roll<94)loots.push(makeReforgeStone());
    else loots.push(makeSkillBook(rng(1,3)));
  }
  if(boss){const crest=makeBreakthroughPill(s.stage);if(crest.rank>=REALM_RANK(s.cl||1))loots.push(crest);   // v1.1.1b: no crest for a rank the hero has already passed
    if(lr.chance(8))loots.push(makeResetPill());
  }
  const modeInfo=MODES[s.mode]||MODES.normal;
  const gold=Math.floor((rng(3,8)+s.stage*2)*(modeInfo.goldMult||1));
  const expGain=Math.floor((rng(10,25)+s.stage*8)*(modeInfo.expMult||1));
  const masteryGain=Math.floor(8+s.stage*3);
  return{loots,gold,expGain,masteryGain};
}
function waveCleared(s){
  // v6.4: Track achievements
  const kills=s.enemies.filter(e=>e.hp<=0).length;
  const ach={...(s.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};
  ach.kills+=kills;if(s.wave===s.tw){ach.stages++;if(s.mode==='endless')ach.endlessBest=Math.max(ach.endlessBest||0,s.stage)}
  const{loots,gold,expGain,masteryGain}=genLoot(s);
  // v1.0.7 (D8/D9): Hunt Essence for a Hunt boss; one-time rewards for an Endless milestone boss
  let essence=s.essence||0,essGain=0,huntClears=s.huntClears||{},endlessMilestone=s.endlessMilestone||0;const extraLog=[];
  if(s.wave===s.tw&&s.mode?.startsWith?.("hunt_")){const d=s.huntDiff||0;
    essGain=(HUNT_ESSENCE[d]||1)+(s.hunt?.seals||[]).length;
    huntClears={...huntClears,[s.mode]:Math.max(huntClears[s.mode]??-1,d)}}
  if(s.wave===s.tw&&isMilestoneStage(s.mode,s.stage)&&s.stage>endlessMilestone){
    essGain+=2+Math.floor(s.stage/10)+(s.stage%50===0?12:0);endlessMilestone=s.stage;
    loots.push({...makeEnhanceStone(),count:2});
    extraLog.push({id:uid(),msg:`🏆 Milestone boss of Stage ${s.stage} defeated for the first time`,cls:"merge"})}
  if(essGain>0){essence+=essGain;extraLog.push({id:uid(),msg:`✦ +${essGain} Trophies`,cls:"loot"})}
  // v6.6.7: Reset all skill CDs when wave is cleared
  const martial=s.martial?{...s.martial,moves:s.martial.moves.map(m=>({...m,currentCd:0}))}:s.martial;
  // v1.0.9: the wave report is kept with the run (last 10 waves), so collecting loot no longer throws it away
  const report=waveReport(s,{loot:loots.map(l=>({n:gearLabel(l),r:l.rarity||null})),exp:expGain,mastery:masteryGain,ess:essGain});
  let ns=applyExp({...s,phase:"loot",pendingLoot:loots,reports:[...(s.reports||[]).slice(-9),report],_lootExp:expGain,_lootMastery:masteryGain,_lootEssence:essGain,martial,
    essence,huntClears,endlessMilestone,
    achievements:ach,log:[...s.log.slice(-60),{id:uid(),msg:`✅ Wave ${s.wave} cleared! +${gold}💠 +${expGain}EXP`,cls:"sys"},
      ...loots.map(l=>({id:uid(),msg:`💎 ${gearLabel(l)}`,cls:"loot"})),...extraLog]},expGain);
  ns=applyMasteryExp(ns,masteryGain);
  return s.mode==="normal"&&s.stage>=10&&s.wave>=s.tw?{...ns,storyCleared:true}:ns;   // v1.1.4d: Story is cleared the moment its last wave falls, not when the next button is pressed
}
function checkCleared(s){if(s._mirror)return s;if(s.mode==="pvp")return pvpCheckEnd(s);return s.enemies.every(e=>e.hp<=0)?waveCleared(s):s}
