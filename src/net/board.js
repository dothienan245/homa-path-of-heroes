// v1.1.1: Hero Board client. Endless clears form a hash chain kept in the save (an older save has an older chain);
// the server keeps its own receive time for each clear. Only players who share detailed play data (level 2) take part.
const ERA=2;   // v1.1.4: which start of the game saves and server copies belong to (see src/state/save.js)
const BOARD=(()=>{
  const load=()=>{try{return JSON.parse(localStorage.getItem("homa_board")||"null")||{}}catch(e){return{}}};
  let st=load();st.out=st.out||[];st.rc=st.rc||{};st.pub=st.pub||{};st.cl=st.cl||{};st.moved=st.moved||{};st.sent=st.sent||{};st.bad=st.bad||{};
  const save=()=>{try{localStorage.setItem("homa_board",JSON.stringify(st))}catch(e){}};
  // v1.1.4: a new era — codes, entries and clears of the heroes from before belong to the archive
  if((st.era||1)<ERA){st.era=ERA;st.out=[];st.rc={};st.pub={};st.cl={};st.moved={};st.sent={};st.bad={};st.sea={};st.won={};st.hits=[];save()}
  // v1.1.5b: the lists begin again with the new balance. Codes and copies of saves stay; clears still waiting go out as usual, so the chain is not broken
  if(st.sn!==PVP_SEASON){st.sn=PVP_SEASON;st.pub={};st.sent={};st.bad={};st.sea={};st.hits=[];st.best={};st.hi={};st.redo={};save()}
  const hidOf=cid=>hash28("poh-hero:"+cid),SHUT=["clock","replay","forged","locked"],paused=w=>typeof w==="string"&&w.startsWith("pause:")&&+w.slice(6)>Date.now(),isShut=w=>SHUT.includes(w)||paused(w),shut=hid=>isShut((st.off||{})[hid]);   // v1.1.6j: "pause:" and until when: off the board for a week
  if(!st.cut){st.cut=1;Object.values(st.sea||{}).forEach(x=>{x.old=1});save()}   // v1.1.7b: scores were counted anew: until the next battle the board knows better than this browser
  if(st.cloudOff){delete st.cloudOff;save()}   // v1.1.6h: the copy belongs to what the player agrees to; there is no switch of its own any more
  let leaving=false;   // v1.1.6c: the page is being left: small parcels are sent in a way that outlives it (browsers allow 64 KB)
  const post=(path,o)=>{const body=JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,era:ERA,id:TEL.id(),n:Date.now(),...(TEL.netOk()?{nt:1}:{}),...o});return fetch(TEL_URL+path,{method:"POST",body,headers:{"content-type":"text/plain"},...(leaving&&body.length<6e4?{keepalive:true}:{})})
    .then(r=>r.json().catch(()=>({})).then(j=>({...NEWER.see(j),_status:r.status}))).catch(()=>({ok:0,error:"net"}))};
  // v1.1.6c: this browser learns that the hero was taken to another one (from any answer "owner", or from asking when the game opens)
  const offTold=new Set();const movedTold=new Set();const setMoved=hid=>{if(!st.moved[hid]){st.moved[hid]=1;save()}movedTold.forEach(f=>f(hid))};
  // the copy of the save: what was held back by the waiting time is sent when that time is over. It used to be dropped, so the copy could stay many minutes behind
  let late=null,lateT=0,lateAt=0;const bodyOf=p=>{const{savedAt,...q}={...p,era:ERA,bal:BAL,saveVersion:SAVE_VERSION};return JSON.stringify(Object.fromEntries(Object.keys(q).sort().map(k=>[k,q[k]])))};
  const stateOf=p=>hash28(bodyOf({...p,tk:null}));   // the ticket changes with every parcel; that alone is no reason to send the copy again
  const hold=(p,ms)=>{late=p;const at=Date.now()+Math.max(1e3,ms);if(lateT&&lateAt<=at)return;clearTimeout(lateT);lateAt=at;lateT=setTimeout(()=>{lateT=0;const x=late;late=null;if(x)BOARD.cloud(x,"late")},at-Date.now())};
  const get=path=>fetch(TEL_URL+path).then(r=>r.json()).then(NEWER.see).catch(()=>null);
  const MIN=5*60e3;let GAP=15*60e3;   // v1.1.6h: a parcel every quarter of an hour (ten minutes before); half an hour when the server says that its day is nearly used up
  const normCode=c=>String(c||"").toUpperCase().replace(/[^A-Z0-9]/g,"");let cloudBusy=false;
  // what the server last took for a hero: build, level and proficiency (all three count in Power)
  const sig=p=>`${cardHash(heroCard(p)).slice(0,14)}:${p.cl||1}:${p.masteryLv||0}:${(p.buffs||[]).map(b=>b.id).join()}:${p.av||""}`;
  // v1.1.6d: what the hero has fought for its level; the server sees whether the one can come from the other
  const prog=p=>({exp:p.exp||0,fl:p.factionLevels||{},k:p.achievements?.kills||0,s:p.achievements?.stages||0,b:p.achievements?.endlessBest||0});
  // why the board does not take a hero at all: clock (the page ran faster than time) or progress
  st.off=st.off||{};const heed=(hid,j)=>{const w=j&&(j.error==="progress"||isShut(j.error))?j.error:null;if(w){const was=st.off[hid];st.off[hid]=w;delete st.pub[hid];save();if(was!==w)offTold.forEach(f=>f(hid))}else if(j&&j.ok&&st.off[hid]){delete st.off[hid];save()}
    // v1.1.6g: a browser that is new on a network somebody was barred on: until then its clears do not count
    const til=!j?undefined:j.error==="network"?j.until:j.net;if(til!==undefined&&til!==((st.net||{})[hid]||0)){st.net={...(st.net||{}),[hid]:til||0};save()}
    // v1.1.6g: pieces of unknown origin on a hero made since then (gear slots, "art"); 0 = all is known again. Nothing is lost: it counts again once they are taken off
    if(j&&j.odd!==undefined){const l=(Array.isArray(j.odd)?j.odd:[]).filter(k=>k!=="progress"),was=(st.odd||{})[hid];if(l.length){st.odd={...(st.odd||{}),[hid]:l};if(!was)offTold.forEach(f=>f(hid))}else if(was)delete st.odd[hid];save()}return j};
  let busy=false;
  let inflightB=null;let holdB=0,missB=0,noTk=false;   // v1.1.4e: clears wait as well when the server cannot take them; none is lost
  const logged=(hid,sent,j)=>{if(j&&j.error!=="l2"&&j.error!=="net"&&(j.ok!==undefined||j._status===400)){   // v1.1.6: no connection means "not sent": such clears used to be thrown away, and the board never heard of them
        if(j.error==="owner")setMoved(hid);heed(hid,j.error||j.odd!==undefined?j:null);
        if(j.hi){st.hi={...(st.hi||{}),[hid]:j.hi};const b=(st.best||{})[hid];if(b&&b.st<=j.hi)delete st.best[hid]}
        if(j.redo&&!(j.hi>=j.redo)&&!(st.best||{})[hid])st.redo={...(st.redo||{}),[hid]:j.redo};else if(j.hi&&(st.redo||{})[hid]<=j.hi)delete st.redo[hid];
        const ss=new Set(sent.map(e=>e.seq));st.out=st.out.filter(e=>!(e.hid===hid&&ss.has(e.seq)));missB=0;save()}
        else{if(j&&j.error==="l2")TEL.tellAgain();noTk=!!j&&j.error==="ticket";missB++;   // v1.1.6f: "ticket": the server counts clears only for a hero with a ticket; they go out as soon as it has one
          // v1.1.5c: "no agreement known" waits as well; it was asked again after every stage
          holdB=Date.now()+Math.min(15*60e3,Math.max(j&&j.wait||0,30e3*2**Math.min(5,missB-1)))}};
  // v1.1.6g: with the clears go the builds they were won with and where each piece comes from
  const buildsOf=ev=>Object.fromEntries([...new Set(ev.map(e=>e.gh))].filter(g=>(st.bld||{})[g]).map(g=>[g,st.bld[g]]));
  // v1.1.6j: a new best stage goes with the battle that won it. The server fights that one again first (in parts when it is long) and gives a receipt, which goes along with the clears.
  // false: the server could not be asked, so the clears wait as well
  st.best=st.best||{};let besting=null;const proveBest=hid=>besting||(besting=(async()=>{let o=null,p;
    for(let n=0;n<80;n++){if(st.best[hid]!==o){o=st.best[hid];p=undefined}if(!o||o.g)return true;const j=await post("/b/proof",{hid,best:1,k:o.k,l:[{b:o.b,c:o.c}],p});if(st.best[hid]!==o)continue;
      if(!j||j.error==="net"||j.error==="busy"||j._status>=429)return false;if(j.g){o.g=j.g;save();return true}
      if(!j.ok||!j.p){delete st.best[hid];save();return true}p=j.p;await new Promise(r=>setTimeout(r,150))}return true})().finally(()=>{besting=null}));
  const bestOf=(hid,ev)=>{const o=st.best[hid];return o&&o.g&&ev.some(e=>e.st===o.st)?{rp:{st:o.st,g:o.g}}:null};
  const flush=()=>{if(busy)return inflightB||Promise.resolve();if(!st.out.length||TEL.state(2)!=="yes"||Date.now()<holdB)return Promise.resolve();busy=true;
    const by={};st.out.forEach(e=>{(by[e.hid]=by[e.hid]||[]).push(e)});const[hid,ev]=Object.entries(by)[0];
    const sent=ev.slice(0,50);return inflightB=(TEL.owes()?TEL.flushAll():Promise.resolve()).then(()=>proveBest(hid)).then(y=>y?post("/b/log",{hid,ev:sent.map(({hid:_,...e})=>e),b:buildsOf(sent),...bestOf(hid,sent)}):{error:"busy"}).then(j=>logged(hid,sent,j))
      .finally(()=>{busy=false;inflightB=null})};
  const flushAll=async()=>{for(let i=0;i<24&&st.out.length;i++){const n=st.out.length;await flush();if(st.out.length>=n)break}};
  // v1.1.5: clears stay in the browser and go out together: ten of them, or what there is after ten minutes. Entering or updating the hero, a battle with
  // the season boss and the copy of the save send them first
  let dueT=0;const due=()=>st.out.length>=60&&Date.now()-dueT>=60e3||st.out.length>0&&Date.now()-st.out[0].t>=GAP*1.5;   // v1.1.5c: at most one parcel a minute, also at a stage a second
  // v1.1.5: the result of a battle with the season boss is kept until the server has answered, so a lost connection or a closed page does not lose it
  st.hits=st.hits||[];let hitting=null;const told={};   // v1.1.6b: the answer for each battle, whoever sent it: the beat below may send it while strike() waits to try again
  // v1.1.5c: an entry that was refused is not sent again after the very next stage: one minute, then longer, at most 15 minutes
  let holdP=0,missP=0;const pubAnswer=j=>{if(j&&j.ok){missP=0;holdP=0}else{if(j&&j.error==="l2")TEL.tellAgain();holdP=Date.now()+Math.min(15*60e3,Math.max(j&&j.wait||0,60e3*2**Math.min(4,missP++)))}return j};
  const held=(hid,j)=>{delete st.moved[hid];st.out=st.out.filter(e=>e.hid!==hid);if(j.on)st.pub[hid]={t:0,best:j.on.best||0,elem:j.on.elem,status:j.on.status,why:j.on.why||null,season:PVP_SEASON};if(j.on&&j.on.sea>0){st.sea=st.sea||{};st.sea[hid]={best:j.on.sea,rank:j.on.rank}}save()};
  // v1.1.6d: the copy of the save travels packed (gzip, base64), about a fifth of its size
  const b64=u=>{let t="";for(let i=0;i<u.length;i+=8192)t+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(t)};
  const pack=async t=>typeof CompressionStream==="undefined"?null:b64(new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()));
  const unpack=async z=>new Response(new Blob([Uint8Array.from(atob(z),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  const opened=async j=>{if(j&&j.ok&&j.z)try{return{...j,save:await unpack(j.z),z:undefined}}catch(e){return{ok:0,error:"save"}}return j};
  // v1.1.6d — ONE PARCEL. Events, clears, the ticket (what was won, src/engine/source.js) and the copy of the save used to be four or five calls, each with a clock of its own.
  // They go together now: every quarter of an hour, when a ticket is long, when the page is left, and before a battle with the season boss
  const ticketTold=new Set();let syncing=null,syncT=0,syncHold=0;const LONG=300;
  // an older copy of the hero was loaded: its ticket was told long ago. It gets a new one at once, before anything is drawn from the old
  const oldTk=p=>{const t=p.tk;return!!(t&&t.s&&Number.isInteger(t.k)&&(t.nx?t.nx.k:t.k)<((st.top||{})[hidOf(p.charId)]||0))};
  const ticketParts=p=>{const t=p.tk,hid=hidOf(p.charId),q=[];if(shut(hid))return q;if(t&&t.pv)q.push({p:"/b/ticket",hid,k:t.pv.k,log:t.pv.log});
    // v1.1.6g: the next ticket waits for the next battle, and something was won after this one was told: a piece from there worn at once was of "unknown origin"
    else if(t&&t.nx&&t.n>(t.told||0))q.push({p:"/b/ticket",hid,k:t.k,log:t.log});
    if(!t||!t.s)q.push({p:"/b/ticket",hid,best:p.achievements?.endlessBest||0,imp:p._imported?1:0,old:[...(p.equips||[]),p.martial,...(p.inventory||[])].filter(x=>x&&(x.type==="equip"||x.type==="martial")).map(oldKey)});
    else if(oldTk(p)||!t.nx&&(t.n>0||!Number.isInteger(t.k)))q.push({p:"/b/ticket",hid,k:t.k,tv:t.v,rate:t.rate,log:t.log,bs:t.bs,cs:t.cs,done:receipts(hid)});return q};
  const syncDue=p=>{if(Date.now()<syncHold)return false;const t=p.tk,hid=hidOf(p.charId);if(shut(hid))return Date.now()-((st.cl[hid]||{}).tryT||0)>=864e5&&(st.cl[hid]||{}).h!==stateOf(p);return!t||!t.s||oldTk(p)||!t.nx&&t.n>=LONG||Date.now()-syncT>=GAP&&(t.n>0||st.out.length>0||TEL.dueEv()||(st.cl[hid]||{}).h!==stateOf(p))};
  // v1.1.6h: the server fights every battle again. With the answer to a parcel comes a signed list of them (prove); the game hands them in, a few at a time, and gets a receipt for each.
  // The receipts go out with the next ticket. What is not finished waits in the browser: {k, own, l: numbers, r: {number: receipt}, q: battles still to hand in, cs: their cards, p: a long one half done}
  st.owe=st.owe||{};
  const owe=(hid,x,pr)=>{if(!pr||!pr.own)return;const l=pr.l||[],q=l.map(([i,s])=>({b:(x.bs||[]).find(b=>b&&b.i===i),s})).filter(y=>y.b);
    st.owe[hid]=[...(st.owe[hid]||[]).filter(o=>o.k!==pr.k),{k:pr.k,own:pr.own,l:l.map(y=>y[0]),r:{},q,cs:(x.cs||[]).filter(c=>q.some(y=>y.b.c===c.h)).map(c=>({h:c.h,i:c.i}))}].slice(-6);save()};
  const receipts=hid=>(st.owe[hid]||[]).filter(o=>!o.q.length).map(o=>({k:o.k,own:o.own,l:o.l,r:o.l.map(i=>o.r[i]||"")}));
  const shown=(hid,x,j)=>{if(j&&j.ok&&x.done&&x.done.length){const ks=new Set(x.done.map(o=>o.k));st.owe[hid]=(st.owe[hid]||[]).filter(o=>!ks.has(o.k));save()}};
  let proving=false;const prove=async hid=>{if(proving)return;proving=true;try{for(let n=0;n<60;n++){const o=(st.owe[hid]||[]).find(o=>o.q.length);if(!o||shut(hid))break;
      let acts=0;const l=[];for(const y of o.q){if(l.length&&acts+y.b.a.length>120)break;acts+=y.b.a.length;l.push({b:y.b,s:y.s,c:(o.cs.find(c=>c.h===y.b.c)||{}).i})}
      const j=await post("/b/proof",{hid,k:o.k,l,p:o.p}),drop=()=>{st.owe[hid]=(st.owe[hid]||[]).filter(x=>x!==o)};if(!j||j._status>=429||j.error==="net"||j.error==="busy")break;   // later, with what is left
      heed(hid,j.error?j:null);if(!j.ok||j.bad){drop();save();continue}
      const seen=new Set();(j.r||[]).forEach(([i,g])=>{o.r[i]=g;seen.add(i)});o.q=o.q.filter(y=>!seen.has(y.b.i));o.p=j.p||undefined;if(!seen.size&&!j.p)drop();save();await new Promise(r=>setTimeout(r,250))}}finally{proving=false}};
  const runSync=async(p,o)=>{const hid=hidOf(p.charId),q=[],use=[],put=(x,f)=>{q.push(x);use.push(f)};
    const off=shut(hid),known=off||!st.best[hid]||await proveBest(hid),ev=off?null:TEL.parcel(!!o.now);if(ev)put({p:"/e",ev:ev.ev},ev.done);
    const mine=off||busy||!known||Date.now()<holdB?[]:st.out.filter(e=>e.hid===hid).slice(0,50);if(mine.length)put({p:"/b/log",hid,ev:mine.map(({hid:_,...e})=>e),b:buildsOf(mine),...bestOf(hid,mine)},j=>logged(hid,mine,j));
    ticketParts(p).forEach(x=>put(x,j=>{heed(hid,j&&(j.error||j.odd!==undefined||j.net!==undefined)?j:null);if(j&&j.error==="owner")setMoved(hid);if(j&&j.ok&&j.k){st.top={...st.top,[hid]:j.k};if(noTk){noTk=false;holdB=0;missB=0}}if(j&&j.ok){shown(hid,x,j);owe(hid,x,j.prove);ticketTold.forEach(f=>f(p.charId,j,x.k));if((st.owe[hid]||[]).some(o=>o.q.length))setTimeout(()=>prove(hid),1500)}}));
    const cl=st.cl[hid]||{},body=!st.moved[hid]&&o.save!==false&&(!off||Date.now()-(cl.tryT||0)>=864e5)?bodyOf(p):null,h=body&&stateOf(p);
    if(body&&(h!==cl.h||!st.rc[hid])){const z=await pack(body).catch(()=>null);late=null;st.cl[hid]={...cl,tryT:Date.now()};put({p:"/b/save",hid,...(z?{z,cid:p.charId}:{save:body}),need:st.rc[hid]?0:1},j=>copied(p,hid,h,j))}
    if(!q.length)return{ok:1,a:[]};syncT=Date.now();const j=await post("/sync",{q});if(j)GAP=(j.ease?30:15)*60e3;const a=j&&Array.isArray(j.a)?j.a:null;
    if(!a){syncHold=Date.now()+Math.max(60e3,j&&j.wait||0)}use.forEach((f,i)=>f(a?a[i]:{ok:0,error:j&&j.error||"net",wait:j&&j.wait,_status:j&&j._status||0}));return a?{ok:1,a}:{ok:0,error:"net"}};
  const shut2=j=>isShut(j.error);   // v1.1.6h: "check": the copy holds something the game cannot make, so the server kept the one before it
  const copied=(p,hid,h,j)=>{if(j&&j.ok){if(j.rc)st.rc[hid]=j.rc;st.cl[hid]={t:j.t||Date.now(),h,tryT:Date.now()}}else if(j&&j.error==="owner")setMoved(hid);else if(j&&j.error==="check"){st.cl[hid]={...(st.cl[hid]||{}),no:j.why||"hero"};hold(p,60*60e3)}else if(j&&shut2(j))heed(hid,j);else if(later(j)||j.error==="rate")hold(p,Math.max(j&&j.wait||0,j&&j.error==="rate"?1e3:5*60e3)+300);save()};
  const sync=(p,o={})=>{if(!p||!p.charId||TEL.state(2)!=="yes"||!TEL_URL)return Promise.resolve(null);if(syncing)return o.now?syncing.then(()=>sync(p,o)):syncing;return syncing=runSync(p,o).finally(()=>{syncing=null})};
  // a hero that has just come here: its code, its place on the board and, with it, a punishment
  const got=(j,rc)=>{st.rc[j.hid]=rc;st.cl[j.hid]={t:j.t};delete st.owe[j.hid];if(j.off)st.off[j.hid]=j.off;else delete st.off[j.hid];if(st.best)delete st.best[j.hid];held(j.hid,j)};
  const later=j=>!j||j.error==="net"||j._status>=500;   // no answer, or a server that is busy: ask again
  const sendHits=()=>hitting||(hitting=(async()=>{let last=null;while(st.hits.length){const v=st.hits[0];let j;   // v1.1.6j: a long battle is fought again in parts ("more"); what is done is kept (v.p), so a lost connection does not start it over
      for(let n=0;n<20;n++){j=await post("/b/strike",{sid:v.sid,acts:v.acts,dmg:v.dmg,eng:ENGINE_VER,parts:1,p:v.p});if(!j||!j.more)break;v.p=j.p}
      if(later(j)){last={sid:v.sid,j:{...(j||{}),ok:0,kept:1}};break}
      st.hits=st.hits.filter(x=>x.sid!==v.sid);if(j.ok){const k=hidOf(v.cid);st.sea=st.sea||{};if(j.best!==(st.sea[k]||{}).best)seen=null;st.sea[k]={best:j.best,rank:j.rank,card:j.best===j.dmg&&j.best!==(st.sea[k]||{}).best?v.card||null:(st.sea[k]||{}).card||null}}if(j.on)st.pub[hidOf(v.cid)]={t:Date.now(),best:j.on.best||0,elem:j.on.elem,status:j.on.status,why:j.on.why||null,season:PVP_SEASON},seen=null;save();if(paused(j.error))heed(hidOf(v.cid),j),j.error="pause";told[v.sid]=j;last={sid:v.sid,j}}return last})().finally(()=>{hitting=null}));
  if(typeof document!=="undefined"){const beat=()=>{if(due())flushAll();if(st.hits.length)sendHits()};setTimeout(beat,5e3);setInterval(beat,60e3)}
  // v1.1.6d: the clock of the server. A computer that is a minute fast turned the board a minute early, so two devices side by side showed two boards
  // An answer that took long says little about the time: the quickest ones set the clock
  let skew=0,lag=1/0,behind=0;const clock=()=>Date.now()+skew,minute=()=>Math.floor(clock()/MIN)*MIN;
  let seen=null;   // the list as it was fetched last. v1.1.6c: it is asked for again when the clock turns to the next minute, so two players who look at the same time see the same board
  // v1.1.4e: a deleted hero leaves the board. If the server cannot be reached now, it is asked again on the next start and every ten minutes
  const ownBrowser=j=>j&&(j.ok||j.error==="owner");
  const drop=(hid,body)=>TEL.flushAll().then(flushAll).then(()=>post("/b/retire",{hid,keep:TEL.state(2)==="yes"?1:0,save:body})).then(j=>{if(ownBrowser(j)){st.del=(st.del||[]).filter(x=>x!==hid);save();return{ok:1}}return j});
  const dropAll=async()=>{for(const h of[...(st.del||[])])await drop(h)};if(typeof document!=="undefined"){setTimeout(dropAll,6e3);setInterval(dropAll,600e3)}
  return{
    hid:hidOf,on:()=>TEL.state(2)==="yes"&&TEL.netOk()&&!!TEL_URL,
    // v1.1.6d: the common parcel. tick asks every half a minute whether it is time
    sync,tick(p){if(p&&p.charId&&this.on()&&!st.moved[hidOf(p.charId)]&&syncDue(p))return sync(p)},onTicket(f){ticketTold.add(f);return()=>ticketTold.delete(f)},
    // a logged Endless clear: returns the new chain to keep in the save
    clear:(p,stage)=>{const hid=hidOf(p.charId);const ch=p.boardChain||{seq:0,head:""};const seq=(ch.seq||0)+1;const t=Date.now();
      const card=heroCard(p);const gh=cardHash(card);const gi=cardFps(card);const pw=powerOf(p)|0;const h=hash28(`${ch.head||""}|${hid}|${seq}|endless|${stage}|${t}|${gh}|${pw}|${gi.join(",")}`);
      st.out.push({hid,seq,st:stage,t,gh,gi,pw,h,ph:ch.head||""});if(st.out.length>200)st.out=st.out.slice(-200);{const g=new Set(st.out.map(e=>e.gh)),b={...(st.bld||{}),[gh]:{c:card,s:sourcesOf(p)}};st.bld=Object.fromEntries(Object.entries(b).filter(([k])=>g.has(k)).slice(-12))}
      // the battle of a new best stage. Without it (gear changed on the way) the stage does not count, but the next one will
      if(stage>=PVP_RULES.boardFrom&&stage>((st.hi||{})[hid]||0)&&!((st.best[hid]||{}).st>=stage)){const k=p.tk,b=k&&k.s&&(k.bs||[])[k.bs.length-1],c=b&&!b.x&&b.k===`endless|${stage}`&&(k.cs||[]).find(x=>x.h===b.c);if(c)st.best[hid]={st:stage,k:k.k,b,c:c.i}}
      save();if(due()){dueT=Date.now();flushAll()}
      return{seq,head:h,best:Math.max(ch.best||0,stage),season:PVP_SEASON}},
    flush,due,waiting:()=>st.out.length,hits:()=>st.hits.length,sendHits,
    gone:cid=>!!(st.gone||{})[hidOf(cid)],
    retire(p){late=null;const hid=hidOf(p.charId),yes=TEL.state(2)==="yes",known=st.pub[hid]||st.rc[hid]||st.cl[hid];st.gone={...(st.gone||{}),[hid]:1};
      ["rc","pub","sent","bad","cl","sea","won","moved","odd","net","owe","back","off","best","hi","redo"].forEach(k=>{if(st[k])delete st[k][hid]});
      if(!TEL_URL||!yes&&!known){st.out=st.out.filter(e=>e.hid!==hid);save();return Promise.resolve({ok:1})}   // nothing of it was ever sent
      st.del=[...(st.del||[]).filter(x=>x!==hid),hid];save();return drop(hid,yes?JSON.stringify({...p,era:ERA,bal:BAL,saveVersion:SAVE_VERSION}):undefined)},
    // v1.1.2: the consent event and the logged clears reach the server before the hero does (it answered "l2" when they were still queued)
    publish:(p)=>{const hid=hidOf(p.charId);return TEL.flushAll().then(()=>p.tk&&p.tk.s?null:sync(p,{now:1})).then(flushAll).then(()=>post("/b/publish",{hid,card:heroCard(p),src:sourcesOf(p),head:p.boardChain?.head||"",imp:p._imported?1:0,prog:prog(p)}))
      .then(pubAnswer).then(j=>heed(hid,j)).then(j=>{if(j&&j.ok){if(j.rc)st.rc[hid]=j.rc;st.pub[hid]={t:Date.now(),best:j.best||0,elem:p.elemId,status:j.status,why:j.why||null,season:PVP_SEASON};st.sent[hid]=sig(p);delete st.bad[hid];seen=null;save()}
        else if(j&&j.error==="card"){st.bad[hid]=String(j.why||"");save()}else if(j&&j.error==="owner")setMoved(hid);return j})},   // a refused build used to stay silent while the stage went on
    off:cid=>{const w=st.off[hidOf(cid)];if(w&&w.startsWith("pause:"))return paused(w)?"pause":null;return w||(((st.net||{})[hidOf(cid)]||0)>Date.now()?"network":null)},offTill:cid=>{const w=st.off[hidOf(cid)]||"";return w.startsWith("pause:")?+w.slice(6):0},redo:cid=>(st.redo||{})[hidOf(cid)]||0,netTill:cid=>(st.net||{})[hidOf(cid)]||0,odd:cid=>(st.odd||{})[hidOf(cid)]||null,
    pubHeld:()=>Date.now()<holdP,bad:cid=>st.bad[hidOf(cid)]??null,
    // the Hero Board tab brings the own entry up to date without waiting for a new best (the server takes one such update every 10 minutes)
    refresh(p){const hid=hidOf(p.charId);if(!this.on()||!this.published(p.charId)||!p.boardChain?.head||st.sent[hid]===sig(p)&&(st.pub[hid]||{}).why!=="imported save")return Promise.resolve(null);
      return TEL.flushAll().then(flushAll).then(()=>st.out.some(e=>e.hid===hid)?null:this.publish(p))},
    now:clock,published:cid=>{const x=st.pub[hidOf(cid)];return x&&x.season===PVP_SEASON?x:null},rc:cid=>st.rc[hidOf(cid)]||null,
    lastPub:cid=>(st.pub[hidOf(cid)]||{}).t||0,
    // v1.1.5: the 20 heroes with the most damage to the season boss; the same answer serves until the minute is over
    board(){if(seen&&seen.d.t>=minute())return Promise.resolve(seen.d);const a=Date.now();return get(`/b/board?season=${PVP_SEASON}&by=sea&n=20`).then(d=>{
      if(d&&Array.isArray(d.top)){const b=Date.now(),w=b-a;if(typeof d.now==="number"){if(w<=Math.max(lag,500)){lag=w;skew=Math.round(d.now-(a+b)/2)}else lag*=1.3}behind=d.late?2:(d.t||0)<minute()?behind+1:0;seen={d:{...d,late:behind>1?1:0}};return seen.d}
      behind=2;return seen?{...seen.d,late:1}:d})},   // late: this is not the newest, the server did not answer
    // how long until the server has a new list; a moment is added, not the same for everyone, so all of them do not ask in the same instant.
    // A list that is a minute old already (a slow answer) is asked for again at once, but only once; after that, and after a refusal, in half a minute
    boardNext:()=>behind>1?3e4:behind?2e3:minute()+MIN-clock()+800+Math.random()*1200,
    hero:hid=>get(`/b/hero?hid=${hid}`),
    // v1.1.2c: lists carry a public card (no stats); the full card is fetched only to fight
    // v1.1.3: a duel starts on the server. While an older server is still running, the duel is practice only and is not recorded.
    duel:(atkCid,def)=>post("/b/duel",{atk:hidOf(atkCid),def,eng:ENGINE_VER}).then(j=>j&&j.error==="route"?post("/b/card",{hid:def}):j),
    battle:(v,win)=>post("/b/battle",{did:v.did,card:v.atk,acts:v.acts,win:win?1:0,eng:ENGINE_VER}),
    // v1.1.4: the season boss. The server starts the battle (seed), then fights it again from the skills pressed and records its own damage
    boss(p){return(this.on()?sync(p,{now:1}):TEL.flushAll()).then(flushAll).then(sendHits).then(()=>st.hits.length?{ok:0,error:"net"}:post("/b/boss",{hid:hidOf(p.charId),card:heroCard(p),src:sourcesOf(p),eng:ENGINE_VER,agree:this.on()?1:0,prog:prog(p)}).then(j=>heed(hidOf(p.charId),j)).then(j=>{if(j&&j.error==="entry"){delete st.pub[hidOf(p.charId)];save()}return j&&paused(j.error)?{...j,error:"pause"}:j}))},   // v1.1.6c: a hero that does not stand on the board is entered by the battle itself
    // answers {kept:1} when the server cannot be reached: the result waits here and is sent again every minute and on the next start
    async strike(v,dmg){delete told[v.sid];st.hits=[...st.hits.filter(x=>x.sid!==v.sid),{sid:v.sid,acts:v.acts,dmg,cid:v.cid,card:v.card,t:Date.now()}].slice(-5);save();let r=null;
      for(let i=0;i<3;i++){r=await sendHits();if(told[v.sid]||!r)break;if(i<2)await new Promise(d=>setTimeout(d,4000))}
      return told[v.sid]?told[v.sid]:r&&r.sid===v.sid?r.j:st.hits.some(x=>x.sid===v.sid)?{ok:0,kept:1}:{ok:0,error:"none"}},
    run:hid=>post("/b/run",{hid}),   // the best battle of a hero: card, seed and skills pressed
    sea:cid=>(st.sea||{})[hidOf(cid)]||null,
    // v1.1.6g: after the deadline, once for each hero that fought the season boss: did it come first? true only the first time it is known
    finale(cid){const hid=hidOf(cid);if((st.fin||{})[hid]||!(st.sea||{})[hid])return Promise.resolve(false);
      return this.board().then(d=>{if(!d||!d.over||d.late)return false;st.fin={...(st.fin||{}),[hid]:1};const w=!!d.first&&d.first===hid;if(w)st.won={...(st.won||{}),[hid]:1};save();return w})},
    won:cid=>!!(st.won||{})[hidOf(cid)],setWon:hid=>{st.won=st.won||{};if(!st.won[hid]){st.won[hid]=1;save()}},
    report:(hid,why)=>post("/b/report",{hid,why}),
    // v1.1.3c: a copy of the save on the server, brought back with the recovery code alone. It goes with the parcels, only when something changed
    cloudOn:()=>TEL.state(2)==="yes"&&!!TEL_URL,
    cloudInfo:cid=>({t:(st.cl[hidOf(cid)]||{}).t||0,no:(st.cl[hidOf(cid)]||{}).no||null,moved:!!st.moved[hidOf(cid)]}),cloudFresh:p=>(st.cl[hidOf(p.charId)]||{}).h===stateOf(p),
    onOff(f){offTold.add(f);return()=>offTold.delete(f)},
    onMoved(f){movedTold.add(f);return()=>movedTold.delete(f)},
    // v1.1.6c: is the hero still here? Asked when the game opens and after a longer absence
    where(cid){const hid=hidOf(cid);if(!this.cloudOn()||!st.rc[hid]&&!st.pub[hid]&&!st.cl[hid])return Promise.resolve(null);
      return post("/b/where",{hid}).then(j=>{if(j&&j.ok&&(j.off||shut(hid))){heed(hid,j.off?{error:j.off}:{ok:1});offTold.forEach(f=>f(hid))}if(j&&j.ok){st.back={...(st.back||{}),[hid]:j.back||0}}if(j&&j.ok&&j.mine===0)setMoved(hid);else if(j&&j.ok&&j.mine===1&&st.moved[hid]){delete st.moved[hid];save()}return j})},
    // the page is hidden or closed: clears and the newest copy go out now, at most once a minute
    leave(p){if(!p||!p.charId||!this.on())return;const hid=hidOf(p.charId),c=st.cl[hid]||{};if(st.moved[hid]||c.h===stateOf(p))return;const w=3*60e3-(Date.now()-(c.tryT||0));
      if(w>0){hold(p,w);return}leaving=true;sync(p).finally(()=>{leaving=false})},
    cloud(p,force,play){if(!p||!p.charId||!this.cloudOn())return Promise.resolve(null);const hid=hidOf(p.charId);const c=st.cl[hid]||{};if(st.moved[hid])return Promise.resolve(null);
      // force: true = always; "late" = without the waiting time, but only what is new
      const h=stateOf(p);if(force!==true&&c.h===h&&st.rc[hid]){late=null;return Promise.resolve(null)}
      if(cloudBusy){hold(p,3e3);return Promise.resolve(null)}
      const w=GAP-(Date.now()-(c.tryT||0));if(!force&&c.t&&w>0){hold(p,w);return Promise.resolve(null)}   // v1.1.6d: with every parcel and whenever the page is left
      late=null;cloudBusy=true;save();return sync(p,{now:force===true}).then(x=>x&&x.a?x.a.find(j=>j&&j.t)||x.a[x.a.length-1]||null:x).finally(()=>{cloudBusy=false})},
    // k: the copy to look at or to take: nothing = the newest, d = yesterday's, w = last week's
    find:(code,k)=>post("/b/restore",{rc:normCode(code),k,z:1}).then(opened),
    take:(code,k)=>flushAll().then(()=>post("/b/restore",{rc:normCode(code),k,take:1,z:1})).then(opened).then(j=>{if(j&&j.ok)got(j,normCode(code));return j}),
    // v1.1.6h: a new code; the old one opens nothing any more
    recode(cid){const hid=hidOf(cid);return post("/b/code",{hid}).then(j=>{if(j&&j.ok&&j.rc){st.rc[hid]=j.rc;save()}else if(j&&j.error==="owner")setMoved(hid);return j})},
    // v1.1.6h: the browser a hero was taken from may take it back for seven days, also when the code is new by then
    backTill:cid=>(st.back||{})[hidOf(cid)]||0,
    fetchBack(cid,look){return post("/b/restore",{hid:hidOf(cid),back:1,take:look?0:1,z:1}).then(opened).then(j=>{if(j&&j.ok&&!look)got(j,j.rc);return j})},
    // v1.1.6c: the hero is played on here, with what this browser has: it is held by this browser again and its copy is replaced by the next one
    claim(cid){const hid=hidOf(cid),rc=st.rc[hid],back=()=>this.backTill(cid)>Date.now()?this.fetchBack(cid):Promise.resolve({ok:0,error:"code"});if(!rc)return back();
      return this.take(rc).then(j=>j&&j.error==="nosave"?post("/b/recover",{hid,rc}).then(k=>{if(k&&k.ok)held(hid,k);return k}):j&&j.error==="code"?back():j)},
    shutNow:cid=>shut(hidOf(cid)),owes:cid=>(st.owe[hidOf(cid)]||[]).reduce((n,o)=>n+o.q.length,0),forgetLocal:()=>{st.rc={};st.top={};st.odd={};st.owe={};st.best={};st.hi={};st.redo={};st.pub={};st.sent={};st.bad={};st.cl={};st.out=[];st.hits=[];save()},
    recover:(cid,code)=>{const hid=hidOf(cid);return post("/b/recover",{hid,rc:String(code||"").trim().toUpperCase()}).then(j=>{if(j&&j.ok){st.rc[hid]=String(code).trim().toUpperCase();save()}return j})},
  };
})();
// v1.1.0: every button answers with a soft click (tabs and switches have their own sounds); disabled buttons give a short "no"
// v1.1.0d: a bronze coin for a click, a page for a tab, a book opening and closing for windows (see tools/ui_render.py)
// v1.1.2b: with the tab bar hidden, ☰ brings it back until a tab is chosen
if(typeof document!=="undefined")document.addEventListener("click",ev=>{const t=ev.target.closest&&ev.target.closest("#tabs-peek,.hub-tab");if(!t)return;
  if(t.id==="tabs-peek")document.documentElement.classList.toggle("tabs-open");else document.documentElement.classList.remove("tabs-open")});
if(typeof document!=="undefined")document.addEventListener("click",ev=>{const b=ev.target.closest&&ev.target.closest("button,[role=tab],summary");if(!b)return;
  if(b.disabled||b.getAttribute("aria-disabled")==="true"){SFX.ui("error");return}
  if(b.classList.contains("hub-tab")||b.getAttribute("role")==="tab")SFX.ui("tab");
  else if(b.hasAttribute("data-close"))SFX.ui("close");
  else if(b.closest(".seg")||b.hasAttribute("aria-pressed"))SFX.ui("toggle");
  else SFX.ui("click")},true);

