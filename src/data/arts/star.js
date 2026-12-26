{const{add,less,all,crit,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"star",name:"Star Gate",color:"#ffee44",scaleStat:"spd",tags:["tag-spd","tag-atk"],
    desc:"SPD-based burst that ignores DEF (Pierce) and ends in a huge hit on all enemies.",moves:[
    {id:"s1",name:"Star Fall",icon:"\uE016",type:"pierce",power:1.05,cd:0,aoe:false,desc:"Pierce DEF (SPD). Shield 4%HP",eff:null,proactiveShield:4},
    {id:"s2",name:"Galaxy",icon:"\uE017",type:"aoe_pierce",power:1.16,cd:4,aoe:true,desc:"AoE pierce (SPD)",eff:null},
    {id:"s3",name:"Supernova",icon:"\uE018",type:"aoe_nuke",power:2.43,cd:9,aoe:true,desc:"Massive AoE nuke (SPD)",eff:null}],
  branches:
    art(
      tbl(["Meteor",18,"Twinkle",half(crit(10,20))],["Comet",28,"Light Speed",add("spdBonus",15)],["Celestial",50,"Black Hole",half(add("crDelay",35))]),
      tbl(["Nova",15,"Cosmic Ray",half(crit(10,20))],["Pulsar",25,"Gravity",half(add("crDelay",30))],["Quasar",45,"Wormhole",half(less(2))]),
      tbl(["Gamma",15,"Flare",half(add("bonusCritD",25))],["Hypernova",30,"Collapse",half(add("bonusCritD",40))],["Big Bang",all(_pow(50),less(3,3)),"Infinity",half(all(add("bonusCritD",50),less(3,3)))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["defIgnore",15,30],["bonusCrit",8,20],["bonusCritD",15,35]]})}
