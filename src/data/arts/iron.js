{const{set,add,less,all,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"iron",name:"Iron Body",color:"#88ccff",scaleStat:"def",tags:["tag-def","tag-hp"],
    desc:"Holds the line with DEF Up and Regen, then Stuns enemies around you.",moves:[
    {id:"i1",name:"Iron Fist",icon:"\uE00A",type:"def_atk",power:3.44,cd:0,aoe:false,desc:"DEF punch (DEF+ATK)",eff:null},
    {id:"i2",name:"Iron Skin",icon:"\uE00B",type:"buff_def",power:0,cd:4,aoe:false,desc:"DEF Up 3t + Regen 2%HP/t",eff:"def_up",effChance:100,hpRegen:2},
    {id:"i3",name:"Quake Fist",icon:"\uE00C",type:"aoe_def",power:1.7,cd:8,aoe:true,desc:"AoE (DEF+ATK). 25% Stun",eff:"stun",effChance:25}],
  branches:
    art(
      tbl(["Temper",18,"Counter",add("counterChance",10)],["Harden",28,"Fortify",half(set({defScale:1.15}))],["Titan",50,"Unbreakable",half(add("dmgReduce",12))]),
      tbl(["Thick Skin",add("buffMult",.2,1),"Reflect",add("reflectPct",30)],["Fortress",add("buffMult",.3,1),"Taunt",all(set({taunt:true}),add("hpRegen",1.5))],["Aegis",all(add("buffMult",.5,1),less(2)),"Immunity",all(set({cleanse:true}),less(2))]),
      tbl(["Tremor",15,"Aftershock",add("effChance",15)],["Fissure",25,"CR Delay",half(add("crDelay",30))],["Cataclysm",45,"Earth Shatter",half(less(3,2))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["counterChance",4,6],["selfHeal",1,4],["stun",5,15]]})}
