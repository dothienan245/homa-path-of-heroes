// v1.1.1: the Auto choice (skill plan + GOAP) as one function, so a PvP ghost plays its owner's plan exactly like Auto does
// v1.1.4: rewritten. Every ready skill is worth what it will do in this very situation, counted in turns: the share of the enemies' remaining HP it takes away
// (real damage with DEF, crit, effects over time, never more than the target has left), plus the enemy turns it lets the hero survive. How much surviving is worth
// depends on the race: little while the enemies fall long before the hero does. Before, skills without damage of their own
// (Poison Pile, Fortify, Spectral Infusion…) were never pressed and strong skills were kept back from a lone boss.
function autoChoose(s){
  const aliveIdx=s.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);if(!aliveIdx.length)return{mi:0,targetIdx:s.targetIdx||0};
  const moves=s.martial?.moves||[DEFAULT_S1],hpPct=s.maxHp>0?s.hp/s.maxHp:1,foes=aliveIdx.map(i=>s.enemies[i]);
  // v1.0.5: skill plan — moves with a fixed rule fire first (in the player's order); "AI decides" moves are scored; "never" moves are skipped (S1 always stays usable)
  const plan=skillPlanOf(s.martial,moves.length);
  const ready=i=>moves[i]&&(moves[i].currentCd||0)===0&&!(moves[i].type==="phantom_s2"&&!(s.clone?.hp>0));
  const ruleOk=f=>f==="always"||(f==="multi"&&foes.length>=2)||(f==="boss"&&foes.some(e=>e.isBoss||e.isElite))||(f==="lowhp"&&hpPct<0.5);
  const fixed=plan.order.find(i=>ready(i)&&ruleOk(plan.freq[i]));
  let cand=fixed!==undefined?[fixed]:moves.map((m,i)=>i).filter(i=>ready(i)&&plan.freq[i]==="ai");
  if(!cand.length)cand=[ready(0)?0:Math.max(0,moves.findIndex((m,i)=>ready(i)&&plan.freq[i]!=="never"))];
  const score=autoScorer(s,moves,aliveIdx);let best=null;
  for(const i of cand)for(const t of aliveIdx){const v=score(i,t);if(!best||v>best.v+1e-9)best={v,mi:i,targetIdx:t};if(moves[i].aoe||cand.length===1&&aliveIdx.length===1)break}
  return{mi:best.mi,targetIdx:moves[best.mi]?.aoe?aliveIdx.reduce((b,i)=>score(0,i)>score(0,b)?i:b,aliveIdx[0]):best.targetIdx};
}
function autoScorer(s,moves,aliveIdx){
  const cl=s.cl||1,eq=s.equips,cs=combatStats(eq,s.buffs,s.mastery),mp=martialPassives(s.martial),maxHp=s.maxHp,hk=hpK(s),pfx=s.pfx||{};
  const atk=calcAtk(eq,s.stage,cl,s.buffs,s.mastery),def0=calcDef(eq,cl,s.buffs,s.mastery),def=def0+((s.defBuff||0)>0?s.defBuffAmt||0:0),eff=calcEff(eq,s.buffs,s.mastery),spd=Math.max(1,playerSpdOf(eq,s.buffs,s.mastery,s.martial));
  const dr=1-Math.min(50,cs.dmgReduce+mp.dmgReduce)/100,heals=(pfx.healBlock||0)>0?0:1+cs.healPow/100,pool=s.hp+(s.shield||0),E=s.enemies;
  // v1.1.7i: live = every battle but a duel. In a duel the server lets the defender choose with this very function, so there its choices stay as they were until ENGINE_VER rises.
  // Elsewhere staying alive now weighs more the closer a battle is to being lost (AUTO.top), a kill counts as a whole turn, paid and healed HP count for what they really give,
  // and the branches Auto had never heard of are counted: CR Push, Stun Shield, Vampiric, Cleanse, longer Burn, Pandemic, Necrosis, Fractured Echo, the Clone's stronger bombs
  const sea=s.mode==="season",live=s.mode!=="pvp";
  const memo={};const hit=(i,t)=>memo[i+"|"+t]??=(()=>{const m=moves[i],e=E[t];if(!(m.power>0))return 0;
    return previewDmg(eq,s.stage,m,s.martial,e.elemId,s.elem?.id||s.elemId,maxHp/hk,cl,s.buffs,s.mastery,{tgt:e,cs,hpPct:s.hp/maxHp,atkDown:(pfx.atkDown||0)>0,atkUp:(pfx.atkUp||0)>0,bt:pfx.bt||0})
      *(m.aoe?.7:1)*(e.hasAoeResist&&(m.aoe||m.semiAoe)?.5:1)*((e.defBreakTurns||0)>0?1.5:1)})();
  // what each enemy takes from the hero between two of the hero's turns
  const raw=e=>e.atk*1.15*furyMult(s)*(e.season?Math.max(.3,SEASON_SKILLS[seasonSkill(e)].mult):1)*(e.enraged?1.1:1)*((e.atkDown||0)>0?.88:1)*(e.spdDown?.8:1)*Math.min(2.5,e.spd/spd)*(e.stunned?.4:1)*(e.hasDualAtk?1.25:1)*dr;
  const inc={};aliveIdx.forEach(i=>inc[i]=afterDef(raw(E[i]),E[i].season&&SEASON_SKILLS[seasonSkill(E[i])].pierce?0:def));const I=Math.max(1,aliveIdx.reduce((a,i)=>a+inc[i],0)),I0=aliveIdx.reduce((a,i)=>a+raw(E[i]),0);
  const ref=Math.max(1,Math.max(...aliveIdx.map(i=>hit(0,i)))),left=i=>E[i].hp+(E[i].shield||0);
  const need=aliveIdx.reduce((a,i)=>a+(live?Math.max(1,left(i)/ref):left(i)/ref),0),U=sea?AUTO.sea:live?AUTO.u:AUTO_U[s.wave<s.tw?0:1],u=clamp(need/(pool/I),.08,sea||!live?1:AUTO.top)*U;   // the race: turns the enemies need to fall ÷ turns the hero has. One turn of damage also brings every kill one turn closer
  const save=x=>x/I*u,heal=(x,w)=>{const y0=x*heals,gap=maxHp-s.hp,y=live?w===2?Math.min(y0,gap+I*.5):Math.min(y0,gap)+(w===1?Math.min(I,Math.max(0,y0-gap)*.5):0):Math.min(y0,gap+I*.5);return save(y)};
  const chance=(c,e)=>clamp(Math.max(Math.min(c,15),c+eff-(e.res||0)),0,100)/100;
  const ticks=(e,t)=>Math.min(t,Math.max(1,e.hp/ref));   // an effect over time counts only while its target lives
  const fx=(id,p,t,d,st,dur)=>{const e=E[t],k=inc[t]/I*u;if(!p||e.hp<=d||live&&e.held?.[id])return 0;switch(id){
    case"stun":return e.stunned?0:p*(k*1+.1);case"burn":return p*Math.max(0,d*.18*(1+(cs.dotDmg+cs.burnDmg)/100)*ticks(e,live&&dur||3)-(e.dotTurns||0)*(e.dotDmg||0))/ref;
    case"poison":{const n=e.poisonStacks||0,add=st||1,q=Math.max(e.dotDmg||0,d*.18*(1+cs.dotDmg/100));return p*(q*Math.min(5,n+add)-(e.dotDmg||0)*n+(n>=5?q*.2:0))*ticks(e,4)/ref}
    case"spd_down":return(e.spdDown||0)>1?0:p*k*.35;case"atk_down":return(e.atkDown||0)>1?0:p*k*.22;case"cr_delay":return p*k*.3;case"provoke":return p*k*.2;
    case"def_break":return(e.defBreakTurns||0)>1?0:p*.45*Math.min(1,e.hp/ref/2);case"def_down":return(e.defDown||0)>0?0:p*.2;case"heal_block":return(e.healBlock||0)>1?0:p*(e.hero?.35:.05)}return 0};
  // Spectral Infusion before Phantom Rupture: how many turns the stronger bomb is worth (only), or what is lost by letting the Clone go off before it
  const infuse=(t,b,B,only)=>{const m2=moves[1],g=CLONE_INFUSE*atk*hk*1.3*(m2.cloneHpMult||1),add=B*g*.5/hk;const boom=aliveIdx.reduce((a,x)=>a+Math.min(add,Math.max(0,left(x)-b)),0)/ref;return only?boom:Math.max(0,boom+Math.min(hit(1,t),left(t))/ref-1)};
  return(i,t)=>{
    const m=moves[i],type=m.type||"";let v=-(m.cd||0)*.01;
    const tg=m.aoe||type==="detonate"?aliveIdx:m.semiAoe?[t,...aliveIdx.filter(x=>x!==t)].slice(0,m.semiAoe):[t];let dealt=0,kills=0,stunN=1;
    // damage; finishing an enemy also takes its attacks away
    const strike=(x,d)=>{const L=left(x),got=Math.min(d,L);dealt+=got;if(d>=L)kills++;v+=(live&&d>=L?Math.max(1,got/ref):got/ref)+(d>=L?u*inc[x]/I*Math.min(3,1+need*.3)+.15:u*inc[x]/I*.4*got/L)};
    if(type==="phantom_s3"){const c=s.clone,md=phantomMods(s.martial,m),B=cloneBombMult(s.martial,m)*(live?(md.overloadBombBonus&&c&&c.maxHp>=(c.base||c.maxHp)*1.5?1+md.overloadBombBonus/100:1)*(m.chainSplashBonus&&aliveIdx.length>=3?1+m.chainSplashBonus/100:1):1);
      if(!(c?.hp>0)){if(s._lastPhantomSkill==="s3")return -9;const ch=.6*maxHp+1.2*atk*hk,taken=Math.min(ch,I*4);return save(taken)+(live?aliveIdx.reduce((a,x)=>{const b=B*Math.max(ch*.5,taken)/hk,L=left(x);return a+(b>=L?Math.max(1,L/ref)+.15:b/ref)},0)*.5:Math.min(need,B*taken/hk*aliveIdx.length/ref)*.5)}
      const b=B*Math.max(c.maxHp*.5,c.maxHp-c.hp)/hk;aliveIdx.forEach(x=>strike(x,b*(1+(md.bonusCloneBombPct||0)*(E[x].afterimageStacks||0)/100)));
      const more=c.turnsLeft>1?B*Math.min(c.hp,I)/hk*.8:0;const m2=moves[1];if(live&&c.turnsLeft>1&&m2?.type==="phantom_s2"&&!(m2.currentCd>0)&&skillPlanOf(s.martial,moves.length).freq[1]!=="never")v-=AUTO.infuse*infuse(t,b,B);return v-save(Math.min(c.hp,I*c.turnsLeft))*.6-aliveIdx.reduce((a,x)=>a+Math.min(more,Math.max(0,left(x)-b)),0)/ref*.9}
    tg.forEach(x=>{const e=E[x];let d=hit(i,x);
      if(type==="detonate")d=atk*m.power*(1+((e.dotTurns||0)+(e.poisonStacks||0)+(e.spdDown>0?1:0)+(e.stunned?1:0)+(e.defBreakTurns>0?1:0))*(m.debuffMult||.35));
      if(m.detonates)d+=(e.dotDmg||5)*((e.dotTurns||0)+(e.poisonStacks||0));
      if(d>0)strike(x,d);
      if(type==="detonate"){v-=((e.dotDmg||0)*((e.dotTurns||0)+(e.poisonStacks||0)*(live&&m.keepPoison?1.5:3))*.5)/ref*(e.hp>d?1:0);return}
      if(type.includes("burn"))v+=fx("burn",1,x,d,1,m.burnDur);if(type.includes("poison"))v+=fx("poison",1,x,d,type==="stack_poison"?STACK_POISON:1);if(live&&m.spreadPoison){const o=aliveIdx.find(y=>y!==x);if(o!=null)v+=fx("poison",1,o,Math.min(d,E[o].hp*.99),1)}
      if(m.eff&&!(type.includes("burn")&&m.eff==="burn")&&!(type.includes("poison")&&m.eff==="poison"))v+=fx(m.eff,chance((m.effChance||m.effChance2||0)+(m.bonusEff||0),e)*((m.effChance||m.effChance2)?1:0),x,d);
      if(m.eff==="stun"&&!e.stunned&&!e.held?.stun&&e.hp>d)stunN*=1-chance((m.effChance||0)+(m.bonusEff||0),e);if(live&&m.fracturedEchoBonus&&(e.afterimageStacks||0)>=2)strike(x,Math.min(atk*m.fracturedEchoBonus/100,Math.max(0,left(x)-d)));if(m.eff2)v+=fx(m.eff2,chance(m.eff2Chance||0,e),x,d);if(m.eff3)v+=riderDot(m.eff3)?fx(m.eff3,clamp(m.eff3Chance||0,0,100)/100,x,d*.5):fx(m.eff3,chance(m.eff3Chance||0,e),x,d);if(m.multiDebuff)["spd_down","atk_down","def_break"].forEach(id=>v+=fx(id,chance(35,e)/3,x,d));
      if(m.crDelay)v+=fx("cr_delay",chance(60,e)*m.crDelay/25,x,d);if(m.defShred)v+=fx("def_down",m.defShred/15,x,d);if(m.atkDebuff)v+=fx("atk_down",m.atkDebuff/12,x,d);if(m.provoke)v+=fx("provoke",m.provoke/100,x,d);if(cs.armorShred>0||m.taunt)v+=.02;
      if(m.effChance===30&&type==="phantom_s1"&&(e.afterimageStacks||0)<3)v+=.04});
    // what it gives back
    if(live&&m.crPush)v+=m.crPush/100*Math.min(1,Math.max(0,need-dealt/ref));
    if(live&&m.stunShieldPct)v+=(1-stunN)*save(Math.min(def0*hk*m.stunShieldPct/100,maxHp-(s.shield||0),I*3));
    if(live&&m.healOnKill)v+=heal(maxHp*.2*kills);
    if(live&&m.cleanse)v+=((pfx.healBlock||0)>0?.15:0)+((pfx.atkDown||0)>0?.15:0)+((pfx.spdDown||0)>0?.2:0)+save((pfx.burnTurns||0)*(pfx.burnDmg||0)+(pfx.poisonDur||0)*(pfx.poisonStacks||0)*(pfx.poisonDmg||0));
    const ls=cs.lifesteal+(m.lifestealBonus||0)+(type.includes("drain")?(m.drainPct||(m.aoe?12:18)):m.drainPct||0);if(ls)v+=heal(Math.min(dealt,maxHp*LS_CAP*(m.aoe?2:1))*ls/100,type.includes("drain")?1:0);
    if(m.proactiveHeal)v+=heal(maxHp*m.proactiveHeal/100);if(m.selfHeal||m.healPct)v+=heal(maxHp*((m.selfHeal||0)+(m.healPct||0))/100);if(m.proactiveShield)v+=save(Math.min(maxHp*m.proactiveShield/100,I*2));
    const rg=m.regen||(type==="buff_def"?m.hpRegen:0);if(rg&&!(pfx.regenTurns>1))v+=heal(maxHp*rg/100*3,2);
    if(type==="dodge_pierce"){
      if(s.mode==="season")v+=seasonDodge(s,m,E[t],raw(E[t]),def,pool);
      else if(!s.dodge)v+=save(I/Math.max(1,aliveIdx.length))*(m.doubleDodge?1.7:1)}
    if(type==="sacrifice"){const c=maxHp*(.2-(m.hpCostReduce||0)/100);v-=(live?c/I*Math.min(u,U):save(c))+(s.hp-c<I*1.2?1.5:0)}
    if(type.startsWith("buff")||type==="def_shield"){const amt=def0*(type==="buff_def"?1.3:type==="def_shield"?1.5:1.2)*(m.buffMult||1),n=Math.min(m.buffDur||(type==="def_shield"?2:3),need),on=(s.defBuff||0)>1;
      if(!on)v+=save((I0-I0*(1000+def0)/(1000+def0+amt))*(1000/(1000+def0))*Math.min(n,3));
      const sh=type==="def_shield"?def0*hk*(m.defShieldPct||80)/100:type==="buff_reflect_shield"?maxHp*.2:0;if(sh)v+=save(Math.min(sh,maxHp-(s.shield||0),I*3));
      if((type.startsWith("buff_reflect")||m.reflectPct)&&!s.reflectActive)v+=(m.reflectPct||28)/100*(save(I)+I/ref)*.6}
    if(type==="phantom_s2"&&s.clone){const g=CLONE_INFUSE*atk*hk*1.3*(m.cloneHpMult||1)+(s.clone.maxHp-s.clone.hp)*(m.cloneMissingHpBonus||0)/100;v+=save(Math.min(g,I*s.clone.turnsLeft))*.9+.1;if(live&&s.clone.turnsLeft>1&&moves[2]?.type==="phantom_s3"){const B=cloneBombMult(s.martial,moves[2]);v+=infuse(t,B*Math.max(s.clone.maxHp*.5,s.clone.maxHp-s.clone.hp)/hk,B,1)}}
    return v}
}
// v1.1.7i: what the dodges of Void Clone are worth against the season boss. Its next hits are known, because its skills always come in the same order: each new dodge takes one of them away,
// worth a little by itself and up to a whole turn when that hit would end the battle; a later hit counts for less. Before, the skill was worth nothing while one of two dodges was left
function seasonDodge(s,m,b,now,def,pool){
  const have=typeof s.dodge==="number"?s.dodge:s.dodge?1:0,full=m.doubleDodge?2:1,base=now/Math.max(.3,SEASON_SKILLS[seasonSkill(b)].mult);let v=0,n=0,far=1,grow=1;
  for(let k=0;k<SEASON_ORDER.length&&n<full;k++,grow*=SEASON.grow){const sk=SEASON_SKILLS[SEASON_ORDER[((b.turnN||0)+k)%SEASON_ORDER.length]];if(sk.open)continue;
    if(++n>have)v+=(AUTO_U[2]+Math.min(1,afterDef(base*sk.mult*grow,sk.pierce?0:def)/Math.max(1,pool)))*far;far*=.7}
  return v}
// what each skill slot may do in Auto (shown in Skill Settings)
const SKILL_FREQ=[{k:"ai",l:"AI decides"},{k:"always",l:"Always"},{k:"multi",l:"2+ enemies"},{k:"boss",l:"Boss or elite present"},{k:"lowhp",l:"My HP below 50%"},{k:"never",l:"Never"}];
function skillPlanOf(art,n){
  const p=art?.plan;const order=[...Array(n).keys()];const freq=order.map(()=>"ai");
  if(!p)return{order,freq};
  const o=(p.order||[]).filter(i=>i<n);order.forEach(i=>{if(!o.includes(i))o.push(i)});
  return{order:o,freq:order.map(i=>{const f=(p.freq||[])[i];return SKILL_FREQ.some(x=>x.k===f)&&!(i===0&&f==="never")?f:"ai"})};
}
