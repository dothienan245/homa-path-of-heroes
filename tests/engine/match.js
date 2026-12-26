#!/usr/bin/env node
// v1.1.6e — matches between two people (src/engine/match.js):  node tests/engine/match.js
const L=require("../../tools/lab.js"),E=L.engine();let ok=true;const check=(n,c,i="")=>{ok=ok&&!!c;console.log((c?"PASS ":"FAIL ")+n,c?"":i)};E.seedEngine({uidPrefix:"m",world:1,user:1});
let over=0,orders=0,same=0,refused=0,illegal=0,byB=0,lens=[],never=0;const N=300;
for(let k=0;k<N;k++){const D=L.dice(77+k*6151),a=E.heroCard(L.randomHero(E,D)),b=E.heroCard(L.randomHero(E,D)),dice=[D.int(1,2e9)];let s=E.openMatch(a,b,dice[0]),n=0;
  while(E.matchTurn(s)&&n++<450){const by=E.matchTurn(s),can=E.matchCan(s,by);if(!can.length){never++;break}
    // the wrong player, a skill that rests and foolish dice are refused, and nothing has changed
    if(D.R()<.2){const m=E.matchMark(s),o=by==="a"?"b":"a",no=[0,1,2].find(i=>!can.includes(i));illegal+=2+(no!=null);refused+=[E.matchAct(s,o,0,5),E.matchAct(s,by,can[0],0),no!=null&&E.matchAct(s,by,no,5)].filter(x=>x===null).length;if(E.matchMark(s)!==m)refused=-1e9}
    const mi=D.R()<.7?E.matchAuto(s):D.pick(can),d=D.int(1,2e9),z=E.matchAct(s,by,mi,d);if(!z){never++;break}dice.push(d);if(by==="b")byB++;orders++;s=z}
  if(!E.matchTurn(s))over++;lens.push(s.pvp.orders.length);const r=E.replayMatch(JSON.parse(JSON.stringify({a,b,dice,orders:s.pvp.orders})));if(r.ok&&r.mark===E.matchMark(s)&&JSON.stringify(r.res)===JSON.stringify(s.pvpResult||null))same++}
lens.sort((a,b)=>a-b);check(`every match comes to an end (${N} matches, ${orders} orders, ${byB} by the second player)`,over===N&&!never,{over,never});check("fought again it ends the same",same===N,same);check(`orders out of turn, resting skills and bad dice are refused (${illegal})`,refused===illegal,{refused,illegal});
// the dice matter and cannot be foreseen: the same order with other dice gives another result
{const D=L.dice(5),h=()=>E.heroCard(L.randomHero(E,D,{cl:100}));let diff=0;for(let k=0;k<100;k++){const s=E.openMatch(h(),h(),9+k),by=E.matchTurn(s),mi=E.matchAuto(s),m=new Set([1,2,3,4,5].map(d=>E.matchMark(E.matchAct(s,by,mi,d*7919))));if(m.size>1)diff++}check("other dice, another outcome",diff>90,diff)}
// fair: which of the two is "a" must not matter
{const D=L.dice(31);let w=0,n=0,both=0;for(let k=0;k<1000;k++){const a=E.heroCard(L.randomHero(E,D,{cl:100})),b=E.heroCard(L.randomHero(E,D,{cl:100})),play=(x,y)=>{let s=E.openMatch(x,y,D.int(1,2e9)),q=0;while(E.matchTurn(s)&&q++<450)s=E.matchAct(s,E.matchTurn(s),E.matchAuto(s),D.int(1,2e9));return s.pvpResult?.win?1:0};const p=play(a,b),r=play(b,a);w+=p+r;n+=2;both+=p===1-r?1:0}
  console.log(`     the first place wins ${(w/n*100).toFixed(1)}% of ${n} matches between strangers; the same hero wins from both places in ${(both/10).toFixed(1)}%`);check("neither place is better",Math.abs(w/n-.5)<.035,w/n)}
console.log("     orders in a match: median",lens[N>>1],"most",lens[N-1]);console.log(ok?"ALL PASS":"SOME FAILED");process.exit(ok?0:1);
