MARTIAL_SCHOOLS.push({id:"phantom",name:"Phantom Severance",color:"#9944cc",scaleStat:"atk",special:true,
  tags:["tag-atk","tag-cc","tag-utility"],
  desc:"A special first-tier art that cannot be fused. Summons a Shadow Clone to take hits, stacks Afterimage, then sets off a Clone Bomb on all enemies.",
  moves:[
    {id:"ps1",name:"Phantom Slash",icon:"\uE022",type:"phantom_s1",power:1.55,cd:0,aoe:false,
      desc:"110% ATK single. 30% Afterimage (45% if target has stacks).",eff:"afterimage",effChance:30},
    {id:"ps2",name:"Spectral Infusion",icon:"\uE023",type:"phantom_s2",power:2.3,cd:2,aoe:false,
      desc:"Req: Clone active. 90% ATK single. Charges Clone HP.",eff:null,effChance:0,reqClone:true},
    {id:"ps3",name:"Phantom Rupture",icon:"\uE024",type:"phantom_s3",power:0,cd:0,aoe:false,
      desc:"Dual-cast. No Clone → Summon (no CD). Clone active → Detonate AoE (CD:5).",eff:null,effChance:0}
  ],
  branches:{
    0:{
      5:[
        {n:"Lingering Echo",d:"Afterimage dur +1t, chance +5%",f:m=>({...m,bonusAiDur:1,effChance:(m.effChance||30)+5})},
        {n:"Phantom Mark",d:"Clone Bomb +8% dmg per Afterimage",f:m=>({...m,bonusCloneBombPct:8})}
      ],
      10:[
        {n:"Echo Accumulation",d:"If target ≥2 Afterimage: S1 +25% crit",f:m=>({...m,echoCritBonus:25})},
        {n:"Residual Pressure",d:"Each Afterimage stack: -5% target dmg (max -15%)",f:m=>({...m,afterimageDmgReduce:5})}
      ],
      15:[
        {n:"Fractured Echo",d:"At 3 stacks: bonus 50% ATK hit",f:m=>({...m,fracturedEchoBonus:50})},
        {n:"Echo Spread",d:"40% chance to spread Afterimage",f:m=>({...m,echoSpreadChance:40})}
      ]
    },
    1:{
      5:[
        {n:"Overcharge Infusion",d:"Clone HP gain +20%",f:m=>({...m,cloneHpMult:1.2})},
        {n:"Stabilized Infusion",d:"S2 gives Clone shield = 10% max HP",f:m=>({...m,cloneShieldPct:10})}
      ],
      10:[
        {n:"Explosive Growth",d:"HP gain +10% from Clone missing HP",f:m=>({...m,cloneMissingHpBonus:10})},
        {n:"Healing Transfer",d:"30% S2 dmg → Clone heal",f:m=>({...m,cloneHealPct:30})}
      ],
      15:[
        {n:"Overload Threshold",d:"Clone HP≥150% base: bomb +25%",f:m=>({...m,overloadBombBonus:25})},
        {n:"Extended Clone",d:"Clone +1 turn, Immortality restores +10% HP",f:m=>({...m,bonusCloneDur:1,immortalHealPct:10})}
      ]
    },
    2:{
      5:[
        {n:"Violent Detonation",d:"Explosion mult 1.6→1.85",f:m=>({...m,bombMult:1.85})},
        {n:"Anchored Phantom",d:"Clone -15% dmg taken",f:m=>({...m,cloneDmgReduce:15})}
      ],
      10:[
        {n:"Chain Rupture",d:"≥3 enemies: +30% splash",f:m=>({...m,chainSplashBonus:30})},
        {n:"Gravitational Collapse",d:"Enemies attacking Clone get ATK Down",f:m=>({...m,cloneAtkDown:true})}
      ],
      15:[
        {n:"Cataclysm Burst",f:m=>({...m,deathBombPct:100,bombMult:+((m.bombMult||1.6)+.25).toFixed(2)})},
        {n:"Phantom Inheritance",f:m=>({...m,detonateShieldPct:20,detonateShieldCap:10,detonateAtkUp:true})}
      ]
    }
  }
});
