// EQUIPMENT CREATION
// v1.1.6: the chances in percent, Common first. Gear and martial arts have a table each; the Encyclopedia and the stage window read the same ones.
// Gear follows DEEP_GEAR from Endless 50 on, straight lines between its rows. Arts keep the Legendary and Mythic share they always had;
// half of what used to be Common or Uncommon comes as Rare or Epic
const DEEP_GEAR=[[50,4.5,32,27.5,22.3,10.8,2.9],[75,2,23,28,28,15,4],[100,0,13,28,35,19,5],[150,0,0,22,44,27,7]];
function rarityRow(stage=1,mode="normal",art=false){
  // v1.1.4: Legendary and Mythic grow much more slowly with the stage (about 25 Mythic pieces an hour late in Endless, it was about 100)
  const boost=(mode==="endless"?3:0)+Math.floor((stage-1)/3);
  let w=[0,24+boost,18+boost,11+boost,5+boost*.5,2+boost*.1].map(v=>Math.min(v,45));
  w[0]=Math.max(6,100-w.reduce((a,b)=>a+b,0));
  if(art){const cut=(w[0]+w[1])/2,up=w[2]+w[3];w=[w[0]/2,w[1]/2,w[2]+cut*w[2]/up,w[3]+cut*w[3]/up,w[4],w[5]]}
  else if(mode==="endless"&&stage>50){const s=Math.min(stage,150),i=Math.max(1,DEEP_GEAR.findIndex(r=>s<=r[0])),a=DEEP_GEAR[i-1],b=DEEP_GEAR[i],k=(s-a[0])/(b[0]-a[0]);w=a.slice(1).map((v,j)=>v+(b[j+1]-v)*k)}
  const tot=w.reduce((a,b)=>a+b,0);return w.map(v=>v/tot*100);
}
function rollRarity(stage=1,mode="normal",art=false){
  const w=rarityRow(stage,mode,art);let r=_globalRng.next()*100;
  for(let i=0;i<RARITIES.length;i++){r-=w[i];if(r<0)return RARITIES[i]}
  return RARITIES[RARITIES.length-1];
}
// v6.6.5: Equipment creation with new per-slot stat tables
function makeEquip(stage=1,mode="normal",opt={}){
  // v1.0.7: opt.rarity / opt.slot / opt.setId fix those parts (Hunt drops, Hunt Essence shop)
  const rarity=opt.rarity||rollRarity(stage,mode);const ri=RARITIES.indexOf(rarity);const cfg=RARITY_CONFIG[rarity];
  const er=equipRNG(uid());const slotDef=(opt.slot&&EQUIP_SLOTS.find(x=>x.id===opt.slot))||er.pick(EQUIP_SLOTS);
  const mainPool=SLOT_MAIN[slotDef.id];const mainStat=er.pick(mainPool);
  const mr=BASE_MAIN[rarity][mainStat]||[100,200];const mainVal=rng(mr[0],mr[1]);
  // Substats: filter out mainstat, ensure no duplicates
  const subPool=shuffle(SLOT_SUBS[slotDef.id].filter(s=>s!==mainStat));
  const totalSubs=rarity==="epic"?4:cfg.subCount;
  const allSubStats=subPool.slice(0,Math.min(totalSubs,subPool.length)).map(k=>{
    const sr=BASE_SUB[rarity][k]||[10,20];return{key:k,val:rng(sr[0],sr[1]),rolls:0}});
  // v6.6.5: Only active equipment sets (exclude removed vitality)
  const activeSetPool=EQUIP_SETS.filter(s=>s.id!=="vitality"&&s.b2);
  const setId=opt.setId||er.pick(activeSetPool).id;
  const names=["Common","Uncommon","Rare","Epic","Legendary","Mythic"];
  return{id:uid(),type:"equip",slot:slotDef.id,slotName:slotDef.name,rarity,icon:SLOT_ICON[slotDef.id],
    displayName:`${names[ri]} ${slotDef.name}`,mainStat,mainVal,allSubStats,level:0,cp:R_CP[rarity],setId,locked:false};
}
function getVisibleSubCount(e){
  const cfg=RARITY_CONFIG[e.rarity];if(!cfg)return 0;
  if(e.rarity==="epic")return e.level>=12?4:3;
  return cfg.subCount;
}
// v6.3: Gear Score for quick comparison
// v1.1.4: Gear score counts every line in one unit — 10 points for a full upgrade roll of its stat, up to 40 for the main stat. A good Mythic +15 reaches about 120.
// (It used to add HP points to percentages, so a helmet scored six times a ring.)
function calcGearScore(e){
  if(!e||e.type!=="equip")return 0;
  const T=MAINSTAT_TABLE[e.mainStat];let sc=(T?mainStatValue(e)/T[15]:.5)*40;
  (e.allSubStats||[]).slice(0,getVisibleSubCount(e)).forEach(s=>{sc+=subStatValue(e,s)/(STAT_INCREASE[s.key]?.[1]||9)*10});
  return Math.round(sc);
}

function makeMartialItem(stage=1,mode="normal"){
  const pool=MARTIAL_SCHOOLS;const sc=_globalRng.pick(pool);
  let rarity=rollRarity(stage,mode,true);
  return{id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity,scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
    moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP[rarity]*4};
}
function makeSkillBook(tier){return{id:uid(),type:"special",subtype:"skillbook",tier,stackable:true,name:`Manual ${tier}`,icon:SKILLBOOK_ICONS[tier-1],rarity:["uncommon","rare","epic"][tier-1],desc:`Upgrade S${tier} of equipped art`,cp:0}}
function makeEnhanceStone(){return{id:uid(),type:"special",subtype:"enhance_stone",stackable:true,name:"Enhance Stone",icon:"\uE05F",rarity:"epic",desc:"Every line of a +15 piece +8%, once",cp:0}}
function makeReforgeStone(){return{id:uid(),type:"special",subtype:"reforge_stone",stackable:true,name:"Reforge Stone",icon:"\uE060",rarity:"rare",desc:"Reroll 1 sub on +15 gear",cp:0}}
function addToInv(inv,item){
  if(item.stackable){
    const key=item.subtype==="skillbook"?`${item.subtype}_${item.tier}`:item.subtype;
    const ex=inv.find(x=>{const xk=x.subtype==="skillbook"?`${x.subtype}_${x.tier}`:x.subtype;return x.stackable&&xk===key});
    if(ex)return inv.map(x=>x.id===ex.id?{...x,count:(x.count||1)+(item.count||1)}:x);
  }
  return[...inv,{...item,count:item.count||1}];
}
// v1.1.4 — reforging. A line has a quality: where its value lies between the least and the most it could have rolled (start roll + its upgrades).
// The quality the line had before its first reforge is the ceiling for ever; each reforge draws a new quality from 0 to that ceiling and writes it in the
// scale of the chosen stat, rounded down. So the first reforge onwards the line can never be worth more than the original.
function lineRange(rarity,key,rolls){const b=BASE_SUB[rarity]?.[key],i=STAT_INCREASE[key];if(!b||!i)return[1,1];return[b[0]+rolls*i[0],b[1]+rolls*i[1]]}
function lineQuality(rarity,sub){const[lo,hi]=lineRange(rarity,sub.key,sub.rolls||0);return hi>lo?clamp((sub.val-lo)/(hi-lo),0,1):1}
const reforgeCeil=(e,i)=>e.reforgedSub===i&&typeof e.rfQ==="number"?e.rfQ:lineQuality(e.rarity,e.allSubStats[i]);
function reforgeRange(e,i,key){const[lo,hi]=lineRange(e.rarity,key,e.allSubStats[i].rolls||0);return[lo,Math.floor(lo+(hi-lo)*reforgeCeil(e,i))]}
// v1.1.6: the first reforge that changes the stat is a free choice; from then on the line only moves between the stat it had and the one it was given (rfK).
// Pieces reforged before v1.1.6 have no rfK yet, so they get that free choice once more
function canReforge(e,i,key){return!!(e&&(!e.rfK||e.rfK.includes(key))&&e.type==="equip"&&e.level>=15&&e.allSubStats?.[i]&&(e.reforgedSub==null||e.reforgedSub===i)&&key!==e.mainStat&&STAT_INCREASE[key]&&!e.allSubStats.some((s,j)=>j!==i&&s.key===key))}
function reforgeLine(e,i,key,rnd){const q=reforgeCeil(e,i),[lo,hi]=lineRange(e.rarity,key,e.allSubStats[i].rolls||0);
  return{...e,reforgedSub:i,rfQ:q,...(!e.rfK&&key!==e.allSubStats[i].key?{rfK:[e.allSubStats[i].key,key]}:{}),allSubStats:e.allSubStats.map((s,j)=>j===i?{...s,key,val:Math.floor(lo+(hi-lo)*q*rnd)}:s)}}
function makeBreakthroughPill(stage){
  const rank=clamp(Math.floor((stage-1)/2),0,8);
  return{id:uid(),type:"special",subtype:"pill",name:PILL_NAMES[rank],icon:PILL_ICONS[rank],rarity:RARITIES[Math.min(rank+1,5)],rank,desc:`Rank-up: ${REALMS[rank]} → ${REALMS[rank+1]||"???"}`,cp:0};
}
// v1.1.2f: gear is named by its slot and set ("Helmet · Dragon"); rarity has its own tag, so it is not repeated in the name
function gearLabel(it){if(!it)return"";if(it.type!=="equip")return it.displayName||it.name||"";
  const sd=EQUIP_SLOTS.find(x=>x.id===it.slot);const st=it.setId&&SET_MAP[it.setId];return st?`${sd?.name||it.slotName||""} · ${st.name}`:(sd?.name||it.slotName||it.displayName||"")}
