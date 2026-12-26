// v1.1.6g: players who never cheat must never be told that their gear is of unknown origin. Bots play with the real engine against the real Worker: Endless, Hunts, the shop,
// upgrades, reforges and fusions, with parcels in the middle of things and answers that get lost.   node honest.mjs [bots] [rounds]
import fs from "node:fs";import os from "node:os";import path from "node:path";import{createRequire}from"node:module";import{DatabaseSync}from"node:sqlite";import{fileURLToPath,pathToFileURL}from"node:url";
const require=createRequire(import.meta.url),HERE=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.join(HERE,"../..");
const E=new Function(require(path.join(ROOT,"tools/engine_bundle.js"))("ENGINE",{all:true})+"\nreturn ENGINE")();
const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),"honest-")),"w.mjs");fs.copyFileSync(path.join(ROOT,"server/worker.js"),tmp);const W=(await import(pathToFileURL(tmp))).default;
const db=new DatabaseSync(":memory:");db.exec(fs.readFileSync(path.join(ROOT,"server/schema.sql"),"utf8"));
class St{constructor(q){this.q=q;this.a=[]}bind(...a){const s=new St(this.q);s.a=a.map(x=>x===undefined?null:typeof x==="boolean"?+x:x);return s}async first(){return db.prepare(this.q).get(...this.a)??null}async all(){return{results:db.prepare(this.q).all(...this.a)}}async run(){return db.prepare(this.q).run(...this.a)}}
const env={DB:{prepare:q=>new St(q),batch:async st=>{const o=[];db.exec("BEGIN");try{for(const s of st)o.push(/^\s*SELECT/i.test(s.q)?await s.all():await s.run());db.exec("COMMIT")}catch(e){db.exec("ROLLBACK");throw e}return o}}};
let ahead=0;const real=Date.now;Date.now=()=>real()+ahead;
const BOTS=+process.argv[2]||12,ROUNDS=+process.argv[3]||40;let R=E.createRNG(4242);const pick=a=>a[Math.floor(R.next()*a.length)],yes=p=>R.next()<p;
const VER=/CHANGE_LOGS=\[\s*\{ver:"([^"]+)"/.exec(fs.readFileSync(path.join(ROOT,"src/ui/changelog.jsx"),"utf8"))[1];
const post=async(id,p,o)=>{const r=await W.fetch(new Request("http://w"+p,{method:"POST",headers:{origin:"http://localhost:8765","content-type":"text/plain","cf-connecting-ip":"203.0.113."+(id.charCodeAt(12)%9)},body:JSON.stringify({v:TELV,g:VER,era:2,id,nt:1,n:Date.now(),...o})}),env);return r.json()};
const TELV=+(/TEL_VER\s*=\s*("?)([\w.]+)\1/.exec(fs.readFileSync(path.join(ROOT,"src/net/telemetry.js"),"utf8"))||[])[2]||(/TEL_VER\s*=\s*"([^"]+)"/.exec(fs.readFileSync(path.join(ROOT,"src/net/telemetry.js"),"utf8"))||[])[1];
const parts=(p,hid,done)=>{const t=p.tk,q=[];if(t&&t.pv)q.push({p:"/b/ticket",hid,k:t.pv.k,log:t.pv.log});else if(t&&t.nx&&t.n>(t.told||0))q.push({p:"/b/ticket",hid,k:t.k,log:t.log});
  if(!t||!t.s)q.push({p:"/b/ticket",hid,best:60,old:[]});else if(!t.nx&&t.n>0)q.push({p:"/b/ticket",hid,k:t.k,tv:t.v,rate:t.rate,log:t.log,bs:t.bs,cs:t.cs,done});return q};
const bagEquip=p=>(p.inventory||[]).filter(x=>x.type==="equip"),bagArts=p=>(p.inventory||[]).filter(x=>x.type==="martial");
const put=(p,out,...inn)=>({...p,inventory:[...p.inventory.filter(x=>!out.includes(x)),...inn.filter(Boolean)]});
let bad=0,seen={tickets:0,clears:0,boss:0,fused:0,bought:0,reforged:0,lost:0,partial:0,proofs:0,battles:0};const wrong=(b,what,x)=>{bad++;if(bad<12)console.log("WRONG bot",b,what,JSON.stringify(x).slice(0,400))};
for(let b=0;b<BOTS;b++){
  const id="honestbot"+String(b).padStart(4,"0")+"aaa",hid=(b+1).toString(16).padStart(28,"0");const el=pick(E.ELEMENTS),sc=pick(E.MARTIAL_SCHOOLS);
  let p={charId:"c"+b,heroName:"Bot",heroCode:"1000",elemId:el.id,elem:el,cl:95,exp:0,masteryLv:90,masteryExp:0,equips:[null,null,null,null,null,null],inventory:[],buffs:[],essence:0,huntClears:Object.fromEntries(E.HUNT_GROUPS.map(g=>[g.id,1])),achievements:{kills:0,stages:0,endlessBest:60,items:0,arts:0,fusions:0,enhances:0},dustStore:{},factionLevels:{},pills:[],
    martial:{id:E.uid(),type:"martial",schoolId:sc.id,name:sc.name,rarity:"common",scaleStat:sc.scaleStat,tags:[],moves:sc.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:sc.moves.map(m=>({...m}))}};
  let ch={seq:0,head:""};const done=[];
  const sync=async lost=>{const q=parts(p,hid,done.slice(-6));if(!q.length)return;const j=await post(id,"/sync",{q});if(!j.a)return wrong(b,"parcel",j);j.a.forEach((x,i)=>{seen.tickets++;if(x.error)wrong(b,"ticket",x);if(x.st&&x.st!=="unproven")wrong(b,"ticket "+x.st,{x,log:q[i].log});if(x.odd)wrong(b,"odd",x);if(!lost&&x.ok)p={...p,tk:E.takeTicket(p.tk,x,q[i].k)}});if(lost){seen.lost++;return}for(const[i,x]of j.a.entries())if(x.ok&&q[i].done)for(const o of q[i].done)done.splice(done.indexOf(o),1);
    for(const[i,x]of j.a.entries())if(x.ok&&x.prove)await prove(q[i],x.prove)};
  // v1.1.6h: the game hands in every battle it is asked for and shows the receipts with the next ticket (as src/net/board.js does)
  const prove=async(x,pr)=>{const o={k:pr.k,own:pr.own,l:pr.l.map(y=>y[0]),r:[]};let l=pr.l.map(([i,s])=>{const b=x.bs.find(b=>b.i===i);return{b,s,c:x.cs.find(c=>c.h===b.c).i}}),st;const r={};
    for(let n=0;l.length&&n<200;n++){const k=await post(id,"/b/proof",{hid,k:pr.k,l:l.slice(0,yes(.5)?1:6),p:st});seen.proofs++;if(!k.ok||k.bad){wrong(b,"proof",{k,b:l[0].b});break}k.r.forEach(([i,g])=>{r[i]=g;seen.battles++});l=l.filter(y=>!(y.b.i in r));st=k.p}
    o.r=o.l.map(i=>r[i]);done.push(o)}
  await sync();if(!p.tk||!p.tk.s){wrong(b,"no ticket",p.tk);continue}db.exec(`UPDATE fresh SET w = 100000000 WHERE hid = '${hid}'`);   // the bot begins strong; its level is not the question here
  for(let r=0;r<ROUNDS;r++){ahead+=20*60e3;
    // battles
    const hunt=yes(.35),st=E.clamp?1+Math.floor(R.next()*Math.min(40,8+r)):1,n=1+Math.floor(R.next()*3);let s;
    try{s=hunt?E.huntFarm(p,pick(E.HUNT_GROUPS).id,{diff:yes(.5)?1:0,set:null,boss:0,seals:yes(.2)?[E.HUNT_SEALS[0].id]:[]},n):E.farmRun(p,st,n)}catch(e){s=E.farmRun(p,st,n)}
    const stop=yes(.15)?20+Math.floor(R.next()*60):1e9,mid=yes(.5)?5+Math.floor(R.next()*40):-1;let g=0;while(!["farm_done","dead"].includes(s.phase)&&g++<6000&&g<stop){if(g===mid){p={...p,tk:s.tk};await sync(yes(.3));s={...s,tk:p.tk}}s=E.stepRun(s,E.autoChoose,x=>{const l=x.pendingLoot;return{...x,phase:"loot_ready",pendingLoot:[],inventory:[...(x.inventory||[]),...l]}})}if(g>=stop||s.phase==="dead")seen.partial++;
    const best=p.achievements.endlessBest;p={...p,inventory:s.inventory,tk:s.tk,essence:s.essence||0,exp:s.exp,masteryExp:s.masteryExp,huntClears:p.huntClears,endlessMilestone:s.endlessMilestone,achievements:{...s.achievements,endlessBest:best}};
    if(yes(.5))await sync(yes(.4));
    if(yes(.3)){let q=E.farmRun(p,1+Math.floor(R.next()*8),1),h=0;while(!["farm_done","dead"].includes(q.phase)&&h++<3000)q=E.stepRun(q,E.autoChoose,x=>({...x,phase:"loot_ready",pendingLoot:[],inventory:[...(x.inventory||[]),...x.pendingLoot]}));p={...p,inventory:q.inventory,tk:q.tk,essence:q.essence||0,endlessMilestone:q.endlessMilestone,achievements:{...q.achievements,endlessBest:best}};if(yes(.5))await sync(yes(.5))}
    // the bag: wear, upgrade, reforge, buy, fuse
    for(let i=0;i<6;i++){const l=bagEquip(p).filter(x=>x.slot===E.EQUIP_SLOTS[i].id);if(l.length&&yes(.6)){const x=pick(l),o=p.equips[i];p=put(p,[x],o);p.equips=p.equips.map((e,k)=>k===i?x:e)}}
    p.equips=p.equips.map(e=>{if(!e||!yes(.5))return e;let u=e;for(let k=Math.floor(R.next()*16);k-->0;)u=E.upGear(u)||u;
      if((u.level||0)>=15&&yes(.6)){const i=u.reforgedSub??Math.floor(R.next()*u.allSubStats.length),keys=Object.keys(E.STAT_INCREASE).filter(k=>k!==u.mainStat&&!u.allSubStats.some((x,j)=>j!==i&&x.key===k)&&(E.BASE_SUB[u.rarity]||{})[k]);if(keys.length)for(let z=1+Math.floor(R.next()*3);z-->0;){u=E.rfGear(u,i,pick(keys));seen.reforged++}}return u});
    {const rar=yes(.5)?"legend":"epic",cost=E.SHOP_PRICE[rar];if(p.essence>=cost){const x=E.buyGear(p,{rarity:rar,slot:pick(E.EQUIP_SLOTS).id,setId:pick(E.EQUIP_SETS.filter(z=>z.id!=="vitality")).id});p=put({...p,essence:p.essence-cost,tk:x.tk},[],x.item);seen.bought++}}
    {const l=bagArts(p).filter(x=>!E.fusionBlock(x));if(l.length>1&&yes(.6)){const a=yes(.2)&&!E.fusionBlock(p.martial)?p.martial:pick(l),c=pick(l.filter(x=>x!==a)),f=E.fuseArts(a,c);p=put(p,[a,c],a===p.martial?null:null);if(f.success){seen.fused++;if(a===p.martial)p.martial=f.result;else p=put(p,[],f.result)}else if(a===p.martial)p.martial=l.find(x=>x!==c)||p.martial}
      const m=bagArts(p);if(m.length&&yes(.4)){const x=pick(m);p=put(p,[x],p.martial);p.martial=x}}
    if(p.inventory.length>160)p.inventory=p.inventory.slice(-120);
    if(yes(.3))await sync();
    // a battle with the season boss and a clear, both right after a parcel, as the game does it
    await sync();const card=E.heroCard(p),src=E.sourcesOf(p);
    if(yes(.35)){ahead+=3600e3;const j=await post(id,"/b/boss",{hid,card,src,eng:E.ENGINE_VER,agree:1});if(!j.ok&&j.error!=="over")wrong(b,"boss",{j,src,eq:card.eq.map(e=>e&&[e.sl,e.r,e.lv]),art:card.art});else seen.boss++}
    {const gi=E.cardFps(card),gh=E.cardHash(card),t=Date.now(),seq=ch.seq+1,z=5,pw=E.powerOf(p)|0,h=E.hash28(`${ch.head}|${hid}|${seq}|endless|${z}|${t}|${gh}|${pw}|${gi.join(",")}`);const j=await post(id,"/b/log",{hid,ev:[{seq,st:z,t,gh,gi,pw,h,ph:ch.head}],b:{[gh]:{c:card,s:src}}});
      if(!j.ok||j.odd)wrong(b,"clear",{j,src});else{ch={seq,head:h};seen.clears++;if(db.prepare("SELECT good FROM heads WHERE hid=?").get(hid).good!==t&&Math.abs(db.prepare("SELECT good FROM heads WHERE hid=?").get(hid).good-t)>60e3)wrong(b,"clear not counted",{j,pw})}}
  }
  const f=db.prepare("SELECT has,over FROM fresh WHERE hid=?").get(hid),so=db.prepare("SELECT bad,ok FROM sources WHERE hid=?").get(hid);if(f.over)wrong(b,"purse",f);if(f.has<p.essence)wrong(b,"purse is short",{f,e:p.essence});if(so.bad)wrong(b,"battle",so)
}
console.log(JSON.stringify(seen));console.log(bad?`SOME FAILED (${bad})`:"ALL PASS");process.exit(bad?1:0);
