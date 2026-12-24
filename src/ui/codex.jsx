// ===== v1.0.8 Encyclopedia: a list on the left and a page for every subject (layout B), global search, filters, cross-links =====
// Open a page from anywhere in the game (info pop-ups, right-click on things marked data-codex).
function openCodex(key){try{window.dispatchEvent(new CustomEvent("homa:codex",{detail:key}))}catch(e){}}
const CODEX_CATS=[
  {k:"basics",l:"Basics",i:"\uE052"},{k:"concepts",l:"Battle and modes",i:"⚔"},{k:"stats",l:"Stats & Caps",i:"\uE057"},
  {k:"arts",l:"Martial Arts",i:"\uE0A1"},{k:"skills",l:"Skills",i:"\uE027"},{k:"sets",l:"Gear Sets",i:"\uE028"},
  {k:"effects",l:"Effects",i:"✦"},{k:"enemies",l:"Enemies",i:"\uE064"},{k:"achieve",l:"Achievements",i:"🏆"}];
// Stats & Caps (v1.0.8: checked against combatStats / calcCritD / enemy turn code of this version)
const CODEX_STATS=[
  {k:"atk",n:"ATK",tag:"tag-atk",d:"Attack power. Most martial arts scale their skills from it.",soft:"",hard:"",src:"Gear (ATK+, ATK%), sets, blessings, faction milestones"},
  {k:"hp",n:"HP",tag:"tag-hp",d:"Health. When it reaches 0 the run ends. Heaven Canon and Blood Fang scale from it.",soft:"",hard:"",src:"Gear (HP+, HP%), rank, sets, blessings"},
  {k:"def",n:"DEF",tag:"tag-def",d:"Lowers every hit you take: 1000 DEF halves it, 2000 DEF leaves a third. Iron Body and Mountain Wall scale from it.",soft:"",hard:"",src:"Gear (DEF+, DEF%), sets, DEF Up"},
  {k:"spd",n:"SPD",tag:"tag-spd",d:"Fills your CR gauge: twice the SPD means twice the turns. Enemy SPD above 100 counts only 25%.",soft:"",hard:"",src:"Gear (SPD+), sets, Void Step and Star Gate passives"},
  {k:"crt",n:"CRT%",tag:"tag-crt",d:"Crit chance, 5% to start. Every point above 100% becomes 2% CDM.",soft:"",hard:"100%",src:"Gear (CRT%), sets, Fire milestones"},
  {k:"cdm",n:"CDM%",tag:"tag-crt",d:"Crit damage, 150% to start.",soft:"",hard:"",src:"Gear (CDM%), sets, overflow CRT"},
  {k:"eff",n:"EFF%",tag:"tag-eff",d:"Your debuffs land with skill chance + EFF.",soft:"",hard:"",src:"Gear (EFF%), sets"},
  {k:"res",n:"RES%",tag:"tag-def",d:"Enemy debuffs land with skill chance − RES, never below 15% (or the skill chance if that is lower).",soft:"",hard:"",src:"Gear (RES%), sets"},
  {k:"pierce",n:"Pierce%",tag:"tag-atk",d:"Ignores this share of the enemy's DEF. Skills marked Pierce ignore all of it.",soft:"",hard:"50%",src:"Sets, Fire milestones, branches"},
  {k:"lifesteal",n:"Lifesteal%",tag:"tag-hp",d:"Heals you for this share of the damage you deal. Damage above 35% of your max HP in one action does not count.",soft:"20%",hard:"25%",src:"Sets, blessings"},
  {k:"dmgred",n:"DMG Red%",tag:"tag-def",d:"Lowers every hit you take.",soft:"40%",hard:"50%",src:"Sets, Earth milestones, martial passives"},
  {k:"dodge",n:"Dodge%",tag:"tag-spd",d:"Chance to evade an attack completely.",soft:"30%",hard:"40%",src:"Sets, faction milestones"},
  {k:"counter",n:"Counter%",tag:"tag-atk",d:"Chance to strike back with S1 when hit. Counter damage = S1 × (1 − rate × 0.2).",soft:"",hard:"100%",src:"Sets, martial passives, Fire milestones"},
  {k:"regen",n:"Regen%",tag:"tag-hp",d:"Heals this share of max HP at the start of each of your turns.",soft:"",hard:"",src:"Sets, faction milestones"},
  {k:"dmgpct",n:"DMG%",tag:"tag-atk",d:"Raises all damage you deal.",soft:"",hard:"",src:"Sets, faction milestones"},
  {k:"healpow",n:"Heal power%",tag:"tag-hp",d:"Raises every heal you receive. Heal Block stops all of it.",soft:"",hard:"",src:"Sets, Water milestones"},
  {k:"shieldpct",n:"Shield%",tag:"tag-def",d:"You start a battle with a shield of this share of max HP.",soft:"",hard:"",src:"Sets, blessings, Earth milestones"},
];
const CODEX_CONCEPTS=[
  {k:"damage",n:"Damage you deal",i:"⚔",body:[
    ["Formula","DMG = scaling stat × skill power × rarity × faction × crit × (1 + DMG%) × (1 − enemy DEF reduction)"],
    ["Scaling stat","ATK arts: ATK. SPD arts: ATK × (0.28 + SPD ÷ 285). DEF arts: DEF × 1.35 + ATK × 0.35. HP arts: ATK × 0.36 + max HP × 0.042."],
    ["Enemy DEF","Reduction = DEF ÷ (DEF + 1200), at most 50%. Pierce% removes part of the DEF first; Pierce skills ignore it all. DEF Break halves it."],
    ["Faction","Hitting the faction you counter: ×1.12. Hitting the faction that counters you: ×0.92."],
    ["Bosses","AoE Resist bosses take 50% from AoE and semi-AoE skills. Shield bosses absorb hits first."]],links:["c:received","st:crt","st:pierce","fx:def_break"]},
  {k:"received",n:"Damage you take",i:"\uE058",body:[
    ["Formula","Hit = enemy ATK × skill multiplier × 1000 ÷ (1000 + your DEF) × (1 − DMG Red%)"],
    ["Order","Shield absorbs first. Dodge evades the whole hit. Reflect sends 28% back. Counter may strike back with S1."],
    ["Debuffs","An enemy debuff lands with (skill chance − your RES), never below 15%. Fortify blocks them."],
    ["Intent","The tag above each enemy shows its next action, the damage it will roughly deal to you and the chance of its effect. A red tag means that hit could knock you out."]],links:["st:def","st:dmgred","st:dodge","st:res","fx:eff_resist"]},
  {k:"turns",n:"Turn order (CR gauge)",i:"⏩",body:[
    ["CR gauge","Every unit fills its CR by its SPD. At 100 it acts and drops to 0. The bar at the top of the battle shows who acts next."],
    ["Between waves","You recover 50% of your max HP and every skill is ready again."],
    ["Long fights","From your 40th turn in a wave the enemies' ATK grows by 10% every turn."],
    ["Changing it","CR Push moves a unit forward; CR Delay moves it back by 25 (down to −50). SPD Down fills the gauge 20% slower."],
    ["Enemy SPD","Enemy SPD above 100 counts only 25%, so very fast enemies do not take every turn."]],links:["st:spd","fx:cr_push","fx:cr_delay","fx:spd_down"]},
  {k:"fusion",n:"Fusion and T2 skills",i:"⚗",body:[
    ["Fusion","Fuse two martial arts to make a T2 art. It keeps the main art's skills; one to three of them become fused skills."],
    ["Fused skill","The main art's skill with +12% power and a cooldown about 10% shorter, plus one effect of the second art. Fusing an art with itself gives +18% power and no added effect."],
    ["Order","The main art decides the skills, the second art the added effect. Changing the two around makes another art."],
    ["Branches","A fused skill keeps the branches of the main art's skill. At +10 its second branch is Resonance: the added effect is doubled, with +20% power."]],links:["cat:skills","cat:arts"]},
  {k:"blessings",n:"Blessing tree",i:"✦",body:[
    ["How it works","Each rank-up, from Lv.10 to Lv.90, gives one blessing out of three. Everybody gets the same choices; nothing is drawn by luck."],
    ["Path","Lv.10 picks a path. Lv.20 and Lv.90 belong to that path; the ranks between are the same for all paths."],
    ["What they do","Blessings change stats or add a mechanic of their own. They never change a skill."],
    ["Changing","Free, at any time outside a battle."],["New path","A new path clears the picks of Lv.20 and Lv.90; choose them again on that path."]],table:"bless",links:["st:spd","st:shieldpct"]},
  {k:"hunt",n:"Hunts, trial seals and Trophies",i:"\uE053",body:[
    ["Hunts","Five waves ending in a Hunt boss. Each Hunt drops the sets of its group. Legendary and Mythic gear only drop from Hard and Insane."],
    ["Trial seals","Optional: Fury (boss ATK +25%), Bulwark (HP +30%), Swiftness (SPD +15%), Escort (an elite joins). Each seal gives +1 Trophies and +4% for every drop to roll one rarity higher."],
    ["Trophies","Easy 1, Medium 2, Hard 3, Insane 4 per boss. Spend it in the Shop. Legendary needs a Hard clear of a Hunt holding that set; Mythic needs Insane."]],links:["c:endless","cat:sets"]},
  {k:"endless",n:"Endless milestones",i:"♾",body:[
    ["Milestones","Every 10th Endless stage ends with a milestone boss: +30% HP and one boss special (Shield, Dual Attack, AoE Resist, Revive, Reflect in turn)."],
    ["Rewards","The first clear of each milestone gives Trophies."],
    ["Bosses","The ten bosses take turns, each round with another element."],
    ["Scaling","Every stage has five waves. From stage 30 bosses carry a regenerating shield."]],links:["c:hunt","fx:revive","fx:aoe_resist"]},
];
const CODEX_ACH=[{k:"kills",icon:"💀",label:"Monsters Slain"},{k:"items",icon:"📦",label:"Items Collected"},{k:"arts",icon:"📜",label:"Arts Learned"},
  {k:"stages",icon:"⛰",label:"Stages Cleared"},{k:"fusions",icon:"⚗",label:"Fusions Done"},{k:"enhances",icon:"💎",label:"Enhancements"},{k:"endlessBest",icon:"♾",label:"Endless Best Stage"}];
const HUNT_BOSSES=HUNT_GROUPS.flatMap(g=>g.bosses.map(b=>({...b,_group:g})));
const fxOfSkill=m=>genSkillTags(m).filter(t=>EFFECTS[t]);
let _codexIdx=null;
function codexIndex(){
  if(_codexIdx)return _codexIdx;const L=[];
  const add=(key,cat,name,icon,extra={})=>L.push({key,cat,name,icon,...extra});
  CODEX_BASICS.forEach(c=>add("b:"+c.k,"basics",c.n,c.i));
  CODEX_CONCEPTS.forEach(c=>add("c:"+c.k,"concepts",c.n,c.i));
  CODEX_STATS.forEach(s=>add("st:"+s.k,"stats",s.n,"",{tag:s.tag}));
  // v1.0.8b: factions live in their own tab (more detailed), not in the Encyclopedia
  MARTIAL_SCHOOLS.forEach(sc=>add("art:"+sc.id,"arts",sc.name,sc.moves[0]?.icon||"?",{fx:[...new Set(sc.moves.flatMap(fxOfSkill))]}));
  MARTIAL_SCHOOLS.forEach(sc=>sc.moves.forEach((m,mi)=>add("sk:"+m.id,"skills",m.name,m.icon,{grp:"T1",tier:1,fx:fxOfSkill(m),sub:`${sc.name} · S${mi+1}`})));
  (T2_SKILL_LIB._all||[]).forEach(sk=>add("t2:"+sk.id,"skills",sk.name,sk.icon,{grp:"T2",tier:2,fx:fxOfSkill(sk),sub:`${MARTIAL_SCHOOLS[sk.parentA.school]?.name} × ${MARTIAL_SCHOOLS[sk.parentB.school]?.name} · S${sk.parentA.slot+1}`}));
  EQUIP_SETS.forEach(s=>add("set:"+s.id,"sets",s.name,s.icon));
  ["buff","debuff","instant","passive"].forEach(k=>Object.values(EFFECTS).filter(ef=>ef.kind===k).forEach(ef=>add("fx:"+ef.id,"effects",ef.name,ef.icon,{grp:k})));
  MINION_DEFS.forEach((d,i)=>add("en:"+d.id,"enemies",d.name,foeIcon({defId:d.id,elemId:FOE_ALL[i%5]}),{grp:"Minions"}));
  ELITE_DEFS.forEach((d,i)=>add("en:"+d.id,"enemies",d.name,foeIcon({defId:d.id,elemId:FOE_ALL[(i+2)%5]}),{grp:"Elites"}));
  BOSS_DEFS.forEach(d=>add("en:"+d.id,"enemies",d.name,foeIcon({defId:d.id}),{grp:"Bosses"}));
  HUNT_BOSSES.forEach(d=>add("en:"+d.id,"enemies",d.name,foeIcon({defId:d.id}),{grp:"Hunt bosses"}));
  add("page:achieve","achieve","Achievements","🏆");
  _codexIdx={list:L,map:Object.fromEntries(L.map(e=>[e.key,e]))};return _codexIdx;
}
const CODEX_GRP_L={T1:"T1 skills",T2:"T2 skills (fusion)",buff:"Buffs",debuff:"Debuffs",instant:"Instant",passive:"Passive"};
// text used for search: English name, its Vietnamese form, and the sub line
function codexHay(e){const n=(e.name+" "+(e.sub||""));return(n+" "+trText(n)).toLowerCase()}
const CodexCtx=React.createContext({go:()=>{}});
function CxLink({k,label}){const{go}=React.useContext(CodexCtx);const e=codexIndex().map[k];
  const cat=k.startsWith("cat:")?CODEX_CATS.find(c=>"cat:"+c.k===k):null;
  if(!e&&!cat)return label?<span>{label}</span>:null;
  return <button type="button" className="btn cx-chip" onClick={()=>go(k)}><span className="cx-ci">{e?(e.icon||<Tag cls={e.tag||"tag-atk"}>{e.name}</Tag>):cat.i}</span><span>{label||(e?e.name:cat.l)}</span></button>}
function CxInfo({items}){return <div className="cx-info">{items.filter(Boolean).map(([l,v],i)=><div key={i} className="cx-cell"><span>{l}</span><b>{v}</b></div>)}</div>}
function CxSec({t,children}){return <section className="cx-sec"><h3>{t}</h3>{children}</section>}
// one rank of the blessing tree: every blessing on a line of its own, name on the left, effect on the right
function CxBless({t,i}){const L=BLESS_NODES.filter(n=>n.tier===i),row=n=><div key={n.id} className="bh-r"><span className="cx-ci">{n.icon}</span><b>{n.name}</b><span>{blessText(n)}</span></div>;
  const by=L.some(n=>n.path)?[1,2,3].map(p=>[BLESS_NODES.find(n=>n.tier===1&&n.n===p),L.filter(n=>n.path===p)]):null;
  return <CxSec t={`Lv.${t.lv} · ${t.q}`}>{by?by.map(([p,l])=><div key={p.id} className={`bh-g bp${p.n}`}><div className="bh-p"><span className="cx-ci">{p.icon}</span><span>{p.name}</span></div>{l.map(row)}</div>):<div className="bh-g">{L.map(row)}</div>}</CxSec>}
function CxRel({keys}){const ks=[...new Set(keys.filter(Boolean))].slice(0,6);return ks.length?<CxSec t="Related"><div className="cx-chips">{ks.map(k=><CxLink key={k} k={k}/>)}</div></CxSec>:null}
function CxBranches({branches,base}){return branches?<div className="cx-br">{[5,10,15].map(lv=><div key={lv} className="cx-brc"><div className="cx-brl">{`+${lv}`}</div>
  {(branches[lv]||[]).map((b,i)=><div key={i} className="cx-bro"><b>{b.n}</b><span>{branchText(b,base)}</span></div>)}</div>)}</div>:<div className="fs-sm c-2">No branch data for this slot.</div>}
function skillInfo(m){return[["Power",`×${m.power}`],["Cooldown",m.cd>0?`${m.cd} turns`:"—"],["Target",m.aoe?"All enemies":m.semiAoe?`Semi-AoE (${m.semiAoe})`:"One enemy"],
  m.eff&&EFFECTS[m.eff]?["Effect",`${EFFECTS[m.eff].name} ${m.effChance||0}%`]:null]}
// enemy numbers at a given stage, asked from the battle's own functions (a wave in the middle; no random part)
function codexEnemyAt(def,kind,stage,mode){
  if(kind==="hunt"){const e=makeHuntBoss(def._group,stage,1,{boss:def._group.bosses.findIndex(b=>b.id===def.id),el:"fire"});return{hp:e.maxHp,atk:e.atk,spd:e.spd}}
  const sc=enemyScale(stage,mode),boss=kind==="boss",w=boss?stageWaves(mode,stage):2;
  if(kind==="elite")return{hp:Math.round((70+stage*22+w*6)*def.hpM*sc.hp),atk:Math.round((7+stage*4+w*1.1)*def.atkM*sc.atk),spd:capEnemySpd(Math.floor((82+stage*3.5)*def.spdM))};
  const hp=boss?(100+stage*30+w*8)*ENEMY_CURVE.bossHp:42+stage*14+w*4,atk=boss?(9+stage*4.5+w*1.3)*ENEMY_CURVE.bossAtk:5+stage*3.2+w*.9,sp=boss?88+stage*4.5+w:75+stage*3.2+w*.5;
  return{hp:Math.round(hp*def.hpM*sc.hp),atk:Math.round(atk*def.atkM*sc.atk),spd:capEnemySpd(Math.floor(sp*def.spdM))}}
function enemySkillLine(sk){return[sk.mult>0?`×${sk.mult}`:null,sk.cd>0?`CD ${sk.cd}`:null,sk.aoe?"AoE":null,sk.heal?`Heal ${sk.heal}%`:null,sk.drain?"Drain":null].filter(Boolean).join(" · ")}
// ---- the pages
function CodexPage({k,run}){
  const{go}=React.useContext(CodexCtx);const IDX=codexIndex();
  const head=(icon,name,sub,cls)=><header className={`cx-h${cls?" "+cls:""}`}><span className="cx-hi">{icon}</span><div className="mw0"><h2>{name}</h2>{sub&&<div className="cx-sub">{sub}</div>}</div></header>;
  if(k==="home"){return <article className="cx-art">{head("\uE0A4","Encyclopedia")}
    <CxSec t="Basics"><div className="cx-grid cx-bs">{CODEX_BASICS.map(c=><button key={c.k} className="btn cx-card" onClick={()=>go("b:"+c.k)}><span className="cx-ci">{c.i}</span><b>{c.n}</b></button>)}</div></CxSec>
    <CxSec t="Look up"><div className="cx-grid">{CODEX_CATS.slice(1).map(c=><button key={c.k} className="btn cx-card" onClick={()=>go("cat:"+c.k)}><span className="cx-ci">{c.i}</span><b>{c.l}</b><span className="fs-xs c-2">{`${IDX.list.filter(e=>e.cat===c.k).length} pages`}</span></button>)}</div></CxSec></article>}
  if(k.startsWith("cat:")){const c=CODEX_CATS.find(x=>"cat:"+x.k===k);const items=IDX.list.filter(e=>e.cat===c.k&&e.grp!=="T2");
    return <article className="cx-art">{head(c.i,c.l,`${IDX.list.filter(e=>e.cat===c.k).length} pages`)}
      <div className="cx-grid">{items.map(e=><button key={e.key} className="btn cx-card" onClick={()=>go(e.key)}><span className="cx-ci">{e.icon||<Tag cls={e.tag}>{e.name}</Tag>}</span><b>{e.name}</b>{e.sub&&<span className="fs-xs c-2">{e.sub}</span>}</button>)}</div>
      {c.k==="skills"&&<div className="fs-sm c-2 mt-2">{`T2 skills (${(T2_SKILL_LIB._all||[]).length}) are in the list; use the filter or search to find one.`}</div>}</article>}
  const [pre,id]=[k.slice(0,k.indexOf(":")),k.slice(k.indexOf(":")+1)];
  if(pre==="b"){const c=CODEX_BASICS.find(x=>x.k===id);return c?<article className="cx-art">{head(c.i,c.n)}<BasicsPage c={c}/><CxRel keys={c.links}/></article>:null}
  if(pre==="c"){const c=CODEX_CONCEPTS.find(x=>x.k===id);if(!c)return null;
    return <article className="cx-art">{head(c.i,c.n)}
      {c.table==="bless"?<dl className="cx-dl">{c.body.map(([t,d])=><React.Fragment key={t}><dt>{t}</dt><dd>{d}</dd></React.Fragment>)}</dl>:c.body.map(([t,d])=><CxSec key={t} t={t}><p>{d}</p></CxSec>)}
      {c.table==="bless"&&BLESS_TIERS.map((t,i)=><CxBless key={t.lv} t={t} i={i+1}/>)}
      <CxRel keys={c.links}/></article>}
  if(pre==="st"){const s=CODEX_STATS.find(x=>x.k===id);if(!s)return null;
    return <article className="cx-art">{head(<Tag cls={s.tag}>{s.n}</Tag>,s.n,"Stat")}
      <CxInfo items={[["Soft cap",s.soft||"—"],["Hard cap",s.hard||"—"]]}/>
      <CxSec t="What it does"><p>{s.d}</p>{s.soft&&<p className="c-2 fs-sm">Above the soft cap, extra points count half.</p>}</CxSec>
      <CxSec t="Where it comes from"><p>{s.src}</p></CxSec>
      <CxSec t="All stats"><table className="cx-tbl"><thead><tr><th>Stat</th><th>Soft</th><th>Hard</th></tr></thead><tbody>
        {CODEX_STATS.map(x=><tr key={x.k} className={x.k===id?"on":""}><td><button className="btn btn--sm btn--ghost cx-tlink" onClick={()=>go("st:"+x.k)}>{x.n}</button></td><td>{x.soft||"—"}</td><td>{x.hard||"—"}</td></tr>)}</tbody></table></CxSec>
      <CxRel keys={["c:damage","c:received"]}/></article>}
  if(pre==="art"){const sc=MARTIAL_SCHOOLS.find(x=>x.id===id);if(!sc)return null;const si=MARTIAL_SCHOOLS.indexOf(sc);
    const fx=[...new Set(sc.moves.flatMap(fxOfSkill))];
    return <article className="cx-art">{head(sc.moves[0]?.icon,sc.name,"Martial art")}
      <CxInfo items={[["Scales from",{atk:"ATK",def:"DEF",hp:"HP",spd:"SPD",atk_elem:"ATK + faction"}[sc.scaleStat]||sc.scaleStat],["Style",(sc.tags||[]).map(t=>t.replace("tag-","").toUpperCase()).join(" · ")],["T2 fusions",`${(T2_SKILL_LIB._all||[]).filter(t=>t.parentA.school===si||t.parentB.school===si).length} skills`]]}/>
      <CxSec t="How it plays"><p>{sc.desc}</p></CxSec>
      <CxSec t="Skills (T1)"><div className="cx-list">{sc.moves.map((m,mi)=><button key={m.id} className="btn cx-row" onClick={()=>go("sk:"+m.id)}>
        <span className="cx-ci">{m.icon}</span><span className="f1 mw0"><b>{`S${mi+1} · ${m.name}`}</b><span className="fs-xs c-2">{skillText(m,sc)}</span></span>
        <span className="fs-xs c-2">{`×${m.power}${m.cd?` · CD ${m.cd}`:""}`}</span></button>)}</div></CxSec>
      {fx.length>0&&<CxSec t="Effects it uses"><div className="cx-chips">{fx.map(f=><CxLink key={f} k={"fx:"+f}/>)}</div></CxSec>}
      <CxRel keys={["c:fusion","b:arts",...MARTIAL_SCHOOLS.filter(o=>o!==sc&&o.scaleStat===sc.scaleStat).map(o=>"art:"+o.id)]}/></article>}
  if(pre==="sk"){let sc=null,mi=0,m=null;MARTIAL_SCHOOLS.forEach(s=>s.moves.forEach((x,i)=>{if(x.id===id){sc=s;mi=i;m=x}}));if(!m)return null;
    return <article className="cx-art">{head(m.icon,m.name,`${sc.name} · S${mi+1} · Tier 1`)}
      <CxInfo items={skillInfo(m)}/>
      <CxSec t="What it does"><p>{skillText(m,sc)}</p><div className="cx-chips">{genSkillTags(m).map(t=>EFFECTS[t]?<CxLink key={t} k={"fx:"+t}/>:<span key={t} className="cx-tag">{skillTagName(t)}</span>)}</div></CxSec>
      <CxSec t="Upgrade branches"><CxBranches branches={sc.branches?.[mi]} base={m}/></CxSec>
      <CxRel keys={["art:"+sc.id,...sc.moves.filter(x=>x!==m).map(x=>"sk:"+x.id),"c:fusion"]}/></article>}
  if(pre==="t2"){const sk=(T2_SKILL_LIB._all||[]).find(x=>x.id===id);if(!sk)return null;const A=MARTIAL_SCHOOLS[sk.parentA.school],Bs=MARTIAL_SCHOOLS[sk.parentB.school];
    return <article className="cx-art">{head(sk.icon,sk.name,`${A?.name} × ${Bs?.name} · S${sk.parentA.slot+1} · Tier 2`)}
      <CxInfo items={skillInfo(sk)}/>
      <CxSec t="What it does"><p>{skillText(sk,A)}</p><div className="cx-chips">{genSkillTags(sk).map(t=>EFFECTS[t]?<CxLink key={t} k={"fx:"+t}/>:<span key={t} className="cx-tag">{skillTagName(t)}</span>)}</div></CxSec>
      <CxSec t="Made from"><div className="cx-chips"><CxLink k={"sk:"+A?.moves[sk.parentA.slot]?.id}/>{A!==Bs&&<CxLink k={"sk:"+Bs?.moves[sk.parentB.slot]?.id}/>}</div></CxSec>
      {riderOf(sk)&&<CxSec t="Added by the second art"><p>{riderText(sk)}</p></CxSec>}
      <CxSec t="Upgrade branches"><CxBranches branches={skillBranches(A.id,sk.parentA.slot,sk)} base={sk}/></CxSec>
      <CxRel keys={["art:"+A?.id,"art:"+Bs?.id,"c:fusion"]}/></article>}
  if(pre==="set"){const s=EQUIP_SETS.find(x=>x.id===id);if(!s)return null;const groups=HUNT_GROUPS.filter(g=>g.sets.includes(id));
    const fx=Object.keys(EFFECTS).filter(f=>setSteps(s).some(([,b])=>new RegExp("\\b"+EFFECTS[f].name+"\\b","i").test(b.desc)));
    return <article className="cx-art">{head(s.icon,s.name,"Gear set")}
      <CxInfo items={[["Pieces",setSteps(s).map(x=>x[0]).join(" / ")],["Hunts",groups.map(g=>g.name).join(", ")||"Endless and Story only"],["Shop","Epic · Legendary after Hard · Mythic after Insane"]]}/>
      {GEAR_ART.has(id)&&<div className="cx-gear" aria-label="The six pieces">{EQUIP_SLOTS.map(sl=><figure key={sl.id}><img src={gearArtOf(id,sl.id)} alt="" loading="lazy"/><figcaption className="fs-xs c-2">{sl.name}</figcaption></figure>)}</div>}
      <CxSec t="Set bonuses">{setSteps(s).map(([n,b])=><div key={n} className="cx-bonus"><b>{`${n} pieces`}</b><span>{b.desc}</span></div>)}</CxSec>
      <CxSec t="Where to get it"><p>{groups.length?`Hunt bosses of ${groups.map(g=>g.name).join(" and ")} drop this set. Endless and Story waves can drop any set. The Shop sells it for Trophies.`:"Endless and Story waves can drop it."}</p></CxSec>
      <CxRel keys={[...fx.map(f=>"fx:"+f),...groups.flatMap(g=>g.sets.filter(x=>x!==id).map(x=>"set:"+x)),"c:hunt"]}/></article>}
  if(pre==="fx"){const ef=EFFECTS[id];if(!ef)return null;
    const skills=[];MARTIAL_SCHOOLS.forEach(sc=>sc.moves.forEach(m=>{if(fxOfSkill(m).includes(id))skills.push("sk:"+m.id)}));
    const foes=[...BOSS_DEFS,...MINION_DEFS,...ELITE_DEFS,...HUNT_BOSSES].filter(d=>(d.skills||[]).some(sk=>sk.eff===id||sk.buff===id)||(d.specials||[]).includes(id)).map(d=>"en:"+d.id);
    const t2n=(T2_SKILL_LIB._all||[]).filter(t=>fxOfSkill(t).includes(id)).length;
    return <article className="cx-art">{head(<EffectChip fx={{id,turns:0}}/>,ef.name,{buff:"Buff — helps its owner",debuff:"Debuff — harms its owner",instant:"Instant — happens once",passive:"Passive — always on"}[ef.kind])}
      <CxInfo items={[["Kind",{buff:"Buff",debuff:"Debuff",instant:"Instant",passive:"Passive"}[ef.kind]],["Lasts",ef.dur?`${ef.dur} turns`:"—"],ef.kind==="debuff"?["Resisted by","RES%"]:null]}/>
      <CxSec t="What it does"><p>{ef.desc}</p></CxSec>
      {skills.length>0&&<CxSec t="T1 skills that use it"><div className="cx-chips">{skills.map(s=><CxLink key={s} k={s}/>)}</div>{t2n>0&&<p className="fs-sm c-2">{`Also on ${t2n} T2 skills — filter the list by this effect to see them.`}</p>}</CxSec>}
      {foes.length>0&&<CxSec t="Enemies that use it"><div className="cx-chips">{foes.map(s=><CxLink key={s} k={s}/>)}</div></CxSec>}
      <CxRel keys={[ef.kind==="debuff"?"st:res":null,ef.kind==="debuff"?"st:eff":null,"c:received"]}/></article>}
  if(pre==="en"){const ent=IDX.map[k];const def=[...MINION_DEFS,...ELITE_DEFS,...BOSS_DEFS,...HUNT_BOSSES].find(d=>d.id===id);if(!def)return null;
    const kind=ent.grp==="Minions"?"minion":ent.grp==="Elites"?"elite":ent.grp==="Bosses"?"boss":"hunt";
    const bi=BOSS_DEFS.indexOf(def);
    const rows=kind==="hunt"?HUNT_DIFF.map((d,i)=>[d.name,codexEnemyAt(def,"hunt",i)]):kind==="boss"?[[`Story ${bi+1}`,codexEnemyAt(def,"boss",bi+1,"normal")],...[0,20,40].map(x=>[`Endless ${bi+1+x}`,codexEnemyAt(def,"boss",bi+1+x,"endless")])]
      :[...[5,10].map(st=>[`Story ${st}`,codexEnemyAt(def,kind,st,"normal")]),...[10,30,50].map(st=>[`Endless ${st}`,codexEnemyAt(def,kind,st,"endless")])];
    const where=kind==="minion"?"Every mode, any wave before the boss.":kind==="elite"?"From stage 4: 40% chance per wave to join (Escort seal in Hunts).":kind==="boss"?`Boss of Story stage ${bi+1}, and of Endless stages ${bi+1}, ${bi+11}, ${bi+21} and so on.`:`Hunt boss of ${def._group.name}.`;
    const fx=[...new Set([...(def.skills||[]).flatMap(sk=>[sk.eff,sk.buff]).filter(f=>f&&EFFECTS[f]),...(def.specials||[])])];
    return <article className="cx-art">{head(ent.icon,def.name,ent.grp)}
      <CxInfo items={[["HP ×",def.hpM],["ATK ×",def.atkM],["SPD ×",def.spdM],kind==="hunt"?["Drops",def._group.sets.map(s=>SET_MAP[s]?.name).join(", ")]:null]}/>
      <CxSec t="Where it appears"><p>{where}</p></CxSec>
      <CxSec t="Skills"><div className="cx-list">{(def.skills||[]).map((sk,i)=><div key={i} className="cx-row static"><span className="f1 mw0"><b>{sk.name}</b><span className="fs-xs c-2">{enemySkillLine(sk)}</span></span>
        {(sk.eff||sk.buff)&&EFFECTS[sk.eff||sk.buff]&&<CxLink k={"fx:"+(sk.eff||sk.buff)} label={`${EFFECTS[sk.eff||sk.buff].name}${sk.effC?` ${sk.effC}%`:""}`}/>}</div>)}</div></CxSec>
      {(def.specials||[]).length>0&&<CxSec t="Boss specials"><div className="cx-list">{def.specials.map(sp=>BOSS_SPECIALS[sp]&&<div key={sp} className="cx-row static"><span className="f1 mw0"><b>{BOSS_SPECIALS[sp].name}</b><span className="fs-xs c-2">{BOSS_SPECIALS[sp].desc}</span></span><span className="fs-xs c-2">{`Prepare: ${BOSS_SPECIALS[sp].prep}`}</span></div>)}</div></CxSec>}
      <CxSec t="Numbers"><table className="cx-tbl"><thead><tr><th/><th>HP</th><th>ATK</th><th>SPD</th></tr></thead><tbody>{rows.map(([l,v])=><tr key={l}><td>{l}</td><td>{v.hp}</td><td>{v.atk}</td><td>{v.spd}</td></tr>)}</tbody></table>
        <p className="fs-xs c-2">{kind==="boss"?"Last wave of the stage. Milestone bosses have +30% HP.":"Before trial seals and faction effects."}</p></CxSec>
      <CxRel keys={[...fx.map(f=>"fx:"+f),kind==="hunt"?"c:hunt":kind==="boss"?"c:endless":"c:received"]}/></article>}
  if(k==="page:achieve")return <article className="cx-art">{head("🏆","Achievements","Your records")}
    <div className="cx-list">{CODEX_ACH.map(a=><div key={a.k} className="cx-row static"><span className="cx-ci">{a.icon}</span><span className="f1">{a.label}</span><b className="c-g">{(run?.achievements||{})[a.k]||0}</b></div>)}</div></article>;
  return null;
}
// ---- the frame: top bar (back, path, search), list column, page column
function EncyclopediaModal({onClose,run,inline,openKey}){
  const IDX=codexIndex();
  const[hist,setHist]=useState(()=>[openKey?.key||"home"]);
  const cur=hist[hist.length-1];
  const go=useCallback(k=>{if(!k)return;setHist(h=>h[h.length-1]===k?h:[...h.slice(-40),k])},[]);
  const back=useCallback(()=>setHist(h=>h.length>1?h.slice(0,-1):h),[]);
  useEffect(()=>{if(openKey?.key)go(openKey.key)},[openKey?.n]);
  const ent=IDX.map[cur];const catK=cur.startsWith("cat:")?cur.slice(4):ent?.cat||null;
  const cat=CODEX_CATS.find(c=>c.k===catK);
  // filters for Martial Arts and Skills: tier + effect
  const[fTier,setFTier]=useState("all");const[fFx,setFFx]=useState("");
  const filtering=(catK==="arts"||catK==="skills")&&(fTier!=="all"||fFx);
  let list=catK?IDX.list.filter(e=>e.cat===catK):[];
  if(catK==="arts"||catK==="skills"){
    const pool=IDX.list.filter(e=>e.cat==="arts"||e.cat==="skills");
    if(filtering)list=pool.filter(e=>{if(e.cat==="arts"){if(fTier==="t2")return false;return!fFx||(e.fx||[]).includes(fFx)}
      if(fTier==="t1"&&e.tier!==1)return false;if(fTier==="t2"&&e.tier!==2)return false;return!fFx||(e.fx||[]).includes(fFx)});
  }
  const[openGrp,setOpenGrp]=useState({T2:false});
  const groups=[];list.forEach(e=>{const g=filtering?(e.cat==="arts"?"Martial Arts":e.tier===2?"T2 skills (fusion)":"T1 skills"):(CODEX_GRP_L[e.grp]||e.grp||"");let x=groups.find(y=>y.g===g);if(!x){x={g,raw:e.grp,items:[]};groups.push(x)}x.items.push(e)});
  // global search with suggestions
  const[q,setQ]=useState("");const[sOpen,setSOpen]=useState(false);const[sIdx,setSIdx]=useState(0);
  const sugg=useMemo(()=>{const t=q.trim().toLowerCase();if(t.length<1)return[];
    const hits=IDX.list.map(e=>{const h=codexHay(e);const i=h.indexOf(t);return i<0?null:{e,s:(h.startsWith(t)?0:1)+(e.grp==="T2"?2:0)+i/100}}).filter(Boolean);
    hits.sort((a,b)=>a.s-b.s);return hits.slice(0,8).map(x=>x.e)},[q]);
  const pick=e=>{go(e.key);setQ("");setSOpen(false)};
  const resetAll=()=>{setQ("");setSOpen(false);setSIdx(0);setFTier("all");setFFx("")};   // v1.1.3c
  const onKey=ev=>{if(!sugg.length)return;if(ev.key==="ArrowDown"){ev.preventDefault();setSIdx(i=>(i+1)%sugg.length)}
    else if(ev.key==="ArrowUp"){ev.preventDefault();setSIdx(i=>(i-1+sugg.length)%sugg.length)}
    else if(ev.key==="Enter"){ev.preventDefault();pick(sugg[Math.min(sIdx,sugg.length-1)])}else if(ev.key==="Escape"){setSOpen(false)}};
  // keyboard: Backspace or Alt+← goes back (not while typing)
  useEffect(()=>{const h=ev=>{if(ev.target&&/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName))return;
    if(ev.key==="Backspace"||(ev.altKey&&ev.key==="ArrowLeft")){if(document.querySelector(".enc")){ev.preventDefault();back()}}};
    window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[back]);
  const pageRef=useRef(null);useEffect(()=>{if(pageRef.current)pageRef.current.scrollTop=0},[cur]);
  const onPage=!(cur==="home"||cur.startsWith("cat:"));
  const fxOpts=useMemo(()=>[...new Set(IDX.list.filter(e=>e.cat==="skills").flatMap(e=>e.fx||[]))].map(f=>EFFECTS[f]).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name)),[]);
  const body=<CodexCtx.Provider value={{go}}>
    <div className="cx-top">
      <button className="btn btn--icon" onClick={back} disabled={hist.length<2} aria-label="Back" title="Back (Backspace)">←</button>
      <nav className="cx-path" aria-label="Path"><button className="btn btn--sm btn--ghost cx-pb" onClick={()=>go("home")}>Encyclopedia</button>
        {cat&&<><span className="c-2">›</span><button className="btn btn--sm btn--ghost cx-pb" onClick={()=>go("cat:"+cat.k)}>{cat.l}</button></>}
        {onPage&&ent&&<><span className="c-2">›</span><span className="cx-pc">{ent.name}</span></>}</nav>
      <div className="cx-search" role="combobox" aria-expanded={sOpen&&sugg.length>0} aria-haspopup="listbox">
        <input type="search" value={q} placeholder="Search the Encyclopedia…" aria-label="Search the Encyclopedia" onChange={e=>{setQ(e.target.value);setSOpen(true);setSIdx(0)}}
          onFocus={()=>setSOpen(true)} onBlur={()=>setTimeout(()=>setSOpen(false),150)} onKeyDown={onKey}/>
        {q&&<button type="button" className="cx-clr" aria-label="Clear the search" onMouseDown={e=>e.preventDefault()} onClick={()=>{setQ("");setSOpen(false)}}>✕</button>}
        {sOpen&&sugg.length>0&&<div className="cx-sugg" role="listbox">{sugg.map((e,i)=><button key={e.key} role="option" aria-selected={i===sIdx} className={`cx-so${i===sIdx?" on":""}`} onMouseDown={ev=>{ev.preventDefault();pick(e)}}>
          <span className="cx-ci">{e.icon||<Tag cls={e.tag}>{e.name}</Tag>}</span><span className="f1 mw0"><b>{e.name}</b>{e.sub&&<span className="fs-xs c-2">{e.sub}</span>}</span><span className="fs-xs c-2">{CODEX_CATS.find(c=>c.k===e.cat)?.l}</span></button>)}</div>}
        {sOpen&&q.trim()&&!sugg.length&&<div className="cx-sugg"><div className="fs-sm c-2 p-2">No page matches.</div></div>}
      </div>
      {!inline&&<button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button>}
    </div>
    <div className={`cx${onPage?" cx--page":" cx--list"}`}>
      <aside className="cx-side">
        <div className="cx-cats">{CODEX_CATS.map(c=><button key={c.k} className={`btn btn--sm${catK===c.k?" is-sel":""}`} onClick={()=>go("cat:"+c.k)}><span className="cx-ci">{c.i}</span>{c.l}</button>)}</div>
        {(catK==="arts"||catK==="skills")&&<div className="cx-filter">
          <label><span>Tier</span><select className="sel" value={fTier} onChange={e=>setFTier(e.target.value)}><option value="all">T1 + T2</option><option value="t1">T1</option><option value="t2">T2</option></select></label>
          <label><span>Effect</span><select className="sel" value={fFx} onChange={e=>setFFx(e.target.value)}><option value="">Any effect</option>{fxOpts.map(f=><option key={f.id} value={f.id}>{`${f.icon} ${f.name}`}</option>)}</select></label>
          <div className="row ai-c gap-2"><span className="fs-xs c-2 f1">{`${list.length} results`}</span><button className="btn btn--sm cx-reset" disabled={!filtering&&!q} onClick={resetAll}>↺ Reset filters</button></div>
        </div>}
        <div className="cx-items">{!catK?<div className="fs-sm c-2 p-2">Pick a section above, or search.</div>
          :groups.map(gr=>{const fold=gr.raw==="T2"&&!filtering;const open=!fold||openGrp.T2;
            return <div key={gr.g} className="cx-grp">{gr.g&&<button className="sect-h cx-gh" onClick={()=>fold&&setOpenGrp(o=>({...o,T2:!o.T2}))} aria-expanded={open}><span>{`${gr.g} (${gr.items.length})`}</span>{fold&&<span className={`chev${open?" open":""}`}/>}</button>}
              {open&&gr.items.map(e=><button key={e.key} className={`btn btn--ghost cx-it${e.key===cur?" on":""}`} onClick={()=>go(e.key)} aria-current={e.key===cur?"page":undefined}>
                <span className="cx-ci">{e.icon||<Tag cls={e.tag}>{e.name}</Tag>}</span><span className="f1 mw0"><span className="cx-in">{e.name}</span>{e.sub&&<span className="cx-is">{e.sub}</span>}</span></button>)}</div>})}
          {catK&&!groups.length&&<div className="fs-sm c-2 p-2">Nothing matches these filters.</div>}</div>
      </aside>
      <div className="cx-page" ref={pageRef}><CodexPage k={cur} run={run}/></div>
    </div>
  </CodexCtx.Provider>;
  return inline?<div className="panel enc enc--inline">{body}</div>
    :<div className="ovl"><div className="panel panel--main modal enc fade-in enc-win">{body}</div></div>}

