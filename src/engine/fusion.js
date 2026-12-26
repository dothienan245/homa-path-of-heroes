// v1.0.7: why one art cannot go into fusion (null = it can)
function fusionBlock(a){
  if(!a)return null;
  if((a.fusionCount||0)>=MAX_FUSION||(a.tier||1)>=2)return `${a.name} is already T2`;
  if(SCHOOL_MAP[a.schoolId]?.special)return `${a.name} is a special art and cannot fuse`;
  if(MARTIAL_SCHOOLS.findIndex(s=>s.id===a.schoolId)<0)return `${a.name}: unknown school`;
  return null;
}
// v1.0.7: arts waiting in the fusion slots go back to the art library (used whenever a run is left)
function returnMergeSlots(s){
  const back=[s.mergeA,s.mergeB].filter(Boolean);
  return back.length?{...s,inventory:[...(s.inventory||[]),...back],mergeA:null,mergeB:null,selMergeSlot:null}:{...s,mergeA:null,mergeB:null,selMergeSlot:null};
}
function fuseSchools(a,b){
  // v6.4.4.2: New T2 Fusion — each art can only fuse once → T2
  // v1.0.7: a refused fusion (invalid:true) keeps both arts; only the 8% roll (failed:true) consumes them
  const why=fusionBlock(a)||fusionBlock(b);if(!a||!b)return{success:false,invalid:true,log:"Need 2 arts"};
  if(why)return{success:false,invalid:true,log:why};
  const idxA=MARTIAL_SCHOOLS.findIndex(s=>s.id===a.schoolId);
  const idxB=MARTIAL_SCHOOLS.findIndex(s=>s.id===b.schoolId);
  const t2pool=getT2Skills(idxA,idxB);
  if(!t2pool||t2pool.length===0)return{success:false,invalid:true,log:"No T2 skills for this pair"};
  // 8% failure chance
  if(_globalRng.chance(FUSE_FAIL))return{success:false,failed:true,log:"⚗ Fusion failed! Both arts consumed."};
  // Determine how many new skills (probability: 1 new=55%, 2 new=35%, 3 new=10%)
  const roll=_globalRng.next();
  const newCount=roll<FUSE_COUNT[0]?3:roll<FUSE_COUNT[1]?2:1;
  // Group T2 by slot
  const bySlot=[[],[],[]];
  t2pool.forEach(sk=>{const s=sk.parentA.slot;if(s>=0&&s<3)bySlot[s].push(sk)});
  // Pick which slots get new skills
  const slots=shuffle([0,1,2]).slice(0,newCount);
  // Build result moves: keep originals, replace selected slots with T2
  const srcA=a.baseMoves||a.moves;const srcB=b.baseMoves||b.moves;
  const resultMoves=srcA.map((m,i)=>{
    if(slots.includes(i)&&bySlot[i].length>0){
      const pick=_globalRng.pick(bySlot[i]);
      return{...pick,currentCd:0,skillLv:0,cd:i===0?0:pick.cd,id:uid()};
    }
    return{...m,currentCd:0,skillLv:0,id:uid()};
  });
  const maxRar=RARITIES[Math.min(RARITIES.indexOf(a.rarity),RARITIES.indexOf(b.rarity))];
  const nameA=SCHOOL_MAP[a.schoolId]?.name?.split(' ')[0]||a.name.slice(0,5);
  const nameB=SCHOOL_MAP[b.schoolId]?.name?.split(' ')[0]||b.name.slice(0,5);
  const t2Name=a.schoolId===b.schoolId?`${nameA} Mastery`:`${nameA}·${nameB}`;
  const result={...a,id:uid(),name:t2Name,fusionCount:1,rarity:maxRar,tier:2,
    schoolIdA:a.schoolId,schoolIdB:b.schoolId,
    moves:resultMoves,baseMoves:resultMoves.map(m=>({...m})),
    level:0,cp:Math.round((R_CP[maxRar]||1)*6),
    color:SCHOOL_MAP[b.schoolId]?.color||a.color};
  const flog=`✦ T2 FUSION! ${newCount} new skill${newCount>1?"s":""}: ${slots.map(s=>"S"+(s+1)).join("+")}`;
  sfx("fuse");return{success:true,result,log:flog};
}

