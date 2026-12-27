// ===== v1.1.6i Encyclopedia: the formulas, each in a frame of its own with its variables below. The numbers are the engine's own, so a frame cannot fall behind the battle. =====
// t: title · r: what comes out · e: the way to it (names, numbers and signs) · v: [variable, what it is] · steps: things in the order they happen
const FX_OP=/^[=×÷+−()→]+$/;
const pc100=v=>`${Math.round(v*1000)/10}%`;
const CODEX_FX={
  dealt:{t:"Formula",r:"Damage",e:["Scaling stat","×","Skill power","×","Rarity","×","Crit","×","Faction","×","(","1","+","DMG%",")","×","(","1","−","DEF cut",")"],v:()=>[
    ["Skill power","On the skill's own page"],["Rarity",`×${RARITY_MULT.common} for Common, up to ×${RARITY_MULT.mythic} for Mythic`],["Crit","× CDM% on a critical hit, otherwise × 1"],
    ["Faction",`×${ELEM_UP} against the one you counter, ×${ELEM_DOWN} against the one that counters you`],["DEF Break",`The target takes ×${STATUS.defBreak}`]]},
  scale:{t:"Scaling stat",v:()=>[["ATK arts","ATK"],["ATK + faction arts",`ATK × ${ART_K.elem}`],["SPD arts",`ATK × (${ART_K.spd0} + SPD ÷ ${ART_K.spdPer})`],["DEF arts",`DEF × ${ART_K.def} + ATK × ${ART_K.defAtk}`],["HP arts",`ATK × ${ART_K.hpAtk} + HP × ${ART_K.hp}`]]},
  cut:{t:"DEF cut",r:"DEF cut",e:["DEF left","÷","(","DEF left","+",DEF_K,")"],v:()=>[["DEF left","Enemy DEF × (1 − Pierce%)"],["Limit","50% at most"],["Pierce skills","Ignore all DEF"]]},
  taken:{t:"Formula",r:"Damage",e:["Enemy ATK","×","Skill power","×",HERO_DEF_K,"÷","(",HERO_DEF_K,"+","DEF",")","×","(","1","−","DMG Red%",")"],v:()=>[
    ["DEF",[500,1000,2000,3000].map(d=>`${d}:\u00a0−${Math.round((1-afterDef(1,d))*100)}%`).join("  ·  ")],["DMG Red%","Counts half above 40%, 50% at most"],["Long fight",`From your turn ${FURY_FROM} in a wave, enemy ATK +${FURY_STEP*100}% every turn`]]},
  order:{t:"What a hit meets, in order",steps:["Dodge","Clone","Reflect","Shield","HP"]},
  land:{t:"Your effects",r:"Chance",e:["Skill chance","+","EFF%"]},
  resist:{t:"Enemy effects",r:"Chance",e:["Skill chance","−","RES%"],v:()=>[["Limit","Never below 15%, or the skill chance if that is lower"],["Fortify","Blocks them all"]]},
  dot:{t:"Damage over time",v:()=>[["Burn","18% of the hit, every turn for 3 turns"],["Poison","18% of the hit × stacks, every turn, up to 5 stacks"],["Enemy Poison","12% of the hit × stacks"]]},
  turn:{t:"Formula",r:"Your turns for each enemy turn",e:["Your SPD","÷","Enemy SPD"],v:()=>[["CR","Fills by SPD. At 100 the unit acts, then falls to 0"],["Start of a wave","60 for the fastest, less for the others in proportion"],
    ["Enemy SPD",`The part above ${ENEMY_SPD_SOFT} counts ${ENEMY_SPD_OVER*100}%`],["SPD Down",`SPD × ${STATUS.spdDown}`],["CR Delay",`CR −${STATUS.crDelay}, down to −50`]]},
  stat:{t:"ATK, HP and DEF",r:"Stat",e:["(","Base","+","Flat bonus",")","×","(","1","+","Percent bonus",")"],v:()=>[["Base","Level, and the stage for ATK and HP"],["Flat bonus","Lines without %"],["Percent bonus","Lines with %, sets, blessings and proficiency"]]},
  cap:{t:"Above the soft cap",r:"What counts",e:["Soft cap","+","(","Total","−","Soft cap",")","÷","2"],v:()=>[["Limit","Never above the hard cap"]]},
  crit:{t:"CRT above 100%",r:"CDM%",e:["150%","+","CDM% from gear","+","(","CRT%","−","100%",")","×","2"]},
  counter:{t:"Counter damage",r:"Damage",e:["S1 damage","×","(","1","−","Counter%","×","0.2",")"]},
  leech:{t:"Lifesteal",r:"Healing",e:["Damage dealt","×","Lifesteal%"],v:()=>[["Damage dealt",`Counts up to ${pc100(LS_CAP)} of your max HP per action`]]},
  shield:{t:"Shield at the start",r:"Shield",e:["Max HP","×","Shield%"]},
  regen:{t:"Healing each turn",r:"Healing",e:["Max HP","×","Regen%"]},
  power:{t:"Formula",r:"Total Power",e:["(","Offence","×","2","+","Endurance","×","0.2","+","Support",")","×","Blessings"],v:()=>[
    ["Offence","Scaling stat × (1 + CRT% × (CDM% − 1)) × (1 + DMG%) × (1 + Pierce% ÷ 2) × SPD ÷ 100"],["Endurance",`HP × (1 + DEF ÷ ${HERO_DEF_K}) ÷ (1 − DMG Red%)`],["Support","(EFF + RES) × 8 + Lifesteal × 20 + Dodge × 25"],
    ["Blessings","+2% for each one that gives a mechanic instead of a stat"]]},
  manual:{t:"Skill level",r:"Skill power",e:["Power at +0","×","1.08","for every level"],v:()=>[5,10,15].map(l=>[`+${l}`,`×${(1.08**l).toFixed(2)}`])},
  enhance:{t:"An enhanced line",r:"Line",e:["Line at +15","×",ENHANCE_K]},
};
// a sign never ends a line, it moves down together with what follows it; a short bracket stays whole
function fxGroups(e){const op=x=>typeof x==="string"&&FX_OP.test(x),G=[];let g=[],whole=0,d=0;
  e.forEach((x,i)=>{const start=op(x)&&x!==")"&&g.length&&!(op(g[g.length-1])&&g[g.length-1]!==")");
    if(start&&!whole){G.push(g);g=[]}g.push(x);
    if(x==="("){d++;const end=e.indexOf(")",i);if(!whole&&end-i<=6)whole=d}else if(x===")"){if(whole===d)whole=0;d--}});
  if(g.length)G.push(g);return G}
function FxLine({r,e}){return <div className="fx-e"><b className="fx-r">{r}</b>{fxGroups(e).map((q,i)=><span key={i} className="fx-g">{i===0&&<i data-notr>=</i>}{q.map((x,j)=>typeof x==="string"&&FX_OP.test(x)?<i key={j} data-notr>{x}</i>:<span key={j}>{x}</span>)}</span>)}</div>}
function CxFrame({t,children}){return <section className="cx-fr"><h3>{t}</h3>{children}</section>}
function CxFx({k}){const f=CODEX_FX[k];if(!f)return null;const v=f.v&&f.v();
  return <CxFrame t={f.t}>{f.e&&<FxLine r={f.r} e={f.e}/>}{f.steps&&<ol className="fx-s">{f.steps.map(s=><li key={s}>{s}</li>)}</ol>}
    {v&&<dl className="cx-dl fx-v">{v.map(([n,d])=><React.Fragment key={n}><dt>{n}</dt><dd>{d}</dd></React.Fragment>)}</dl>}</CxFrame>}
// words stand on the left, numbers on the right, a heading above its column. Up to three columns keep together on the left instead of spreading over the page
const CX_NUM=/^(—|[+×−-]?\d[\d.,]*%?\+?)$/;
function CxTable({h,r,on,fit:fit0}){const num=h.map((_,j)=>j>0&&r.filter(q=>CX_NUM.test(String(q[j]))).length>=r.length*.6);const fit=(fit0||h.length<4)&&r.every(q=>q.every(x=>typeof x!=="string"||x.length<34));
  const c=j=>num[j]?"num":undefined;
  return <div className="cx-tw"><table className={`cx-tbl${fit?" fit":""}`}><thead><tr>{h.map((x,j)=><th key={j} className={c(j)}>{x}</th>)}{fit&&<th className="fill" aria-hidden="true"/>}</tr></thead>
    <tbody>{r.map((q,i)=><tr key={i} className={on===i?"on":undefined}>{q.map((x,j)=><td key={j} className={c(j)}>{x}</td>)}{fit&&<td className="fill" aria-hidden="true"/>}</tr>)}</tbody></table></div>}
// a list of facts: the word on the left, what it means on the right
function CxFacts({rows}){return <dl className="cx-dl">{rows.map(([t,d])=><React.Fragment key={t}><dt>{t}</dt><dd>{d}</dd></React.Fragment>)}</dl>}
