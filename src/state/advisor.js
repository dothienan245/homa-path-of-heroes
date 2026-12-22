// v6.6.5: 7 presets covering all meta builds
const STAT_PRESETS=[
  // v6.6.7: SPD valued by tier breakpoints (T2:100, T3:130, T4:160)
  {id:"speed_pierce",name:"Speed Pierce",icon:"⚡",color:"#ffaa33",desc:"Out-speed enemies for extra turns. SPD>CRT>CDM",priorities:{spd:5,critR:5,critD:4,atkPct:3,hpPct:1,defPct:0,eff:0,effRes:0}},
  {id:"crit_burst",name:"Crit Burst",icon:"⚔",color:"#ff8844",desc:"Max crit with moderate SPD. CRT>CDM>ATK",priorities:{critR:5,critD:5,atkPct:4,spd:2,hpPct:1,defPct:0,eff:0,effRes:0}},
  {id:"sustain_dps",name:"Sustain DPS",icon:"❤‍🔥",color:"#cc4444",desc:"Blood×Heaven. HP>ATK>DEF. Moderate SPD is enough.",priorities:{hpPct:5,atkPct:4,defPct:3,effRes:2,spd:2,critR:1,critD:1,eff:0}},
  {id:"tank",name:"Fortress",icon:"🛡",color:"#55aaff",desc:"Iron×Mountain. DEF>HP>RES. Low SPD is fine.",priorities:{defPct:5,hpPct:5,effRes:4,spd:1,atkPct:1,critR:0,critD:0,eff:0}},
  {id:"dot_cc",name:"DoT/Control",icon:"☠",color:"#88ff44",desc:"Poison/Chaos. EFF>SPD>ATK (more turns = more debuffs).",priorities:{eff:5,spd:4,atkPct:3,effRes:2,hpPct:2,critR:1,defPct:0,critD:0}},
  {id:"counter",name:"Counter Tank",icon:"↩",color:"#dd8833",desc:"Warlord+Earth. DEF>HP>ATK. Low SPD fine.",priorities:{defPct:5,hpPct:4,atkPct:3,effRes:3,spd:1,critR:1,critD:0,eff:0}},
  {id:"balanced",name:"Balanced",icon:"☯",color:"#cc88ff",desc:"All-rounder. Aim for SPD above the enemies'.",priorities:{atkPct:3,hpPct:3,spd:3,critR:3,critD:2,defPct:2,eff:1,effRes:1}},
];


// ===== v1.0.9: Gear Advisor =====
// A loadout is scored on the character's final stats (sets, realm and buffs included), not on raw item numbers:
// every stat gain is counted in "max substat rolls" (e.g. +5 SPD = 1 roll, +9% of base ATK = 1 roll), times the priority 0–5.
// Minimums (SPD / crit rate) come first: a loadout under a minimum loses to any loadout that meets it.
const ADV_KEYS=["atk","hp","def","spd","critR","critD","eff","effRes"];
const ADV_FROM_PRIO={atkPct:"atk",hpPct:"hp",defPct:"def",spd:"spd",critR:"critR",critD:"critD",eff:"eff",effRes:"effRes"};
const ADV_LABEL={atk:"ATK",hp:"HP",def:"DEF",spd:"SPD",critR:"CRT",critD:"CDM",eff:"EFF",effRes:"RES"};
const ADV_PCT={critR:1,critD:1,eff:1,effRes:1};
function advCtx(run){return{stage:run.stage||1,cl:run.cl||1,buffs:run.buffs||[],mastery:run.mastery||getMasteryBonuses(run.elemId,run.masteryLv||0),martial:run.martial}}
function advStats(eq,c){return{hp:calcMaxHp(eq,c.stage,c.cl,c.buffs,c.mastery),atk:calcAtk(eq,c.stage,c.cl,c.buffs,c.mastery),def:calcDef(eq,c.cl,c.buffs,c.mastery),
  spd:playerSpdOf(eq,c.buffs,c.mastery,c.martial),critR:Math.min(100,calcCritR(eq,c.buffs,c.mastery)),critD:calcCritD(eq,c.buffs,c.mastery),
  eff:calcEff(eq,c.buffs,c.mastery),effRes:calcEffRes(eq,c.buffs,c.mastery)}}
function advUnits(c){const nk=advStats(Array(6).fill(null),c);const L=BASE_SUB.legend;
  return{naked:nk,unit:{atk:Math.max(1,nk.atk*L.atkPct[1]/100),hp:Math.max(1,nk.hp*L.hpPct[1]/100),def:Math.max(1,nk.def*L.defPct[1]/100),
    spd:L.spd[1],critR:L.critR[1],critD:L.critD[1],eff:L.eff[1],effRes:L.effRes[1]}}}
function advWeights(prio){const w={};ADV_KEYS.forEach(k=>w[k]=0);Object.entries(prio||{}).forEach(([pk,v])=>{const k=ADV_FROM_PRIO[pk];if(k)w[k]=+v||0});return w}
function advScore(st,u,w,mins){let sc=0;ADV_KEYS.forEach(k=>{sc+=(w[k]||0)*(st[k]-u.naked[k])/u.unit[k]});
  let miss=0;Object.entries(mins||{}).forEach(([k,v])=>{if(v&&st[k]<v)miss+=(v-st[k])/u.unit[k]});return sc-miss*1000}
// set effects the 8 stats cannot show (lifesteal, dodge, extra turns…) count 1 point per active tier; a preferred set counts 2 more per tier
const ADV_STATKEYS=new Set(["atkPct","hpPct","defFlat","defPct","spd","critR","critD","eff","effRes","desc"]);
function advSetBonus(eq,pref){const{counts}=getSetBonuses(eq);let b=0;
  Object.entries(counts||{}).forEach(([sid,n])=>{const st=SET_MAP[sid];if(!st)return;
    [[2,st.b2],[3,st.b3],[4,st.b4],[6,st.b6]].forEach(([need,bo])=>{if(!bo||n<need)return;
      if(Object.keys(bo).some(k=>!ADV_STATKEYS.has(k)))b+=1;if(pref&&pref.includes(sid))b+=2})});return b}
// default priorities follow the equipped art
function advDefaultPreset(martial){const sid=martial?.schoolId,ss=martial?.scaleStat;
  if(["poison","chaos","dream"].includes(sid))return"dot_cc";if(ss==="spd")return"speed_pierce";if(ss==="def")return"tank";if(ss==="hp")return"sustain_dps";return"crit_burst"}
// v1.0.9b: the advisor's priorities belong to one character too (cid); others start from their art's default build
function advSaved(cid){try{const v=JSON.parse(localStorage.getItem("homa_advisor")||"null");return v&&v.cid&&v.cid===cid?v:null}catch(e){return null}}
function advSave(v,cid){try{localStorage.setItem("homa_advisor",JSON.stringify({...v,cid}))}catch(e){}}
function advSettings(run){const sv=advSaved(run.charId);if(sv&&sv.prio)return sv;const p=STAT_PRESETS.find(x=>x.id===advDefaultPreset(run.martial))||STAT_PRESETS[0];
  return{preset:p.id,prio:{...p.priorities},sets:[],mins:{},main:{}}}
// v1.1.3c: a main stat can be fixed for the slots that roll one (boots, necklace, ring)
const ADV_MAIN_SLOTS=Object.keys(SLOT_MAIN).filter(k=>SLOT_MAIN[k].length>1);
// best loadout from what is worn + the unlocked gear in the bag
function advPlan(run,cfg){const c=advCtx(run);const u=advUnits(c);const w=advWeights(cfg.prio);const mins=cfg.mins||{};const pref=cfg.sets||[];
  const cur=[...(run.equips||Array(6).fill(null))];const bag=(run.inventory||[]).filter(it=>it.type==="equip");
  const skipped=bag.filter(it=>it.locked).length;
  // a fixed main stat outweighs everything else, as long as an unlocked piece (or the worn one) has it; otherwise the slot is free and noMain says so
  const want=EQUIP_SLOTS.map((sl,i)=>{const m=(cfg.main||{})[sl.id];if(!m||(cur[i]&&cur[i].locked))return null;return{m,has:(cur[i]&&cur[i].mainStat===m)||bag.some(it=>!it.locked&&it.slot===sl.id&&it.mainStat===m)}});
  const noMain=EQUIP_SLOTS.filter((sl,i)=>want[i]&&!want[i].has).map(sl=>({slot:sl,m:cfg.main[sl.id]}));
  const evalEq=eq=>advScore(advStats(eq,c),u,w,mins)+advSetBonus(eq,pref)-want.reduce((a,x,i)=>a+(x&&x.has&&(!eq[i]||eq[i].mainStat!==x.m)?1e6:0),0);
  const cand=EQUIP_SLOTS.map((sl,i)=>{const worn=cur[i];if(worn&&worn.locked)return[worn];
    const pool=bag.filter(it=>!it.locked&&it.slot===sl.id);const list=[worn,...pool].filter((x,j,a)=>x!==undefined&&(x!==null||j===0));
    const sc=list.map(it=>{const t=[...cur];t[i]=it;return{it,sc:evalEq(t)}}).sort((a,b)=>b.sc-a.sc);
    const keep=sc.slice(0,4).map(x=>x.it);pref.forEach(id=>{const b=sc.find(x=>x.it&&x.it.setId===id);if(b&&!keep.includes(b.it))keep.push(b.it)});
    if(!keep.includes(worn))keep.push(worn);return keep});
  let best=cur,bestSc=evalEq(cur);const total=cand.reduce((a,l)=>a*l.length,1);
  if(total<=6000){const pick=Array(6);const rec=i=>{if(i===6){const sc=evalEq(pick);if(sc>bestSc+1e-9){bestSc=sc;best=[...pick]}return}
      for(const it of cand[i]){pick[i]=it;rec(i+1)}};rec(0)}
  // then a few passes slot by slot over every candidate (handles bags too large to try every mix)
  for(let pass=0;pass<3;pass++){let moved=false;
    EQUIP_SLOTS.forEach((sl,i)=>{if(cur[i]&&cur[i].locked)return;const pool=[cur[i],...bag.filter(it=>!it.locked&&it.slot===sl.id)];
      pool.forEach(it=>{if(best.some((x,j)=>j!==i&&x&&it&&x.id===it.id))return;const t=[...best];t[i]=it||null;const sc=evalEq(t);if(sc>bestSc+1e-9){bestSc=sc;best=t;moved=true}})});
    if(!moved)break}
  const before=advStats(cur,c),after=advStats(best,c);
  const tiers=eq=>{const{counts}=getSetBonuses(eq);const o=[];Object.entries(counts||{}).forEach(([sid,n])=>{const st=SET_MAP[sid];if(!st)return;
    const t=[6,4,3,2].find(k=>n>=k&&st["b"+k]);if(t)o.push(`${st.name} ${t}`)});return o};
  const sb=tiers(cur),sa=tiers(best);
  const changes=EQUIP_SLOTS.map((sl,i)=>{const a=cur[i],b=best[i];if((a&&a.id)===(b&&b.id))return null;
    const t=[...cur];t[i]=b;const st=advStats(t,c);
    const gains=ADV_KEYS.map(k=>({k,d:st[k]-before[k],v:(w[k]||0)*(st[k]-before[k])/u.unit[k]})).filter(x=>x.d!==0).sort((x,y)=>y.v-x.v).slice(0,2)
      .map(x=>`${x.d>0?"+":""}${Math.round(x.d)}${ADV_PCT[x.k]?"%":""} ${ADV_LABEL[x.k]}`);
    return{slot:sl,from:a,to:b,why:gains}}).filter(Boolean);
  const unmet=Object.entries(mins).filter(([k,v])=>v&&after[k]<v).map(([k,v])=>`${ADV_LABEL[k]} ${Math.round(after[k])} < ${v}`);
  return{equips:best,before,after,changes,setsGained:sa.filter(n=>!sb.includes(n)),setsLost:sb.filter(n=>!sa.includes(n)),
    cpBefore:powerOf({...run,equips:cur}),cpAfter:powerOf({...run,equips:best}),skipped,unmet,noMain,score:bestSc}}
// single swap: is this bag item better than what it would replace, for the current advisor settings? (bag ▲ marks)
function advBetter(run,item,cfg,cache){if(!item||item.type!=="equip")return false;const si=EQUIP_SLOTS.findIndex(sl=>sl.id===item.slot);if(si<0)return false;
  const want=(cfg.main||{})[item.slot];if(want&&item.mainStat!==want)return false;
  if(!cache.c){cache.c=advCtx(run);cache.u=advUnits(cache.c);cache.w=advWeights(cfg.prio);cache.base=advScore(advStats(run.equips,cache.c),cache.u,cache.w,cfg.mins)+advSetBonus(run.equips,cfg.sets)}
  const t=[...run.equips];if(t[si]&&t[si].locked)return false;t[si]=item;return advScore(advStats(t,cache.c),cache.u,cache.w,cfg.mins)+advSetBonus(t,cfg.sets)>cache.base+0.05}

