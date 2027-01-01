// Sân đấu pixel. Một khung vẽ phủ cả sân, một lưới chung: 16 điểm ảnh mỗi mét, phóng theo số nguyên điểm màn hình. Chỗ đứng, thẻ tên, nút bấm vẫn là của arena.css;
// khung này xếp chỗ đứng (place), ghi lại cho thẻ tên và vùng bấm, rồi vẽ nền, thân và hiệu ứng. Engine không biết gì về nó: mọi thứ suy ra từ battleMarks.
// hình: a = điểm đặt chân trong ô vẽ, h = chiều cao thân, w = nửa bề ngang thân, hx/top/hd = đầu (so với chân), k = khung (frames.jsx), L, R = bề ngang thật hai bên điểm đặt chân, melee = đánh gần nên đứng trước, from = chỗ đòn đi ra, cells = tư thế và đòn của từng chiêu
const PX_BODY={...PX_BODY2,
  hero:{f:"hero",a:[18,36],L:16,R:11,h:29,w:8,hx:2,top:27,hd:10,k:"hero",face:[12,6,16,16]},
  archer:{f:"archer",a:[22,36],L:20,R:18,h:28,w:9,hx:0,top:27,hd:10,k:"large",from:[-14,-19],move:"cast",skills:[[3,"pierce",0],[4,"rain",1]],face:[12,6,18,18]},
  e_knight:{f:"knight",a:[36,40],L:17,R:23,melee:1,h:33,w:12,hx:-1,top:31,hd:11,k:"elite",from:[-14,-16],move:"rush",skills:[[3,"push",0],[1,"gather",0],[4,"sweep",1]],face:[27,8,18,18]},
  dragon:{f:"dragon",a:[74,82],L:42,R:41,h:58,w:22,hx:-17,top:66,hd:15,k:"wide",cy:34,cx:-4,from:[-38,-45],move:"lean",skills:[[4,"press",0],[2,"surge",1],[3,"breath",2]],face:[36,8,36,36]}};
// Chỗ đứng cố định trên mặt sân 2.5D: [phần trăm bề ngang, độ sâu: 0 = hàng gần, 1 = hàng xa]. Quái đứng 1 – 2 – 1: trước, xa, gần, sau; tinh anh luôn ở chỗ sau.
// PX_NEED = bề ngang tối thiểu của sân (điểm ảnh) để mọi cột cách nhau đủ thân rộng nhất, PX_TALL = thân cao nhất đứng ở hàng xa hay hàng gần
const PX_FIELD={hero:[15,.42],clone:[28.5,0],rival:[85,.42],foe:[[44,.5],[63.5,1],[62,0],[83,.24]],boss:[75.5,.06],guard:[45,0]},PX_NEED=230,PX_TALL=30;
// nhịp: [từ lúc bấm tới lúc trúng, cả chiêu] tính bằng ms. Tiếng của chiêu lấy đúng mốc này (audio.js: blowIn), nên hình và tiếng không lệch
const PX_PACE={hand:{1:[170,680],3:[300,1150],late:[0,390,780],foe:170},auto:{1:[100,400],3:[150,620],late:[0,210,320],foe:120},fast:{1:[60,270],3:[85,360],late:[0,80,120],foe:70}};
// chiêu nào vẽ quá nhẹ hay quá nặng so với bậc của nó thì bù cỡ, đo bằng chênh màu trên cả sân: S1 < S2 < S3 trong mọi công pháp
const PX_WEIGHT={m1:.85,p1:.88,p2:1.4,ps1:.7,ps2:1.55};
let pxPaceNow="hand";
// ảnh đã vẽ, giữ lại theo hình + tư thế + bảng màu
const PXI=(()=>{const raw={},img={},soft={},pals={};
  // thân: đủ rõ để đọc nhưng không rực bằng chiêu
  const tint=el=>pals[el]??=Object.fromEntries(Object.entries(PXK.pal(el)).map(([k,v])=>[k,v.map(c=>PXF.calm(c,/[CEF]/.test(k)?.2:.1))]));
  const cell=(f,k)=>raw[f+k]??=(([n,el])=>PXK[n](k,el))(f.split(":"));
  const get=(f,k,el,glow,flat)=>{if(f==="hero"&&el!=="fire")f="hero:"+el;const key=[f,k,el,glow?glow[2]:"",flat||""].join();return img[key]??=cell(f,k).img(tint(el),flat)};
  // bóng của phân thân: cả hình chỉ còn một dải màu của chiêu
  const shade=(f,k,p,el)=>{if(f==="hero"&&el&&el!=="fire")f="hero:"+el;const key="s"+f+k+p[2]+p[0];if(img[key])return img[key];const r=[p[0],p[1],p[1],p[2],p[3]],P=new Proxy({},{get:()=>r});return img[key]=cell(f,k).img(P)};
  const thin=(c,key,k)=>{k=Math.max(0,Math.min(8,Math.round(k*8)));if(k>=8)return c;if(!k)return null;const q=key+"|"+k;if(soft[q])return soft[q];const o=document.createElement("canvas");o.width=c.width;o.height=c.height;const g=o.getContext("2d"),d=(g.drawImage(c,0,0),g.getImageData(0,0,o.width,o.height));
    for(let y=0;y<o.height;y++)for(let x=0;x<o.width;x++)if(PXF.BA[(y&3)*4+(x&3)]>=k*2)d.data[(y*o.width+x)*4+3]=0;g.putImageData(d,0,0);return soft[q]=o};
  // vẽ sẵn lúc máy rảnh, từng ô một: lần đầu một thân đổi tư thế không làm khựng trận
  const jobs=[];let on=false;const idle=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:400}):f=>setTimeout(()=>f({timeRemaining:()=>6}),30);
  const run=d=>{do{const j=jobs.shift();if(!j){on=false;return}j()}while(d.timeRemaining()>5);idle(run)};
  const warm=(f,el,glow)=>{for(let k=0;k<6;k++)jobs.push(()=>cell(f==="hero"&&el!=="fire"?"hero:"+el:f,k),()=>{get(f,k,el,glow);thin(get(f,k,el,null,"#fff"),"w"+f+k,.5)});if(!on){on=true;idle(run)}};
  return{cell,get,shade,thin,warm}})();
const _pxFace={};
function pxFaceUrl(art,el,flip){const B=PX_BODY[art];if(!B)return null;const key=art+el;if(_pxFace[key])return _pxFace[key];const[x,y,w,h]=B.face,c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(PXI.get(B.f,0,el),-x,-y);return _pxFace[key]=c.toDataURL()}
const PxFace=({art,elem,flip})=><img className={`hero-face px-face${flip?" flip":""}`} src={pxFaceUrl(art,elem||FOE_ART[art]?.e[0])} alt="" draggable={false}/>;
// ---- nền là lớp chìm nhất: cảnh của nơi đang đánh (px-ui.jsx: scene), dìm xuống. Cốt truyện đổi cảnh theo số ải
const PX_WHERE={normal:"story",endless:"endless",hunt_atk:"lair",hunt_def:"palace",hunt_spd:"spire",hunt_mix:"abyss",pvp:"duel",season:"bottom"};
function pxGround(W,H,hz,day,n,p){const c=PXU.scene(n,W,H,day,{hz:hz/H,cx:.36,floor:1,solo:1,p:n==="story"?p:n==="duel"?.5:undefined});if(n==="endless"){const q=document.createElement("canvas");q.width=W;q.height=H;const x=q.getContext("2d");x.drawImage(c,0,0);pxDepth(x,W,H,p);return PXU.quiet(q,day?.32:.36,day)}return PXU.quiet(c,day?.32:.36,day)}
// cỡ một ô của biểu tượng hiệu ứng, đặt ở gốc trang để thẻ nhân vật, đầu quái và ô chiêu luôn cùng một cỡ
const pxIk=()=>{const d=window.devicePixelRatio||1;document.documentElement.style.setProperty("--ik",String(innerHeight>500?Math.max(1,Math.floor(2*d))/d:1))};   // điện thoại: đúng 11 px ở mọi máy, bằng cỡ chữ
pxIk();addEventListener("resize",pxIk);
// ---- sân khấu: giữ thân, chiêu đang ra và đòn đang bay; vẽ khoảng 30 lần mỗi giây khi có việc, 12 lần khi chỉ đứng
function pxStage(cv,root){
  const X=cv.getContext("2d"),{round,sin,PI,min,max,floor,abs}=Math,Q=PXF.q,E=PXF.E,D=n=>root.querySelector(n);
  let W=0,H=0,P=1,bg=null,bgKey="",run=null,units=new Map(),cast=null,riv=null,act=null,foes=[],states=[],raf=0,last=0,stopped=false;
  const now=()=>performance.now()*PXS.rate;
 // Cỡ và chỗ đứng. Chỗ đứng là bảng cố định PX_FIELD, như FIELD của arena: không đổi theo chế độ, theo đợt hay khi có người ngã. Chỉ có cỡ điểm ảnh nhường màn hình:
  // nó nhỏ lại tới khi hàng xa đứng trọn phía trên thẻ tên của hàng gần, và các cột cách nhau đủ bề ngang của thân rộng nhất
  let floorY=0,deep=40,cap="";
  // mép trên của một bảng. Hết đợt thì nút chiêu ẩn đi và đo ra 0: lấy chỗ nó sẽ đứng, giữa hàng của nó, để sân không đổi cỡ và không ai bị đẩy khỏi màn hình
  const topOf=e=>{const b=e.getBoundingClientRect();if(b.height)return b.top;const r=e.parentElement.getBoundingClientRect(),q=parseFloat(getComputedStyle(e).height);return r.height&&q?r.top+(r.height-q)/2:null};
  const measure=()=>{const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return false;root.style.translate=moved="";   // đo lúc khung đứng yên
   
    const dpr=window.devicePixelRatio||1,A=root.getBoundingClientRect(),zoom=A.width/root.offsetWidth||1,low=min(h,...[...root.parentElement.querySelectorAll(".cards>*,.skills2 .skill2")].map(topOf).filter(y=>y!=null).map(y=>(y-A.top)/zoom));   // mặt đất nằm trên các bảng bên dưới
    const short=innerHeight<=345,[t1,t2]=root.dataset.bare?[8,6]:innerHeight>500?[72,52]:short?[36,25]:[42,40];   // chiều cao thẻ tên: của mục tiêu, của quái thường (px)
    const k=max(1,root.dataset.bare?min(floor(w*dpr/130),floor(low*dpr/70)):min(floor(w*dpr/PX_NEED),floor((low-t1-t2)*dpr/(PX_TALL*2+7)),floor((low-6)*dpr/78)));   // bare: ô xem thử ở trang Dung hợp, chỉ một quái và không có thẻ tên
    P=k/dpr;const nw=Math.ceil(w/P),nh=Math.ceil(h/P);
    if(nw!==W||nh!==H){W=cv.width=nw;H=cv.height=nh;X.imageSmoothingEnabled=false}cv.style.width=`${nw*P}px`;cv.style.height=`${nh*P}px`;
    deep=round(PX_TALL+2+t1/P);const spare=low/P-(deep+PX_TALL+t2/P+5);floorY=round(low/P-5-max(0,spare)*.3);ground();
    cv.dataset.p=P;cv.dataset.grid=`${W}x${H}`;return true};
  // v1.1.7j: cảnh đi theo chế độ và ải. Trước đây chỉ vẽ lại khi sân đổi cỡ, nên chơi liền từ ải này sang ải khác thì cảnh của ải đầu còn nguyên
  const ground=()=>{const hz=max(14,floorY-deep-5),day=pxDay(),nm=PX_WHERE[run?.mode]||"endless",sp=run?.mode==="normal"?((run.stage||1)-1)/9:run?.mode==="endless"?Math.floor(((run.stage||1)-1)/10)*10+1:0,key=[W,H,hz,day,nm,sp].join();if(key!==bgKey){bgKey=key;bg=pxGround(W,H,hz,day,nm,sp)}};
  let dirty=true;const place=()=>{if(!run||dirty&&!measure())return;if(!dirty&&W)ground();dirty=false;const seen=new Set(),els=new Map([...root.querySelectorAll(".unit[data-u]")].map(e=>[e.dataset.u,e]));
    const slot=(id,B,[fx,d],el,side)=>{const e=els.get(id);if(!e)return;seen.add(id);const o=units.get(id),n=o||{id,B,side,el,born:now(),ph:units.size*.37};n.x=round(W*fx/100);n.y=floorY-round(d*deep);if(!o)units.set(id,n);
      const st=e.style,set=(k,v)=>{if(st.getPropertyValue(k)!==v)st.setProperty(k,v)},px=v=>`${(v*P).toFixed(2)}px`;set("--ul",px(n.x-B.L));set("--ub",`${(root.clientHeight-(n.y+1)*P).toFixed(2)}px`);set("--uw",px(B.L+B.R+1));set("--uh",px(B.top+4));set("--hw",px(B.L+B.R+1));const room=t=>`${((n.y+1)*P-t).toFixed(1)}px`,tall=innerHeight>500?[74,50]:innerHeight<=345?[d===1?30:40,30]:[46,36];e.classList.toggle("px-back",d===1);set("--ht",room(tall[0]));set("--hb",room(tall[1]))};
    const H0=PX_BODY.hero;slot("p",H0,PX_FIELD.hero,run.elemId||run.elem?.id||"fire",0);slot("clone",H0,PX_FIELD.clone,"fire",0);
    run.enemies.forEach((e,i)=>{const B=isRival(e)?H0:PX_BODY[e.defId];if(!B)return;const at=root.dataset.bare?[74,.42]:isRival(e)?PX_FIELD.rival:e.isBoss?PX_FIELD.boss:run.enemies.some(x=>x.isBoss)?PX_FIELD.guard:e.isElite?PX_FIELD.foe[3]:PX_FIELD.foe[min(3,run.enemies.slice(0,i).filter(x=>!x.isElite).length)];slot(String(e.id),B,at,e.elemId,1)});
    for(const[id]of units)if(!seen.has(id))units.delete(id);
    const me=units.get("p"),c=me?`${(me.x*P).toFixed(1)}px|${((me.y-H0.top-6)*P).toFixed(1)}px`:cap;if(c!==cap){cap=c;const[a,b]=c.split("|");root.style.setProperty("--cx",a);root.style.setProperty("--cy",b)}
    pxIk()};
  // bên trái đứng tới đâu, quái đầu tiên bắt đầu từ đâu: không ai lao qua chỗ của người khác
  const front=()=>max(...[...units.values()].filter(u=>!u.side).map(u=>u.x+u.B.R)),wall=()=>min(W,...[...units.values()].filter(u=>u.side&&!(u.dead&&now()>u.dead+400)).map(u=>u.x-u.B.L));
  // chỗ trúng của một thân, trong lưới sân
  const spot=u=>({id:u.id,x:u.x+(u.B.cx||0),y:u.y-(u.B.cy||u.B.h*.52),g:u.y,hw:u.B.w,h:u.B.h,hx:u.x+u.B.hx,top:u.y-u.B.top,hd:u.B.hd,k:u.B.k});
  const toFx=(s,z,G)=>({...s,x:s.x/z,y:148+(s.y-G)/z,g:148+(s.g-G)/z,hw:s.hw/z,h:s.h/z,hx:s.hx/z,top:148+(s.top-G)/z,hd:s.hd/z});
  const zOf=(T,rank)=>FRAMES[T.k].s[rank]/FRAMES.hero.s[rank]*[.62,.55,.72][rank];
  const flipX=s=>({...s,x:W-s.x,hx:W-s.hx});   // chiêu của đối thủ trong song đấu vẽ trong hệ toạ độ soi gương (PXF.with, fl = 1)
  const still=()=>fxStill();
  const hurtAt=(id,t)=>{const u=units.get(String(id));if(!u)return;(u.hits||=[]).push(t)};
  const set=(r,marks,fresh)=>{const prev=run;run=r;pxPaceNow=r.autoSpeed===2?"fast":r.autoMode?"auto":"hand";if(fresh){units.clear();cast=riv=null;foes=[];states=[];clearTimeout(slow);slow=setTimeout(()=>{place();wake()},400)}place();if(fresh){PXI.warm("hero",r.elemId||"fire");const seen=new Set();r.enemies.forEach(e=>{const B=PX_BODY[e.defId],q=e.defId+e.elemId;if(B&&!seen.has(q)){seen.add(q);PXI.warm(B.f,e.elemId)}})}if(!marks)return;const T0=now(),pace=PX_PACE[pxPaceNow];
    const mine=marks.filter(m=>isSkillPic(m.k||"")&&!m.turn),k0=mine[0]?.k;let after=0,late=0;
    if(k0){const k=k0==="ps3"&&!mine.some(m=>m.l==="hit"||m.l==="field")?"ps0":k0,own=PXF.ART[k],three=/3$|ps0/.test(k),[lead,dur]=pace[three?3:1],me=units.get("p");
      let ids=[...new Set(mine.filter(m=>m.l==="hit").map(m=>String(m.u)))].filter(i=>units.has(i)),aim=prev?.enemies[prev.targetIdx]?.id;const self=own.on==="Bản thân";if(!ids.length&&!self&&aim!=null&&units.has(String(aim)))ids=[String(aim)];   // a skill for the hero alone touches nobody else
      const F=ids.map(i=>spot(units.get(i))).sort((a,b)=>a.x-b.x),all=F.length>1&&own.on==="Một mục tiêu",S=all?PXF.wide(k):own;   // v1.1.7i: the picture covers those the skill has hit, not those it hits before its branches
      if(me&&(F.length||S.on==="Bản thân")){const T=F.find(f=>f.id===String(aim))||F[0]||spot(me),one=/^Một|Bản/.test(S.on),G=one?T.g:round(F.reduce((s,f)=>s+f.g,0)/F.length),rank=three?2:+k.slice(-1)-1,z=S.on==="Bản thân"?.86:one?zOf(T,rank)*(PX_WEIGHT[k]||1):all?F.reduce((s,f)=>s+zOf(f,rank),0)/F.length*(PX_WEIGHT[k]||1)*.86:F.length===1?max(.76,zOf(F[0],rank)):.76,jm=mine.find(m=>m.l==="jump"),J=jm&&units.get(String(jm.u));
        const C=units.get("clone"),b=mine[0].sub,sub=b&&{...b,p:PXF.ART[b.pic[rank]].p};cast={k,S,sub,lead,dur,t0:T0,G,z,F,T,o:{h:toFx(spot(me),z,G),F:F.length?F.map(f=>toFx(f,z,G)):[toFx(T,z,G)],T:toFx(T,z,G),W:W/z,p:sub&&!sub.self?PXF.two(S.p,sub.p):S.p,C:C&&toFx(spot(C),z,G)},J:J&&PXF.JUMP[k]&&toFx(spot(J),z,G),K:self&&F.length?toFx(F[0],z,G):null};
        after=lead+(dur-lead)*.45;late=three?2:1;
        const h0=S.hit[0]??.4,at=h=>T0+lead+(h-h0)/(1-h0)*(dur-lead);ids.forEach(id=>{const i=F.findIndex(f=>f.id===id),L=self?[.6]:S.at?S.at(i,F.length).slice(0,3):one||S.dark?S.hit.slice(0,3):[S.hit[min(S.hit.length-1,i)]];const first=at((L.length?L:[.4])[0]);units.get(id).flashAt=first;(L.length?L:[.4]).forEach(h=>{hurtAt(id,at(h))})})}}
    // v1.1.7j: đối thủ trong song đấu là người, ra đúng chiêu của công pháp mình đang mặc, hình quay về phía bạn. Nó chờ chiêu của bạn tàn rồi mới tới, cùng lúc với tiếng (SFX.rival)
    const his=marks.filter(m=>m.turn&&isSkillPic(m.k||"")),G2=his[0]&&units.get(String(his[0].by));
    if(G2){const m0=his[0],k=m0.k==="ps3"&&m0.miss?"ps0":m0.k,S=PXF.ART[k],three=/3$|ps0/.test(k),rank=three?2:+k.slice(-1)-1,self=S.on==="Bản thân",[lead,dur]=pace[three?3:1],t0=T0+pace.late[m0.late||0],ids=[...new Set(his.filter(m=>m.l==="hit").map(m=>String(m.u)))].filter(i=>units.has(i));if(!ids.length&&!self)ids.push("p");
      const at=(s,z,G)=>toFx(flipX(s),z,G),F=ids.map(i=>spot(units.get(i))),T=F[0]||spot(G2),G=T.g,z=self?.86:zOf(T,rank)*(PX_WEIGHT[k]||1),b=m0.sub,sub=b&&{...b,p:PXF.ART[b.pic[rank]].p},h=at(spot(G2),z,G),h0=S.hit[0]??.4;
      riv={k,S,sub,lead,dur,t0,G,z,g:G2.id,o:{h,F:F.length?F.map(f=>at(f,z,G)):[at(T,z,G)],T:at(T,z,G),W:W/z,p:sub&&!sub.self?PXF.two(S.p,sub.p):S.p},K:self&&F.length?at(F[0],z,G):null};
      if(!m0.miss){const L=(self?[.6]:S.hit.length?S.hit.slice(0,3):[.4]).map(x=>t0+lead+(x-h0)/(1-h0)*(dur-lead));ids.forEach(id=>{units.get(id).flashAt=L[0];L.forEach(t=>hurtAt(id,t))});PXS.hurtIn=(L[0]-T0)/PXS.rate}}
    // quái ra đòn: chiêu nào có hồi chiêu vừa tăng là chiêu vừa dùng
    marks.filter(m=>m.l==="go").forEach((m,i)=>{const u=units.get(String(m.u)),a=prev?.enemies.find(e=>e.id===m.u),b=r.enemies.find(e=>e.id===m.u);if(!u||!b)return;
      const j=foeSkillOf(a,b),[cell,kind,rk=0]=u.B.skills?.[j]||[3,"rend",0],lead=pace.foe,t=T0+pace.late[late]+i*(pxPaceNow==="hand"?110:40);
      const on=m.on.map(String),to=on.length||kind==="gather"?on:["p"];if(to.some(x=>!units.has(x)))return;
      const big=u.B.k==="wide"?1.7:1;foes.push({u:u.id,cell,kind,rk,t0:t,lead:lead*big,end:t+lead*big+(pxPaceNow==="fast"?170:pxPaceNow==="auto"?230:360)*(big>1?1.35:1)*(rk>1?1.25:1),to,hit:on.length>0});if(on.length&&to.length){to.forEach(id=>{hurtAt(id,t+lead*big);units.get(id).flashAt=t+lead*big});if(!i)PXS.hurtIn=(t+lead*big-T0)/PXS.rate}});
    marks.filter(m=>m.l==="state"&&PXF.ST[m.k]).forEach(m=>{const u=units.get(String(m.u));if(!u)return;const hit=(u.hits||[]).filter(t=>t>T0),t=hit.length?max(...hit)+70:T0+(after?after*.6:30);states=states.filter(s=>s.u!==u.id||s.k!==m.k);states.push({u:u.id,k:m.k,t0:t,dur:pxPaceNow==="fast"?380:760})});
    r.enemies.forEach(e=>{const u=units.get(String(e.id));if(!u)return;if(e.hp<=0&&!u.dead){const hit=(u.hits||[]).filter(t=>t>T0);u.dead=(hit.length?max(...hit):T0)+60}if(e.hp>0)u.dead=0});wake()};
  // con người trong lưới: ô nào, lệch bao nhiêu
  const POSE={raise:2,thrust:3,slam:4,spin:4,cast:4};
  const ghost=(x,y,ps,o)=>{const B=PX_BODY.hero,k=ps==="idle"?0:POSE[ps]??0,c=act?.c||cast||{},p=o.col?[c.S.p[0],o.col,o.col,o.col,c.S.p[4]]:c.S?.p;if(!p)return;const r=o.col?[p[0],...ramp(o.col,c.S.p)]:p,el=act?act.el:units.get("p")?.el,im=PXI.shade("hero",k,r,el),key="g"+el+k+r.join("");const q=PXI.thin(im,key,o.k==null?1:o.k);if(q)stamp(q,round(x),round(y),B,!!act)};
  const stamp=(q,x,y,B,flip)=>{if(!flip){X.drawImage(q,x-B.a[0],y-B.a[1]);return}X.save();X.translate(x*2,0);X.scale(-1,1);X.drawImage(q,x-B.a[0],y-B.a[1]);X.restore()};
  const ramp=(c,p)=>{const i=max(1,p.indexOf(c));return[p[max(0,i-1)],p[max(1,i-1)],p[i],p[min(4,i+1)]]};
  const drawUnit=(u,t,H0)=>{const B=u.B,age=t-u.born,man=!!u.side&&B===PX_BODY.hero;let cell=still()?0:floor((t/430+u.ph*3)%2),dx=0,dy=0,k=1,flash=false,flip=man,glow=null;   // man: đối thủ trong song đấu, quay mặt về phía bạn
    if(u.dead&&t>u.dead){k=1-(t-u.dead)/420;if(k<=0)return;dy=0}else if(age<260&&u.side)k=age/260;
    const hits=u.hits;if(hits?.length){const h=hits.filter(q=>q<=t);u.hits=hits.filter(q=>t-q<240);const l=h.length?h[h.length-1]:0;if(l&&t-l<190){cell=5;const v=(t-l)/190;if(!still()){dx=round((u.side?1:-1)*3*(1-v)**2);flash=t-u.flashAt<70&&t>=u.flashAt}}}
    if(H0&&(u.id==="p"||man)){cell=5===cell?5:H0.ps==="idle"||!H0.ps?cell:POSE[H0.ps];dx+=(man?-1:1)*(H0.dx||0);dy+=H0.dy||0;if(H0.k!=null)k=min(k,H0.k);flip=man!==!!H0.flip;if(H0.red&&floor(t/60)%2)flash="#dc2828"}
    const f=foes.find(f=>f.u===u.id&&t>=f.t0&&t<f.end);if(f&&!(u.dead&&t>u.dead)){const v=(t-f.t0)/f.lead,out=(t-f.t0-f.lead)/(f.end-f.t0-f.lead);cell=v<.62?2:out<.62?f.cell:u.B.k==="wide"&&out<.8?f.cell:0;
      if(!still()&&f.kind!=="gather"){const reach=20;if(B.move==="rush"&&reach>0)dx-=round(reach*(v<.35?0:v<1?((v-.35)/.65)**2:out<.45?1:1-E(Q(out,.45,1))));else if(B.move==="lean")dx-=round(5*(v<.5?-v:v<1?mixN(-.5,1,(v-.5)*2):1-Q(out,.5,1)))}}
    const x=u.x+dx,y=u.y+dy,im=u.id==="clone"?PXI.shade("hero",cell,["#17142c","#322a55","#453a70","#5f5391","#8478b4"],units.get("p")?.el):PXI.get(B.f,cell,u.el,glow,typeof flash==="string"?flash:""),key=[u.id==="clone"?"c":"u",B.f,cell,u.el,glow?.[2],flash].join();
    const q=PXI.thin(im,key,k);if(!q)return;
    if(u.dead&&t>u.dead){const n=(1-k);X.fillStyle=PXK.pal(u.el).C[3];for(let i=0;i<18;i++)X.fillRect(round(u.x-B.w+PXF.rnd(i)*B.w*2),round(u.y-PXF.rnd(i,2)*B.h-n*16),1,1)}
    stamp(q,x,y,B,flip);
    if(flash===true){const w=PXI.thin(PXI.get(B.f,cell,u.el,null,"#fff"),"w"+B.f+cell,.5);stamp(w,x,y,B,flip)}};
  const mixN=(a,b,t)=>a+(b-a)*t;
  const fxTimeOf=(c,t)=>{const m=t-c.t0,h0=c.S.hit[0]??.4;return m<c.lead?m/c.lead*h0:h0+(1-h0)*(m-c.lead)/(c.dur-c.lead)};
  // v1.1.7j: mỗi chiêu làm cả khung sân rung nhẹ đúng lúc trúng; nút bấm và thẻ nhân vật đứng yên. Chiêu 1 nhẹ nhất, chiêu 3 rõ nhất ở cú chính (fl), các cú còn lại chỉ hơn nửa.
  // Auto và 2× thì nhẹ hơn vì chiêu ra dày. Tắt khi người chơi giảm chuyển động
  const PUSH=[1.2,1.8,3],SOFT={hand:1,auto:.7,fast:.5};let moved="";
  const jolt=(t,...list)=>{let x=0,y=0;if(!still())for(const c of list){if(!c)continue;const h0=c.S.hit[0]??.6,S=c.S,rank=/3$/.test(c.k)?2:/2$|0$/.test(c.k)?1:0,main=S.fl?.[0]??h0,L=S.hit.length?S.hit:[.6];let v=0;
      for(const h of new Set([...L,main])){const a=t-c.t0-c.lead-(h-h0)/(1-h0)*(c.dur-c.lead),len=rank>1&&h===main?240:130;if(a>=0&&a<len)v=max(v,(1-a/len)*(rank<2||h===main?1:.55))}
      if(v>0){const n=floor((t-c.t0)/34),A=PUSH[rank]*SOFT[pxPaceNow]*(innerHeight>500?1:.8)*v;x+=A*(n&1?1:-1);y+=A*.6*([1,-1,-1,1][n&3])}}
    if(!still())for(const f of foes){const a=t-f.t0-f.lead,len=f.rk>1?200:120;if(!f.hit||a<0||a>=len)continue;const n=floor((t-f.t0)/34),A=PUSH2[f.rk]*SOFT[pxPaceNow]*(innerHeight>500?1:.8)*(1-a/len);x+=A*(n&1?1:-1);y+=A*.6*([1,-1,-1,1][n&3])}
    const d=window.devicePixelRatio||1,w=x||y?`${round(x*d)/d}px ${round(y*d)/d}px`:"";if(w!==moved)root.style.translate=moved=w};
  // đòn lớn nhất của boss làm tối nền một chút; rung nhẹ hơn chiêu cùng bậc của người chơi
  // giao diện sáng: hai màu sáng nhất của đòn quái sẫm xuống một bậc, nếu không hệ Kim và hệ Thuỷ chìm vào nền
  const fpal={},foePal=(el,r)=>fpal[el+r+pxDay()]??=(p=>pxDay()?p.map((c,i)=>i>2?PXF.mixc(c,p[i-1],.42):c):p)(PXF.foe(PXK.pal(el).E,r));
  const PUSH2=[.8,1.2,2],foeDim=t=>{let d=0;for(const f of foes)if(f.rk>1&&t>=f.t0&&t<f.end){const w=(t-f.t0)/(f.end-f.t0);d=max(d,min(Q(w,0,.2),1-Q(w,.75,1))*.26)}return d};
  const draw=t=>{if(!bg)return;let c=cast,u=0,H0=null;if(c&&t>=c.t0+c.dur){cast=c=null}
    if(c){u=still()?min(.96,(c.S.hit[0]??.4)+.1):fxTimeOf(c,t);H0=c.S.h?c.S.h(u,c.o):null;if(H0){H0={...H0};if(H0.dx){const me=units.get("p"),lim=max(0,wall()-2-(me?me.x+19:0));H0.dx=round(H0.dx*c.z);if(H0.dx>lim){H0.dx=lim;H0.flip=false}}if(H0.dy)H0.dy=round(H0.dy*c.z)}}
    if(riv&&t>=riv.t0+riv.dur)riv=null;const e=riv&&t>=riv.t0?riv:null,foe=e&&units.get(e.g);let v=0,H2=null;
    if(e&&foe){v=still()?min(.96,(e.S.hit[0]??.4)+.1):fxTimeOf(e,t);H2=e.S.h?{...e.S.h(v,e.o)}:null;if(H2?.dx){const lim=max(0,foe.x-19-front()-2);H2.dx=round(H2.dx*e.z);if(H2.dx>lim){H2.dx=lim;H2.flip=false}}if(H2?.dy)H2.dy=round(H2.dy*e.z);}
    jolt(t,c,e);X.setTransform(1,0,0,1,0,0);X.globalAlpha=1;X.drawImage(bg,0,0);
    const dimOf=(c,u)=>c?.S.dim?min(Q(u,0,.16),1-Q(u,.84,1))*c.S.dim:0,d1=dimOf(c,u),d2=dimOf(e,v),d3=foeDim(t);
    if(d1||d2||d3){X.globalAlpha=round(max(d1,d2,d3)*16)/16;X.fillStyle=(d3>max(d1,d2)?null:d1>=d2?c:e)?.S.tone||"#08061a";X.fillRect(-20,-20,W+40,H+40);X.globalAlpha=1}
    const L=[...units.values()].sort((a,b)=>a.y-b.y);
    X.fillStyle=pxDay()?"rgba(70,66,50,.34)":"rgba(14,13,28,.5)";for(const q of L){if(q.dead&&t>q.dead||q.B.k==="wide")continue;const w=round(q.B.w*1.15),ox=q.id==="p"&&H0?.dx||q===foe&&-(H2?.dx||0)||0;X.fillRect(q.x-w+ox,q.y-1,w*2,2);X.fillRect(q.x-w+2+ox,q.y-2,w*2-4,4)}
    const aim=run?.enemies[run.targetIdx];
    const inFx=(z,G,fl,f)=>PXF.with(X,z,G,fl,W,H,ghost,f);
    const keep=(q,near)=>{if(q.dead&&t>q.dead)return;const e=q.side?run.enemies.find(x=>String(x.id)===q.id):null;heldOf(run,q.id).forEach(k=>{if(states.some(s=>s.u===q.id&&s.k===k&&t<s.t0+(k==="shield"?s.dur*.6:0)))return;inFx(1,q.y,0,()=>PXF.KEEP[k]?.(toFx(spot(q),1,q.y),still()?0:t/1000,near))})};
    // từ chìm tới nổi: nền, hiệu ứng bị động (nằm sau thân, nhạt), thân, đòn của quái, rồi chiêu 1, 2, 3
    X.globalAlpha=.62;L.forEach(q=>{keep(q,false);keep(q,true)});X.globalAlpha=.72;states=states.filter(s=>t<s.t0+s.dur);states.forEach(s=>{const q=units.get(s.u);if(!q||t<s.t0)return;const v=still()?.35:(t-s.t0)/s.dur;inFx(1,q.y,0,()=>PXF.ST[s.k](toFx(spot(q),1,q.y),v))});X.globalAlpha=1;
    if(c?.sub&&c.k.endsWith("3")&&!still()&&c.lead>=140){const w=(t-c.t0)/c.lead,me=units.get("p");if(me&&w>0&&w<1)inFx(1,me.y,0,()=>PXF.CHARGE(w,toFx(spot(me),1,me.y),c.S.p,c.sub.p,c.sub.self))}   // trước chiêu 3; ở nhịp 2× quãng chờ quá ngắn
    const own=c?.S.on==="Bản thân",second=()=>c.sub&&PXF.fused(u,c.S,c.k,c.o,c.sub);if(c&&own)inFx(c.z,c.G,0,second);   // dấu trên bản thân nằm sau người, không che thân
    const his=f=>{act={c:e,el:foe.el};try{inFx(e.z,e.G,1,f)}finally{act=null}},own2=e?.S.on==="Bản thân",second2=()=>e.sub&&PXF.fused(v,e.S,e.k,e.o,e.sub);
    if(foe){if(own2)his(second2);if(e.sub&&e.k.endsWith("3")&&!still()&&e.lead>=140){const w=(t-e.t0)/e.lead;if(w>0&&w<1)inFx(1,foe.y,1,()=>PXF.CHARGE(w,toFx(flipX(spot(foe)),1,foe.y),e.S.p,e.sub.p,e.sub.self))}}
    L.forEach(q=>drawUnit(q,t,q===foe?H2:q.id==="p"?H0:null));
    foes=foes.filter(f=>t<f.end+60);foes.forEach(f=>{const A=units.get(f.u),V=f.to.map(x=>units.get(x)).filter(Boolean);if(!A||t<f.t0||!PXF.FOE[f.kind])return;const u1=min(1,Q((t-f.t0)/f.lead,.45,1)),v1=t<f.t0+f.lead?0:(t-f.t0-f.lead)/(f.end-f.t0-f.lead);
      (V.length?V:[A]).forEach(q=>{const G=q.y,T=toFx(spot(q),1,G),B=toFx(spot(A),1,G),a={x:A.x+(A.B.from?.[0]||0),y:148+(A.y+(A.B.from?.[1]||-15)-G)};inFx(1,G,0,()=>PXF.FOE[f.kind](a,T,still()?1:u1,still()?.25:v1,foePal(A.el,f.rk),f.rk,B))})});
    if(foe)his(()=>{e.S.v(v,e.o);if(!own2)second2();if(e.K)PXF.knock(v,e.o,e.K)});
    if(c){inFx(c.z,c.G,0,()=>{c.S.v(u,c.o);if(!own)second();if(c.J)PXF.JUMP[c.k](u,c.o,c.J);if(c.K)PXF.knock(u,c.o,c.K);if(c.S.cut&&!still())c.S.cut(u,c.o)});
      if(c.S.on==="Mục tiêu và lân cận"&&c.F?.length)L.forEach(q=>{if(q.side&&!q.dead&&!c.F.some(f=>f.id===q.id))drawUnit(q,t,null)});   // v1.1.7j: kẻ không bị trúng đứng trước hình, để không ai tưởng chiêu cũng trúng nó
      if(!still()&&c.S.fl)for(const a of c.S.fl.slice(0,2)){const v=1-Q(u,a,a+.06);if(u>=a&&v>0){X.globalAlpha=round(v*4)/4*.45;X.fillStyle="#fff";X.fillRect(-20,-20,W+40,H+40);X.globalAlpha=1}}}};
  const busy=t=>cast||riv||foes.length||states.length||[...units.values()].some(u=>u.hits?.length||u.dead&&t<u.dead+500||t-u.born<400);
  const tick=()=>{raf=0;if(stopped)return;const t=now(),b=busy(t),gap=(b?32:84)*PXS.rate;if(!PXS.hold&&t-last>=gap-4){last=t;draw(t)}if(!document.hidden)raf=requestAnimationFrame(tick)};
  const wake=()=>{if(!raf&&!stopped)raf=requestAnimationFrame(tick)};
  const vis=()=>wake();document.addEventListener("visibilitychange",vis);const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(()=>{dirty=true;place();wake();clearTimeout(slow);slow=setTimeout(()=>{dirty=true;place();wake()},620)}):null;ro?.observe(root);
  let slow=0;   // thân đổi chỗ có quãng chuyển .35 giây trong CSS, đổi cỡ thì .5 giây: đọc lại một lần khi nó đã đứng yên
  return{set,wake,stop(){stopped=true;root.style.translate="";cancelAnimationFrame(raf);clearTimeout(slow);ro?.disconnect();document.removeEventListener("visibilitychange",vis)},sky:()=>{bgKey="";dirty=true;place();wake()},
    at(k,u){const S=PXF.ART[k];return S},layer(k){X.setTransform(1,0,0,1,0,0);X.globalAlpha=1;X.drawImage(bg,0,0);if(k==='unit')[...units.values()].sort((a,b)=>a.y-b.y).forEach(q=>drawUnit({...q,hits:[],dead:0,born:0},now(),null));return cv.toDataURL()},units,get cast(){return cast},get riv(){return riv},draw:t=>draw(t),now,info:()=>({W,H,P})}}
const PXS={rate:1,cur:null,hurtIn:0};
function PxField({run,field}){const cv=useRef(null),st=useRef(null),last=useRef(null);
  useLayoutEffect(()=>{const s=st.current=PXS.cur=pxStage(cv.current,cv.current.parentElement);const off2=PXLOOK.on(()=>s.sky());return()=>{off2();s.stop();if(PXS.cur===s)PXS.cur=null}},[]);
  useLayoutEffect(()=>{const a=last.current;last.current=run;const fresh=!a||a.wave!==run.wave||a.stage!==run.stage||a.mode!==run.mode;let L=null;if(!fresh)try{L=battleMarks(a,run)}catch(e){console.warn("px marks",e)}st.current.set(run,L,fresh)},[run]);
  return <canvas ref={cv} className="px-field" aria-hidden="true"/>}
