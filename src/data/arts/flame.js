{const{set,add,less,all,crit,area,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"flame",name:"Flame Palm",color:"#ff7733",scaleStat:"atk_elem",tags:["tag-atk","tag-dot"],
    desc:"Sets enemies on Burn with every strike and adds one heavy single hit.",moves:[
    {id:"f1",name:"Flame Strike",icon:"\uE004",type:"burn",power:1.17,cd:0,aoe:false,desc:"Ignite 3t burn (ATK+Elem). Pre-heal 3%",eff:"burn",effChance:100,proactiveHeal:3},
    {id:"f2",name:"Meteor Palm",icon:"\uE005",type:"heavy",power:2.03,cd:4,aoe:false,desc:"Heavy single hit (ATK+Elem)",eff:null},
    {id:"f3",name:"Inferno Rain",icon:"\uE006",type:"semi_aoe_burn",power:1.92,cd:7,aoe:false,semiAoe:2,desc:"Hit 2 targets (ATK+Elem). 85% Burn.",eff:"burn",effChance:85}],
  branches:
    art(
      tbl(["Scorch",18,"Ember",half(add("burnDur",1,3))],["Blaze",28,"Melt",half(add("defShred",25))],["Inferno",50,"Ignition",set({detonates:true})]),
      tbl(["Impact",15,"Shatter",half(crit(10,20))],["Devastate",30,"Execute",half(add("execute",80))],["Obliterate",50,"Meteor Shower",all(less(2,2),area(-10))]),
      tbl(["Wildfire",15,"Spread",half(add("burnDur",1,3))],["Firestorm",25,"Ash",half(add("defShred",20))],["Apocalypse",45,"Purgatory",half(all(less(2,2),add("burnDur",2,3)))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["burn",25,60],["bonusCritD",15,35],["defShred",8,18]]})}
