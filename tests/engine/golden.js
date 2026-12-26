#!/usr/bin/env node
// v1.1.6e — sample battles. Every result of the engine is boiled down to one short mark; when a change of the code moves a single number anywhere, the mark differs.
//   node tests/engine/golden.js           compare with golden.json (about 20 seconds)
//   node tests/engine/golden.js --write   the rules were changed on purpose: write new marks (and raise ENGINE_VER or SRC_VER, see CLAUDE.md)
const fs=require("fs"),path=require("path"),crypto=require("crypto"),L=require("../../tools/lab.js"),FILE=path.join(__dirname,"golden.json");
const mark=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0,12);
function run(E){const out={};E.seedEngine({uidPrefix:"g",world:5,user:5});const take=s=>({...s,phase:"loot_ready",inventory:[],pendingLoot:[]});
  const see=s=>[s.phase,s.stage,s.wave,s.hp,s.shield,Math.round(s.pCR*1e6),s.combatSeq,s.clone?.hp||0,s._statDmgDealt,s._statHealed,s.enemies.map(e=>[e.hp,e.shield||0,Math.round((e.cr||0)*1e6),e.dotTurns||0,e.poisonStacks||0,e.stunned?1:0]),s.ghost?[s.ghost.hp,s.ghost.clone?.hp||0]:0];
  const item=e=>e&&(e.type==="equip"?[e.slot,e.rarity,e.mainStat,e.setId,e.level,e.allSubStats.map(x=>[x.key,x.val,x.rolls||0]),E.mainStatValue(e)]:e.type==="martial"?[e.schoolId,e.schoolIdB||0,e.rarity,e.moves.map(m=>[m.name,m.power,m.cd])]:[e.subtype,e.tier||0,e.count||1]);
  // Endless and Hunts, with the AI and with odd choices in between
  for(let k=0;k<420;k++){const D=L.dice(1000+k*7919),h=L.randomHero(E,D),ts="g"+k,g=D.pick(E.HUNT_GROUPS),p={...h,tk:E.newTicket(3,ts)},tr=[];
    let s=k%3===2?E.huntFarm(p,g.id,{diff:D.int(0,3),set:D.pick(g.sets),boss:D.int(0,g.bosses.length-1),seals:E.HUNT_SEALS.filter(()=>D.R()<.3).map(x=>x.id)},2):k%7===0?E.newRun({...p,storyCleared:false},"normal",D.int(1,10)):E.farmRun(p,D.int(1,h.cl*2),2);
    for(let n=0;n<700&&!["dead","farm_done","hunt_complete","victory"].includes(s.phase);n++){let v=null;if(D.R()<.15&&s.phase==="combat"&&s.pCR>=100){v=E.executeSkill({...s,targetIdx:D.pick(s.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0))},D.int(0,2))}
      if(!v||v.combatSeq===s.combatSeq)v=E.stepRun(s,E.autoChoose,x=>{tr.push(x.pendingLoot.map(item));return take(x)});s=v;tr.push(see(s))}
    out["battle "+k]=mark([tr,s.tk.log,s.tk.bs.map(b=>b.a)]);if(k%4===0)out["replay "+k]=mark(s.tk.bs.filter(b=>!b.x).map(r=>E.replayBattle(ts,JSON.parse(JSON.stringify(r)),JSON.parse(s.tk.cs.find(c=>c.h===r.c).i)).ok))}
  // duels and the season boss
  for(let k=0;k<220;k++){const D=L.dice(5e5+k*104729),a=E.heroCard(L.randomHero(E,D)),b=E.heroCard(L.randomHero(E,D)),seed=D.int(1,2e9),tr=[];
    let s=E.newDuel({},b,{atk:a,seed});for(let n=0;n<400&&s.phase==="combat";n++){const c=E.autoChoose(s);s=E.executeSkill({...s,targetIdx:c.targetIdx},c.mi);tr.push(see(s))}out["duel "+k]=mark([tr,s.pvp.acts,s.pvpResult,E.replayDuel({atk:a,def:b,seed,acts:s.pvp.acts}).res]);
    let z=E.newSeason({},{card:a,seed});const t2=[];for(let n=0;n<400&&z.phase==="combat";n++){const c=E.autoChoose(z);z=E.executeSkill(z,c.mi);t2.push(see(z))}out["season "+k]=mark([t2,z.sea.acts,z.seaResult])}
  // what drops, and what becomes of it
  for(let k=0;k<160;k++){const D=L.dice(9e6+k*15485863),t=[];for(const[mode,st,w,tw]of[["endless",D.int(1,220),D.int(1,5),5],["normal",D.int(1,10),D.int(1,4),4]])t.push(E.withDrop(D.int(1,2e9),()=>E.genLoot({mode,stage:st,wave:w,tw,cl:D.int(1,100)})).loots.map(item));
    let e=E.withDice(D.int(1,2e9),()=>E.makeEquip(D.int(1,200),"endless",{rarity:D.pick(E.RARITIES)}));e={...e,q:D.int(1,2e9)};for(let v;(v=E.upGear(e));)e=v;t.push(item(e));if(e.level>=15&&e.allSubStats.length){const key=E.ALL_STATS.find(x=>E.canReforge(e,0,x));if(key)t.push(item(E.rfGear(e,0,key)))}
    out["loot "+k]=mark(t)}
  for(let k=0;k<120;k++){const h=L.randomHero(E,L.dice(7e7+k*7));out["hero "+k]=mark([E.powerOf(h),E.combatStats(h.equips,h.buffs,E.getMasteryBonuses(h.elemId,h.masteryLv)),E.heroCard(h),E.cardHash(E.heroCard(h))])}
  // the tables themselves, whatever a battle happens to touch: plain numbers, every skill with every branch, every fused skill, curves by level and stage
  for(const n of["RARITY_CONFIG","DUST_COST","SLOT_MAIN","SLOT_SUBS","MAINSTAT_TABLE","MAIN_RAR","ENHANCE_K","ENHANCE_COST","STAT_INCREASE","BASE_MAIN","BASE_SUB","EQUIP_SETS","REFLECT_DEF","ELEMENTS","BLESS_NODES","BLESS_TIERS","BOSS_DEFS","MINION_DEFS","ELITE_DEFS","HUNT_GROUPS","HUNT_DIFF","HUNT_RARITY","HUNT_ESSENCE","MODES","SEASON_SKILLS","SEASON_ORDER","SHACKLED","ART_K","PVP_RULES","RARITY_MULT","STORY_REC","MAX_CHAR_LV","MAX_MASTERY"])out["table "+n]=mark(E[n]);
  out["table SEASON"]=mark(["boss","hp","atk","def","spd","grow","maxTurns","from"].map(k=>E.SEASON[k]));   // its number and its dates may change
  const num=m=>Object.fromEntries(Object.entries(m).filter(([k,v])=>k!=="id"&&k!=="desc"&&typeof v!=="function"));
  E.MARTIAL_SCHOOLS.forEach((sc,a)=>{const t=[];sc.moves.forEach((m,i)=>{for(let k=0;k<8;k++){const br={5:k&1,10:k>>1&1,15:k>>2&1};t.push(num(E.levelMove(m,i,15,Object.fromEntries(Object.entries(br).map(([L,j])=>[L,sc.branches[i][L][j].n])),sc.branches)))}});
    E.MARTIAL_SCHOOLS.forEach((_,b)=>E.getT2Skills(a,b).forEach(x=>{const art={tier:2,schoolId:sc.id,schoolIdA:sc.id,moves:[0,1,2].map(i=>i===x.parentA.slot?x:sc.moves[i])},T=E.martialBranches(art);t.push(num(x),num(E.levelMove(x,x.parentA.slot,10,{10:T[x.parentA.slot][10][1].n},T)))}));out["art "+sc.id]=mark(t)});
  out["levels"]=mark(Array.from({length:101},(_,l)=>[E.EXP_FOR(l),E.MASTERY_EXP_FOR(l),E.charBonus(l),E.REALM_RANK(l)]));
  out["chances"]=mark(Array.from({length:160},(_,i)=>[E.rarityRow(i+1,"endless"),E.rarityRow(i+1,"normal"),E.rarityRow(i+1,"endless",true)]));
  const cre=e=>[e.defId,e.elemId,e.hp,e.atk,e.def,e.spd,e.shield||0,e.specials||0];
  out["creatures"]=mark(Array.from({length:220},(_,i)=>E.withDice(i+1,()=>[1,3,5].map(w=>E.makeWave(i+1,w,5,"endless",0,null).map(cre)))));out["story"]=mark(Array.from({length:10},(_,i)=>E.withDice(i+1,()=>[1,2,3,4,5,6,7].map(w=>E.makeWave(i+1,w,E.stageWaves("normal",i+1),"normal",0,null).map(cre)))));
  out["hunts"]=mark(E.HUNT_GROUPS.map((g,gi)=>[0,1,2,3].map(d=>[0,1].map(b=>E.withDice(gi*9+d*2+b+1,()=>[[],["fury"],["bulwark"],["haste"],["escort"]].map(seals=>[E.makeWave(1,5,5,g.id,d,{boss:b,seals}).map(cre),Array.from({length:30},()=>E.makeHuntLoot(g,d,1,{seals,set:g.sets[0]}).map(item))]))))));
  out["wave gains"]=mark(Array.from({length:400},(_,i)=>E.withDice(i+1,()=>{const g=E.genLoot({mode:["endless","normal","hunt_atk"][i%3],stage:1+i%90,wave:1+i%5,tw:5,huntDiff:i%4,hunt:{seals:[]},cl:1});return[g.expGain,g.masteryGain,g.loots.map(item)]})));
  return out}
if(require.main===module){const root=process.argv.find(a=>a.startsWith("--root="))?.slice(7),t=Date.now(),now=run(L.engine(root)),n=Object.keys(now).length;
  if(process.argv.includes("--write")){fs.writeFileSync(FILE,JSON.stringify(now,null,0).replace(/,/g,",\n")+"\n");console.log(`${n} marks written`);process.exit(0)}
  const was=JSON.parse(fs.readFileSync(FILE,"utf8")),bad=[...new Set([...Object.keys(was),...Object.keys(now)])].filter(k=>was[k]!==now[k]);
  console.log(bad.length?`FAIL ${bad.length} of ${n} differ: ${bad.slice(0,12).join(", ")}`:`PASS all ${n} sample results are the same (${((Date.now()-t)/1000).toFixed(0)} s)`);process.exit(bad.length?1:0)}
module.exports={run};
