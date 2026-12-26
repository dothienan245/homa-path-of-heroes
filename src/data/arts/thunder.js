{const{add,less,all,eff,area,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"thunder",name:"Thunder Sword",color:"#66aaff",scaleStat:"atk",tags:["tag-atk","tag-cc"],
    desc:"Fast ATK damage that hits every enemy and can Stun them all.",moves:[
    {id:"t1",name:"Thunder Slash",icon:"\uE001",type:"atk",power:2.44,cd:0,aoe:false,desc:"Quick slash (ATK)",eff:null},
    {id:"t2",name:"Storm Wave",icon:"\uE002",type:"aoe_chain",power:0.76,cd:4,aoe:true,desc:"Chain AoE (ATK). 30% SPD Down. Pre-heal 5%",eff:"spd_down",effChance:30,proactiveHeal:5},
    {id:"t3",name:"Thunder Wrath",icon:"\uE003",type:"aoe_stun",power:1.18,cd:7,aoe:true,desc:"AoE + 40% Stun (ATK)",eff:"stun",effChance:40}],
  branches:
    art(
      tbl(["Surge",18,"Chain",half(eff("spd_down",35))],["Voltage",30,"Paralyze",half(eff("stun",20))],["Judgment",50,"Overload",area(40)]),
      tbl(["Wide Arc",15,"Slow Pulse",half(add("effChance",30))],["Cascade",25,"CR Delay",half(add("crDelay",20))],["Tempest",45,"Storm Eye",half(all(less(2),add("effChance",20)))]),
      tbl(["Thunder God",15,"Shock Wave",add("effChance",15)],["Wrath",30,"CR Push",half(add("crPush",30))],["Annihilation",50,"Perma-stun",all(add("effChance",20),less(2,2))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["bonusCrit",8,20],["spd_down",12,30],["stun",5,15]]})}
