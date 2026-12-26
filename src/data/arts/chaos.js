{const{set,add,less,eff2,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"chaos",name:"Chaos Void",color:"#aa44ff",scaleStat:"atk",tags:["tag-cc","tag-eff"],
    desc:"ATK hits that Stun, push enemies back with CR Delay and drain all enemies at once.",moves:[
    {id:"c1",name:"Chaos Bolt",icon:"\uE01C",type:"chaos",power:1.58,cd:0,aoe:false,desc:"Random (ATK). 20% Stun/Burn",eff:"stun",effChance:20},
    {id:"c2",name:"Entropy",icon:"\uE01D",type:"aoe_chaos",power:1.5,cd:5,aoe:true,desc:"AoE random (ATK). CR delay",eff:"cr_delay",effChance:50},
    {id:"c3",name:"Singularity",icon:"\uE01E",type:"true_drain",power:2.05,cd:9,aoe:true,desc:"AoE drain (ATK). 30% Stun",eff:"stun",effChance:30}],
  branches:
    art(
      tbl(["Flux",18,"Madness",half(add("bonusEff",20))],["Disorder",28,"Insanity",half(add("effChance",20))],["Anarchy",50,"Void Rift",half(set({multiDebuff:true}))]),
      tbl(["Distortion",15,"Warp",half(add("effChance",30))],["Anomaly",25,"Time Stop",half(eff2("stun",20))],["Paradox",45,"Dim Rip",half(less(2,2))]),
      tbl(["Rift",15,"Gravity",half(add("effChance",15))],["Collapse",30,"Mind Break",half(add("bonusEff",20))],["Omega",50,"Reality Warp",half(set({multiDebuff:true}))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["stun",5,15],["crDelay",8,20],["lifestealBonus",3,8]]})}
