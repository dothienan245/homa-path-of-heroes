// the fused skills of main art A and second art B (by index; v1.1.5b: the order counts)
function getT2Skills(idxA,idxB){return T2_SKILL_LIB[`${idxA}_${idxB}`]||[]}

// v6.6.5: Skill tag generator
// v1.0.7: skill tags = how the skill targets (Single, AoE, Semi-AoE, Burst) + the effects it applies, named as in the effect table
const DEFAULT_S1={id:"atk_basic",name:"Action",icon:"\uE025",type:"atk",power:1.0,cd:0,aoe:false,desc:"Basic attack. Available when no martial art equipped.",eff:null,effChance:0};

