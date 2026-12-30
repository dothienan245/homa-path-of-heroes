// v1.1.7e: painted effects on the battlefield. They only show what a step of the battle has done: the state before it is compared with the state after it, so the
// engine knows nothing of them. Pictures: assets/fx (tools/fx_import.py); their movement: css/battle-fx.css.
// The skills that have a painting of their own, by the id of the skill; a fused skill strikes with the painting of its main art. New sheet: tools/fx_import.py, one line in FX_PIC
const FX_SKILL=["t","f","v","i","h","p","m","s","b","c","dr","ps"].flatMap(a=>[a+1,a+2,a+3]);
const isSkillPic=k=>FX_SKILL.includes(k),isThird=k=>isSkillPic(k)&&k.endsWith("3");   // the third skill is the loudest thing on the field
const skillPic=m=>{const own=m&&(m.parentA?MARTIAL_SCHOOLS[m.parentA.school]?.moves[m.parentA.slot]:MARTIAL_SCHOOLS.flatMap(s=>s.moves).find(x=>x.name===m.name));return own&&FX_SKILL.includes(own.id)?own.id:null};   // by name: a skill that was fused or rebuilt from a card has an id of its own
const battleFxFiles=run=>["foe","stun","bits","star",...[run.martial,run.ghost?.martial].flatMap(a=>(a?.moves||[]).map(skillPic)).filter(Boolean)];   // only what this battle can show
// which skill a side has just used: its count has grown. Two skills of one art can share a name after a fusion; then the one on cooldown was it, or else the first
function skillUsed(moves,x,y){const l=(moves||[]).filter(m=>m&&(y?.[m.name]?.n||0)>(x?.[m.name]?.n||0));return l.length>1?l.find(m=>m.cd>0&&m.currentCd>=m.cd-1)||l[0]:l[0]}
const MARK_UP=["def_up","atk_up","enraged"],MARK_DOWN=["spd_down","atk_down","heal_block","def_break","def_down","shred"];
const markIds=l=>new Map(l.map(f=>[f.id,f.turns]));
const markNew=(ids,before,now)=>ids.some(k=>now.has(k)&&!before.has(k));          // only what was not there before: a debuff that is renewed every turn stays quiet
const markMore=(ids,before,now)=>ids.some(k=>now.has(k)&&(!before.has(k)||now.get(k)>before.get(k)));   // a boost is cast on purpose, so casting it again shows again
// → [{u: whose unit, k: picture, l: "hit" or "state"}]: at most one blow and one change of state for each figure
function skillMarks(k,hurt,aim,self,clone){const on=FX_PIC[k].on;
  if(on==="self")return[{u:k==="ps2"&&clone||self,k,l:"self"},...hurt.map(u=>({u,k,l:"hit",wash:1}))];
  if(!hurt.length&&k==="ps3")return[{u:self,k,l:"self"}];   // no shadow yet: the skill calls one instead
  const us=hurt.length?hurt:aim!=null?[aim]:[];
  return on==="field"?us.length?[{u:us[0],us,k,l:"field"},...us.map(u=>({u,k,l:"hit",wash:1}))]:[]:us.map((u,i)=>({u,k,l:"hit",at:i,many:us.length>1?us:null}))}
function battleMarks(a,b){
  if(!a||!b||a===b||a.phase!=="combat"||b.phase==="dead"||a.mode!==b.mode||a.stage!==b.stage||a.wave!==b.wave||a.enemies.length!==b.enemies.length||a.enemies.some((e,i)=>e.id!==b.enemies[i]?.id))return[];
  const o=[],p=a._fx?.p||{},q=b._fx?.p||{},up=k=>(q[k]||0)>(p[k]||0);
  // a skill of the hero or of a rival: on everyone it has hurt, the one it kills too; over the whole group at once; or around the one who uses it (skillMarks)
  const ra=a._enemyDmgRecv||{},rb=b._enemyDmgRecv||{},hurt=b.enemies.filter(e=>(rb[e.id]||0)>(ra[e.id]||0)).map(e=>e.id),aim=a.enemies[a.targetIdx];
  const mine=skillPic(skillUsed(b.martial?.moves,a._fx?.sk?.p,b._fx?.sk?.p)),late=mine?isThird(mine)?2:1:0;
  if(mine)o.push(...skillMarks(mine,hurt,aim?.id,"p",up("clone")||b.clone?.hp>0?"clone":null));
  // enemies strike with claws; a rival is a person and strikes with its own art, the picture turned towards you
  if(b.enemies.some(isRival)){const g=b.enemies.find(isRival).id,k=skillPic(skillUsed(b.ghost?.martial?.moves,a._fx?.sk?.e,b._fx?.sk?.e)),hit=[...((b._statDmgReceived||0)>(a._statDmgReceived||0)||up("shield")?["p"]:[]),...(up("clone")?["clone"]:[])];
    if(k)o.push(...skillMarks(k,hit,"p",g,null).map(m=>({...m,turn:1,late})))}
  else{const by=strikers(a,b),go=new Set(),blow=(u,ids)=>{const E=ids.map(id=>b.enemies.find(e=>e.id===id)).filter(Boolean),ks=[...new Set(E.map(e=>blowPic(e.defId)))].slice(0,2);E.forEach(e=>go.add(e.id));(ks.length?ks:["foe"]).forEach((k,i)=>{const F=E.filter(e=>blowPic(e.defId)===k).map(e=>bodyOf(e.defId)[0]).sort((a,b)=>FRAMES[b].hit-FRAMES[a].hit);o.push({u,k,l:"hit",late,go:E.length>0,nth:i,by:F[0]})})};
    if((b._statDmgReceived||0)>(a._statDmgReceived||0)||up("shield"))blow("p",by.p);if(up("clone"))blow("clone",by.clone);
    [...go].forEach((u,i)=>o.push({u,l:"go",late,at:i,art:b.enemies.find(e=>e.id===u).defId}))}
  const x=markIds(playerEffects(a)),y=markIds(playerEffects(b)),healed=(b._statHealed||0)-(a._statHealed||0),guard=(b.shield||0)-(a.shield||0)+(q.shield||0)-(p.shield||0);   // what enemies have already taken from a new shield counts too
  const me=up("skip")?"stun":markNew(MARK_DOWN,x,y)?"down":guard>=b.maxHp*.01?"shield":healed>=b.maxHp*.04?"heal":markMore(MARK_UP,x,y)?"up":null;   // a trickle of regeneration is no event
  if(me&&!(o.some(m=>m.u==="p"&&m.l==="self")&&["up","shield"].includes(me)))o.push({u:"p",k:me,l:"state"});   // a skill that raises a wall already shows the shield
  // Auto takes your turn and theirs in one step: a stun that has already cost its turn is only left in the log
  const old=new Set((a.log||[]).map(l=>l.id)),lost=(b.log||[]).filter(l=>!old.has(l.id)&&/is stunned — skip!$/.test(l.msg)).map(l=>l.msg);
  const skipped=e=>{const i=lost.indexOf(`💫 ${e.name} is stunned — skip!`);if(i<0)return false;lost.splice(i,1);return true};
  b.enemies.forEach((e,i)=>{const w=a.enemies[i];if(e.hp<=0)return;const x=markIds(enemyEffects(w)),y=markIds(enemyEffects(e));
    const gone=skipped(e),k=!w.stunned&&(e.stunned||gone)?"stun":markNew(MARK_DOWN,x,y)?"down":(e.shield||0)-(w.shield||0)>=e.maxHp*.01?"shield":e.hp-w.hp>=e.maxHp*.03?"heal":markMore(MARK_UP,x,y)?"up":null;if(k)o.push({u:e.id,k,l:"state"})});
  return o}
// One effect, many bodies. No picture is ever stretched over a figure. A change of state is told by
//   1. a wash of colour that runs over the figure itself, cut to its own outline (the picture is the mask), so it fits every creature;
//   2. a few single strokes of the painting (assets/fx/bits.webp, tools/fx_import.py bits), always in their own proportions and close to one size in metres:
//      a larger body gets more of them, not larger ones. They stand on a flat oval around the feet: the far ones behind the figure, the near ones in front of it;
//   3. for a stun the ring on the skull, for a blow the claws on the body: one whole picture each, in its own proportions.
const FX_BITS={shield:[[148,0,156,255],[0,0,144,260],[85,264,72,112],[161,264,50,93]],up:[[308,0,113,218],[425,0,118,214],[547,0,50,200],[886,0,39,173],[0,264,42,130],[46,264,35,116],[302,264,30,63],[336,264,29,50]],down:[[601,0,113,187],[718,0,93,178],[815,0,67,175],[929,0,88,156],[215,264,35,88],[254,264,44,80]],heal:[[369,264,27,39],[424,264,30,35],[485,264,29,34],[400,264,20,39],[518,264,32,32],[554,264,32,32],[624,264,31,27],[590,264,30,29],[458,264,23,35],[659,264,31,23]]},FX_SHEET=[1024,394];
const FX_WASH={up:"#e8ac2c",heal:"#7fbf6a",down:"#6f5f92",shield:"#8fbbe0",stun:"#8b8f99",foe:"#7a2418"};
const FX_TINT={t:"#a9d2f7",f:"#f3933f",v:"#9a86d6",i:"#a3bdd2",h:"#e07fa2",p:"#a9c25a",m:"#cfa468",s:"#f6d778",b:"#c4453f",c:"#a184ca",dr:"#e3aecb",ps:"#d3cbe2"},fxTint=k=>FX_WASH[k]||FX_TINT[k.replace(/\d/,"")];
const FX_PIC={stun:{x:[.1,.9],y:[.3,.71],cut:.505},foe:{x:[.12,.88],y:[.13,.89],cut:0,c:[.5,.5]},
  t1:{x:[.02,.97],y:[.04,.98],cut:0,c:[.45,.56],n:1.14},f1:{x:[.11,.87],y:[.15,.86],cut:0,c:[.45,.55],n:.93},
  v1:{x:[.03,.97],y:[.15,.87],cut:0,c:[.5,.5],n:1.14},i1:{x:[.13,.87],y:[.13,.87],cut:0,c:[.5,.5],n:.91},h1:{x:[.32,.92],y:[.12,.88],cut:0,n:1.02},p1:{x:[.08,.92],y:[.2,.86],cut:0,at:.36,c:[.49,.54],n:1.04},
  m1:{x:[.1,.9],y:[.12,.88],cut:0,c:[.48,.51],n:1.02},s1:{x:[.07,.93],y:[.1,.9],cut:0,c:[.5,.5],n:1.14},b1:{x:[.1,.9],y:[.08,.92],cut:0,c:[.48,.5],n:.95},c1:{x:[.1,.9],y:[.1,.9],cut:0,c:[.48,.5]},
  dr1:{x:[.08,.92],y:[.16,.86],cut:0,c:[.5,.5],n:.94},ps1:{x:[.14,.84],y:[.14,.89],cut:0,c:[.52,.51],n:1.05},
  // rising from the ground under one body: foot = the height in the frame that stands on the ground between its feet
  f2:{x:[.06,.94],y:[.1,.93],cut:0,foot:.86},t3:{x:[.07,.93],y:[.13,.95],cut:.42,foot:.9,sky:1,n:1.14},f3:{x:[.03,.97],y:[.04,.98],cut:.74,foot:.9,sky:1,n:.99},p3:{x:[.05,.95],y:[.28,.82],cut:.64,foot:.68,n:.96},m3:{x:[.04,.95],y:[.25,.87],cut:.56,foot:.79,n:.93},
  // on one body
  p2:{x:[.06,.94],y:[.08,.92],cut:0,c:[.5,.51],n:1.14},h2:{x:[.05,.95],y:[.27,.8],cut:.52,at:.48,c:[.51,.55]},b3:{x:[.08,.92],y:[.05,.95],cut:0,c:[.5,.5],n:1.08},
  // around the one who uses it
  v2:{on:"self",x:[.1,.92],y:[.11,.92],cut:1,foot:.9,n:.97},i2:{on:"self",x:[.1,.9],y:[.1,.92],cut:0,foot:.88,n:.9},m2:{on:"self",x:[.03,.97],y:[.16,.9],cut:.68,foot:.72,n:.9},ps2:{on:"self",x:[.06,.94],y:[.06,.95],cut:0,foot:.9,n:.96},
  // one picture over all who are hit. foot: on the ground in their middle; without it: in the middle of their bodies. g = its width against the width of the group
  t2:{on:"field",x:[.05,.95],y:[.28,.8],cut:0,g:1.1,n:1.14},s2:{on:"field",x:[.05,.95],y:[.08,.95],cut:1,g:1.05,one:1,n:1.12},b2:{on:"field",x:[.04,.96],y:[.18,.85],cut:.6,g:1,foot:.72,n:.99},c2:{x:[.05,.95],y:[.1,.9],cut:0,c:[.5,.53],n:.96},dr2:{on:"field",x:[.03,.97],y:[.27,.82],cut:0,g:1.1,n:1.14},
  v3:{on:"field",x:[.04,.94],y:[.12,.9],cut:.56,in:[.5,.55,.27,.13],g:1.25,foot:.58},i3:{on:"field",x:[.02,.98],y:[.12,.95],cut:.6,in:[.5,.62,.24,.1],g:1.3,foot:.63,n:.96},h3:{on:"field",x:[.05,.95],y:[.14,.94],cut:.55,in:[.5,.5,.35,.17],g:1.1,foot:.84,n:.86},s3:{on:"field",x:[.04,.96],y:[.04,.96],cut:0,g:1.6,n:1.14},c3:{on:"field",x:[.03,.97],y:[.06,.98],cut:1,g:1.35,foot:.53,n:.9},dr3:{x:[.06,.94],y:[.07,.95],cut:0,c:[.47,.52],n:1.05},ps3:{on:"field",x:[.04,.96],y:[.12,.88],cut:0,g:1.1,foot:.82}};   // where the paint lies in a frame (shares), cut = above it behind the figure, below it in front, in = the opening the bodies stand in (middle and radii in the frame): it never comes before them, one = behind a group, but before a single body, at = how high on the body its middle lies (.54 = the middle of the trunk, less = lower), n = a dense painting is drawn a little smaller and a thin one a little larger than its standard size, so that all weigh the same, c = the middle of its ink at the strongest moment: that is the point that lands on the trunk
const FX_GAP=3;
// the figure in pixels of the field, from its picture and its measures in field.jsx. Offsets, not screen rectangles: they do not move with its breathing
function fxBody(u){const num=(n,d)=>{const x=parseFloat(getComputedStyle(u).getPropertyValue(n));return isNaN(x)?d:x},foe=FOE_ART[u.dataset.art],lf=num("--lf",0),W0=u.offsetWidth,X=u.offsetLeft-W0*num("--fx",.5),Y=u.offsetTop,floor=Y+u.offsetHeight,h=u.offsetHeight/(1+lf);
  const img=u.querySelector(".foe-pic,.hero-pic"),W=img&&img.offsetWidth||W0,metre=h/num("--m",1.7),low=floor-h*lf,crown=low-h*(foe?.b||1),left=X+(W0-W)/2,o=foe?.o||HERO_HEAD,own=u.querySelector(".u-head");
  const T=bodyOf(foe?u.dataset.art:"hero"),cx=img?.classList.contains("flip")?1-T[1]:T[1],tw=W*T[3]*2,th=h*T[4]*2,fr=FRAMES[T[0]];
  const roof=Math.max(FX_GAP,own?Math.max(Y+own.offsetTop+own.offsetHeight+FX_GAP,crown-h*.12):Math.min(crown-metre*.35,low-h));   // nothing rises into the tag over the head
  return{X,Y,W,h,metre,low,floor,crown,left,roof,img,mid:left+W/2,feet:X+W0*num("--fx",.5),wide:W*(foe?1:.52),skull:W*o[2],head:left+W*o[0],top:low-h+h*o[1],
    cx:left+W*cx,cy:low-h+h*T[2],tw,th,   // the trunk (frames.jsx): its middle, its width and height
    size:fr.z,fr}}   // one size of stroke and of skill for a whole frame
// → strokes: {b: which, x, y: middle of the lower edge, h: height, d: depth from -1 far to 1 near, m: its movement, r: degrees, at: when it starts (share of the time)}
function fxStrokes(k,B){const o=[],M=B.metre*B.size,rx=B.wide/2+M*.12,ry=Math.min(rx*.2,M*.3),c=(B.mid+B.feet)/2,room=B.floor-B.roof,gold=i=>(i*.618034+.21)%1;
  const add=(b,x,y,h,d,m,r,at)=>o.push({b,x,y,h:Math.min(h,Math.max(12,y-B.roof)),d,m,r,at});
  if(k==="up"){const n=Math.max(3,Math.min(9,Math.round(B.wide/M/.36)+2)),H=Math.min(M*.95,room*.8);
    add(0,c-rx*.98,B.floor+ry*.35,H,.4,"grow",0,0);add(1,c+rx*.98,B.floor+ry*.35,H,.4,"grow",0,.03);
    for(let i=0;i<n;i++){const t=(i+.5)/n*2-1,far=i%3!==1;add(2+i%4,c+rx*.86*t,B.floor+ry*(far?-.75:.95)*Math.sqrt(1-t*t*.7),H*(far?1.05:.5)*(.8+.35*gold(i)),far?-1:1,"grow",0,.05+.22*gold(i+3))}}
  if(k==="heal"){const n=Math.max(7,Math.min(18,Math.round(rx*2*room/(M*M)*3.2)+4));
    for(let i=0;i<n;i++){const a=(i*137.5+20)*Math.PI/180,up=(i+.5)/n,near=Math.sin(a);const leaf=Math.min(M*(.23+.09*gold(i)),room*.2);add(i%10,c+Math.cos(a)*rx*1.05,Math.max(B.roof+leaf*2.7,B.floor+near*ry-(room*.82)*up),leaf,near,i%2?"float":"sway",gold(i)*70-35,.4*up+.1*gold(i))}}
  if(k==="down"){const n=Math.max(4,Math.min(9,Math.round(B.wide/M/.34)+2)),H=Math.min(M*.8,room*.62);
    for(let i=0;i<n;i++){const t=(i+.5)/n*2-1,near=i%3===2;add(near?4+i%2:i%4,c+rx*.95*t,B.floor-(room-H)*(near?.18:.12+.5*gold(i+1)),near?H*.42:H*(.85+.25*gold(i)),near?1:-1,"fall",0,.3*gold(i+2))}}
  if(k==="shield"){const H=Math.min(M*1.25,room*.72),T=Math.min(M*.62,room*.36),y=B.floor+ry*.5;
    add(0,c-rx*1.02,y,H,1,"left",0,0);add(1,c+rx*1.02,y,H,1,"right",0,0);add(2,c-rx*.86,B.roof+T*1.02,T,-1,"left",0,.08);add(3,c+rx*.86,B.roof+T*1.02,T,-1,"right",0,.08)}
  return o}
const skillClass=k=>isSkillPic(k)?` is-skill${isThird(k)?" is-3rd":""}`:"";
// (two bodies stand too far apart for one picture to hold them: with a third skill each gets its own, see playMark; it may run off the field a little rather than leave the body)
// the width of the paint for a standard size (metres → pixels are the caller's): its area is size², and its longer side keeps the limit
const fxWide=(P,size)=>{const q=(P.x[1]-P.x[0])/(P.y[1]-P.y[0]);return Math.min(size*Math.sqrt(q)*(P.n||1),size*FX_LONG*Math.min(1,q))};
// a whole picture: w = width of the paint, t = its upper edge, c = its middle. Above the cut it lies behind the figures, below it in front of them
function putPic(k,P,w,t,c,turn,at,host,put,own){const s=w/(P.x[1]-P.x[0]),x=c-w/2-s*(turn?1-P.x[1]:P.x[0]),y=t-s*P.y[0];
  // the whole picture lies behind; the piece in front is the part below the cut, without the opening, and its edge is soft: no straight line ever runs across a body
  const half=near=>{const e=put(host(near),`fx-m fx-${k}${own}`,`${at(near,x,y)}width:${s}px;height:${s}px;${turn?"transform:scaleX(-1);":""}`),i=document.createElement("i");i.style.backgroundImage=`url(assets/fx/${k}.webp)`;e.appendChild(i);if(!near||!P.cut)return;
    const p=v=>`${(v*100).toFixed(1)}%`,m=[...(P.in?[`radial-gradient(${p(P.in[2])} ${p(P.in[3])} at ${p(P.in[0])} ${p(P.in[1])},transparent 88%,#000 100%)`]:[]),`linear-gradient(transparent ${p(P.cut-.03)},#000 ${p(P.cut+.03)})`].join();
    e.style.webkitMaskImage=m;e.style.maskImage=m;if(P.in){e.style.webkitMaskComposite="source-in";e.style.maskComposite="intersect"}};
  if(P.cut)half(false);if(P.cut<1)half(true)}
// The way games with a flat stage and a deep floor show an area: one picture on the ground they all stand on, as wide as the group that is hit and no wider, its far half behind them and its near half before them.
// The tags stay readable: the layer in front has windows where they are
function fieldParts(root,back,front,us,k,ms,still,turn,room){const L=us.map(id=>[...root.querySelectorAll("[data-u]")].find(x=>x.dataset.u===String(id))).filter(Boolean).map(fxBody);if(!L.length)return[];
  const P=FX_PIC[k],W=back.clientWidth,H=back.clientHeight,l=[],put=(host,cls,css)=>{const s=document.createElement("span");s.className=`${cls}${still?" still":""}`;s.style.cssText=`--ms:${ms}ms;${css}`;host.appendChild(s);l.push(s);return s};
  const x0=Math.min(...L.map(B=>B.mid-B.wide/2)),x1=Math.max(...L.map(B=>B.mid+B.wide/2)),f0=Math.min(...L.map(B=>B.floor)),f1=Math.max(...L.map(B=>B.floor)),mid=L.reduce((s,B)=>s+B.cy,0)/L.length;
  const up=P.foot?(P.foot-P.y[0])/(P.x[1]-P.x[0]):0,high=(P.y[1]-P.y[0])/(P.x[1]-P.x[0]);
  const w=Math.min(Math.max(L.length>1?(x1-x0)*P.g:0,Math.max(...L.map(B=>B.metre*fxWide(P,B.fr.s[skillRank(k)])))),W*.66,(H-12)/high,room?room*1.5:W),edge=w*(isThird(k)?.28:.5)+4,c=Math.max(edge,Math.min(W-edge,(x0+x1)/2)),t=Math.max(6,Math.min(H-6-w*high,P.foot?(f0+f1*1.6)/2.6-up*w:mid-w*high/2));
  putPic(k,P.one&&L.length===1?{...P,cut:0}:P,w,t,c,turn,(near,x,y)=>`left:${x}px;top:${y}px;`,near=>near?front:back,put,skillClass(k)+" fx-field");return l}
function tagWindows(root,layers){const F=layers[0].getBoundingClientRect(),z=F.width/(layers[0].clientWidth||1)||1,w=layers[0].clientWidth,h=layers[0].clientHeight;
  const o=[...root.querySelectorAll(".unit:not(.dead)>.u-head,.boss-bar,.flash:not(.small)")].map(e=>{const q=e.getBoundingClientRect();return[(q.left-F.left)/z-3,(q.top-F.top)/z-2,q.width/z+6,q.height/z+4]}).map(([x,y,a,b])=>`M${x} ${y}h${a}v${b}h${-a}z`).join("");
  layers.forEach(e=>{e.style.clipPath=o?`path(evenodd,"M0 0H${w}V${h}H0z${o}")`:""})}
// The third skill: the scene goes dark for a moment, so that nothing is brighter than the blow, and whoever is hit gives way a little
function thirdStage(root,back,us,k,ms,turn){const d=document.createElement("span");d.className="fx-dim";d.style.cssText=`--ms:${ms}ms;--c:${fxTint(k)}`;back.before(d);setTimeout(()=>d.remove(),ms+60);
  us.forEach(id=>{const u=[...root.querySelectorAll("[data-u]")].find(x=>x.dataset.u===String(id)),s=u?.querySelector(".u-sprite");if(!s?.animate)return;const n=fxBody(u).metre*.07*(turn?-1:1);
    s.animate([{translate:"0 0"},{translate:"0 0",offset:.2},{translate:`${n}px 0`,offset:.27},{translate:`${-n*.35}px 0`,offset:.42},{translate:"0 0",offset:.6},{translate:"0 0"}],{duration:ms})})}
// Drawn past React: a mark lives for a fraction of a second, and nothing else on the page has to be drawn again for it. A new one takes the place of the last one of its kind.
// What is far goes into the layer behind all figures (.fx-back), what is near into the figure itself, over its picture and under its tag
function markParts(back,u,k,ms,still,turn,wash,room,by){const own=skillClass(k),B=fxBody(u),l=[],put=(host,cls,css)=>{const s=document.createElement("span");s.className=`${cls}${still?" still":""}`;s.setAttribute("aria-hidden","true");s.style.cssText=`--ms:${ms}ms;${css}`;host.appendChild(s);l.push(s);return s};
  const at=(near,x,y)=>near?`left:${x-B.X}px;top:${y-B.Y}px;`:`left:${x}px;top:${y}px;`;
  if(B.img){const m=`url("${B.img.currentSrc||B.img.src}") 50% 100%/${B.img.classList.contains("foe-pic")?"100% 100%":"contain"} no-repeat`;   // the wash lies in the same box as the picture and breathes with it
    put(B.img.parentElement,`fx-wash fx-${k}${own}`,`--c:${fxTint(k)};left:${B.img.offsetLeft}px;top:${B.img.offsetTop}px;width:${B.img.offsetWidth}px;height:${B.img.offsetHeight}px;-webkit-mask:${m};mask:${m};${B.img.classList.contains("flip")?"transform:scaleX(-1);":""}`)}
  const P=wash?null:FX_PIC[k];if(P){let w,t,c;const share=(P.x[1]-P.x[0])/(P.y[1]-P.y[0]);
    if(k==="stun"){w=Math.max(42,B.metre*B.fr.ring);const r=w/share;c=B.head;t=Math.max(B.roof,B.top+B.skull*.03-r/2)}   // it lies on the skull; where the tag leaves no room, a little lower
    else{const up=P.foot?(P.foot-P.y[0])/(P.x[1]-P.x[0]):0;w=Math.max(isSkillPic(k)?(P.x[1]-P.x[0])*60:0,B.metre*fxWide(P,isSkillPic(k)?B.fr.s[skillRank(k)]:FRAMES[by||"large"].hit));
      if(room)w=Math.min(w,Math.max(room*(isThird(k)?1.75:1.3),(P.x[1]-P.x[0])*60));   // several bodies side by side: the pictures may touch, they do not pile up
      if(P.foot&&!P.sky)w=Math.min(w,(B.floor-B.roof)/up);   // it grows from the ground and stops under the tag; what falls from the sky passes behind it
      {const z=w/(P.x[1]-P.x[0]),ink=P.c||[(P.x[0]+P.x[1])/2,(P.y[0]+P.y[1])/2],dx=((P.x[0]+P.x[1])/2-ink[0])*z*(turn?-1:1),e=w*(isThird(k)?.28:.5)+2;c=Math.max(e,Math.min(back.clientWidth-e,B.cx+dx));
        t=P.foot?B.floor-up*w:Math.max(B.roof,B.cy+(B.low-B.crown)*(.54-(P.at||.54))-(ink[1]-P.y[0])*z)}}
    const over=isThird(k)&&back.nextElementSibling;   // a third skill is large enough to reach the tag of a neighbour: its near half goes to the layer with the windows
    putPic(k,P,w,t,c,turn,(near,x,y)=>at(near&&!over,x,y),near=>near?over||u:back,put,own)}
  else if(!wash)fxStrokes(k,B).forEach(q=>{const b=FX_BITS[k][q.b],z=q.h/b[3],w=b[2]*z,near=q.d>0,x=Math.max(2,Math.min(back.clientWidth-w-2,q.x-w/2));   // inside the field
    put(near?u:back,`fx-bit fx-${q.m}`,`${at(near,x,q.y-q.h)}width:${w}px;height:${q.h}px;--r:${q.r}deg;--at:${q.at};background-size:${FX_SHEET[0]*z}px ${FX_SHEET[1]*z}px;background-position:${-b[0]*z}px ${-b[1]*z}px`)});
  return l}
// how long the answer of an enemy waits for the skill before it: n = 0 no skill, 1 a first or second, 2 a third. The sounds keep to the same times (audio.js)
const fxLate=(n,fast,slow)=>n===2?fast?120:slow?500:320:n?fast?80:slow?350:210:0;
const fxTime=(m,fast)=>isThird(m.k)?fast?360:700:isSkillPic(m.k)?fast?270:480:m.l==="hit"?fast?210:340:fast?380:720;
// The one who strikes moves the way its frame does (FRAME_MOVE), and is furthest forward when the blow lands
function strikeMove(root,m,fast,wait){const u=[...root.querySelectorAll("[data-u]")].find(x=>x.dataset.u===String(m.u)),s=u?.querySelector(".u-sprite");if(!s?.animate||fxStill())return;
  setTimeout(()=>{if(!u.isConnected)return;const B=fxBody(u),z=B.metre*B.size,K=FRAME_MOVE[bodyOf(m.art)[8]];
    s.animate([{translate:"0 0",rotate:"0deg",easing:"ease-out"},...K.map(([x,y,r,t],i)=>({translate:`${-x*z}px ${-y*z}px`,rotate:`${r}deg`,offset:t,easing:i?"ease-in-out":"cubic-bezier(.5,0,.9,.5)"})),{translate:"0 0",rotate:"0deg"}],{duration:fast?300:520})},wait)}
const roomFor=(root,u,ids)=>{const X=id=>{const e=[...root.querySelectorAll("[data-u]")].find(x=>x.dataset.u===String(id));return e?[e.offsetLeft,e.offsetTop+e.offsetHeight,e.offsetHeight]:null},me=X(u);if(!me)return 0;
  const d=ids.filter(i=>i!==u).map(X).filter(o=>o&&Math.abs(o[1]-me[1])<Math.max(o[2],me[2])*.7).map(o=>Math.abs(o[0]-me[0]));return d.length?Math.min(...d):0};
function playMark(root,layers,live,m,fast,wait){const[back,front]=layers,u=[...root.querySelectorAll("[data-u]")].find(x=>x.dataset.u===String(m.u));if(!u)return;
  const still=fxStill(),ms=fxTime(m,fast),key=`${m.l==="field"?"":m.u} ${m.l}${m.nth||""}`,drop=l=>l?.forEach(x=>x.remove());
  setTimeout(()=>{if(!u.isConnected||!back.isConnected)return;drop(live.get(key));if(isSkillPic(m.k))tagWindows(root,layers);
    const l=m.l==="field"?(isThird(m.k)&&m.us.length===2?m.us.map(x=>[x]):[m.us]).flatMap(us=>fieldParts(root,back,front,us,m.k,ms,still,m.turn,m.us.length===2?roomFor(root,us[0],m.us):0)):markParts(back,u,m.k,ms,still,m.turn,m.wash,m.many&&roomFor(root,m.u,m.many),m.by);if(isThird(m.k)&&m.first&&!still)thirdStage(root,back,m.first,m.k,ms,m.turn);
    live.set(key,l);setTimeout(()=>{drop(l);if(live.get(key)===l)live.delete(key)},ms+30)},wait)}
// What lasts. One place on the body, one state: the head for a stun, the ground for a shield; everything else that lasts is told by the small icons alone.
// It is paler and slower than the moment it began, and it is there exactly as long as the state is
const fxStill=()=>["reduced","off"].includes(document.documentElement.dataset.motion)||!!window.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
const heldOf=(run,id)=>{const o=[],e=id==="p"?null:run.enemies.find(x=>String(x.id)===id);if(id!=="p"&&(!e||e.hp<=0))return o;if(e?e.stunned:run.pfx?.stun)o.push("stun");if(((e||run).shield||0)>0)o.push("shield");return o};
function holdParts(back,u,k,wait){const B=fxBody(u),l=[],put=(near,x,y,cls,css)=>{const s=document.createElement("span");s.className=cls;s.setAttribute("aria-hidden","true");s.style.cssText=`--w:${wait}ms;left:${near?x-B.X:x}px;top:${near?y-B.Y:y}px;${css}`;(near?u:back).appendChild(s);l.push(s);return s};
  if(k==="stun"){const w=Math.max(34,B.skull*1.3+B.h*.13),ry=w*.17,z=Math.max(11,w*.23),t=Math.max(B.roof+ry+z/2,B.top+B.skull*.03);   // three stars on a flat oval: each is drawn twice, the far half of its way behind the figure, the near half in front
    const still=fxStill(),rest=[[-.92,.4],[.92,.4],[.1,-1]];   // with less motion they stand: two in front, one behind
    for(let i=0;i<3;i++)for(const near of still?[i<2]:[true,false]){const s=put(near,B.head+(still?rest[i][0]*w/2:0),t+(still?rest[i][1]*ry:0),`fx-orb ${still?"still":near?"near":"far"}`,`--rx:${w/2}px;--ry:${ry}px;--z:${z}px;--i:${i}`);s.innerHTML="<b><i></i></b>"}}
  else fxStrokes("shield",B).slice(0,2).forEach(q=>{const b=FX_BITS.shield[q.b],H=q.h*.62,z=H/b[3],w=b[2]*z,x=Math.max(2,Math.min(back.clientWidth-w-2,q.x-w/2));
    put(true,x,q.y-H,"fx-keep",`width:${w}px;height:${H}px;background-size:${FX_SHEET[0]*z}px ${FX_SHEET[1]*z}px;background-position:${-b[0]*z}px ${-b[1]*z}px`)});
  return l}
function BattleFx({run,field}){const held=useRef(new Map()),[,again]=useState(0);
  // a picture that arrives late or a turned screen: the places are worked out again
  useEffect(()=>{const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(()=>again(n=>n+1)):null;field.current?.querySelectorAll(".unit .foe-pic,.unit .hero-pic").forEach(x=>ro?.observe(x));return()=>ro?.disconnect()},[run.stage,run.wave,run.enemies.map(e=>e.id).join()]);
  // what lasts is compared with what stands there on every drawing; it waits for the moment it began with to be over
  useLayoutEffect(()=>{const root=field.current,M=held.current,seen=new Set();if(!root)return;
    root.querySelectorAll("[data-u]").forEach(u=>{const L=u.classList.contains("dead")?[]:heldOf(run,u.dataset.u);u.classList.toggle("is-stun",L.includes("stun"));
      L.forEach(k=>{if(!u.querySelector(".foe-pic,.hero-pic"))return;const key=u.dataset.u+" "+k,o=M.get(key),g=[u.offsetLeft,u.offsetTop,u.offsetHeight,u.querySelector(".u-head")?.offsetTop,u.querySelector(".foe-pic,.hero-pic")?.offsetWidth].join();seen.add(key);
        if(o&&o.g===g&&o.u===u)return;o?.l.forEach(x=>x.remove());M.set(key,{g,u,l:holdParts(back.current,u,k,o?0:run.autoSpeed===2?330:620)})})});
    M.forEach((o,key)=>{if(seen.has(key))return;M.delete(key);o.l.forEach(x=>{x.classList.add("end");setTimeout(()=>x.remove(),260)})})});
  const last=useRef(null),back=useRef(null),front=useRef(null),live=useRef(new Map());
  useLayoutEffect(()=>{const a=last.current;last.current=run;const root=field.current;if(a&&(a.wave!==run.wave||a.stage!==run.stage)){live.current.forEach(l=>l.forEach(x=>x.remove()));live.current.clear()}
    if(!a||!root||document.hidden||document.documentElement.dataset.motion==="off")return;
    let L=[];try{L=battleMarks(a,run)}catch(e){console.warn("battle fx",e)}   // a picture that fails must never take the battle with it
    // cause before effect: the skill, then the answer of the enemy, then what has changed on each body. By hand there is time to let the skill burn out first; Auto acts every 400 ms
    const fast=run.autoSpeed===2,after=k=>isThird(k)?fast?170:380:isSkillPic(k)?fast?130:270:fast?70:160,slow=!fast&&!run.autoMode,lateBy=n=>fxLate(n,fast,slow),seen=new Set();
    const lead=fast?55:120;   // the step of the one who strikes comes before the blow
    L.forEach(m=>{if(m.l==="go"){strikeMove(root,m,fast,Math.max(0,lateBy(m.late)-(m.late?lead:0))+m.at*(fast?20:45));return}
      const on=L.filter(x=>x!==m&&x.u===m.u&&x.l!=="state"&&x.l!=="go"),own=m.turn?"e":"p";
      if(isThird(m.k)&&!seen.has(own)){seen.add(own);m.first=[...new Set(L.filter(x=>x.k===m.k&&!!x.turn===!!m.turn&&x.l==="hit").map(x=>x.u))]}
      playMark(root,[back.current,front.current],live.current,m,fast,m.l==="state"?Math.max(0,...on.map(x=>lateBy(x.late)+after(x.k))):lateBy(m.late)+(m.go&&!m.late?lead:0)+(m.nth||0)*(fast?50:110)+(m.at||0)*(fast?25:45))})},[run]);
  return <><div ref={back} className="fx-back" aria-hidden="true"/><div ref={front} className="fx-back fx-front" aria-hidden="true"/></>}
