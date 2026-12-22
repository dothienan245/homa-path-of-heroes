// Get T2 skills for a pair of schools (by index)
function getT2Skills(idxA,idxB){
  const a=Math.min(idxA,idxB),b=Math.max(idxA,idxB);
  return T2_SKILL_LIB[`${a}_${b}`]||[];
}

// v6.6.5: Skill tag generator
// v1.0.7: skill tags = how the skill targets (Single, AoE, Semi-AoE, Burst) + the effects it applies, named as in the effect table
const DEFAULT_S1={id:"atk_basic",name:"Action",icon:"\uE025",type:"atk",power:1.0,cd:0,aoe:false,desc:"Basic attack. Available when no martial art equipped.",eff:null,effChance:0};

