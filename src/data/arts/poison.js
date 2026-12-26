// v6.6.5: REVAMP Poison Mist — S2 stacking poison, S3 detonate TRUE DAMAGE
{const{set,add,less,all,eff2,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"poison",name:"Poison Mist",color:"#88ff44",scaleStat:"atk_elem",tags:["tag-dot","tag-eff"],
    desc:"Stacks Poison, then a Detonate turns every debuff into true damage.",moves:[
    {id:"p1",name:"Venom Strike",icon:"\uE010",type:"poison",power:1.28,cd:0,aoe:false,desc:"Poison 4t (ATK+Elem)",eff:"poison",effChance:100},
    {id:"p2",name:"Toxic Injection",icon:"\uE011",type:"stack_poison",power:0.45,cd:3,aoe:false,desc:"Apply stacking poison (can stack 5x). 100% chance.",eff:"poison",effChance:100,stackable:true,maxStacks:5},
    {id:"p3",name:"Plague Detonate",icon:"\uE012",type:"detonate",power:2.41,cd:6,aoe:true,desc:"Detonate ALL debuffs on all enemies. TRUE DMG scales with debuff count. Ignores DEF.",eff:null,detonateAll:true}],
  branches:
    art(
      tbl(["Toxin",18,"Numb",half(eff2("spd_down",40))],["Viper",28,"Corrode",half(add("defShred",30))],["Lethal",50,"Pandemic",half(set({spreadPoison:true}))]),
      tbl(["Gas",15,"Miasma",half(add("poisonDur",2,3))],["Toxic",25,"Weaken",add("atkDebuff",20)],["Blight",all(_pow(45),less(1)),"Suffocate",less(2)]),
      tbl(["Eruption",15,"Decay",set({debuffMult:.5})],["Pandemic",30,"Necrosis",half(all(set({keepPoison:true}),_pow(10)))],["Extinction",50,"Omega Plague",half(less(3,2))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["poison",10,40],["atkDebuff",8,18],["defShred",8,18]]})}
