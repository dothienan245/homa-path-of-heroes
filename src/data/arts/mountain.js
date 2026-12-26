// v6.4.4.2: Mountain Wall strengthened — higher base power, shield on Stone Skin
// v6.6.5: REVAMP Mountain Wall — S2 active DEF heal, S3 semi-AoE with conditional shield
{const{set,add,less,all,half,tbl,art}=ART_KIT;
MARTIAL_SCHOOLS.push({id:"mountain",name:"Mountain Wall",color:"#aa8855",scaleStat:"def",tags:["tag-def","tag-hp"],
    desc:"DEF-based hits and a Shield from DEF; a landed Stun gives another Shield.",moves:[
    {id:"m1",name:"Stone Slam",icon:"\uE013",type:"def_atk",power:2.94,cd:0,aoe:false,desc:"Heavy DEF hit (DEF+ATK)",eff:null},
    {id:"m2",name:"Fortify",icon:"\uE014",type:"def_shield",power:0,cd:2,aoe:false,desc:"Shield %DEF. DEF Up 2t.",eff:"def_up",effChance:100,defShieldPct:80},
    {id:"m3",name:"Earthshatter",icon:"\uE015",type:"semi_aoe_stun",power:1.18,cd:6,aoe:false,semiAoe:2,desc:"Hit up to 2 enemies (DEF+ATK). 40% Stun. If stun lands, gain shield %DEF.",eff:"stun",effChance:40,stunShieldPct:50}],
  branches:
    art(
      tbl(["Boulder",18,"Crush",half(add("defIgnore",20))],["Landslide",28,"Provoke",half(all(set({provoke:50}),_pow(10)))],["Earthquake",50,"Colossus",add("hpScale",4)]),
      tbl(["Granite",m=>({...m,defShieldPct:Math.round(m.defShieldPct*1.2)}),"Endure",set({buffDur:3})],["Diamond",m=>({...m,defShieldPct:Math.round(m.defShieldPct*1.3)}),"Absorb",add("healPct",10)],["Immovable",m=>({...m,defShieldPct:Math.round(m.defShieldPct*1.5)}),"Rebirth",set({revive:true})]),
      tbl(["Rumble",15,"Quake",half(add("effChance",15))],["Seismic",25,"CR Delay",half(add("crDelay",30))],["Tectonic",45,"World End",half(less(3,2))])),
  // as the second art of a fusion: [what it adds, on S1, on S2 and S3], one for each of its skills
  riders:[["defIgnore",15,30],["proactiveShield",1,5],["stun",5,15]]})}
