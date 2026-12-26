function applySpecials(e,specials){
  return{...e,specials,hasRevive:specials.includes("revive"),revived:false,hasShield:specials.includes("shield"),
    ...(specials.includes("shield")?{shield:Math.round(e.maxHp*0.2),maxShield:Math.round(e.maxHp*0.2)}:{}),
    hasDualAtk:specials.includes("dual_atk"),hasAoeResist:specials.includes("aoe_resist"),hasReflect:specials.includes("reflect")};
}
function huntBossOf(huntGroup,stage,hunt){
  const bi=hunt&&hunt.boss!=null?hunt.boss:stage%huntGroup.bosses.length;
  return huntGroup.bosses[bi%huntGroup.bosses.length];
}
function makeHuntBoss(huntGroup,diffIdx,stage,hunt){
  const diff=HUNT_DIFF[diffIdx]||HUNT_DIFF[0];
  const boss=huntBossOf(huntGroup,stage,hunt);
  // v6.6.5: Scale using equivalent endless stage formula
  const eqS=diff.eqStage;
  const em=enemyDefEm(eqS,"endless"),sc=enemyScale(eqS,"endless"),rawSpd=62+eqS*5.5+1.2;
  const maxHp=Math.round((108+eqS*30)*ENEMY_CURVE.bossHp*boss.hpM*sc.hp);
  return{id:uid(),isBoss:true,isHuntBoss:true,defId:boss.id,name:boss.name,color:boss.color,
    elemId:hunt?.el||BOSS_ELEMS[stage%5],   // v1.1.4: drawn anew for every hunt (it was always Water)
    specials:boss.specials||[],
    hp:maxHp,maxHp,
    atk:Math.round((10.3+eqS*4.5)*ENEMY_CURVE.bossAtk*boss.atkM*sc.atk),spd:capEnemySpd(Math.round(rawSpd*boss.spdM)),
    def:Math.round((2+eqS*2.5)*em),skills:boss.skills,skillCds:boss.skills.map(()=>0),
    cr:0,dotTurns:0,dotDmg:0,poisonStacks:0,poisonDur:0,stunned:false,enraged:false,spdDown:0,shield:0,maxShield:0,defBreakTurns:0,
    // v6.4.4.2: Special abilities
    hasRevive:boss.specials?.includes("revive"),revived:false,
    hasShield:boss.specials?.includes("shield"),
    // v1.0.3: "shield" special — starts with a shield of 20% max HP
    ...(boss.specials?.includes("shield")?{shield:Math.round(maxHp*0.2),maxShield:Math.round(maxHp*0.2)}:{}),
    hasDualAtk:boss.specials?.includes("dual_atk"),
    hasAoeResist:boss.specials?.includes("aoe_resist"),hasReflect:boss.specials?.includes("reflect")};
}
// v1.0.7: trial seals change the Hunt boss after it is made
function sealBoss(b,seals){
  if(!seals||!seals.length)return b;let o={...b};
  if(seals.includes("fury"))o.atk=Math.round(o.atk*SEAL_K.fury);
  if(seals.includes("bulwark")){const k=SEAL_K.bulwark;o.hp=Math.round(o.hp*k);o.maxHp=Math.round(o.maxHp*k);if(o.maxShield){o.shield=Math.round(o.shield*k);o.maxShield=Math.round(o.maxShield*k)}}
  if(seals.includes("haste"))o.spd=Math.round(o.spd*SEAL_K.haste);
  return o;
}
function rollHuntRarity(diffIdx,seals){
  const w=HUNT_RARITY[diffIdx]||HUNT_RARITY[0];const tot=w.reduce((a,b)=>a+b,0);
  let r=_globalRng.next()*tot,ri=0;for(let i=0;i<w.length;i++){r-=w[i];if(r<=0){ri=i;break}}
  const cap=diffIdx>=2?5:3;const n=(seals||[]).length;
  if(n&&ri<cap&&_globalRng.chance(SEAL_K.luck*n))ri++;
  return RARITIES[Math.min(ri,cap)];
}
function makeHuntLoot(huntGroup,diffIdx,stage,hunt){
  // v6.6.5: Hunt drops ONLY equipment (from group sets) + stones (very rare). Nothing else.
  // v1.0.7 (D8): every piece belongs to the set chosen before the Hunt; rarity follows HUNT_RARITY
  const loots=[];const setPool=huntGroup.sets;
  const setId=hunt&&setPool.includes(hunt.set)?hunt.set:null;
  const count=rng(...HUNT_PIECES[diffIdx>=2?1:0]);
  for(let i=0;i<count;i++)loots.push(makeEquip(stage,"endless",{rarity:rollHuntRarity(diffIdx,hunt?.seals),setId:setId||_globalRng.pick(setPool)}));
  // v6.6.7: Reduced stone drop rates — fixed lr reference
  if(_globalRng.chance(HUNT_STONES[0]))loots.push(makeEnhanceStone());
  if(_globalRng.chance(HUNT_STONES[1]))loots.push(makeReforgeStone());
  return loots;
}


