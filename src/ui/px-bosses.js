// Boss: thân thú, chim và khổng lồ. Cỡ cả hình theo hai khung boss: cao 67 ô, rộng 64 ô (thú, chim) hoặc 50 ô (dáng người)
Object.assign(PXK,(()=>{
 const{flame,foeKit:{mk,pose,fur,limb,wing,fwing,eye,robe,r2,out}}=PXK,TAU=Math.PI*2,{sin,cos,PI,abs,min,max,floor,round,hypot}=Math,mix=(a,b,t)=>a+(b-a)*t;
 const W=112,H=88,GR=80,AX=58;   // ô vẽ chung, mặt đất, điểm đặt chân
 const band=(n,a=1)=>(T,u,o,s)=>floor(s/n)%2?max(1,T-a):T;
 // chân thú: đùi, gối, cổ chân, bàn chân có vuốt
 const leg=(g,a,b,c,r,m,d,o={})=>{g.cap(...a,...b,r,r*.62,m,{d,f:o.f});g.cap(...b,...c,r*.58,r*.44,m,{d,e:0,f:o.f});if(o.hoof){g.poly([[c[0]-3,c[1]+.4],[c[0]+2,c[1]+.4],[c[0]+2.6,GR],[c[0]-4,GR]],o.hoof,{f:u=>max(1,(u<.4?3:2)+d)})}else{const y=c[1]<GR-8?c[1]+3:GR;g.cap(c[0]-3.4,y-1.4,c[0]+1,y-1.6,1.9,2.2,m,{d});for(let i=0;i<3;i++)g.p(c[0]-5+i*2,y-1,o.claw||'B',4+d)}};
 // chân sau của thú: đùi đưa ra trước tới gối, cẳng chân gập về sau tới khuỷu, rồi bàn chân dựng đứng
 const hind=(g,h,x,r,m,d,o={})=>{const k=[x-6,59],e=[x+4,68],f=[x+1,GR-3];g.cap(h[0],h[1],...k,r,r*.72,m,{d,f:o.f});g.cap(...k,...e,r*.66,r*.42,m,{d,e:0,f:o.f});leg(g,e,[mix(e[0],f[0],.5),mix(e[1],f[1],.5)],f,r*.46,m,d,{claw:o.claw,f:o.f})};
 // thú bốn chân. h = hông, s = vai, mỗi chân [gối, cổ chân]
 const legs=(P,x)=>{const A=P.A,U=P.up;return{h:[x+15,46+P.b],s:[x-9+P.l*.9,(A?48:U?40:43)+P.b],fr:A?[[x-24,55],[x-31,GR-5]]:U?[[x-19,40],[x-27,48]]:[[x-13+P.l*.5,60],[x-15+P.l*.3,GR-4]],fl:A?[[x-13,60],[x-20,GR-4]]:[[x-5+P.l*.5,60],[x-6+P.l*.3,GR-4]],br:[[x+21,60],[x+22,GR-4]],bl:[[x+12,61],[x+14,GR-4]]}};
 const maw=(g,x,y,o,L,m,t='B')=>{const j=o*8;// mõm thú quay trái: hàm dưới, lưỡi, răng, mõm trên
  g.poly([[x+4,y+2],[x-L*.6,y+2+j*.6],[x-L,y+1.6+j],[x-L*.9,y+4.4+j],[x-2,y+7+j*.5],[x+5,y+7]],m,{f:(u,v)=>v>.7?1:2});if(o>.2){g.poly([[x+3,y+1],[x-L+1,y+1],[x-L+1.4,y+2.6+j],[x+2,y+5+j*.3]],'R',{f:(u,v)=>v>.5?2:1,e:0});g.cap(x,y+3.4+j*.3,x-L*.6,y+1.6+j*.8,1.2,.9,'R',{d:1,e:0});for(let i=0;i<3;i++){g.p(x-L+1.6+i*2.6,y+1.4+j*(.92-i*.14),t,4);g.p(x-L+1.6+i*2.6,y+.4+j*(.92-i*.14),t,4)}}
  g.poly([[x+4,y-4],[x-3,y-3.4],[x-L,y-2.4],[x-L-1.4,y+.4],[x-L,y+2],[x+4,y+3]],m,{f:(u,v)=>v<.3?4:v<.65?3:2});g.p(x-L-1,y-2,'K',0);g.p(x-L,y-2,'K',0);g.p(x-L-1,y-1,'K',0);if(o>.03)for(let i=0;i<4;i++){g.p(x-L+.6+i*2.6,y+2,t,4);if(i%2===0)g.p(x-L+.6+i*2.6,y+3,t,4)}};

 // Hung Lang: sói lớn, bờm dựng, đuôi xù. Chiêu phụ là tru
 const wolf=k=>{const P=pose(k),g=mk(W,H),x=58,L=legs(P,x),f=fur(.32),bri=(T,u,o,s,X,Y)=>o<-.5?max(1,T-1):fur(.3)(T,u,o,s,X,Y);
  g.tube([[L.h[0]+4,L.h[1]-4],[x+27,L.h[1]-8+sin(P.w)*2],[x+32,L.h[1]+3+sin(P.w)*3],[x+30,L.h[1]+14]],u=>2.6+sin(PI*u)*4-u*1.6,'M',{n:40,f:(T,u,o,s,X,Y)=>u>.6?'C'+T:f(T,u,o,s,X,Y)});
  leg(g,[L.s[0]+4,L.s[1]+4],...L.fr,6,'M',-2);hind(g,[L.h[0]-3,L.h[1]+3],x+12,7,'M',-2);
  g.tube([[L.h[0]+2,L.h[1]],[x+4,L.h[1]-1],[L.s[0]+1,L.s[1]]],u=>9+u*3.4,'M',{n:50,f:(T,u,o,s,X,Y)=>o>.25?(r2(X*.6,Y*.6)<.25?'C2':'C3'):bri(T,u,o,s,X,Y)});g.tube([[L.h[0]-4,L.h[1]+6],[x,L.h[1]+8],[L.s[0],L.s[1]+9]],u=>2+u*1.6,'W',{n:30,e:0,f:fur(.4)});
  hind(g,[L.h[0]+2,L.h[1]+3],x+21,8,'M',0);leg(g,[L.s[0]-1,L.s[1]+5],...L.fl,6.4,'M',0);
  const hd=P.B?[L.s[0]-9,L.s[1]-19]:P.A?[L.s[0]-17,L.s[1]-1]:P.up?[L.s[0]-9,L.s[1]-15]:[L.s[0]-13,L.s[1]-11];
  // bờm: chùm lông nhọn quanh cổ
  for(let r=0;r<3;r++)for(let i=0;i<9;i++){const u=i/8,bx=mix(L.s[0]+5,hd[0]+5,u*.9),by=mix(L.s[1]-9+r*7,hd[1]-3+r*4.4,u*.9),a=-1.0+r*.85+sin(P.w+i)*.12,l=9-r*1.4;g.poly([[bx-3,by],[bx+cos(a)*l+2,by+sin(a)*l],[bx+3.4,by+3]],'C',{f:(p,q)=>r===0?(i%2?2:1):i%2?3:2})}g.tube([[L.s[0]-4,L.s[1]+2],[hd[0]+5,hd[1]+4]],u=>8.4-u*2,'C',{n:20,e:0,f:fur(.35)});for(let i=0;i<5;i++)g.poly([[L.s[0]-13+i*2,L.s[1]-2+i],[L.s[0]-9+i*2,L.s[1]-3+i],[L.s[0]-9+i*1.6,L.s[1]+8+i*1.4]],'W',{f:u=>i%2?3:2});
  const[hx,hy]=hd;if(P.B){g.tube([[hx+3,hy+5],[hx-3,hy-2],[hx-7,hy-9]],u=>5.6-u*2.8,'M',{n:20,f});g.poly([[hx-2,hy+4],[hx-9,hy-3],[hx-7,hy+1],[hx-1,hy+7]],'M',{f:()=>2});g.poly([[hx-3,hy+1.4],[hx-8,hy-5],[hx-8.6,hy-2.6],[hx-3,hy+4]],'R',{f:()=>2});g.p(hx-8,hy-6,'B',4);g.p(hx-9,hy-3,'B',4);g.p(hx-8,hy-10,'K',0);eye(g,hx-2,hy-1);g.poly([[hx+2,hy-1],[hx+9,hy-3],[hx+5,hy+3]],'M',{f:()=>2});for(let r=0;r<3;r++)for(let a=-.7;a<=.7;a+=.14)g.p(hx-11-r*3+cos(2.4+a)*3,hy-11-r*3-sin(2.4+a)*(3+r*2.6),'E',r?3:4)}
  else{for(const[a,d]of[[5,1],[0,0]])g.poly([[hx+a-2.6,hy-3],[hx+a+1.4,hy-12+(P.A?5:0)],[hx+a+3.6,hy-2]],'M',{f:(u,v)=>max(1,(u<.45?3:2)-d)});g.ell(hx+1,hy,7.4,6.2,'M',{f:(T,u,v,X,Y)=>fur(.25)(T,0,0,0,X,Y)});g.poly([[hx+1,hy+1],[hx+6,hy+2],[hx+4,hy+10],[hx-1,hy+7]],'W',{f:fur(.3)?(u,v,X,Y)=>r2(X,Y)<.4?2:3:0});maw(g,hx-2,hy+.6,P.o,11,'M');g.poly([[hx-6,hy-3.4],[hx+4,hy-6.4],[hx+7,hy-2],[hx,hy-3]],'C',{f:()=>3});g.line(hx-5,hy-3.4,hx+1,hy-4,'K',1);eye(g,hx-3.4,hy-2.4);g.p(hx-2.4,hy-1.6,'E',2)}
  return out(g)};
 // Hắc Hổ: lông đen, vằn sáng theo hệ, nanh dài
 const tiger=k=>{const P=pose(k),g=mk(W,H),x=58,L=legs(P,x),st=(T,u,o,s,X,Y)=>{const q=floor(s/3.4+sin(o*3)*.9)%2;return q&&abs(o+.1)<.72&&r2(X*.5,1)>.12?'C'+min(4,T+1):T};
  g.tube([[L.h[0]+4,L.h[1]-3],[x+27,L.h[1]-3],[x+32,L.h[1]-15],[x+27+sin(P.w)*3,L.h[1]-25]],u=>3.1-u*.9,'N',{n:50,f:(T,u,o,s)=>u>.9?'C3':floor(s/3.4)%2?'C'+T:T});
  const lf={f:(T,u)=>floor(u*5)%2&&T>1?'C'+max(1,T-1):T};leg(g,[L.s[0]+4,L.s[1]+4],...L.fr,6.4,'N',0,{claw:'P'});hind(g,[L.h[0]-3,L.h[1]+3],x+12,7.4,'N',-1,{claw:'P'});
  g.tube([[L.h[0]+2,L.h[1]],[x+4,L.h[1]+1],[L.s[0]+1,L.s[1]]],u=>10+u*2.6,'N',{n:60,f:st});g.tube([[L.h[0]-3,L.h[1]+8],[x,L.h[1]+10],[L.s[0]+1,L.s[1]+10]],()=>2,'P',{n:30,e:0,f:T=>max(1,T-1)});
  hind(g,[L.h[0]+2,L.h[1]+3],x+21,8.6,'N',0,{...lf,claw:'P'});leg(g,[L.s[0]-1,L.s[1]+5],...L.fl,7,'N',0,{...lf,claw:'P'});
  const hd=P.A?[L.s[0]-15,L.s[1]-3]:P.up?[L.s[0]-9,L.s[1]-13]:P.B?[L.s[0]-13,L.s[1]-11]:[L.s[0]-13,L.s[1]-8],[hx,hy]=hd;g.tube([[L.s[0]-1,L.s[1]-1],[hx+3,hy+2]],u=>9.4-u*1.4,'N',{n:24,f:st});
  for(const[a,d]of[[7,1],[0,0]]){g.ell(hx+a,hy-7,3,3.2,'N',{f:T=>max(1,T-d)});g.ell(hx+a-.4,hy-6.6,1.4,1.6,'C',{e:0,f:()=>2})}g.ell(hx+1,hy,8.6,7.6,'N');for(const[a,b,c,d]of[[1,-7,2,-4],[4,-6,4,-3],[-2,-7,-1.6,-4.6],[6,-2,9,-3],[6,1,9.4,1.4],[5,4,8,5.6]])g.line(hx+a,hy+b,hx+c,hy+d,'C',4);
  g.ell(hx+2,hy+4.4,4.6,3.6,'P',{e:0,f:T=>max(2,T-1)});maw(g,hx-2.4,hy+1.4,max(.12,P.o),7.6,'N');g.ell(hx-6.4,hy+1.6,2.6,2,'P',{e:0,f:T=>max(2,T)});g.p(hx-10,hy-.4,'R',3);g.p(hx-9,hy-.4,'R',2);for(const a of[-8.4,-4.4]){g.p(hx+a,hy+3.6,'B',4);g.p(hx+a,hy+4.6,'B',4);g.p(hx+a,hy+5.6,'B',3)}eye(g,hx-4,hy-2.4);g.p(hx-3,hy-1.4,'E',2);g.line(hx-6,hy-4,hx-1,hy-4.4,'P',3);
  if(P.B)for(let r=0;r<3;r++)for(let a=-.9;a<=.9;a+=.11)g.p(hx-13-r*4-cos(a)*3,hy+3+sin(a)*(6+r*3.4),'E',r?3:4);
  return out(g)};
 // vảy rồng
 const scale=(T,u,o,s)=>{if(o>.38)return'Y'+(floor(s/2.8)%2?max(1,T-1):min(4,T+1));const a=floor(s/3.2),b=floor((o+1)*3.4);return s%3.2<1&&(a+b)%2===0?max(1,T-1):T};
 const spikes=(g,Q,r,a,b,h,m,st=5)=>{for(let i=floor(a*60);i<b*60;i+=st){const p=Q[i],q=Q[min(60,i+3)],l=hypot(q[0]-p[0],q[1]-p[1])||1,nx=(q[1]-p[1])/l,ny=-(q[0]-p[0])/l,s=ny<0?1:-1,R=r(i/60)*.8;g.poly([[p[0]+nx*s*R,p[1]+ny*s*R],[p[0]+nx*s*(R+h)+(p[0]-q[0])/l*1.5,p[1]+ny*s*(R+h)],[q[0]+nx*s*R,q[1]+ny*s*R]],m,{f:u=>u<.5?3:2})}};
 const drakeHead=(g,x,y,o,m,o2={})=>{const horn=(a,b,d)=>g.tube([[x+a,y+b],[x+a+7,y+b-3],[x+a+11,y+b-9]],u=>2-u*1.4,o2.h||'B',{n:24,d,f:(T,u,_,s)=>max(1,(floor(s/2)%2?T-1:T)+d)});horn(4,-4,-1);horn(1,-4,0);for(let i=0;i<3;i++)g.poly([[x+4,y+i*2],[x+12-i,y-1+i*4.4],[x+4,y+3+i*2]],'C',{f:()=>i%2?2:3});g.ell(x+1,y,6.4,5.6,m);maw(g,x-2,y+.6,o,12,m,'Y');g.cap(x-3,y-4,x+3,y-5,1.5,1.3,m,{d:1});g.p(x-3,y-2.4,'K',0);g.p(x-2,y-2.4,'E',4);g.p(x-1,y-2.4,'E',3);g.p(x-10,y-4,m,4)};
 // Cổ Long: rồng già bốn chân, cánh rách, sừng dài, ngực phát lửa
 const hb_drake=k=>{const P=pose(k),g=mk(W,H),x=60,L=legs(P,x),up=P.up?-8:P.A?4:P.b?2:0;L.h[1]+=5;L.s[1]+=5;
  wing(g,[L.s[0]+8,L.s[1]-8],[x+6,22+up],[[x+20,11+up*1.5],[x+30,20+up],[x+32,33+up*.6]],'C',{d:1,b:'D',end:[L.h[0],L.h[1]-6]});
  const tl=[[L.h[0]+2,L.h[1]+4],[x+28,L.h[1]+13],[x+34,GR-9],[x+46,GR-6+sin(P.w)]];g.tube(tl,u=>7-u*5.4,'C',{n:60,f:scale});g.poly([[tl[3][0]-2,tl[3][1]-3],[tl[3][0]+7,tl[3][1]-3],[tl[3][0]-1,tl[3][1]+3]],'B');
  leg(g,[L.s[0]+4,L.s[1]+4],...L.fr,6.6,'C',-1);hind(g,[L.h[0]-3,L.h[1]+2],x+12,7.6,'C',-1);
  const Q=g.tube([[L.h[0]+3,L.h[1]],[x+4,L.h[1]-1],[L.s[0],L.s[1]]],u=>10+u*2.4,'C',{n:60,f:(T,u,o,s)=>scale(T,u,o,s)});spikes(g,Q,u=>10+u*2.4,.05,.95,4.4,'D',6);
  hind(g,[L.h[0]+2,L.h[1]+2],x+21,9,'C',0);leg(g,[L.s[0]-1,L.s[1]+5],...L.fl,7.4,'C',0);
  const hd=P.A?[L.s[0]-19,L.s[1]-9]:P.up?[L.s[0]-7,L.s[1]-25]:P.B?[L.s[0]-15,L.s[1]-21]:[L.s[0]-14,L.s[1]-22],nr=u=>8.6-u*3.6,N=g.tube([[L.s[0]-2,L.s[1]],[L.s[0]-11,L.s[1]-6],[(L.s[0]+hd[0])/2+1,hd[1]+11],[hd[0]+3,hd[1]+2]],nr,'C',{n:60,f:(T,u,o,s)=>o<-.4?(P.o>.3?'E'+(floor(s/2.8)%2?3:4):'Y'+(floor(s/2.8)%2?max(1,T-1):T)):scale(T,u,-1,s)});spikes(g,N,nr,.1,.95,4,'D',6);
  drakeHead(g,hd[0],hd[1],P.o,'C');for(let i=0;i<3;i++)g.line(hd[0]-6+i*3,hd[1]+7+P.o*4,hd[0]-6+i*3+1,hd[1]+11+P.o*4+i%2,'W',3);   // râu của rồng già
  wing(g,[L.s[0]+4,L.s[1]-7],[x-2,20+up],[[x+12,9+up*1.5],[x+24,16+up],[x+27,29+up*.7]],'C',{b:'D',end:[L.h[0]-6,L.h[1]-7]});
  return out(g)};
 // Phi Long Bão: hai chân, hai cánh rộng, sét chạy dọc cánh
 const hb_wyvern=k=>{const P=pose(k),g=mk(W,H),x=58+P.l,y=54+P.b,up=P.up?-10:P.A?6:P.b?3:0;
  wing(g,[x+4,y-9],[x+10,y-30+up*.6],[[x+30,y-41+up],[x+33,y-24+up],[x+27,y-9+up*.5]],'C',{d:1,b:'N',end:[x+8,y+2]});
  g.tube([[x+6,y+6],[x+18,y+15],[x+29,y+18],[x+32+sin(P.w)*2,y+6]],u=>5.6-u*4.4,'C',{n:60,f:scale});g.poly([[x+30+sin(P.w)*2,y+8],[x+33+sin(P.w)*2,y-3],[x+36+sin(P.w)*2,y+7]],'E',{f:u=>u<.5?4:3});
  for(const[s,d]of[[1,-1],[-1,0]]){const o=s*5+(P.A?-4:0),K=[x+o-5,y+13],E2=[x+o+6,y+18],F=[x+o+2,GR-3];g.cap(x+s*2+3,y+5,...K,7,5,'C',{d});g.cap(...K,...E2,4.6,3,'C',{d,e:0});leg(g,E2,[mix(E2[0],F[0],.5),mix(E2[1],F[1],.5)],F,3.4,'C',d)}
  const Q=g.tube([[x+8,y+6],[x+1,y+1],[x-3,y-9]],u=>8.4+sin(PI*u)*1.6,'C',{n:60,f:scale});spikes(g,Q,()=>9,.1,.9,3.6,'N',6);
  const hd=P.A?[x-19,y-8]:P.up?[x-8,y-33]:P.B?[x-13,y-29]:[x-14,y-24],nr=u=>7-u*2.8,N=g.tube([[x-2,y-8],[x-9,y-14],[(x+hd[0])/2-1,hd[1]+9],[hd[0]+3,hd[1]+2]],nr,'C',{n:60,f:(T,u,o,s)=>o<-.4?'Y'+(floor(s/2.8)%2?max(1,T-1):T):scale(T,u,-1,s)});spikes(g,N,nr,.1,.95,3.4,'N',6);drakeHead(g,hd[0],hd[1],P.o,'C',{h:'M'});
  const E_=[x-4,y-31+up*.6],T_=[[x+10,y-43+up],[x+20,y-31+up],[x+20,y-14+up*.6]];wing(g,[x+1,y-8],E_,T_,'C',{b:'N',end:[x+7,y+3]});
  for(const t of T_)for(let i=1;i<7;i++){const u=i/7;g.p(mix(E_[0],t[0],u)+(i%2?1.4:-1),mix(E_[1],t[1],u)+(i%2?1:-1),'E',i%2?4:3)}
  if(P.up||P.B)for(let j=0;j<3;j++){let X=x-22+j*9,Y=6;for(let i=0;i<7;i++){const nx=X+(r2(i+j*9,k)-.5)*6,ny=Y+3;g.line(X,Y,nx,ny,'E',4);X=nx;Y=ny}}
  return out(g)};
 // Cổ Quy: rùa mang cả ngọn núi trên lưng
 const hb_tortoise=k=>{const P=pose(k),g=mk(W,H),x=60,y=58+P.b,l=P.l;
  g.tube([[x+22,y+8],[x+29,y+11],[x+33,y+6+sin(P.w)]],u=>3.4-u*2.6,'J',{n:20});
  for(const[a,d]of[[14,-1],[-8,-1]])g.cap(x+a,y+6,x+a+2,GR-3,6.4,5.6,'J',{d});
  g.ell(x+3,y+6,27,8.4,'J',{f:T=>max(1,T-1)});
  // mai: tấm lục giác, viền sừng
  g.poly([[x-24,y+5],[x-20,y-8],[x-9,y-18],[x+6,y-21],[x+20,y-15],[x+28,y-3],[x+30,y+5]],'C',{f:(u,v,X,Y)=>{const a=floor((X-x+60)/9+(floor((Y-y+60)/8)%2)*.5),ix=((X-x+60)/9+(floor((Y-y+60)/8)%2)*.5)%1,iy=((Y-y+60)/8)%1;return ix<.13||iy<.15?1:ix<.34&&iy<.5?4:u<.5?3:2}});g.poly([[x-26,y+3],[x+32,y+3],[x+30,y+8],[x-24,y+8]],'B',{f:(u,v,X)=>floor(X/5)%2?2:3});
  // núi: đá, rêu, cây tùng nhỏ và đỉnh tuyết
  g.poly([[x-15,y-13],[x-9,y-25],[x-5,y-23],[x+1,y-41],[x+5,y-46],[x+10,y-36],[x+13,y-38],[x+19,y-24],[x+24,y-9],[x+5,y-19]],'T',{f:(u,v,X,Y)=>Y<y-39?(u<.55?4:'M3'):r2(X*.5,Y*.5)<.16?1:(u+sin(Y*.5)*.12)<.46?3:2});for(let i=0;i<26;i++)g.p(x-13+r2(i,1)*34,y-16-r2(i,2)*12,'J',i%3?3:4);
  for(const[a,b]of[[-7,-25],[16,-27],[21,-15]]){g.line(x+a,y+b+3,x+a,y+b,'O',2);for(let j=0;j<3;j++)g.cap(x+a-2.6+j*.8,y+b-j*2,x+a+2.6-j*.8,y+b-j*2,.9,.9,'J',{d:j?1:0})}
  const lift=P.up?-9:P.A?0:0;for(const[a,d]of[[21,0],[-15,0]]){const f=a<0?lift:0,X=x+a+(a<0?l*1.2:0);g.cap(x+a,y+5,X-1,GR-4+f,7.4,6.2,'J',{f:(T,u,X_,Y_)=>r2(X_*.6,Y_*.6)<.2?max(1,T-1):T});for(let i=0;i<3;i++)g.p(X-6+i*3,GR-1+f,'B',4)}
  const hx=x-29+l*1.4,hy=y+(P.A?5:P.up?-7:-1);g.tube([[x-15,y+4],[x-22,y+3],[hx+3,hy+1]],u=>6-u*1,'J',{n:24,f:band(3)});g.ell(hx,hy-1,6,5.4,'J');g.poly([[hx+2,hy-3],[hx-7,hy-1.6],[hx-9.6,hy+2],[hx-7,hy+3],[hx+2,hy+3]],'J',{f:(u,v)=>v<.4?4:3});const j=P.o*4;g.poly([[hx+2,hy+2.6],[hx-6.6,hy+3+j],[hx-5,hy+5+j],[hx+2,hy+5.4]],'J',{f:()=>2});if(j>1)g.line(hx-5,hy+3+j*.5,hx+1,hy+3.4,'R',2);eye(g,hx-3.6,hy-2.6);g.line(hx-5,hy-4.6,hx+1,hy-5,'J',4);for(let i=0;i<3;i++)g.line(hx-5+i*2,hy+5+j,hx-5.6+i*2.4,hy+10+j,'W',i%2?3:4);
  if(P.A||P.B)for(let i=0;i<16;i++)g.p(x-26-r2(i,5)*14+(P.B?i*3.4:0),GR-1-r2(i,6)*9,'T',i%2?3:4);
  return out(g)};
 // chim lớn: Băng Phượng lông băng, đuôi như dải tinh thể; Viêm Phượng cả thân là lửa
 const bird=(k,I)=>{const P=pose(k),g=mk(W,H),x=56+P.l,y=51+P.b*1.6+(P.A?5:0),up=P.up?-3:P.A?6:P.b?4:0,m=I?'I':'C',tm=I?'E':'E';
  // đuôi dài
  for(let i=0;i<5;i++){const a=.3+i*.27,L_=30-abs(i-2)*3,Q=[[x+6,y+8],[x+6+cos(a)*L_*.45,y+8+sin(a)*L_*.5],[x+6+cos(a)*L_*.8+sin(P.w+i)*2,y+7+sin(a)*L_*.8],[x+6+cos(a)*L_,y+6+sin(a)*L_+sin(P.w+i)*2]],q=Q.map(([X,Y])=>[X,min(GR,Y)]);g.tube(q,u=>I?2.1-u*.7:2.6-u*1.4,m,{n:40,f:(T,u,o,s)=>u>.82?tm+'4':u>.66?tm+'3':I&&floor(s/4)%2?max(1,T-1):T});if(I)g.poly([[q[3][0]-2,q[3][1]],[q[3][0]+1,q[3][1]-4],[q[3][0]+4,q[3][1]],[q[3][0]+1,q[3][1]+3]],'V',{f:u=>u<.5?4:3});else g.ell(q[3][0],q[3][1]-1,2.6,2.6,'E',{f:T=>max(2,T)})}
  const lo=up>2;fwing(g,[x+5,y-6],[x+13,y-(lo?17:21)+up],lo?-.7:-1.0,.75,I?22:23,7,m,{d:1,r:1.9,tm,tv:3});
  g.tube([[x+8,y+8],[x,y+2],[x-4,y-8]],u=>6.6+sin(PI*u)*1.6-u*2,m,{n:40,f:(T,u,o,s,X,Y)=>o<-.3?(I?'V'+max(2,T):'E'+max(2,T)):r2(X*.6,Y*.5)<.22?max(1,T-1):T});
  for(const s of[0,5]){const X=x-2+s-(P.A?7:0),Y=y+20-(P.A?2:0);g.line(x+1+s,y+9,X+1,Y-3,'G',3);g.line(x+2+s,y+9,X+2,Y-3,'G',2);for(const a of[-3,-1,2])g.line(X+1,Y-3,X+1+a,Y,'G',4)}
  const hd=P.A?[x-19,y-9]:P.up?[x-7,y-29]:P.B?[x-13,y-24]:[x-12,y-22],[hx,hy]=hd;g.tube([[x-3,y-6],[x-9,y-13],[(x+hx)/2-1,hy+8],[hx+1,hy+1]],u=>4.6-u*1.4,m,{n:40,f:(T,u,o,s)=>floor(s/2.4)%2?max(1,T-1):T});
  for(let i=0;i<4;i++){const a=-1.9+i*.42,l=8-i*.6;if(I)g.poly([[hx-.6,hy-2],[hx+cos(a)*l,hy-2+sin(a)*l],[hx+2,hy-1]],'V',{f:u=>u<.5?4:3});else flame(g,hx-1+i*1.8,hy-2,7-i*.8,1.5,P.w+i,'E')}
  g.ell(hx,hy,3.9,3.7,m);const j=P.o*3;g.poly([[hx-2,hy-1.6],[hx-9,hy+1],[hx-2,hy+1.6]],'G',{f:(u,v)=>v<.5?4:3});g.poly([[hx-2,hy+1.4],[hx-6.6,hy+1.6+j],[hx-1.6,hy+3]],'G',{f:()=>2});g.p(hx-1.6,hy-1,'K',0);g.p(hx-.6,hy-1,I?'K':'E',I?0:4);
  fwing(g,[x-1,y-5],[x-4,y-(lo?16:22)+up],lo?-1.6:-1.6,.55,I?22:23,8,m,{r:2.1,tm,tv:4,tip:.74});
  if(I){for(let i=0;i<9;i++)g.p(x-20+r2(i,k)*46,y-34+r2(i,k+3)*50,'V',4)}else if(P.o>.3||P.up)for(let i=0;i<14;i++)g.p(x-20+r2(i,k)*48,y-34+r2(i,k+3)*50,'E',i%2?3:4);
  if(P.B)for(let i=0;i<22;i++)g.p(x-20-r2(i,3)*16,y-26+r2(i,4)*38,I?'V':'E',i%2?3:4);
  return out(g)};
 const phoenix=k=>bird(k,1),hb_phoenix=k=>bird(k,0);
 return{wolf,tiger,hb_drake,hb_wyvern,hb_tortoise,phoenix,hb_phoenix}})());
