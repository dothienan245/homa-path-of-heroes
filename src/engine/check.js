// v1.1.6c — what one piece of gear can be, held against the tables it is made from. Imported files (state/check.js) and the Hero Board on the server ask the same rule
const whole=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
// upgrades a piece of this level has had: one every third level, except +12 of an Epic piece, which shows its fourth line instead
const gearRolls=(r,lv)=>RARITY_CONFIG[r].milestones.filter(L=>L<=lv&&!(r==="epic"&&L===12)).length;
function gearProblem(e){
  const cfg=RARITY_CONFIG[e.rarity];if(!cfg)return"rarity";if(!SLOT_MAIN[e.slot])return"slot";if(!SLOT_MAIN[e.slot].includes(e.mainStat))return"main";
  const lv=e.level||0;if(!whole(lv,0,cfg.maxLv))return"level";if(e.enhanced&&lv<15)return"enhanced";
  if(e.setId!=null&&!(SET_MAP[e.setId]&&e.setId!=="vitality"))return"set";
  const L=e.allSubStats,rf=e.reforgedSub;if(!Array.isArray(L)||L.length!==(e.rarity==="epic"?4:cfg.subCount))return"lines";
  if(rf!=null&&(lv<15||!whole(rf,0,L.length-1)))return"reforge";
  const keys=new Set([e.mainStat]);let rolls=0;
  for(const[i,x]of L.entries()){if(!x||!STAT_INCREASE[x.key]||keys.has(x.key))return"lines";keys.add(x.key);
    if(!SLOT_SUBS[e.slot].includes(x.key)&&rf!==i)return"lines";
    const n=x.rolls||0;if(!whole(n,0,5))return"rolls";rolls+=n;const[lo,hi]=lineRange(e.rarity,x.key,n);
    if(typeof x.val!=="number"||!(x.val>=lo&&x.val<=hi))return"value:"+x.key}
  return rolls===gearRolls(e.rarity,lv)?null:"rolls"}
// a hero card: the strict look at its gear, for entries that came from an imported save. A reforged piece is known by the line its slot never drops
function cardDoubt(c){for(const e of c&&c.eq||[]){if(!e)continue;const L=(e.sub||[]).map(([key,val,rolls])=>({key,val,rolls})),odd=L.findIndex(x=>!(SLOT_SUBS[e.sl]||[]).includes(x.key));
    const w=gearProblem({slot:e.sl,rarity:e.r,mainStat:e.ms,level:e.lv,enhanced:!!e.en,setId:e.set,allSubStats:L,reforgedSub:odd<0?null:odd});if(w)return`${e.sl} ${w}`}
  return null}
// v1.1.6f — a number no piece of any version could carry: half as much again as the best line of a Mythic piece upgraded five times over, more levels than there are, a fifth line.
// Nobody gets there by playing, so one is enough. Everything below that is left to cardDoubt, the tickets and the battles that are fought again
function cardForged(c){if(!c||typeof c!=="object")return null;if(c.cl>MAX_CHAR_LV)return"level";if(c.ml>MAX_MASTERY)return"proficiency";
  for(const e of Array.isArray(c.eq)?c.eq:[]){if(!e)continue;if(e.lv>15)return`${e.sl} level`;const L=Array.isArray(e.sub)?e.sub:[];if(L.length>4)return`${e.sl} lines`;
    for(const x of L){const k=x&&x[0],v=x&&x[1];if(typeof v==="number"&&v>(STAT_INCREASE[k]?lineRange("mythic",k,5)[1]:100)*1.5)return`${e.sl} ${k}`}}
  return null}
// v1.1.6d — experience and proficiency come from won waves alone, and a wave of the best stage a hero has reached gives the most. So level and proficiency say how many
// foes must have fallen at the very least (one a wave). Real heroes lie far above it. p: cl, ml, exp, mx (what is left over), fl (proficiency by faction), k foes, s stages, b best stage
function progressDoubt(p){
  const n=v=>typeof v==="number"&&isFinite(v)&&v>=0;if(!p||![p.k,p.s].every(n))return null;const b=n(p.b)?p.b:0;
  let e=p.cl>=MAX_CHAR_LV?0:n(p.exp)?p.exp:0,m=0;for(let i=1;i<p.cl;i++)if(i%10)e+=EXP_FOR(i);
  const own=Math.max(0,Math.min(MAX_MASTERY,p.ml|0)),fl=Object.values(p.fl||{}).filter(v=>v>0).map(v=>Math.min(v,MAX_MASTERY));if(!fl.some(v=>v>=own))fl.push(own);
  fl.forEach(v=>{for(let i=0;i<v;i++)m+=MASTERY_EXP_FOR(i)});
  const most=Math.max(126,Math.floor((25+8*b)*MODES.endless.expMult)),need=Math.ceil(Math.max(e/most,m/(8+3*Math.max(10,b))));
  return need>p.k||p.s>p.k||b-1>p.s?"progress":null}
