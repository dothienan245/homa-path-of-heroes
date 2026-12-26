#!/usr/bin/env node
// v1.1.6e — a battle fought again in parts, the state between two parts as text, ends exactly like in one go:  node tests/engine/parts.js
const L=require("../../tools/lab.js"),E=L.engine();E.seedEngine({uidPrefix:"p",world:1,user:1});let n=0,bad=0,forged=0,seen=0,parts=0,size=0,ms=[];const take=s=>({...s,phase:"loot_ready",inventory:[],pendingLoot:[]});
for(let k=0;k<700;k++){const D=L.dice(4e6+k*7919),h=L.randomHero(E,D),ts="p"+k,g=D.pick(E.HUNT_GROUPS),p={...h,tk:E.newTicket(3,ts)};
  let s=k%3===2?E.huntFarm(p,g.id,{diff:D.int(0,3),set:D.pick(g.sets),boss:D.int(0,g.bosses.length-1),seals:E.HUNT_SEALS.filter(()=>D.R()<.3).map(x=>x.id)},2):E.farmRun(p,D.int(1,h.cl*2),3),q=0;
  while(q++<5000&&!["dead","farm_done"].includes(s.phase))s=E.stepRun(s,E.autoChoose,take);
  for(const r of s.tk.bs){if(r.x)continue;const c=JSON.parse(s.tk.cs.find(c=>c.h===r.c).i);n++;
    const run=(acts,step)=>{let o=E.replayOpen(ts,r,c);for(let i=0;i<4000&&!o.done;i++){const t=performance.now();o=E.replayPart(o.s?o:o,acts,step);if(!o.done){const x=E.replayPack(o);size=Math.max(size,x.length);o=E.replayOpenPack(x);parts++}ms.push(performance.now()-t)}return o};
    if(!E.replayBattle(ts,r,c).ok||!run(r.a,D.pick([1,7,20,60])).ok)bad++;
    // one skill changed, or one left out: it must not pass as the same battle unless it really ends the same way
    if(r.a.length>3){seen++;const i=D.int(0,r.a.length-2),a=r.a.slice(0,i)+r.a.slice(i+1),whole=E.replayBattle(ts,{...r,a},c).ok;if(run(a,20).ok!==whole)bad++;if(!whole)forged++}}}
ms.sort((a,b)=>a-b);console.log((bad?"FAIL ":"PASS ")+`${n} battles in ${parts} parts end like in one go`,bad||"");console.log(`     ${forged} of ${seen} battles with one skill left out do not end as told; the state is at most ${(size/1024).toFixed(1)} KB`);process.exit(bad?1:0);
