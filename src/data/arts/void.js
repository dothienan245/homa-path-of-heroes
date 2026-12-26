{const{set,add,less,crit,eff2,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"void",name:"Void Step",color:"#cc88ff",scaleStat:"spd",tags:["tag-spd","tag-crt","tag-eff"],
    desc:"SPD-based strikes that ignore DEF (Pierce) and grant Dodge.",moves:[
    {id:"v1",name:"Blink Strike",icon:"\uE007",type:"pierce",power:0.73,cd:0,aoe:false,desc:"Pierce all DEF (SPD)",eff:null},
    {id:"v2",name:"Void Clone",icon:"\uE008",type:"dodge_pierce",power:0.79,cd:5,aoe:false,desc:"Dodge next + pierce (SPD). Shield 6%HP",eff:null,proactiveShield:6},
    {id:"v3",name:"Space Rift",icon:"\uE009",type:"aoe_pierce",power:2.1,cd:7,aoe:true,desc:"AoE pierce (SPD). CR delay",eff:"cr_delay",effChance:60}],
  branches:
    art(
      tbl(["Phase",18,"Flicker",half(crit(10,20))],["Warp",28,"Mirage",add("crPush",15)],["Dimension",50,"Shadow Kill",half(add("bonusCritD",50))]),
      tbl(["Blur",15,"Afterimage",set({doubleDodge:true})],["Vanish",25,"Stealth",half(add("bonusCritD",40))],["Phantom",45,"Assassinate",less(2)]),
      tbl(["Tear",15,"Warp Field",half(add("effChance",30))],["Rift",30,"Collapse",half(eff2("stun",25))],["Oblivion",50,"Event Horizon",less(3,2)])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["defIgnore",15,30],["proactiveShield",1,5],["crDelay",8,20]]})}
