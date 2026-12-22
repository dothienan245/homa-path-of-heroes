// EQUIPMENT CREATION
function rollRarity(stage=1,mode="normal"){
  const boost=(mode==="endless"?3:0)+Math.floor((stage-1)/3);
  const w=[40,24,18,11,5,2].map((v,i)=>i===0?v:Math.min(v+boost,45));
  w[0]=Math.max(6,100-w.slice(1).reduce((a,b)=>a+b,0));
  const tot=w.reduce((a,b)=>a+b,0);let r=_globalRng.next()*tot;
  for(let i=0;i<RARITIES.length;i++){r-=w[i];if(r<=0)return RARITIES[i]}
  return RARITIES[0];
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
// v6.6.5: Gear score based on actual stat value contribution
function calcGearScore(e){
  if(!e||e.type!=="equip")return 0;
  const mainV=mainStatValue(e);
  // v6.6.7: SPD valued by tier breakpoint contribution instead of linear
  const spdMult=e.mainStat==="spd"?1.5:1; // SPD less extreme than before (was 2x)
  const mainScore=["critR","critD"].includes(e.mainStat)?mainV*1.5:e.mainStat==="spd"?mainV*spdMult:mainV;
  const vis=getVisibleSubCount(e);
  let score=mainScore*1.2;
  (e.allSubStats||[]).slice(0,vis).forEach(s=>{
    // v6.6.7: SPD substats valued by tier threshold proximity
    const mult=s.key==="spd"?1.8:s.key.includes("Pct")?1.5:1;
    score+=s.val*mult});
  const ri=RARITIES.indexOf(e.rarity);score*=(1+ri*0.15);
  if(e.setId)score*=1.1;
  return Math.round(score);
}

function makeMartialItem(stage=1,mode="normal"){
  const pool=MARTIAL_SCHOOLS;const sc=_globalRng.pick(pool);
  let rarity=rollRarity(stage,mode);
  return{id:uid(),type:"martial",schoolId:sc.id,name:sc.name,color:sc.color,rarity,scaleStat:sc.scaleStat,desc:sc.desc,tags:sc.tags||[],
    moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m})),level:0,fusionCount:0,cp:R_CP[rarity]*4};
}
function makeSkillBook(tier){return{id:uid(),type:"special",subtype:"skillbook",tier,stackable:true,name:`Manual ${tier}`,icon:SKILLBOOK_ICONS[tier-1],rarity:["uncommon","rare","epic"][tier-1],desc:`Upgrade S${tier} of equipped art`,cp:0}}
function makeEnhanceStone(){return{id:uid(),type:"special",subtype:"enhance_stone",stackable:true,name:"Enhance Stone",icon:"\uE05F",rarity:"epic",desc:"Enhance +15 gear: boost all stats",cp:0}}
function makeReforgeStone(){return{id:uid(),type:"special",subtype:"reforge_stone",stackable:true,name:"Reforge Stone",icon:"\uE060",rarity:"rare",desc:"Reroll 1 sub on +15 gear",cp:0}}
function addToInv(inv,item){
  if(item.stackable){
    const key=item.subtype==="skillbook"?`${item.subtype}_${item.tier}`:item.subtype;
    const ex=inv.find(x=>{const xk=x.subtype==="skillbook"?`${x.subtype}_${x.tier}`:x.subtype;return x.stackable&&xk===key});
    if(ex)return inv.map(x=>x.id===ex.id?{...x,count:(x.count||1)+(item.count||1)}:x);
  }
  return[...inv,{...item,count:item.count||1}];
}
function makeBreakthroughPill(stage){
  const rank=clamp(Math.floor((stage-1)/2),0,8);
  return{id:uid(),type:"special",subtype:"pill",name:PILL_NAMES[rank],icon:PILL_ICONS[rank],rarity:RARITIES[Math.min(rank+1,5)],rank,desc:`Rank-up: ${REALMS[rank]} → ${REALMS[rank+1]||"???"}`,cp:0};
}
// v1.1.2f: gear is named by its slot and set ("Helmet · Dragon"); rarity has its own tag, so it is not repeated in the name
function gearLabel(it){if(!it)return"";if(it.type!=="equip")return it.displayName||it.name||"";
  const sd=EQUIP_SLOTS.find(x=>x.id===it.slot);const st=it.setId&&SET_MAP[it.setId];return st?`${sd?.name||it.slotName||""} · ${st.name}`:(sd?.name||it.slotName||it.displayName||"")}
