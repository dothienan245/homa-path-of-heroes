// v1.1.0 — PLAY DATA. Two kinds of data, off until the player agrees. v1.1.3b: one form asks for both at once (consentAll); the server still keeps them apart:
//   1 = a small summary (highest stage, play time, deaths), to see where players stop;
//   2 = detailed fights (stages, deaths, choices) and the Hero Board, to tune the balance.
// Nothing is recorded before the player agrees. No name or device details are sent.
// v1.1.6h: the game is played only with this agreement (TelGate in ui/play-data.jsx), one form for everything. Once given it is kept here, so the game also opens while the server is away.
// v1.1.6g: the server keeps a one-way code of the network address for 30 days, against edited saves; only of players who agreed to the text of that version (NET_VER).
// v1.1.5d: the server lives under the game's own address (server/worker.src.js, wrangler.jsonc). It stays written out: the old page and localhost ask it from elsewhere
const TEL_URL="https://con-duong-anh-hung.do-thienan-contact.workers.dev";
// v1.1.5d: every answer of the server says which version of the game it belongs to (gv). A tab left open for days learns from it that it is old, without asking for it
const NEWER=(()=>{let v=null;const heard=new Set();const key=x=>{const m=/^v(\d+)\.(\d+)\.(\d+)([a-z]?)$/.exec(String(x||""));return m?((+m[1]*1e3+ +m[2])*1e3+ +m[3])*100+(m[4]?m[4].charCodeAt(0)-96:0):0};
  return{see(j){const n=j&&j.gv;if(n&&key(n)>key(v||CHANGE_LOGS[0].ver)){v=n;heard.forEach(f=>f(v))}return j},get:()=>v,on(f){heard.add(f);return()=>heard.delete(f)}}})();
const NET_VER="1.1.6h";const TEL_VER=NET_VER;   // the text the player agrees to. v1.1.2c: heroes are entered on the board automatically; v1.1.3c: a copy of the save is kept for the recovery code
function hash8(x){let h=2166136261;const s=String(x||"");for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)}
const TEL=(()=>{
  const load=()=>{try{return JSON.parse(localStorage.getItem("homa_tel")||"null")||{}}catch(e){return{}}};
  let st=load();let paused=false,busy=false,faults=0;
  const save=()=>{try{localStorage.setItem("homa_tel",JSON.stringify(st))}catch(e){}};
  const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(36).padStart(2,"0")).join("").slice(0,16);
  if(!st.id){st={id:newId(),seq:0,out:[],chars:{},nChar:0};save()}
  st.out=st.out||[];st.chars=st.chars||{};
  const on=l=>st["l"+l]==="yes"&&!!TEL_URL;
  const charOf=cid=>{let c=st.chars[cid];if(!c){st.nChar=(st.nChar||0)+1;c=st.chars[cid]={n:st.nChar,play:0,deaths:0,c:hash8(cid)};save()}return c};
  let inflight=null;
  // v1.1.4e: a server that says no is left alone for a while (30 s, then longer, at most 15 minutes, or as long as it asks for). Before, every new event sent the whole waiting parcel again
  let hold=0,miss=0;const wait=ms=>{miss++;hold=Date.now()+Math.min(15*60e3,Math.max(ms||0,30e3*2**Math.min(5,miss-1)))};
  // v1.1.6d: stages cleared one after the other with the same art, level and settings are one line: rows of stage, seconds, HP lost, Power, tries (a fifth of the size)
  const SAME=["lvl","c","n","mode","art","cl","auto","sp","diff"];
  const fold=ev=>{const out=[];ev.forEach(e=>{const l=out[out.length-1];if(e.k==="stage"&&!e.farm){const row=[e.stage||0,e.sec||0,e.hpLost||0,e.cp||0,e.tries||0];
      if(l&&l.k==="run"&&l.rows.length<150&&SAME.every(f=>l[f]===e[f])){l.rows.push(row);l.s1=e.s;l.t1=e.t;return}
      const h={s:e.s,t:e.t,k:"run",rows:[row],s1:e.s,t1:e.t};SAME.forEach(f=>{if(e[f]!==undefined)h[f]=e[f]});out.push(h)}else out.push(e)});return out};
  const send=(beacon)=>{if(!TEL_URL||paused||!st.out.length||Date.now()<hold)return Promise.resolve(false);if(busy)return inflight||Promise.resolve(false);const batch=st.out.slice(0,200);
    const body=JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,id:st.id,n:Date.now(),...(st.l2==="yes"&&(st.v2||"")>=NET_VER?{nt:1}:{}),ev:fold(batch)});const drop=()=>{const ss=new Set(batch.map(e=>e.s));st.out=st.out.filter(e=>!ss.has(e.s));save()};
    if(beacon&&navigator.sendBeacon){try{if(navigator.sendBeacon(TEL_URL+"/e",new Blob([body],{type:"text/plain"})))drop()}catch(e){}return Promise.resolve(true)}
    busy=true;inflight=fetch(TEL_URL+"/e",{method:"POST",body,headers:{"content-type":"text/plain"},keepalive:true}).then(r=>r.json().catch(()=>({}))
      .then(j=>{NEWER.see(j);if(j&&j.pause)paused=true;if(j&&j.error==="l2"){if(!tellAgain())wait(10*60e3)}else if(r.ok||r.status===400){drop();miss=0}else wait(j&&j.wait);return r.ok})).catch(()=>{wait();return false}).finally(()=>{busy=false;inflight=null});return inflight};
  const flushAll=async()=>{for(let i=0;i<8&&st.out.length&&!paused;i++){const ok=await send();if(!ok)break}};
  // v1.1.5c: the agreement is never pushed out of the queue, and a server that does not know of it is told again (it is the player's own answer, kept here)
  let joinedAt=0;const joined=()=>Date.now()-joinedAt<30*60e3;   // v1.1.6d: the parcel of the board takes the events along (BOARD.sync); alone they go only when it does not run
  let told=0;const trim=()=>{if(st.out.length>300){const n=st.out.length-300;let k=0;st.out=st.out.filter(e=>e.k==="consent"||k++>=n)}};
  const tellAgain=()=>{if(!on(2)||Date.now()-told<10*60e3)return false;told=Date.now();if(!st.out.slice(0,200).some(e=>e.k==="consent"&&e.lvl===2)){st.seq=(st.seq||0)+1;st.out.unshift({s:st.seq,t:Date.now(),lvl:2,k:"consent",best:0,again:1});save()}return true};
  const push=(lvl,k,data,force)=>{if(!force&&!on(lvl))return;st.seq=(st.seq||0)+1;st.out.push({s:st.seq,t:Date.now(),lvl,k,...data});
    trim();save();if(st.out.length>=(joined()?250:40))send()};
  // v1.1.5: falling again and again on the same stage is one line with a count (x), not one line per fall
  const again=(k,cid,data)=>{if(!on(2))return;const c=charOf(cid),o={c:c.c,n:c.n,...data};
    const e=busy?null:st.out.slice(-6).reverse().find(e=>e.k===k&&["c","n","mode","stage","wave","auto","cl"].every(f=>e[f]===o[f]));if(e){e.x=(e.x||1)+1;e.t1=Date.now();save()}else push(2,k,o)};
  if(typeof document!=="undefined"){const beat=()=>st.out.length&&Date.now()-st.out[0].t>=(joined()?50:15)*60e3;document.addEventListener("visibilitychange",()=>{if(document.hidden&&(beat()||!joined()&&st.out.length>=20))send(true)});setInterval(()=>{if(beat())send()},60e3)}   // v1.1.5: what waits is kept in the browser and goes out every ten minutes
  // When the server's data is cleared, a browser that agreed earlier sends its agreement again on the next load
  // (it is the player's own answer, kept here), so detailed data and the Hero Board keep working without asking again.
  const CONSENT_EPOCH="2026-12-22b";
  if(typeof document!=="undefined"&&st.ce!==CONSENT_EPOCH){let n=0;
    [1,2].forEach(l=>{if(st["l"+l]==="yes"){push(l,"consent",{best:0,again:1});n++}});st.ce=CONSENT_EPOCH;save();if(n)setTimeout(()=>send(),1500)}
  const wipe=async()=>{for(const id of[...(st.del||[])]){const ok=await fetch(TEL_URL+"/forget",{method:"POST",body:JSON.stringify({id}),headers:{"content-type":"text/plain"}}).then(r=>r.ok).catch(()=>false);if(!ok)return false;st.del=st.del.filter(x=>x!==id);save()}return true};
  if(typeof document!=="undefined"&&(st.del||[]).length)setTimeout(wipe,3e3);
  return{
    ready:()=>!!TEL_URL,id:()=>st.id,state:l=>st["l"+l]||null,agreedVer:l=>st["v"+l]||(st["l"+l]==="yes"?"1.1.0":null),
    netOk:()=>st.l2==="yes"&&(st.v2||"")>=NET_VER,
    stateAll:()=>st.l1==="yes"&&st.l2==="yes"?"yes":st.l1==="yes"||st.l2==="yes"?"part":null,
    consentAll(yes,extra){[1,2].forEach(l=>this.consent(l,yes,extra))},
    consent:(l,yes,extra)=>{const was=st["l"+l];st["l"+l]=yes?"yes":"no";if(yes)st["v"+l]=TEL_VER;save();
      if(yes){push(l,"consent",{...(extra||{})});flushAll()}else if(was==="yes"){push(l,"off",{},true);send()}},
    // everything of this browser goes from the server. If it cannot be reached, it is asked again at every start (st.del). keep: a punished browser keeps its code, for the short record belongs to it
    forget:keep=>{const id=st.id;st={id:keep?id:newId(),seq:0,out:[],chars:{},nChar:0,l1:"no",l2:"no",ce:CONSENT_EPOCH,del:[...new Set([...(st.del||[]),id])]};save();return wipe()},
    dropChar:cid=>{delete st.chars[cid];save()},
    char:charOf,saveNow:save,
    tick:(cid,sec)=>{if(!on(1)&&!on(2))return;const c=charOf(cid);c.play+=sec;save()},
    death:cid=>{const c=charOf(cid);c.deaths++;save()},
    l1:(p)=>{if(!on(1)||!p)return;const c=charOf(p.charId);if(!busy)st.out=st.out.filter(e=>!(e.k==="sum"&&e.n===c.n));push(1,"sum",{c:c.c,n:c.n,story:!!p.storyCleared,best:p.achievements?.endlessBest||0,cl:p.cl||1,play:Math.round(c.play/60),deaths:c.deaths})},
    l2:(k,cid,data)=>{if(!on(2))return;const c=charOf(cid);push(2,k,{c:c.c,n:c.n,...data})},
    again,
    feedback:(o)=>{if(!TEL_URL)return Promise.resolve(false);return fetch(TEL_URL+"/f",{method:"POST",body:JSON.stringify({v:TEL_VER,id:st.id,...o}),headers:{"content-type":"text/plain"}})
      .then(r=>r.ok).catch(()=>false)},
    // for the common parcel: what waits, and what the server said about it
    // v1.1.6h: events go with every other parcel, when half an hour has gathered or there are many: each parcel of them is a row on the server
    parcel(force){if(paused||busy||!st.out.length||Date.now()<hold||!force&&!this.dueEv())return null;joinedAt=Date.now();const batch=st.out.slice(0,200);busy=true;return{ev:fold(batch),done(j){busy=false;const code=j&&j._status;if(j&&j.pause)paused=true;
      if(j&&j.error==="l2"){if(!tellAgain())wait(10*60e3)}else if(code===200||code===400){const ss=new Set(batch.map(e=>e.s));st.out=st.out.filter(e=>!ss.has(e.s));miss=0;save()}else wait(j&&j.wait)}}},
    dueEv:()=>st.out.length>=120||st.out.length>0&&(Date.now()-st.out[0].t>=28*60e3||st.out.some(e=>e.k==="consent")),
    // v1.1.6h: something of the game broke. The message, the version and the kind of browser go to the server, once a day for the same message and at most five a visit
    fault(msg){try{const m=String(msg||"").slice(0,400);if(st.l2!=="yes"||m.length<3||/^Script error/.test(m)||faults>=5)return;const day=new Date().toISOString().slice(0,10),k=hash8(m);if((st.err||{}).d!==day)st.err={d:day,l:[]};
      if(st.err.l.includes(k))return;st.err.l.push(k);faults++;save();const u=navigator.userAgent,b=/Firefox\/(\d+)/.exec(u)||/Edg\/(\d+)/.exec(u)||/SamsungBrowser\/(\d+)/.exec(u)||/Chrome\/(\d+)/.exec(u)||/Version\/(\d+)[^ ]* .*Safari/.exec(u),n=/Firefox/.test(u)?"Firefox":/Edg/.test(u)?"Edge":/Samsung/.test(u)?"Samsung":/Chrome/.test(u)?"Chrome":/Safari/.test(u)?"Safari":"other";
      fetch(TEL_URL+"/x",{method:"POST",keepalive:true,headers:{"content-type":"text/plain"},body:JSON.stringify({v:TEL_VER,g:CHANGE_LOGS[0].ver,id:st.id,msg:m,br:`${n} ${b?b[1]:""}${matchMedia("(pointer:coarse)").matches?" touch":""}`})}).catch(()=>{})}catch(e){}},
    count:()=>st.out.length,owes:()=>st.out.some(e=>e.k==="consent"),tellAgain,flush:()=>send(),flushAll,held:()=>Date.now()<hold,
  };
})();
