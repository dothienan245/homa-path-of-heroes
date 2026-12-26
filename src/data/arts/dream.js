// v6.4.4.2: Dream Demon — EFF% scaling, effect rhythm specialist
{const{set,add,less,all,eff2,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"dream",name:"Dream Demon",color:"#dd66dd",scaleStat:"atk_elem",tags:["tag-eff","tag-cc"],
    desc:"Wears enemies down with SPD Down, ATK Down and Stun.",moves:[
    {id:"dr1",name:"Nightmare",icon:"\uE01F",type:"chaos",power:1.98,cd:0,aoe:false,desc:"Psychic strike (ATK+EFF). 25% SPD Down",eff:"spd_down",effChance:25},
    {id:"dr2",name:"Dream Weave",icon:"\uE020",type:"aoe_chaos",power:1.09,cd:4,aoe:true,desc:"AoE psychic (ATK+EFF). 35% ATK Down. Shield 5%HP",eff:"atk_down",effChance:35,proactiveShield:5},
    {id:"dr3",name:"Mind Shatter",icon:"\uE021",type:"aoe_stun",power:1.74,cd:7,aoe:true,desc:"AoE burst. 35% Stun + Heal Block",eff:"stun",effChance:35}],
  branches:
    art(
      tbl(["Haunt",18,"Dread",half(add("bonusEff",20))],["Terror",28,"Paranoia",half(add("effChance",35))],["Insomnia",50,"Madness",half(set({multiDebuff:true}))]),
      tbl(["Veil",15,"Confuse",half(add("effChance",30))],["Illusion",25,"Mirage",half(add("crDelay",20))],["Phantom",45,"Sleep Walk",half(less(2))]),
      tbl(["Psyche",15,"Fear",add("effChance",20)],["Delirium",30,"Hex",half(eff2("heal_block",60))],["Oblivion",50,"Dream Cage",all(add("effChance",15),less(2,2))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["spd_down",12,30],["atkDebuff",8,18],["stun",5,15]]})}
