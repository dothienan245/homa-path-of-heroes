const lootMain=(mode,stage)=>{if(mode!=="endless"||stage<LOOT_MAIN_FROM)return null;const d=stage%10;return d>=1&&d<=6?EQUIP_SLOTS[d-1].id:d===9?"skillbook":d?"martial":"stones"};
// the sure art takes the place of an item that was an art 22 times out of 100, so only that share of its Mythic rolls counts: the number of Mythic arts stays what it was
function mainArt(s){const a=makeMartialItem(s.stage,s.mode);return a.rarity==="mythic"&&!_globalRng.chance(22)?{...a,rarity:"legend",cp:R_CP.legend*4}:a}
function mainDrops(k,s){return k==="martial"?[mainArt(s)]:k==="skillbook"?[makeSkillBook(rng(1,3))]:k==="stones"?[makeEnhanceStone(),makeReforgeStone()]:[makeEquip(s.stage,s.mode,{slot:k})]}
function genLoot(s){
  // v6.6.5: Hunt mode — only drop on final wave (boss), only equipment from group + rare stones
  const isHunt=s.mode?.startsWith?.("hunt_");
  const boss=s.wave===s.tw;
  if(isHunt&&!boss){
    // Non-boss hunt waves: NO drops at all, only gold/exp
    const modeInfo=MODES[s.mode]||MODES.normal;
    const gold=Math.floor((rng(2,5))*(modeInfo.goldMult||1));
    const expGain=Math.floor((rng(...HUNT_EXP.wave))*(modeInfo.expMult||1));
    const masteryGain=HUNT_WAVE_MASTERY;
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
    const expGain=Math.floor((rng(...HUNT_EXP.boss))*(modeInfo.expMult||1));
    const masteryGain=Math.floor(WAVE_MASTERY[0]+s.stage*WAVE_MASTERY[1]);
    return{loots,gold,expGain,masteryGain};
  }
  // Story and Endless. v1.1.6: every visit draws anew (a stage used to give the same kinds of items each time it was cleared in one session)
  const loots=[],main=boss?lootMain(s.mode,s.stage):null;const itemCount=_globalRng.chance(LOOT_ONE)?1:2;if(main)loots.push(...mainDrops(main,s));
  for(let i=main?1:0;i<itemCount;i++){
    const roll=_globalRng.next()*100;
    const k=LOOT_KIND.find(x=>roll<x[1])[0];
    loots.push(k==="equip"?makeEquip(s.stage,s.mode):k==="martial"?makeMartialItem(s.stage,s.mode):k==="enhance_stone"?makeEnhanceStone():k==="reforge_stone"?makeReforgeStone():makeSkillBook(rng(1,3)));
  }
  if(boss){const crest=makeBreakthroughPill(s.stage);if(crest.rank>=REALM_RANK(s.cl||1))loots.push(crest);   // v1.1.1b: no crest for a rank the hero has already passed
    if(_globalRng.chance(LOOT_RESET))loots.push(makeResetPill());
  }
  const modeInfo=MODES[s.mode]||MODES.normal;
  const gold=Math.floor((rng(3,8)+s.stage*2)*(modeInfo.goldMult||1));
  const expGain=Math.floor((rng(WAVE_EXP[0],WAVE_EXP[1])+s.stage*WAVE_EXP[2])*(modeInfo.expMult||1));
  const masteryGain=Math.floor(WAVE_MASTERY[0]+s.stage*WAVE_MASTERY[1]);
  return{loots,gold,expGain,masteryGain};
}
// v1.1.6: what a series of repeats has brought so far: wins, and items by kind and rarity
const lootKind=it=>it.type==="equip"||it.type==="martial"?it.type:it.subtype;
function farmCount(s,loots,ess=0){const f=s.farm,got={...f.got};loots.forEach(it=>{const k=lootKind(it),r=it.type==="equip"||it.type==="martial"?it.rarity:"n";got[k]={...got[k],[r]:(got[k]?.[r]||0)+(it.count||1)}});
  return{...f,got,ess:(f.ess||0)+ess,best:[...(f.best||[]),...loots.filter(it=>["legend","mythic"].includes(it.rarity)&&(it.type==="equip"||it.type==="martial")).map(it=>({n:gearLabel(it),r:it.rarity}))].slice(-6),done:f.done+(s.wave===s.tw?1:0)}}
const milestoneEss=st=>2+Math.floor(st/10)+(st%50===0?12:0);   // Trophies for the first win over the boss of a milestone stage
function waveCleared(s){
  // v6.4: Track achievements
  const kills=s.enemies.filter(e=>e.hp<=0).length;
  const ach={...(s.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};
  ach.kills+=kills;if(s.wave===s.tw){ach.stages++;if(s.mode==='endless')ach.endlessBest=Math.max(ach.endlessBest||0,s.stage)}
  const{loots,gold,expGain,masteryGain,tk}=lootOf(s);
  // v1.0.7 (D8/D9): Hunt Essence for a Hunt boss; one-time rewards for an Endless milestone boss
  let essence=s.essence||0,essGain=0,huntClears=s.huntClears||{},endlessMilestone=s.endlessMilestone||0;const extraLog=[];
  if(s.wave===s.tw&&s.mode?.startsWith?.("hunt_")){const d=s.huntDiff||0;
    essGain=(HUNT_ESSENCE[d]||1)+(s.hunt?.seals||[]).length;
    huntClears={...huntClears,[s.mode]:Math.max(huntClears[s.mode]??-1,d)}}
  if(s.wave===s.tw&&isMilestoneStage(s.mode,s.stage)&&s.stage>endlessMilestone){
    essGain+=milestoneEss(s.stage);endlessMilestone=s.stage;
    loots.push({...makeEnhanceStone(),count:2});
    extraLog.push({id:uid(),msg:`🏆 Milestone boss of Stage ${s.stage} defeated for the first time`,cls:"merge"})}
  if(essGain>0){essence+=essGain;extraLog.push({id:uid(),msg:`✦ +${essGain} Trophies`,cls:"loot"})}
  // v6.6.7: Reset all skill CDs when wave is cleared
  const martial=s.martial?{...s.martial,moves:s.martial.moves.map(m=>({...m,currentCd:0}))}:s.martial;
  // v1.0.9: the wave report is kept with the run (last 10 waves), so collecting loot no longer throws it away
  const report=waveReport(s,{loot:loots.map(l=>({n:gearLabel(l),r:l.rarity||null})),exp:expGain,mastery:masteryGain,ess:essGain});
  let ns=applyExp({...s,...(s.farm?{farm:farmCount(s,loots,essGain)}:{}),phase:"loot",pendingLoot:loots,reports:[...(s.reports||[]).slice(-9),report],_lootExp:expGain,_lootMastery:masteryGain,_lootEssence:essGain,martial,
    essence,huntClears,endlessMilestone,tk,
    achievements:ach,log:[...s.log.slice(-60),{id:uid(),msg:`✅ Wave ${s.wave} cleared! +${gold}💠 +${expGain}EXP`,cls:"sys"},
      ...loots.map(l=>({id:uid(),msg:`💎 ${gearLabel(l)}`,cls:"loot"})),...extraLog]},expGain);
  ns=applyMasteryExp(ns,masteryGain);
  return s.mode==="normal"&&s.stage>=10&&s.wave>=s.tw?{...ns,storyCleared:true}:ns;   // v1.1.4d: Story is cleared the moment its last wave falls, not when the next button is pressed
}
function checkCleared(s){if(s._mirror)return s;if(s.mode==="pvp")return pvpCheckEnd(s);return s.enemies.every(e=>e.hp<=0)?waveCleared(s):s}
