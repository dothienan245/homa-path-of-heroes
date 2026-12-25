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
