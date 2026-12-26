{const{add,less,all,eff2,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"heaven",name:"Heaven Canon",color:"#ff44aa",scaleStat:"hp",tags:["tag-hp"],
    desc:"Damage from max HP that heals you through Lifesteal.",moves:[
    {id:"h1",name:"Soul Drain",icon:"\uE00D",type:"drain",power:1.89,cd:0,aoe:false,desc:"Drain 15% DMG as HP (maxHP)",eff:null},
    {id:"h2",name:"Death Coil",icon:"\uE00E",type:"aoe_dot",power:0.94,cd:4,aoe:true,desc:"AoE DoT (maxHP)",eff:"poison",effChance:80},
    {id:"h3",name:"Heaven Maw",icon:"\uE00F",type:"true_drain",power:1.37,cd:8,aoe:true,desc:"AoE drain all (maxHP)",eff:null}],
  branches:
    art(
      tbl(["Siphon",18,"Leech",half(add("drainPct",5,18))],["Devour",30,"Regen",add("regen",5)],["Consume",50,"Soul Link",half(all(add("drainPct",10,18),add("regen",3)))]),
      tbl(["Curse",15,"Decay",half(all(add("effChance",20),add("poisonDur",1,3)))],["Plague",25,"Weakness",half(add("atkDebuff",15))],["Pestilence",45,"Death Mark",half(less(2))]),
      tbl(["Abyss",15,"Deep Drain",add("drainPct",7,12)],["Void Maw",30,"Soul Rip",half(eff2("heal_block",60))],["Rapture",50,"Eternity",half(less(3,2))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["lifestealBonus",3,8],["poison",10,40],["selfHeal",1,4]]})}
