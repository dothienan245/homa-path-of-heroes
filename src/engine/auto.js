// v1.1.1: the Auto choice (skill plan + GOAP) as one function, so a PvP ghost plays its owner's plan exactly like Auto does
function autoChoose(s){
  const aliveIdx=s.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);if(!aliveIdx.length)return{mi:0,targetIdx:s.targetIdx||0};
      const moves=s.martial?.moves||[DEFAULT_S1];
      // v6.6.7: GOAP AI with Expected Value mechanism
      const hpPct=s.maxHp>0?s.hp/s.maxHp:1;
      const schoolId=s.martial?.schoolId||"";
      const aliveEnemies=aliveIdx.map(i=>s.enemies[i]);
      let chosenMi=0;
      let goapTargetIdx=null; // v1.0.1: GOAP target kept outside the scoring block so it is actually used
      // v1.0.5: skill plan — moves with a fixed rule fire first (in the player's order);
      // moves set to "AI decides" are scored by GOAP; "never" moves are skipped (S1 always stays usable)
      const plan=skillPlanOf(s.martial,moves.length);
      const mvReady=i=>moves[i]&&(moves[i].currentCd||0)===0&&!(moves[i].type==="phantom_s2"&&(!s.clone||s.clone.hp<=0));
      const ruleOk=f=>f==="always"||(f==="multi"&&aliveIdx.length>=2)||(f==="boss"&&aliveEnemies.some(e=>e.isBoss||e.isElite))||(f==="lowhp"&&hpPct<0.5);
      const rulePick=plan.order.find(i=>mvReady(i)&&ruleOk(plan.freq[i]));
      const goapAllowed=i=>plan.freq[i]==="ai"||(i===0&&plan.freq.every((f,j)=>j===0||!mvReady(j)||f==="never"||f!=="ai"));
      if(rulePick!==undefined){chosenMi=rulePick}
      else if(!plan.freq.some((f,i)=>f==="ai"&&mvReady(i))){chosenMi=mvReady(0)?0:Math.max(0,moves.findIndex((m,i)=>mvReady(i)&&plan.freq[i]!=="never"))}
      else{
        // v6.6.7: EV-based GOAP AI
        // 1. Combat snapshot
        const world={
          self:{hpPct,shield:s.shield||0,maxHp:s.maxHp,buffs:s.buffs||[],
            cooldowns:moves.map(m=>m?.currentCd||0),
            stats:{atk:calcAtk(s.equips,s.stage,s.cl||1,s.buffs,s.mastery),
              def:calcDef(s.equips,s.cl||1,s.buffs,s.mastery),
              spd:playerSpdOf(s.equips,s.buffs,s.mastery,s.martial),
              critR:calcCritR(s.equips,s.buffs,s.mastery),
              critD:calcCritD(s.equips,s.buffs,s.mastery),
              eff:calcEff(s.equips,s.buffs,s.mastery)},
            clone:s.clone||null},
          enemies:aliveIdx.map(i=>{const e=s.enemies[i];const effSpd=e.spdDown?Math.floor(e.spd*0.8):e.spd;
            return{idx:i,hpPct:e.hp/e.maxHp,hp:e.hp,maxHp:e.maxHp,shield:e.shield||0,
              alive:true,isBoss:e.isBoss||false,isElite:e.isElite||false,
              stunned:e.stunned||false,enraged:e.enraged||false,
              dotTurns:e.dotTurns||0,poisonStacks:e.poisonStacks||0,
              afterimageStacks:e.afterimageStacks||0,defBreakTurns:e.defBreakTurns||0,
              spdDown:e.spdDown||0,spd:effSpd,tier:spdTier(effSpd),res:e.res||0,atkDown:e.atkDown||0,healBlock:e.healBlock||0,defDown:e.defDown||0,stunImm:!!e.stunImm,hero:!!e.hero,
              threat:(e.isBoss?1.5:e.isElite?1.2:1.0)*(e.enraged?1.4:1.0)}}),
          context:{stage:s.stage,wave:s.wave,mode:s.mode}
        };
        // 2. Dynamic goals
        const goals={survive:1.0,kill_threat:0.9,burst_setup:0.7,preserve_resources:0.4};
        if(hpPct<0.35)goals.survive=2.0;
        if(hpPct<0.2)goals.survive=3.0;
        // v1.0.3: CR gauge — is a boss the next unit to act after this action?
        const nextAfterMe=predictTurns({...s,pCR:0},1)[0];
        const bossAboutToAct=s.enemies.some(e=>e.id===nextAfterMe&&e.isBoss);
        if(bossAboutToAct&&(s.shield||0)<s.maxHp*0.1)goals.survive+=0.7;
        const hasSetupTarget=world.enemies.some(e=>e.defBreakTurns>0||e.afterimageStacks>=2);
        if(hasSetupTarget)goals.burst_setup+=0.8;
        const lowHpEnemy=world.enemies.find(e=>e.hpPct<0.3);
        if(lowHpEnemy)goals.kill_threat+=0.8;
        if(world.enemies.length===1&&world.enemies[0].hpPct<0.25)goals.kill_threat+=1.0;

        // 3. Score each available action — v6.6.7 FIXED
        const available=moves.map((m,i)=>({m,i,ready:(m?.currentCd||0)===0})).filter(x=>x.ready&&goapAllowed(x.i));
        if(available.length===0){chosenMi=0}
        else{
          let bestEV=-Infinity;let bestAction=available[0];
          // FIX #1: Compute correct base stat for scaling type
          const scaleStat=s.martial?.scaleStat||"atk";
          const SMULT={atk:1.0,spd:1.15,def:1.6,hp:0.20,atk_elem:1.05};
          const sm=SMULT[scaleStat]||1.0;
          let effBaseStat;
          if(scaleStat==="spd")effBaseStat=world.self.stats.spd*sm;
          else if(scaleStat==="def")effBaseStat=world.self.stats.def*sm+world.self.stats.atk*0.3;
          else if(scaleStat==="hp")effBaseStat=s.maxHp*sm;
          else if(scaleStat==="atk_elem")effBaseStat=world.self.stats.atk*sm;
          else effBaseStat=world.self.stats.atk;
          // FIX #2: Normalization reference so all EV components are on same scale
          const refDmg=Math.max(1,effBaseStat*(available[0].m.power||1));
          const selfEff=world.self.stats.eff;
          const fxBase=(id,en)=>id==="stun"?0.5+(en.isBoss?0.3:0)+(en.spd>=130?0.3:0):id==="cr_delay"?0.2:id==="def_break"?0.35*(en.isBoss?1.5:1):
            id==="spd_down"?0.15+(en.spd>world.self.stats.spd?0.1:0):id==="atk_down"?0.2*(hpPct<0.5?2:1):id==="heal_block"?0.1+(en.hero?0.25:0):
            id==="def_down"?0.25:id==="provoke"?0.15:id==="burn"||id==="poison"?0.15:0;
          const hasFx=(id,en)=>id==="stun"?(en.stunned||en.stunImm):id==="spd_down"?en.spdDown>1:id==="atk_down"?en.atkDown>1:id==="burn"?en.dotTurns>1:
            id==="heal_block"?en.healBlock>1:id==="def_break"?en.defBreakTurns>1:id==="poison"?en.poisonStacks>=5:false;
          const land=(c,en)=>{const x=en.hero?clamp(c+selfEff-(en.res||0),PVP_RULES.effMin,PVP_RULES.effMax):Math.max(Math.min(c,15),c+selfEff-(en.res||0));return clamp(x,0,100)/100};
          const fxVal=(m,en)=>{let v=0;const one=(id,c)=>{if(!id||!c)return;const b=fxBase(id,en);if(!b)return;v+=land(c,en)*b*(hasFx(id,en)?(id==="stun"?0:0.1):1)};
            one(m.eff,(m.effChance||m.effChance2||0)+(m.bonusEff||0));one(m.eff2,m.eff2Chance);
            if(m.multiDebuff)["spd_down","atk_down","def_break"].forEach(id=>{const b=fxBase(id,en);v+=land(35,en)*b/3*(hasFx(id,en)?0.1:1)});
            if(m.defShred&&!(en.defDown>0))v+=0.2;if(m.atkDebuff&&!(en.atkDown>1))v+=0.15;if(m.crDelay)v+=land(60,en)*0.2;
            return v*refDmg};
          for(const act of available){
            const m=act.m;const type=m.type||"";
            // v1.1.2: a single-target effect skill looks for a target that does not have the effect yet (and resists it least)
            let bestTargetIdx=s.targetIdx;let bestTargetScore=-Infinity;
            for(const en of world.enemies){
              const tVal=1.0+(en.threat*0.35)+(en.isBoss?0.4:0)+(en.hpPct<0.3?0.25:0)+(m.aoe?0:fxVal(m,en)/refDmg);
              if(tVal>bestTargetScore){bestTargetScore=tVal;bestTargetIdx=en.idx}
            }
            const tgt=world.enemies.find(e=>e.idx===bestTargetIdx)||world.enemies[0];
            // offenseEV — total damage dealt as strategic value
            let offenseEV=0;
            if(m.power>0){
              const baseDmg=effBaseStat*m.power;
              const critMult=1+(world.self.stats.critR/100)*((world.self.stats.critD/100)-1);
              const targetValue=1.0+(tgt.threat*0.35)+(tgt.isBoss?0.4:0)+(tgt.hpPct<0.3?0.25:0);
              if(m.aoe){
                // AoE: total value = per-target DMG × number of enemies alive
                const nAlive=world.enemies.length;
                const avgThreat=world.enemies.reduce((s,e)=>s+1.0+(e.threat*0.35),0)/Math.max(1,nAlive);
                offenseEV=baseDmg*critMult*avgThreat*nAlive;
              }else if(m.semiAoe){
                const hits=Math.min(world.enemies.length,m.semiAoe);
                offenseEV=baseDmg*critMult*targetValue*hits;
              }else{
                offenseEV=baseDmg*critMult*targetValue;
              }
            }
            // defenseEV
            let defenseEV=0;
            if(m.proactiveHeal)defenseEV+=s.maxHp*(m.proactiveHeal/100)*((1-hpPct)*2+0.5);
            if(m.proactiveShield)defenseEV+=s.maxHp*(m.proactiveShield/100)*1.2;
            if(type==="def_shield")defenseEV+=world.self.stats.def*2.5*((s.shield||0)>s.maxHp*0.25?0.5:1);
            // v1.1.2: DEF Up / Reflect buffs and Regen were worth nothing to the AI, so Iron Skin and its kind were almost never cast
            if(type.startsWith("buff")){defenseEV+=(s.defBuff||0)>0?-refDmg*0.2:s.maxHp*0.08*(1+(1-hpPct)*2)*(bossAboutToAct?1.4:1);
              if(m.hpRegen&&!((s.pfx?.regenTurns||0)>0))defenseEV+=s.maxHp*m.hpRegen/100*3*((1-hpPct)+0.3)}
            if(m.regen&&!((s.pfx?.regenTurns||0)>0))defenseEV+=s.maxHp*m.regen/100*3*((1-hpPct)+0.3);
            if(type?.includes("drain"))defenseEV+=offenseEV*0.18;
            if(type==="phantom_s3"&&(!s.clone||s.clone?.hp<=0))defenseEV+=s.maxHp*0.3;
            // controlEV — FIX #4: scale relative to refDmg
            // v1.1.2: effects are worth their landing chance (EFF against the target's RES), and little when the target already has them
            let controlEV=m.aoe?world.enemies.reduce((a,en)=>a+fxVal(m,en),0):m.semiAoe?world.enemies.map(en=>fxVal(m,en)).sort((a,b)=>b-a).slice(0,m.semiAoe).reduce((a,x)=>a+x,0):fxVal(m,tgt);
            // comboEV — Phantom + Poison (scaled to refDmg)
            let comboEV=0;
            if(schoolId==="phantom"){
              const clone=s.clone;const aiStacks=tgt.afterimageStacks||0;
              const lastWasS3=s._lastPhantomSkill==="s3";
              if(type==="phantom_s1"){comboEV+=(aiStacks<3?refDmg*0.2:-refDmg*0.05);
                if(m.fracturedEchoBonus&&aiStacks>=2)comboEV+=refDmg*0.15;
                if(clone&&clone.hp>0)comboEV+=refDmg*0.1;if(lastWasS3)comboEV+=refDmg*0.25}
              if(type==="phantom_s2"){comboEV+=clone&&clone.hp>0?refDmg*0.2:-refDmg*99;
                comboEV+=aiStacks*refDmg*0.06;if(clone&&clone.hp<clone.maxHp*0.5)comboEV+=refDmg*0.15}
              if(type==="phantom_s3"){if(!clone||clone.hp<=0){comboEV+=refDmg*0.3;if(lastWasS3)comboEV-=refDmg*99}
                else{const missingPct=1-(clone.hp/clone.maxHp);comboEV+=missingPct*refDmg*0.5+aiStacks*refDmg*0.08;
                  if(clone.turnsLeft<=1)comboEV+=refDmg*0.4;if(aiStacks<1)comboEV-=refDmg*0.6;
                  if(clone.hp>clone.maxHp*0.8&&aiStacks<2)comboEV-=refDmg*0.5;if(lastWasS3)comboEV-=refDmg*99}}
            }
            if(schoolId==="poison"){
              if(m.detonateAll){const debuffCount=(tgt.dotTurns>0?1:0)+(tgt.poisonStacks||0)+(tgt.spdDown>0?1:0)+(tgt.defBreakTurns>0?1:0);
                comboEV+=debuffCount>0?debuffCount*refDmg*0.15:-refDmg*0.15}
              if(m.stackable||m.eff==="poison")comboEV+=refDmg*0.08;
            }
            // tempoEV — FIX #5: removed cd=0 S1 bias, reward AoE wave-clear
            let tempoEV=0;
            if(m.aoe&&world.enemies.length>=2)tempoEV+=refDmg*0.1*world.enemies.length;
            if(m.semiAoe&&world.enemies.length>=2)tempoEV+=refDmg*0.05*Math.min(world.enemies.length,m.semiAoe);
            if(m.cd>=6&&world.enemies.length===1&&world.enemies[0].hpPct<0.3)tempoEV-=refDmg*0.1;
            // riskEV
            let riskEV=0;
            if(hpPct<0.2&&!m.proactiveHeal&&!m.proactiveShield&&type!=="def_shield"&&type!=="phantom_s3")riskEV+=refDmg*0.15;
            if(tgt.hpPct<0.1&&m.aoe)riskEV+=refDmg*0.03;
            if(type==="phantom_s2"&&(!s.clone||s.clone.hp<=0))riskEV+=refDmg*99;
            // wastePenalty
            let wastePenalty=0;
            if(m.cd>0&&world.enemies.length===1&&world.enemies[0].hpPct<0.15&&m.power<1)wastePenalty+=refDmg*0.1;
            // Total EV
            const rawEV=offenseEV*goals.kill_threat+defenseEV*goals.survive+controlEV*goals.burst_setup+comboEV*goals.burst_setup+tempoEV*goals.preserve_resources-riskEV-wastePenalty;
            if(rawEV>bestEV){bestEV=rawEV;bestAction=act;bestAction._targetIdx=bestTargetIdx}
          }
          // v6.6.7 FIX: Assign GOAP result to chosenMi
          chosenMi=bestAction.i;
          if(bestAction._targetIdx!==undefined)goapTargetIdx=bestAction._targetIdx;
        }
      }
      // v6.6.7: Use GOAP target selection or fallback to best target heuristic
      const bestIdx=(goapTargetIdx!==null&&s.enemies[goapTargetIdx]?.hp>0)?goapTargetIdx:
        aliveIdx.reduce((bi,i)=>{const a=s.enemies[i],b=s.enemies[bi];
          if(a.isBoss&&!b.isBoss)return i;if(b.isBoss&&!a.isBoss)return bi;
          return a.hp/a.maxHp<b.hp/b.maxHp?i:bi},aliveIdx[0]);
  return{mi:chosenMi,targetIdx:bestIdx};
}
// what each skill slot may do in Auto (shown in Skill Settings)
const SKILL_FREQ=[{k:"ai",l:"AI decides"},{k:"always",l:"Always"},{k:"multi",l:"2+ enemies"},{k:"boss",l:"Boss or elite present"},{k:"lowhp",l:"My HP below 50%"},{k:"never",l:"Never"}];
function skillPlanOf(art,n){
  const p=art?.plan;const order=[...Array(n).keys()];const freq=order.map(()=>"ai");
  if(!p)return{order,freq};
  const o=(p.order||[]).filter(i=>i<n);order.forEach(i=>{if(!o.includes(i))o.push(i)});
  return{order:o,freq:order.map(i=>{const f=(p.freq||[])[i];return SKILL_FREQ.some(x=>x.k===f)&&!(i===0&&f==="never")?f:"ai"})};
}
