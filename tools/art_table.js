#!/usr/bin/env node
// v1.1.6e — who beats whom: every martial art against every other one, AI against AI, by the rules of the duel.
//   node tools/art_table.js [rounds=12] [part=0] [parts=1] [--fused] [--foes=8] [--root=folder of another version] > table.json
// --fused: the 121 fused arts (Phantom Severance cannot be fused); --foes: each meets that many others a round, drawn at random, instead of all of them.
// Both heroes are level 100 with the same faction, gear, blessings and proficiency, skills at 15; only the art differs. Gear, blessings and the branches of the skills change
// from round to round, so a round shows the art and not one lucky build. Every pair fights from both places, for whoever moves first has a small advantage.
const L=require("./lab.js");const arg=process.argv.slice(2),num=arg.filter(x=>/^\d+$/.test(x)).map(Number),[rounds=12,part=0,parts=1]=num,fused=arg.includes("--fused"),root=(arg.find(x=>x.startsWith("--root="))||"").slice(7)||undefined,foes=+(arg.find(x=>x.startsWith("--foes="))||"").slice(7)||0;
const E=L.engine(root);E.seedEngine({uidPrefix:"t",world:1,user:1});const ids=E.MARTIAL_SCHOOLS.map(s=>s.id),arts=fused?ids.filter(a=>a!=="phantom").flatMap(a=>ids.filter(b=>b!=="phantom").map(b=>[a,b])):ids.map(a=>[a]);
const SETS=E.EQUIP_SETS.map(s=>s.id).filter(x=>x!=="vitality");
function fight(a,b,seed){let s=E.newDuel(a,E.heroCard(b),{seed}),n=0;while(s.phase==="combat"&&n++<500)s=E.executeSkill(s,E.autoChoose(s).mi);return{win:s.pvpResult&&s.pvpResult.win?1:0,n}}
const N=arts.length,W=arts.map(()=>Array(N).fill(0)),G=arts.map(()=>Array(N).fill(0));let first=0,all=0,turns=0;
for(let r=0;r<rounds;r++){if(r%parts!==part)continue;const D=L.dice(9001+r*7919),base=L.randomHero(E,D,{cl:100});
  base.masteryLv=100;base.equips=E.EQUIP_SLOTS.map((s,i)=>{let e=E.withDice(D.int(1,2e9),()=>E.makeEquip(200,"endless",{rarity:"legend",slot:s.id,setId:SETS[(r+(i<4?0:5))%SETS.length]}));e={...e,q:D.int(1,2e9)};for(let z=15;z--;)e=E.upGear(e)||e;return e});
  const H=arts.map(([a,b])=>{const m=L.makeArt(E,a,b||null,{rarity:"mythic",lv:15,pick:(i,l,o)=>D.pick(o)});return m&&{...base,martial:m}});
  for(let i=0;i<N;i++)for(const j of foes?D.mix(arts.map((_,k)=>k)).slice(0,foes):arts.keys()){if(i===j||!H[i]||!H[j])continue;const x=fight(H[i],H[j],D.int(1,2e9));W[i][j]+=x.win;W[j][i]+=1-x.win;G[i][j]++;G[j][i]++;first+=x.win;all++;turns+=x.n}}
console.log(JSON.stringify({ver:E.ENGINE_VER,rounds,part,parts,arts:arts.map(x=>x.join("+")),names:Object.fromEntries(E.MARTIAL_SCHOOLS.map(s=>[s.id,s.name])),W,G,first,all,turns}));
