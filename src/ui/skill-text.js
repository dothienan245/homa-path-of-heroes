// v1.1.2: skill and branch texts are written from the numbers the engine uses, in English and Vietnamese together.
// Rules (approved): the first sentence is the main effect with its numbers; effects use the exact names of the effect
// table; no abbreviations except ATK/DEF/HP/SPD/CRT/CDM/EFF/RES; at most two sentences. The English text is the key the
// translator looks up, so each generated pair is registered in I18N_VI.
const _fxN=id=>{const n=EFFECTS[id]?.name||id;return{en:n,vi:I18N_VI[n]||n}};
const _fmtN=v=>{const r=Math.round(v*100)/100;return String(r)};
const _scaleL={atk:{en:"ATK",vi:"ATK"},atk_elem:{en:"ATK with element bonus",vi:"ATK kèm thưởng nguyên tố"},spd:{en:"ATK and SPD",vi:"ATK và SPD"},def:{en:"DEF and ATK",vi:"DEF và ATK"},hp:{en:"max HP and ATK",vi:"HP tối đa và ATK"}};
const _tgt=m=>m.aoe?{en:"all enemies",vi:"mọi kẻ địch"}:m.semiAoe?{en:`up to ${m.semiAoe} enemies`,vi:`tối đa ${m.semiAoe} kẻ địch`}:{en:"one enemy",vi:"một kẻ địch"};
const _pw=(m,ss)=>{const p=_fmtN(m.power||0);const sc=_scaleL[ss];return sc?{en:`power ×${p} of ${sc.en}`,vi:`sức mạnh ×${p} theo ${sc.vi}`}:{en:`power ×${p} of the art's main stat`,vi:`sức mạnh ×${p} theo chỉ số chính của công pháp`}};
const _isPierce=m=>{const t=m.type||"";return t.includes("pierce")||t==="true_drain"};
// one clause per field; m = the move after branches. Returns [{en,vi}]
function _skillClauses(m,opt){
  const o=[],t=m.type||"",F=_fxN,c=(en,vi)=>o.push({en,vi});const skip=opt?.skip||{};
  const be=m.bonusEff||0;
  const chanceOf=(id,ch)=>c(`${ch}% chance of ${F(id).en}`,`${ch}% tỉ lệ ${F(id).vi}`);
  if(t.includes("burn")&&!skip.eff)c(`${F("burn").en} for ${m.burnDur||3} turns on every hit`,`${F("burn").vi} ${m.burnDur||3} lượt mỗi đòn`);
  if(t.includes("poison")&&!skip.eff)c(`${F("poison").en} on every hit${t==="stack_poison"?` (${STACK_POISON} stacks at once)`:""}${m.stackable?`, up to ${m.maxStacks||5} stacks`:""}, ${m.poisonDur||3} turns per stack`,`${F("poison").vi} mỗi đòn${t==="stack_poison"?` (${STACK_POISON} tầng một lúc)`:""}${m.stackable?`, tối đa ${m.maxStacks||5} tầng`:""}, ${m.poisonDur||3} lượt mỗi tầng`);
  if(m.eff&&m.effChance&&!skip.eff&&!(t.includes("burn")&&m.eff==="burn")&&!(t.includes("poison")&&m.eff==="poison")&&t!=="phantom_s1"&&!(t==="buff_def"&&m.eff==="def_up")&&!(t==="def_shield"&&m.eff==="def_up"))chanceOf(m.eff,m.effChance+be);
  else if(be&&!skip.eff&&m.eff&&t!=="phantom_s1")chanceOf(m.eff,(m.effChance||0)+be);
  if(m.effChance2&&m.eff&&!m.effChance&&!skip.eff)chanceOf(m.eff,m.effChance2+be);
  if(m.eff2&&m.eff2Chance)chanceOf(m.eff2,m.eff2Chance);if(m.eff3&&m.eff3Chance){if(riderDot(m.eff3))c(`${m.eff3Chance}% chance of ${F(m.eff3).en} at half damage (EFF does not raise it)`,`${m.eff3Chance}% tỉ lệ ${F(m.eff3).vi} với nửa sát thương (EFF không tăng tỉ lệ)`);else chanceOf(m.eff3,m.eff3Chance)}
  if(m.multiDebuff)c(`35% chance of one of ${F("spd_down").en}, ${F("atk_down").en} or ${F("def_break").en}`,`35% tỉ lệ gây một trong ${F("spd_down").vi}, ${F("atk_down").vi} hoặc ${F("def_break").vi}`);
  if(m.stunShieldPct)c(`if ${F("stun").en} lands, ${F("shield").en} worth ${m.stunShieldPct}% DEF`,`nếu ${F("stun").vi} trúng, nhận ${F("shield").vi} bằng ${m.stunShieldPct}% DEF`);
  if(m.proactiveHeal)c(`${F("heal").en} ${m.proactiveHeal}% max HP before the hit`,`${F("heal").vi} ${m.proactiveHeal}% HP tối đa trước đòn`);
  if(m.proactiveShield)c(`${F("shield").en} ${m.proactiveShield}% max HP before the hit`,`${F("shield").vi} ${m.proactiveShield}% HP tối đa trước đòn`);
  if(t.includes("drain")){const p=m.drainPct||(m.aoe?12:18);c(`${F("lifesteal").en} ${p}% of the damage${m.aoe?" dealt in total":""}`,`${F("lifesteal").vi} ${p}% sát thương${m.aoe?" tổng":""}`)}
  else if(m.drainPct)c(`${F("lifesteal").en} ${m.drainPct}% of the damage`,`${F("lifesteal").vi} ${m.drainPct}% sát thương`);
  if(m.lifestealBonus)c(`${F("lifesteal").en} +${m.lifestealBonus}% on this skill`,`${F("lifesteal").vi} +${m.lifestealBonus}% ở chiêu này`);
  if(m.defIgnore)c(`${F("pierce").en} ${m.defIgnore}% of DEF`,`${F("pierce").vi} ${m.defIgnore}% DEF`);
  if(t==="dodge_pierce")c(`${F("dodge_eff").en} on the next attack${m.doubleDodge?", twice":""}`,`${F("dodge_eff").vi} đòn kế tiếp${m.doubleDodge?", hai lần":""}`);
  else if(m.doubleDodge)c(`${F("dodge_eff").en} works twice`,`${F("dodge_eff").vi} có tác dụng hai lần`);
  if(m.crDelay)c(`${F("cr_delay").en} ${m.crDelay} (60% chance)`,`${F("cr_delay").vi} ${m.crDelay} (tỉ lệ 60%)`);
  if(m.crPush)c(`${F("cr_push").en} ${m.crPush} for you`,`${F("cr_push").vi} ${m.crPush} cho bạn`);
  if(m.defShred)c(`${F("def_down").en} ${m.defShred}% for 2 turns`,`${F("def_down").vi} ${m.defShred}% trong 2 lượt`);
  if(m.atkDebuff)c(`${F("atk_down").en} ${m.atkDebuff}% for 2 turns`,`${F("atk_down").vi} ${m.atkDebuff}% trong 2 lượt`);
  if(m.provoke)c(`${m.provoke}% chance of ${F("provoke").en}`,`${m.provoke}% tỉ lệ ${F("provoke").vi}`);
  if(m.taunt)c(`${F("provoke").en} on every enemy`,`${F("provoke").vi} mọi kẻ địch`);
  if(m.detonates)c(`${F("detonate").en} on each hit: the target's ${F("burn").en} deals its remaining damage at once, and its ${F("poison").en} deals one turn of damage at once`,`${F("detonate").vi} mỗi đòn: ${F("burn").vi} trên mục tiêu gây ngay toàn bộ sát thương còn lại, ${F("poison").vi} gây ngay sát thương của một lượt`);
  if(m.keepPoison)c(`enemies keep half of their ${F("poison").en} stacks`,`kẻ địch giữ lại một nửa số tầng ${F("poison").vi}`);
  if(m.debuffMult&&m.type!=="detonate")c(`+${Math.round(m.debuffMult*100)}% damage per debuff consumed instead of +35%`,`+${Math.round(m.debuffMult*100)}% sát thương mỗi hiệu ứng bất lợi bị tiêu hao thay cho +35%`);
  if(m.spreadPoison)c(`spreads ${F("poison").en} to one more enemy`,`lan ${F("poison").vi} sang thêm một kẻ địch`);
  if(m.execute)c(`${F("execute").en}: +${m.execute}% damage to targets under 30% HP`,`${F("execute").vi}: +${m.execute}% sát thương lên mục tiêu dưới 30% HP`);
  if(m.bonusCrit)c(`+${m.bonusCrit}% CRT on this skill`,`+${m.bonusCrit}% CRT ở chiêu này`);
  if(m.bonusCritD)c(`+${m.bonusCritD}% CDM on this skill`,`+${m.bonusCritD}% CDM ở chiêu này`);
  if(m.echoCritBonus)c(`+${m.echoCritBonus}% CRT against targets with 2 or more ${F("afterimage").en} stacks`,`+${m.echoCritBonus}% CRT lên mục tiêu có từ 2 tầng ${F("afterimage").vi}`);
  if(t==="buff_def"&&m.hpRegen)c(`${F("regen").en} ${m.hpRegen}% max HP per turn for 3 turns`,`${F("regen").vi} ${m.hpRegen}% HP tối đa mỗi lượt trong 3 lượt`);
  if(m.regen)c(`${F("regen").en} ${m.regen}% max HP per turn for 3 turns`,`${F("regen").vi} ${m.regen}% HP tối đa mỗi lượt trong 3 lượt`);
  if(m.selfHeal)c(`${F("heal").en} ${m.selfHeal}% max HP after the hit`,`${F("heal").vi} ${m.selfHeal}% HP tối đa sau đòn`);
  if(m.healPct)c(`${F("heal").en} ${m.healPct}% max HP after the hit`,`${F("heal").vi} ${m.healPct}% HP tối đa sau đòn`);
  if(m.healOnKill)c(`${F("heal").en} 20% max HP for each enemy it defeats`,`${F("heal").vi} 20% HP tối đa cho mỗi kẻ địch bị hạ`);
  if(m.cleanse)c(`${F("cleanse").en} your debuffs`,`${F("cleanse").vi} hiệu ứng bất lợi của bạn`);
  if(m.buffMult)c(`${F("def_up").en} ${Math.round(m.buffMult*100)}% as strong`,`${F("def_up").vi} mạnh bằng ${Math.round(m.buffMult*100)}%`);
  if(m.buffDur)c(`${F("def_up").en} lasts ${m.buffDur} turns`,`${F("def_up").vi} kéo dài ${m.buffDur} lượt`);
  if(m.reflectPct&&!(t.startsWith("buff_reflect")))c(`${F("reflect").en} ${m.reflectPct}% of the damage you take`,`${F("reflect").vi} ${m.reflectPct}% sát thương bạn nhận`);
  if(m.counterChance)c(`${F("counter_atk").en} chance +${m.counterChance}%`,`tỉ lệ ${F("counter_atk").vi} +${m.counterChance}%`);
  if(m.dmgReduce)c(`${F("dmg_reduce").en} +${m.dmgReduce}%`,`${F("dmg_reduce").vi} +${m.dmgReduce}%`);
  if(m.revive)c(`${F("revive").en} once per stage at 30% HP`,`${F("revive").vi} một lần mỗi ải với 30% HP`);
  if(m.spdBonus)c(`+${m.spdBonus} SPD while this art is worn`,`+${m.spdBonus} SPD khi dùng công pháp này`);
  if(m.defScale)c(`DEF counts ${Math.round(m.defScale*100)}% toward the damage`,`DEF được tính ${Math.round(m.defScale*100)}% vào sát thương`);
  if(m.hpScale)c(`adds ${m.hpScale}% of max HP to the damage`,`cộng ${m.hpScale}% HP tối đa vào sát thương`);
  if(m.dualAtkBonus)c(`${F("dual_atk").en} chance +${m.dualAtkBonus}%`,`tỉ lệ ${F("dual_atk").vi} +${m.dualAtkBonus}%`);
  if(m.hpCostReduce)c(`${F("hp_cost").en} −${m.hpCostReduce}%`,`${F("hp_cost").vi} −${m.hpCostReduce}%`);
  // Phantom Severance
  if(m.bonusAiDur)c(`${F("afterimage").en} lasts ${3+m.bonusAiDur} turns`,`${F("afterimage").vi} kéo dài ${3+m.bonusAiDur} lượt`);
  if(m.bonusCloneBombPct)c(`${F("clone_bomb").en} +${m.bonusCloneBombPct}% per ${F("afterimage").en} stack`,`${F("clone_bomb").vi} +${m.bonusCloneBombPct}% mỗi tầng ${F("afterimage").vi}`);
  if(m.afterimageDmgReduce)c(`each ${F("afterimage").en} stack gives the target −${m.afterimageDmgReduce}% damage, up to −15% (${F("dmg_reduce").en} for you)`,`mỗi tầng ${F("afterimage").vi} làm mục tiêu −${m.afterimageDmgReduce}% sát thương, tối đa −15% (${F("dmg_reduce").vi} cho bạn)`);
  if(m.fracturedEchoBonus)c(`at 3 ${F("afterimage").en} stacks, an extra hit of ${m.fracturedEchoBonus}% ATK`,`đủ 3 tầng ${F("afterimage").vi}, đánh thêm ${m.fracturedEchoBonus}% ATK`);
  if(m.echoSpreadChance)c(`${m.echoSpreadChance}% chance to spread ${F("afterimage").en} to another enemy`,`${m.echoSpreadChance}% tỉ lệ lan ${F("afterimage").vi} sang kẻ địch khác`);
  if(m.cloneHpMult)c(`${F("clone").en} gains ${Math.round((m.cloneHpMult-1)*100)}% more HP`,`${F("clone").vi} nhận thêm ${Math.round((m.cloneHpMult-1)*100)}% HP`);
  if(m.cloneShieldPct)c(`${F("clone").en} gets a ${F("shield").en} of ${m.cloneShieldPct}% of its max HP`,`${F("clone").vi} nhận ${F("shield").vi} bằng ${m.cloneShieldPct}% HP tối đa của nó`);
  if(m.cloneMissingHpBonus)c(`${F("clone").en} also gains ${m.cloneMissingHpBonus}% of the HP it has lost`,`${F("clone").vi} nhận thêm ${m.cloneMissingHpBonus}% lượng HP đã mất`);
  if(m.cloneHealPct)c(`${F("clone").en} heals ${m.cloneHealPct}% of the damage dealt`,`${F("clone").vi} hồi ${m.cloneHealPct}% sát thương gây ra`);
  if(m.overloadBombBonus)c(`${F("clone_bomb").en} +${m.overloadBombBonus}% when the ${F("clone").en} has 150% or more of its starting HP`,`${F("clone_bomb").vi} +${m.overloadBombBonus}% khi ${F("clone").vi} có từ 150% HP ban đầu`);
  if(m.bonusCloneDur)c(`${F("clone").en} lasts ${4+m.bonusCloneDur} turns`,`${F("clone").vi} tồn tại ${4+m.bonusCloneDur} lượt`);
  if(m.immortalHealPct)c(`${F("immortality").en} also restores ${m.immortalHealPct}% HP`,`${F("immortality").vi} hồi thêm ${m.immortalHealPct}% HP`);
  if(m.bombMult)c(`${F("clone_bomb").en} uses ×${_fmtN(m.bombMult)} of the lost HP`,`${F("clone_bomb").vi} dùng ×${_fmtN(m.bombMult)} lượng HP đã mất`);
  if(m.cloneDmgReduce)c(`${F("clone").en} gets ${F("dmg_reduce").en} ${m.cloneDmgReduce}%`,`${F("clone").vi} nhận ${F("dmg_reduce").vi} ${m.cloneDmgReduce}%`);
  if(m.chainSplashBonus)c(`${F("clone_bomb").en} +${m.chainSplashBonus}% against 3 or more enemies`,`${F("clone_bomb").vi} +${m.chainSplashBonus}% khi có từ 3 kẻ địch`);
  if(m.cloneAtkDown)c(`enemies that hit the ${F("clone").en} get ${F("atk_down").en}`,`kẻ địch đánh ${F("clone").vi} bị ${F("atk_down").vi}`);
  if(m.deathBombPct)c(`if the ${F("clone").en} dies it sets off a ${F("clone_bomb").en} at ${m.deathBombPct}%`,`nếu ${F("clone").vi} bị hạ sẽ tự kích ${F("clone_bomb").vi} ${m.deathBombPct}%`);
  if(m.detonateShieldPct)c(`after ${F("detonate").en}, ${F("shield").en} worth ${m.detonateShieldPct}% of the damage dealt${m.detonateShieldCap?`, up to ${m.detonateShieldCap}% max HP`:""}${m.detonateAtkUp?` and ${F("atk_up").en}`:""}`,`sau ${F("detonate").vi}, nhận ${F("shield").vi} bằng ${m.detonateShieldPct}% sát thương gây ra${m.detonateShieldCap?`, tối đa ${m.detonateShieldCap}% HP tối đa`:""}${m.detonateAtkUp?` và ${F("atk_up").vi}`:""}`);
  else if(m.detonateAtkUp)c(`${F("atk_up").en} after ${F("detonate").en}`,`${F("atk_up").vi} sau ${F("detonate").vi}`);
  return o;
}
function _main(m,ss){
  const t=m.type||"",F=_fxN,T=_tgt(m),P=_pw(m,ss);
  const pierce=_isPierce(m)?{en:`, ignoring DEF (${F("pierce").en})`,vi:`, bỏ qua DEF (${F("pierce").vi})`}:{en:"",vi:""};
  const all=m.aoe&&(m.power||0)>0,hit={en:`Hits ${T.en}${all?", each for 70% of":" with"} ${P.en}${pierce.en}`,vi:`Đánh ${T.vi}${all?", mỗi mục tiêu chịu 70%":" với"} ${P.vi}${pierce.vi}`};   // v1.1.5b: the 70% was never told
  if(t==="phantom_s1")return{en:`${hit.en}; ${m.effChance||30}% chance of ${F("afterimage").en}, ${(m.effChance||30)+15}% if the target already has a stack`,vi:`${hit.vi}; ${m.effChance||30}% tỉ lệ ${F("afterimage").vi}, ${(m.effChance||30)+15}% nếu mục tiêu đã có tầng`};
  if(t==="phantom_s2")return{en:`Needs your ${F("clone").en}: ${hit.en[0].toLowerCase()+hit.en.slice(1)} and adds max HP to the ${F("clone").en}`,vi:`Cần ${F("clone").vi}: ${hit.vi[0].toLowerCase()+hit.vi.slice(1)} và tăng HP tối đa cho ${F("clone").vi}`};
  if(t==="phantom_s3")return{en:`Without a ${F("clone").en}, summons one with 60% of your max HP plus 120% ATK for 4 turns (${F("provoke").en}, ${F("immortality").en}); with one, sets off a ${F("clone_bomb").en} on all enemies (cooldown 5)`,
    vi:`Chưa có ${F("clone").vi} thì triệu hồi một bản với 60% HP tối đa cộng 120% ATK trong 4 lượt (${F("provoke").vi}, ${F("immortality").vi}); đã có thì kích ${F("clone_bomb").vi} lên mọi kẻ địch (hồi chiêu 5)`};
  if(t==="sacrifice"){const cost=20-(m.hpCostReduce||0);return{en:`${F("hp_cost").en} ${cost}% max HP, then hits one enemy with ${P.en}`,vi:`${F("hp_cost").vi} ${cost}% HP tối đa, rồi đánh một kẻ địch với ${P.vi}`}}
  if(t==="detonate")return{en:`${F("detonate").en} on ${T.en} with ${P.en}: true damage that ignores DEF, +${Math.round((m.debuffMult||.35)*100)}% per debuff consumed`,vi:`${F("detonate").vi} lên ${T.vi} với ${P.vi}: sát thương chuẩn bỏ qua DEF, +${Math.round((m.debuffMult||.35)*100)}% mỗi hiệu ứng bất lợi bị tiêu hao`};
  if(t==="def_shield")return{en:`Gains a ${F("shield").en} worth ${m.defShieldPct||80}% DEF and ${F("def_up").en} for ${m.buffDur||2} turns`,vi:`Nhận ${F("shield").vi} bằng ${m.defShieldPct||80}% DEF và ${F("def_up").vi} trong ${m.buffDur||2} lượt`};
  const buff=t.startsWith("buff");
  if(buff){const dur=m.buffDur||3;const parts={en:`${F("def_up").en} for ${dur} turns`,vi:`${F("def_up").vi} trong ${dur} lượt`};
    if(t.startsWith("buff_reflect")){parts.en+=` and ${F("reflect").en} ${m.reflectPct||28}%`;parts.vi+=` và ${F("reflect").vi} ${m.reflectPct||28}%`}
    if(t==="buff_reflect_shield"){parts.en+=`, plus a ${F("shield").en} of 20% max HP`;parts.vi+=`, kèm ${F("shield").vi} 20% HP tối đa`}
    return (m.power||0)>0?{en:`${hit.en}, then gains ${parts.en}`,vi:`${hit.vi}, rồi nhận ${parts.vi}`}:{en:`Gains ${parts.en}`,vi:`Nhận ${parts.vi}`}}
  return hit;
}
const _cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
function _join(cl,lang){const a=cl.map(x=>x[lang]);return a.join("; ")}
// art: the martial art (or school) that owns the move — it decides the scaling stat
function skillText(m,art){
  if(!m)return"";const ss=art?.scaleStat;
  const key=(m.id||"")+"|"+ss+"|"+JSON.stringify(m,(k,v)=>k==="currentCd"||k==="desc"||k==="parentA"||k==="parentB"?undefined:v);
  const hit=_skillTextCache.get(key);if(hit)return hit;
  const mn=_main(m,ss);const cl=_skillClauses(m);
  const en=_cap(mn.en)+"."+(cl.length?" Also: "+_join(cl,"en")+".":"");
  const vi=_cap(mn.vi)+"."+(cl.length?" Kèm: "+_join(cl,"vi")+".":"");
  I18N_VI[en]=vi;_skillTextCache.set(key,en);return en;
}
const _skillTextCache=new Map();
// v1.1.4: the Vietnamese of a bonus line (gear sets, faction milestones) is written from the same numbers as the English one
const BONUS_VI={pierce:"% Xuyên giáp",lifesteal:"% Hút máu",dmgReduce:"% Giảm sát thương",hpRegen:"% Hồi phục",shieldPct:"% Khiên",hpShield:"% Khiên",counterChance:"% Phản kích",dodgeChance:"% Né tránh",dualAtk:"% Đánh đôi",extraTurn:"% Thêm lượt",
  burnDmg:"% sát thương Thiêu đốt",dotDmg:"% sát thương theo lượt",elemDot:"% sát thương theo lượt",healPow:"% hồi máu",elemHeal:"% hồi máu",elemDmg:"% sát thương",dmgPct:"% sát thương",elemCrit:"% CRT khi đánh phe bạn khắc",highHpAtk:"% ATK khi trên 80% HP",defAtk:"% DEF cộng vào ATK"};
const BONUS_VI_T={reflect:v=>`+${v}% Phản sát thương (cộng ${r1(REFLECT_DEF*v/100)} × DEF của bạn)`,defBreak:v=>`đòn đánh gây Phá DEF ${v} lượt`,fortify:()=>"miễn hiệu ứng bất lợi ở lượt đầu mỗi đợt",nullifyOnDodge:()=>"né được một đòn thì né luôn đòn kế tiếp",armorShred:v=>`mỗi đòn giảm ${v}% DEF của địch, cộng dồn 5 lần`,dotSlow:v=>`sát thương theo lượt làm chậm thêm ${v}%`};
function bonusTextVi(b){const o=BONUS_L.filter(([k])=>b[k]).map(([k,l])=>`${b[k]>0?"+":"−"}${Math.abs(b[k])}${BONUS_VI[k]||l}`);Object.entries(BONUS_VI_T).forEach(([k,f])=>{if(b[k])o.push(f(b[k]))});return o.join(", ")}
[...EQUIP_SETS.flatMap(s=>setSteps(s).map(x=>x[1])),...ELEMENTS.flatMap(e=>e.masteryBonus.map(m=>({...m.b,desc:m.desc})))].forEach(b=>{I18N_VI[b.desc]=bonusTextVi(b)});
// branch option o applied to base move m0 → what it changes, in the same words
function branchText(o,m0,abs){
  if(!o)return"";m0=m0||{};let m1;try{m1=o.f({...m0})}catch(e){return o.d||""}
  const key=(abs?"A":"")+(o.n||"")+"|"+JSON.stringify(m0,(k,v)=>k==="currentCd"||k==="desc"?undefined:v);const h=_skillTextCache.get("b:"+key);if(h)return h;
  const parts=[];const ch=k=>JSON.stringify(m1[k])!==JSON.stringify(m0[k]);
  const P=(a,b)=>({en:`power ×${_fmtN(a)} → ×${_fmtN(b)}`,vi:`sức mạnh ×${_fmtN(a)} → ×${_fmtN(b)}`});
  if(abs&&ch("aoe")&&m1.aoe)parts.push({en:"hits all enemies, each for 70%",vi:"đánh mọi kẻ địch, mỗi mục tiêu chịu 70%"});
  if(abs&&ch("power")&&m0.power>0)parts.push(P(m0.power,m1.power));
  else if(!abs&&ch("aoe")&&m1.aoe){const r=(m0.power>0)?Math.round(m1.power/m0.power*100):100;const q=r===100?"":`; ${r>100?"+":"−"}${Math.abs(r-100)}% `;parts.push({en:`hits all enemies, each for 70%${q&&q+"power"}`,vi:`đánh mọi kẻ địch, mỗi mục tiêu chịu 70%${q&&q+"sức mạnh"}`})}
  else if(!abs&&ch("power")&&m0.power>0){const r=Math.round((m1.power/m0.power-1)*100);parts.push({en:`${r>0?"+":""}${r}% power`,vi:`${r>0?"+":""}${r}% sức mạnh`})}
  if(ch("cd")){const d=(m0.cd||0)-(m1.cd||0);if(abs)parts.push({en:`cooldown ${m0.cd||0} → ${m1.cd||0} turns`,vi:`hồi chiêu ${m0.cd||0} → ${m1.cd||0} lượt`});else if(d>0)parts.push({en:`cooldown −${d}`,vi:`hồi chiêu −${d}`})}
  if(ch("eff")||ch("effChance")){if(abs&&m1.eff&&m1.eff===m0.eff&&(m0.effChance||0)>0)parts.push({en:`${_fxN(m1.eff).en} chance ${m0.effChance}% → ${m1.effChance}%`,vi:`tỉ lệ ${_fxN(m1.eff).vi} ${m0.effChance}% → ${m1.effChance}%`});
    else if(m1.eff&&m1.eff===m0.eff&&(m0.effChance||0)>0){const d=(m1.effChance||0)-(m0.effChance||0);parts.push({en:`+${d}% chance of ${_fxN(m1.eff).en}`,vi:`+${d}% tỉ lệ ${_fxN(m1.eff).vi}`})}
    else if(m1.eff){const was=m0.eff&&m0.eff!==m1.eff?_fxN(m0.eff):null;parts.push({en:`${m1.effChance}% chance of ${_fxN(m1.eff).en}${was?` instead of ${was.en}`:""}`,vi:`${m1.effChance}% tỉ lệ ${_fxN(m1.eff).vi}${was?` thay cho ${was.vi}`:""}`})}}
  if(ch("bonusEff"))parts.push({en:`+${(m1.bonusEff||0)-(m0.bonusEff||0)}% chance for this skill's effects`,vi:`+${(m1.bonusEff||0)-(m0.bonusEff||0)}% tỉ lệ hiệu ứng của chiêu`});
  // every other changed field: describe the new value alone
  const rest={};Object.keys(m1).forEach(k=>{if(!["aoe","power","cd","eff","effChance","bonusEff","desc"].includes(k)&&ch(k))rest[k]=m1[k]});if(rest.eff3Chance)rest.eff3=m1.eff3;
  if(Object.keys(rest).length){const cl=_skillClauses({...rest,type:""},{skip:{eff:true}});
    if(rest.defShieldPct)cl.unshift({en:`${_fxN("shield").en} worth ${rest.defShieldPct}% DEF`,vi:`${_fxN("shield").vi} bằng ${rest.defShieldPct}% DEF`});
    if(rest.hpRegen)cl.push({en:`${_fxN("regen").en} ${rest.hpRegen}% max HP per turn for 3 turns`,vi:`${_fxN("regen").vi} ${rest.hpRegen}% HP tối đa mỗi lượt trong 3 lượt`});
    if(rest.burnDur)cl.unshift({en:`${_fxN("burn").en} lasts ${rest.burnDur} turns`,vi:`${_fxN("burn").vi} kéo dài ${rest.burnDur} lượt`});
    if(rest.poisonDur)cl.unshift({en:`each ${_fxN("poison").en} stack lasts ${rest.poisonDur} turns`,vi:`mỗi tầng ${_fxN("poison").vi} kéo dài ${rest.poisonDur} lượt`});
    if(rest.effChance2&&m1.eff&&!m1.effChance)cl.unshift({en:`${rest.effChance2}% chance of ${_fxN(m1.eff).en}`,vi:`${rest.effChance2}% tỉ lệ ${_fxN(m1.eff).vi}`});
    parts.push(...cl)}
  if(!parts.length)return o.d||"";
  const en=_cap(parts.map(x=>x.en).join("; "))+".",vi=_cap(parts.map(x=>x.vi).join("; "))+".";
  I18N_VI[en]=vi;_skillTextCache.set("b:"+key,en);return en;
}
// v1.1.5b: what the second art adds to a fused skill, alone
function riderText(m){const r=riderOf(m);if(!r)return"";const c=_skillClauses({...rideOn({type:""},r)})[0];if(!c)return"";const en=_cap(c.en);I18N_VI[en]=_cap(c.vi);return en}
