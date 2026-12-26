{const{set,add,less,all,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"blood",name:"Blood Fang",color:"#cc2222",scaleStat:"hp",tags:["tag-hp","tag-atk"],
    desc:"Heals through Lifesteal, then pays an HP Cost for one huge hit.",moves:[
    {id:"b1",name:"Blood Bite",icon:"\uE019",type:"drain",power:1.65,cd:0,aoe:false,desc:"Drain 18% DMG (HP). Pre-heal 3%",eff:null,proactiveHeal:3},
    {id:"b2",name:"Blood Wave",icon:"\uE01A",type:"aoe_drain",power:1.16,cd:5,aoe:true,desc:"AoE drain (maxHP)",eff:null},
    {id:"b3",name:"Sacrifice",icon:"\uE01B",type:"sacrifice",power:4.2,cd:8,aoe:false,desc:"Sacrifice 20% HP → big DMG",eff:null}],
  branches:
    art(
      tbl(["Fang",18,"Bleed",add("drainPct",5,18)],["Predator",28,"Hunger",add("drainPct",10,18)],["Apex",50,"Vampiric",half(all(set({healOnKill:true}),add("drainPct",8,18)))]),
      tbl(["Crimson",15,"Tide",add("drainPct",8,12)],["Blood Bath",25,"Life Tap",add("selfHeal",8)],["Tsunami",45,"Bloodlust",half(less(2))]),
      tbl(["Offering",15,"Blood Price",half(add("hpCostReduce",8))],["Immolate",30,"Martyr",half(add("bonusCritD",45))],["Ragnarok",50,"Phoenix Blood",set({revive:true})])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["lifestealBonus",3,8],["selfHeal",1,4],["execute",20,40]]})}
