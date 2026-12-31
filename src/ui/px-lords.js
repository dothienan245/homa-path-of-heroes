// Boss dáng người và khổng lồ: mười dáng, cao 67 ô. Không vẽ nét mặt: mũ kín, mũ trùm rỗng hoặc mặt trơn. h2 = điểm trên một trục nghiêng
Object.assign(PXK,(()=>{
 const{flame,foeKit:{mk,pose,fur,limb,robe,r2,eye,out}}=PXK,TAU=Math.PI*2,{sin,cos,PI,abs,min,max,floor,round,hypot}=Math,mix=(a,b,t)=>a+(b-a)*t;
 const W=100,H=92,GR=86;
 const body=(k,x)=>{const P=pose(k);return{P,q:P.w,p:[x+P.l*.3,GR-30+P.b],c:[x+P.l*.9,GR-46+P.b],d:[x+P.l*1.3-2,GR-59+P.b*1.2+(P.H?1:0)]}};
 const axis=(o,a)=>(u,v)=>[o[0]+sin(a)*u+cos(a)*v,o[1]-cos(a)*u+sin(a)*v];
 const boot=(g,x,m,d,r=3)=>{g.cap(x-4.6,GR-1.8,x+1,GR-2,1.8,r*.72,m,{d});g.line(x-6,GR,x+2,GR,'K',1)};
 const leg=(g,h,kn,an,r,m,d,b)=>{limb(g,h,kn,an,r,r*.8,r*.66,m,{d});boot(g,an[0],b||m,d,r)};
 const fold=(ph,m='C')=>(u,v,X,Y)=>{const q=(X-ph*.4+sin(Y*.13+ph)*1.6)%5;return m+(q<1?1:q<2?2:u<.4?4:3)};
 const cape=(g,T,B,ph,m,d=0)=>{const n=6,P=[...T];for(let i=0;i<=n*2;i++){const u=i/(n*2);P.push([mix(B[0][0],B[1][0],u),mix(B[0][1],B[1][1],u)-(i%2?3.4:0)+sin(ph+i*1.3)*1.2])}g.poly(P,m,{f:(u,v,X,Y)=>{const q=floor(X*.55-Y*.12+ph*.5)%3;return max(1,(q===0?1:u<.4?3:2)-d)}})};
 const lamp=(g,x,y,s=1)=>{g.line(x,y-3*s,x,y,'M',2);g.poly([[x-2.4*s,y],[x+2.4*s,y],[x+2*s,y+5*s],[x-2*s,y+5*s]],'O',{f:(u,v)=>u>.2&&u<.8&&v>.15&&v<.85?(v>.4?'E4':'E3'):2})};
 const chain=(g,a,b,sag=0)=>{const n=max(2,round(hypot(b[0]-a[0],b[1]-a[1])/2));for(let i=0;i<=n;i++){const u=i/n;g.p(mix(a[0],b[0],u),mix(a[1],b[1],u)+sin(PI*u)*sag,'M',i%2?3:1)}};
 const plate=(g,c,a,b,m='M',d=0)=>g.ell(...c,a,b,m,{f:(T,u,v)=>v>.55?max(1,T-1+d):max(1,T+d)});

 // Lôi Thần: vòng trống sau lưng, búa lớn, áo quấn một vai
 const thunder_g=k=>{const g=mk(W,H),{P,q,p,c,d}=body(k,54),hot=P.up||P.B;
  {const o=[c[0]+3,c[1]-8],R=20;for(let i=0;i<=70;i++){const a=PI*.86+i/70*PI*1.28;g.ell(o[0]+cos(a)*(R-4),o[1]+sin(a)*(R-4),1.3,1.3,'G',{e:0})}for(let i=0;i<9;i++){const a=PI*.88+i/8*PI*1.24,X=o[0]+cos(a)*R,Y=o[1]+sin(a)*R;g.ell(X,Y,4.4,4.4,'O');g.ell(X-.5,Y-.3,3,3,hot&&(i+k)%2?'E':'P',{e:0,f:T=>max(3,T)})}}
  leg(g,[p[0]+4,p[1]+2],[p[0]+10,p[1]+13],[p[0]+12,GR-3],6,'D',-1);leg(g,[p[0]-3,p[1]+2],[p[0]-10,p[1]+13],[p[0]-11+(P.A?-4:0),GR-3],6.4,'D',0);
  g.poly([[p[0]-9,p[1]-3],[p[0]+9,p[1]-3],[p[0]+17,GR-9],[p[0]+10,GR-6],[p[0]+4,GR-10],[p[0]-2,GR-6],[p[0]-9,GR-11],[p[0]-16,GR-8]],'C',{f:fold(q)});
  g.cap(c[0],c[1],p[0],p[1]-9,12,8.6,'S');for(const[a,b]of[[-5,-2],[4,-2]])g.ell(c[0]+a,c[1]+b,5.4,4.2,'S',{e:0});g.line(c[0]-.5,c[1]-5,c[0]-.5,p[1]-6,'S',1);for(let i=0;i<2;i++)g.line(c[0]-5,c[1]+5+i*4,c[0]+4,c[1]+5+i*4,'S',1);
  g.poly([[c[0]+4,c[1]-10],[c[0]+13,c[1]-7],[c[0]+10,p[1]-3],[c[0]-8,p[1]-2],[c[0]-10,p[1]-7]],'C',{f:fold(q+1)});g.cap(p[0]-9,p[1]-3,p[0]+9,p[1]-3,2.2,2.2,'O');g.ell(p[0]-1,p[1]-3,3,2.8,'G');
  const hm=(a,h,L)=>{const T=axis(h,a);g.cap(...T(-10,0),...T(L,0),1.5,1.5,'O');g.poly([T(L-2,-9),T(L+8,-9),T(L+8,9),T(L-2,9)],'M',{f:(u,v,X,Y)=>{const w=(X-h[0])*cos(a)+(Y-h[1])*sin(a);return abs(w)>7.4?4:abs(w)>5.4?1:u+v<.9?3:2}});g.cap(...T(L-3,-4),...T(L-3,4),1.4,1.4,'G')};
  const S1=[c[0]-11,c[1]-6],S2=[c[0]+11,c[1]-5];let h1,h2,a;if(P.up){h1=[c[0]-1,c[1]-18];h2=[c[0]+7,c[1]-15];a=.9}else if(P.A){h1=[c[0]-19,c[1]+10];h2=[c[0]-9,c[1]+8];a=-2.2}else if(P.B){h1=[c[0]-10,c[1]-17];h2=[c[0]+15,c[1]+7];a=-.35}else{h1=[c[0]-12,c[1]+11];h2=[c[0]+4,c[1]+14];a=-1.25}
  if(!P.up)limb(g,S2,[mix(S2[0],h2[0],.5)+4,mix(S2[1],h2[1],.5)+3],h2,5,4.4,3.6,'S',{d:-1});else hm(a,h1,20);if(!P.up)hm(a,h1,P.B?14:18);
  if(P.up)limb(g,S2,[S2[0]+4,S2[1]-7],h2,5,4.4,3.6,'S',{d:-1});limb(g,S1,[mix(S1[0],h1[0],.5)-4,mix(S1[1],h1[1],.5)+(P.up?1:3)],h1,5.4,4.6,3.8,'S');for(const h of[h1,h2]){g.ell(...h,3.6,3.4,'O')}plate(g,[S1[0]-4,S1[1]+.6],5,5,'M');g.p(S1[0]-5,S1[1]+2,'G',4);
  // mũ trụ kín
  g.cap(d[0]+2,d[1]+6,d[0]+1,d[1]+4,4,4,'S',{d:-1});g.ell(...d,6,7,'M');g.poly([[d[0]-7,d[1]-1],[d[0]-1,d[1]-2],[d[0]-1,d[1]+8],[d[0]-5,d[1]+7]],'M',{f:u=>u<.4?4:2});g.line(d[0]-6,d[1],d[0]-1,d[1]-.4,'K',0);g.p(d[0]-5,d[1],'E',4);g.p(d[0]-3,d[1],'E',4);g.cap(d[0]-2,d[1]-6,d[0]+3,d[1]+2,1,1,'G');
  if(hot)for(let j=0;j<4;j++){let X=h1[0]-12+j*9,Y=h1[1]-20+j%2*4;for(let i=0;i<7;i++){const nx=X+(r2(i+j*7,k)-.5)*8,ny=Y+3.6;g.line(X,Y,nx,ny,'E',i%2?3:4);X=nx;Y=ny}}
  return out(g)};

 // Thiên Nhân: áo lễ tay rộng, mũ cao, mặt trơn, sau vai là vòng thiên cầu
 const celestial=k=>{const g=mk(W,H),{P,q,p,c,d}=body(k,52);const o=[c[0]+15,c[1]-13];
  for(const[r,t]of[[9,3],[6,4],[3,3]])for(let i=0;i<40;i++){const a=i/40*TAU+q*.4;g.p(o[0]+cos(a)*r,o[1]+sin(a)*r*(r===6?.45:1),'G',t)}g.ell(...o,1.6,1.6,'E',{e:0,f:()=>4});g.line(o[0]-6,o[1]+7,c[0]+5,c[1]-3,'G',2);
  robe(g,[c[0]+1,c[1]-6],8,[p[0]+2,GR],19,q,'C',{n:8,cut:2,f:fold(q)});g.poly([[c[0]-4,c[1]-6],[c[0]+4,c[1]-6],[p[0]+6,GR-1],[p[0]-8,GR-1]],'P',{e:0,f:(u,v,X)=>floor(X)%3===0?2:u<.4?4:3});for(const s of[-1,1])g.line(c[0]+s*4,c[1]-6,p[0]-1+s*7,GR-1,'W',2);g.cap(p[0]-6,p[1]-8,p[0]+7,p[1]-8,2,2,'O');
  const sl=(s,a)=>{const S=[c[0]+s*8,c[1]-4],E_=[c[0]+s*(17+a*2),c[1]+4-a*9],F=[c[0]+s*(23+a*2),c[1]+6-a*18];g.poly([[S[0],S[1]-3],[E_[0],E_[1]-4],[F[0],F[1]-3],[F[0]+s*1,F[1]+5],[E_[0]+s*3,E_[1]+19],[E_[0]-s*4,E_[1]+17],[S[0]-s*1,S[1]+9]],'C',{f:(u,v,X,Y)=>v>.9?'W3':fold(q+s)(u,v,X,Y)});g.cap(F[0],F[1]+.6,F[0]+s*4,F[1]-1,1.8,1.3,'S')};sl(1,P.up?1:P.B?.9:0);sl(-1,P.up||P.B?1:P.A?.35:0);
  g.cap(d[0]+1,d[1]+6,d[0]+1,d[1]+3,2.6,2.6,'S',{d:-1});g.ell(d[0]+.6,d[1]+.6,4.6,5.8,'S',{f:T=>max(3,T)});g.poly([[d[0]-4,d[1]-3],[d[0]+5.6,d[1]-3],[d[0]+7,d[1]-15],[d[0]-5,d[1]-15]],'D',{f:(u,v)=>v>.84?'G3':u<.35?4:u<.7?3:2});g.cap(c[0]-5,c[1]-7,c[0]+5,c[1]-7,1.8,1.8,'W');
  if(P.up||P.A||P.B)for(let i=0;i<(P.B?26:12);i++){const a=i*2.4,r=P.B?20+r2(i,2)*18:10+r2(i,3)*8,X=P.B?c[0]:c[0]-22,Y=P.B?c[1]-4:c[1]-12;g.p(X+cos(a)*r,Y+sin(a)*r*.8,'E',4);if(i%3===0){g.p(X+cos(a)*r+1,Y+sin(a)*r*.8,'E',3);g.p(X+cos(a)*r,Y+sin(a)*r*.8+1,'E',3)}}
  return out(g)};

 // Ngọc Vệ: pho tượng ngọc bọc giáp, khiên cao bằng người
 const hb_guardian=k=>{const g=mk(W,H),{P,q,p,c,d}=body(k,56);
  const seg=(a,b,r0,r1,dd=0)=>g.cap(...a,...b,r0,r1,'J',{d:dd}),leg_=(s,dd)=>{const kx=p[0]+s*8,ax=p[0]+s*10-(P.A&&s<0?4:0);g.cap(p[0]+s*4,p[1]+2,kx,p[1]+13,6,5,'T',{d:dd-1});seg([kx,p[1]+16],[ax,GR-5],6,5.6,dd);g.ell(kx-1,p[1]+12,4.6,4.4,'J');g.ell(kx-1.6,p[1]+11.6,2,2,'E',{e:0,f:()=>P.up?4:3});g.cap(ax-5,GR-2,ax+3,GR-2,2.4,3,'J',{d:dd})};
  leg_(1,-1);leg_(-1,0);
  const arm=(s,h,dd)=>{const S=[c[0]+s*13,c[1]-5],E_=[mix(S[0],h[0],.5)+s*4,mix(S[1],h[1],.5)+4];g.cap(...S,...E_,4.6,4,'T',{d:dd-1});seg(E_,h,5.2,5.8,dd);g.ell(...h,5.4,5,'T',{d:dd});g.ell(S[0]+s*1,S[1]-1,8.4,7.6,'J',{f:(T,u,v)=>v>.5?'G'+max(1,T):max(1,T+dd)});g.ell(S[0]+s-1,S[1]-3,2.6,2.2,'E',{e:0,f:()=>P.up?4:3})};
  const R=P.up?[c[0]+20,c[1]-19]:P.A?[c[0]-14,c[1]+18]:[c[0]+13,c[1]+14];if(!P.A)arm(1,R,-1);
  g.poly([[c[0]-12,c[1]-10],[c[0]+12,c[1]-10],[c[0]+13,c[1]+2],[p[0]+8,p[1]],[p[0]-8,p[1]],[c[0]-13,c[1]+2]],'J',{f:(u,v)=>v<.16?4:u<.4?3:u<.75?2:1});g.poly([[c[0]-6,c[1]+3],[c[0]+6,c[1]+3],[c[0]+4,p[1]-3],[c[0]-4,p[1]-3]],'O',{f:(u,v,X,Y)=>(floor(X)+floor(Y))%3?2:3});for(const[a,b]of[[-2,6],[2,9]])g.ell(c[0]+a,c[1]+b,2,2,'G',{e:0});
  g.poly([[c[0],c[1]-9],[c[0]+5,c[1]-4],[c[0],c[1]+2],[c[0]-5,c[1]-4]],'E',{f:(u,v)=>v<.45?4:3});g.cap(p[0]-8,p[1],p[0]+8,p[1],2.6,2.6,'G');g.poly([[p[0]-6,p[1]+1],[p[0]+6,p[1]+1],[p[0]+4,p[1]+13],[p[0]-4,p[1]+13]],'C',{f:fold(q)});
  d[1]-=2.6;g.cap(d[0]+1,d[1]+9,d[0]+1,d[1]+6,4,4,'T',{d:-1});g.ell(d[0],d[1]+2,6.4,7,'J');g.poly([[d[0]-7.4,d[1]+1],[d[0]-1,d[1]],[d[0]-1,d[1]+9],[d[0]-5,d[1]+9]],'J',{f:u=>u<.5?4:3});g.line(d[0]-7,d[1]+2,d[0]-2,d[1]+1.6,'K',0);g.p(d[0]-6,d[1]+2,'E',4);g.p(d[0]-4,d[1]+2,'E',4);g.cap(d[0]-1,d[1]-6,d[0]+4,d[1]-1,1.6,1.2,'G');
  const sh=P.up?[c[0]-19,c[1]-2]:P.B?[c[0]-19,c[1]-6]:P.A?[c[0]-14,c[1]+4]:[c[0]-20,c[1]+6];{const[x,y]=sh,w=9,o=[[x-w,y-16],[x-w+3,y-21],[x,y-18],[x+w-3,y-21],[x+w,y-16],[x+w,y+12],[x,y+22],[x-w,y+12]];g.cap(c[0]-12,c[1]-3,x+3,y,4,3.6,'T');g.poly(o,'G',{f:u=>u<.4?4:u<.7?3:2});g.poly(o.map(([a,b])=>[x+(a-x)*.76,y+(b-y)*.84]),'J',{e:1,f:(u,v)=>u<.48?(v<.4?4:3):2});g.line(x-3,y-10,x+1,y-3,'J',1);g.line(x+1,y-3,x-2,y+6,'J',1);g.ell(x,y-2,2.8,3,'E',{f:T=>P.B||P.up?4:max(2,T)})}g.ell(c[0]-13,c[1]-6,7.4,6.6,'J',{f:(T,u,v)=>v>.5?'G'+max(1,T):T});
  if(P.A){arm(1,R,0);for(let i=0;i<14;i++)g.p(R[0]-12+r2(i,1)*24,GR-1-r2(i,2)*8,'T',i%2?3:4)}if(P.B)for(let a=2.1;a<4.2;a+=.07)g.p(sh[0]+cos(a)*17,sh[1]+sin(a)*25,'E',4);
  return out(g)};

 // Phong Vương: vua gió, áo khoác dài, vương miện, sau lưng là hai cánh buồm rách
 const hb_wind=k=>{const g=mk(W,H),{P,q,p,c,d}=body(k,48);
  for(const[a,L,dd]of[[.62,34,-1],[.3,34,0]]){const o=[c[0]+3,c[1]+4],T=axis(o,a+sin(q)*.04+(P.A?.2:0));g.cap(...T(0,0),...T(L,0),1.1,.8,'O',{d:dd});const m=[];for(let i=0;i<=6;i++){const u=i/6;m.push([T(L*(1-u*.86),0)[0]+13+sin(q+i)*2+u*5,T(L*(1-u*.86),0)[1]+4+u*13+(i%2?2.4:0)])}g.poly([T(L,0),...m,T(6,0)],dd?'P':'C',{f:(u,v,X,Y)=>max(1,(floor(Y)%6===0?1:u<.35?4:3)+dd)})}
  leg(g,[p[0]+3,p[1]],[p[0]+5,p[1]+14],[p[0]+6,GR-3],4.6,'D',-1);leg(g,[p[0]-3,p[1]],[p[0]-5,p[1]+14],[p[0]-6-(P.A?4:0),GR-3],4.8,'D',0);
  cape(g,[[c[0]-4,c[1]-8],[c[0]+9,c[1]-8]],[[p[0]+19+sin(q)*2,GR-9],[p[0]+2,GR-6]],q,'C',1);
  g.cap(c[0],c[1]-1,p[0],p[1]-2,8,6.4,'D');g.poly([[c[0]-3.4,c[1]-8],[c[0]+3,c[1]-8],[c[0]+2,p[1]-4],[c[0]-4,p[1]-4]],'P',{e:0,f:u=>u<.5?4:3});g.cap(p[0]-6,p[1]-3,p[0]+6,p[1]-3,1.8,1.8,'O');g.ell(p[0]-1,p[1]-3,2.2,2,'G');
  for(const s of[1,-1]){g.poly([[c[0]+s*3,c[1]-9],[c[0]+s*10,c[1]-7],[c[0]+s*10,p[1]-2],[p[0]+s*(13+(s<0?sin(q)*2+3:0)),GR-11+(s<0?-3:0)],[p[0]+s*5,GR-7],[p[0]+s*4,p[1]]],'C',{f:fold(q+s)})}
  const S1=[c[0]-9,c[1]-5],S2=[c[0]+9,c[1]-5],h1=P.up?[c[0]-6,c[1]-23]:P.A?[c[0]-24,c[1]-3]:P.B?[c[0]-19,c[1]-15]:[c[0]-12,c[1]+13],h2=P.up||P.B?[c[0]+16,c[1]-14]:[c[0]+10,c[1]+13];limb(g,S2,[mix(S2[0],h2[0],.5)+4,mix(S2[1],h2[1],.5)+1],h2,4.2,3.8,3.2,'C',{d:-1});limb(g,S1,[mix(S1[0],h1[0],.5)-(P.A?0:4),mix(S1[1],h1[1],.5)+2],h1,4.4,3.8,3.2,'C');g.ell(...h1,2.4,2.4,'S');g.ell(...h2,2.2,2.2,'S');plate(g,S2,5.4,4.6,'G',-1);plate(g,S1,5,4.4,'G');
  g.poly([[c[0]-6,c[1]-7],[c[0]-5,c[1]-14],[c[0]+7,c[1]-14],[c[0]+7,c[1]-7]],'C',{f:u=>u<.3?4:2});g.ell(d[0]+1.4,d[1]+1,4.6,5.6,'S',{f:T=>max(3,T)});g.cap(d[0]-2.6,d[1]-2.6,d[0]+5.4,d[1]-2.6,1.4,1.4,'G');for(let i=0;i<4;i++)g.poly([[d[0]-3.6+i*2.5,d[1]-3],[d[0]-2.4+i*2.5,d[1]-8-(i===1||i===2?1.4:0)],[d[0]-1.2+i*2.5,d[1]-3]],'G',{f:u=>u<.5?4:3});
  if(P.A||P.B||P.up)for(let j=0;j<(P.B?5:3);j++)for(let i=0;i<=26;i++){const u=i/26,a=u*PI*1.5+j*1.3+k,r=(P.B?8+j*5:5+j*3)*(1-u*.35);g.p(h1[0]+cos(a)*r-(P.B?6:4),h1[1]+sin(a)*r*.55+(P.B?14-j*6:0),'V',i%3?4:3)}
  return out(g)};

 // Ảnh Chúa: hiệp sĩ áo giáp sẫm, vai choàng lông thú, đại đao đứng cao tới ngực
 const hb_shadow=k=>{const g=mk(W,H),{P,q,p,c,d}=body(k,54);
  cape(g,[[c[0]-8,c[1]-9],[c[0]+12,c[1]-9]],[[p[0]+22+sin(q)*2,GR-3],[p[0]-13,GR-3]],q,'C',0);
  const sword=(h,a)=>{const T=axis(h,a);g.poly([T(6,-3.8),T(6,3.8),T(38,3.4),T(43,-1.4),T(38,-3.8)],'M',{f:(u,v,X,Y)=>{const w=(X-h[0])*cos(a)+(Y-h[1])*sin(a);return w<-2.4?4:w<0?3:r2(X,Y)<.1?1:2}});g.cap(...T(5.4,-6),...T(5.4,6),1.4,1.4,'G');g.cap(...T(-7,0),...T(5,0),1.3,1.3,'O');g.ell(...T(-8,0),2.2,2.2,'G')};
  for(const[s,dd]of[[1,-1],[-1,0]]){const kx=p[0]+s*6,ax=p[0]+s*8-(P.A&&s<0?5:0);limb(g,[p[0]+s*3.6,p[1]+1],[kx,p[1]+13],[ax,GR-4],5.4,4.4,4,'K',{d:1+dd});g.ell(kx-1,p[1]+13,3.8,3.6,'M',{f:T=>max(1,T-1+dd)});g.cap(kx-1,p[1]+17,ax-1,GR-5,3.4,3,'M',{f:(T,u)=>floor(u*5)%2?max(1,T-2):max(1,T-1+dd)});g.cap(ax-5,GR-2,ax+2,GR-2,1.8,2.4,'M',{f:T=>max(1,T-1+dd)})}
  g.poly([[p[0]-8,p[1]-2],[p[0]+8,p[1]-2],[p[0]+10,p[1]+12],[p[0]+3,p[1]+9],[p[0],p[1]+15],[p[0]-4,p[1]+9],[p[0]-10,p[1]+12]],'K',{f:(u,v)=>v>.8?'G2':u<.4?4:3});
  g.cap(c[0],c[1]-1,p[0],p[1]-3,11,7.6,'M',{f:(T,u,X,Y)=>max(1,T-1-(floor(Y)%5===0?1:0))});g.ell(c[0]-2,c[1]-1,3.4,3.4,'G');g.ell(c[0]-2.4,c[1]-1.4,1.6,1.6,'E',{e:0,f:()=>4});g.cap(p[0]-8,p[1]-2,p[0]+8,p[1]-2,2,2,'O');g.ell(p[0]-1,p[1]-2,2.8,2.6,'G');
  const S1=[c[0]-11,c[1]-6],S2=[c[0]+11,c[1]-5],h1=P.up?[c[0]+5,c[1]-19]:P.A?[c[0]-17,c[1]+10]:P.B?[c[0]-20,c[1]-3]:[c[0]-18,c[1]+4],h2=P.up?[c[0]+12,c[1]-15]:P.B?[c[0]+18,c[1]-14]:P.A?[c[0]-8,c[1]+8]:[c[0]+14,c[1]+14],a=P.up?1.0:P.A?-2.0:P.B?-1.1:PI;
  const A=(S,h,dd)=>{limb(g,S,[mix(S[0],h[0],.5)+(S[0]>c[0]?4:-4),mix(S[1],h[1],.5)+3],h,4.6,4,3.6,'M',{f:T=>max(1,T-1+dd)});g.ell(...h,3,3,'M',{f:T=>max(1,T+dd-1)})};
  if(P.up){sword(h1,a);A(S2,h2,-1);A(S1,h1,0)}else{A(S2,h2,-1);sword(h1,a);A(S1,h1,0)}
  for(let i=0;i<15;i++){const u=i/14,X=mix(c[0]-16,c[0]+17,u),Y=c[1]-7-sin(u*PI)*5;g.poly([[X-3,Y-2],[X+3,Y-2],[X+sin(i*2.3)*1.6,Y+7+(i%3)*1.6]],'C',{f:(p_,v)=>v<.3?4:i%2?3:2})}
  g.ell(d[0],d[1]+1,5.6,6.6,'M',{f:T=>max(1,T-1)});g.poly([[d[0]-7,d[1]-1],[d[0]-1,d[1]-1.6],[d[0]-1,d[1]+8],[d[0]-4,d[1]+8]],'M',{f:u=>u<.4?4:2});g.line(d[0]-6.4,d[1]+.6,d[0]-1.4,d[1]+.2,'K',0);g.p(d[0]-5,d[1]+.6,'E',4);g.p(d[0]-3,d[1]+.4,'E',4);for(let i=0;i<3;i++)g.p(d[0]-4,d[1]+3+i*1.6,'K',0);g.tube([[d[0]+1,d[1]-5],[d[0]+3,d[1]-11],[d[0]+10,d[1]-11+sin(q)],[d[0]+14,d[1]-4+sin(q)*2]],u=>2.4-u*1.6,'C',{n:30,f:(T,u,o,s)=>floor(s/2)%2?T:max(1,T-1)});
  if(P.A)for(let i=0;i<=30;i++){const t=3.0+i/30*1.8,r=36;for(let j=0;j<3.4*sin(PI*i/30);j++)g.p(c[0]+4+cos(t)*(r+j),c[1]+8+sin(t)*(r+j)*.95,'E',j?3:4)}if(P.B)for(let i=0;i<30;i++)g.p(p[0]-30+r2(i,1)*62,GR-r2(i,2)*26,i%2?'E':'N',3);
  return out(g)};

 // mũ trùm rỗng
 const hood=(g,x,y,s,m='C')=>{g.poly([[x-7*s,y+6*s],[x-8*s,y-3*s],[x-3*s,y-10*s],[x+4*s,y-11*s],[x+9*s,y-4*s],[x+9*s,y+7*s],[x,y+9*s]],m,{f:(u,v)=>u<.3?4:u<.62?3:2});g.ell(x-2.4*s,y,4.6*s,6*s,'K',{e:0,f:()=>0});for(const a of[-5,-.6]){g.p(x+a*s,y-1*s,'E',4);g.p(x+a*s+1,y-1*s,'E',3);g.p(x+a*s,y,'E',2)}};
 const claw=(g,h,a,m='B',L=6)=>{g.ell(...h,2.2,2,m);for(let i=-1.5;i<=1.5;i++){const b=a+i*.3;g.cap(h[0]+cos(b)*1.6,h[1]+sin(b)*1.6,h[0]+cos(b)*L,h[1]+sin(b)*L,.8,.5,m,{e:0})}};
 // Oán Linh: áo rách bay, lồng ngực rỗng, đeo một ngọn đèn hồn bằng xích
 const wraith=k=>{const g=mk(W,H),{P,q,p,c,d}=body(k,48);
  for(let i=0;i<5;i++)g.tube([[p[0]+4,p[1]+6+i*3],[p[0]+16,p[1]+13+i*4+sin(q+i)*2],[p[0]+27+i*1.6,p[1]+14+i*4.4+sin(q+i*1.7)*3]],u=>5-u*4.4,'C',{n:26,d:0,f:(T,u,o,s)=>max(1,T-(i%2))});
  robe(g,[c[0]+1,c[1]-6],9,[p[0]+3,GR-2],14,q,'C',{n:7,cut:6,f:fold(q)});robe(g,[c[0]-1,p[1]-4],3.4,[p[0]-1,GR-5],7,q+1,'D',{n:4,cut:4,f:(u,v,X)=>floor(X)%3===0?1:u<.4?3:2});
  g.ell(c[0]-3,c[1]+2,5,7,'K',{e:1,f:()=>0});for(let i=0;i<4;i++){g.line(c[0]-7,c[1]-2+i*3,c[0]+1,c[1]-3+i*3,'B',i%2?2:3)}g.ell(c[0]-3,c[1]+3,1.8,2,'E',{e:0,f:()=>P.o>.3?4:3});g.cap(p[0]-8,p[1]-3,p[0]+9,p[1]-3,1.8,1.8,'O');chain(g,[p[0]+3,p[1]-2],[p[0]+8+sin(q)*2,p[1]+10],1);lamp(g,p[0]+8+sin(q)*2,p[1]+14,1.1);
  const ar=(s,h,dd,a)=>{const S=[c[0]+s*8,c[1]-4],E_=[mix(S[0],h[0],.55),mix(S[1],h[1],.55)+3];g.cap(...S,...E_,4.6,5.2,'C',{d:dd});g.poly([[E_[0]-3,E_[1]-4],[mix(E_[0],h[0],.6),mix(E_[1],h[1],.6)-3],[mix(E_[0],h[0],.6)+1,mix(E_[1],h[1],.6)+4],[E_[0]+2,E_[1]+13],[E_[0]+5,E_[1]+4]],'C',{f:(u,v)=>max(1,(v>.7?1:u<.4?3:2)+dd)});g.cap(mix(E_[0],h[0],.5),mix(E_[1],h[1],.5),...h,1.8,1.4,'B',{d:dd});claw(g,h,a,'B',7)};
  if(P.up){ar(1,[c[0]+15,c[1]-19],-1,-1.4);ar(-1,[c[0]-17,c[1]-17],0,-1.8)}else if(P.A){ar(1,[c[0]-15,c[1]+7],-1,3);ar(-1,[c[0]-29,c[1]-1],0,3.1)}else{ar(1,[c[0]-5,c[1]+15],-1,2.2);ar(-1,[c[0]-21,c[1]+7],0,2.7)}
  hood(g,d[0]+1,d[1]+2,1);if(P.B)for(let i=0;i<30;i++){const a=i/30*TAU;g.p(c[0]-4+cos(a)*(29+i%3*2),c[1]+8+sin(a)*24,'E',i%2?3:4)}
  return out(g)};
 // Phong Sứ: lữ khách đội mũ trùm, gậy chong chóng gió, khăn bay ngang
 const wind=k=>{const g=mk(W,H),{P,q,p,c,d}=body(k,52);
  for(const[a,L,s]of[[0,36,0],[4,29,1.3]]){const Q=[];for(let i=0;i<=5;i++){const u=i/5;Q.push([c[0]+4+u*L,c[1]-10+a-u*6+sin(u*5+q*1.4+s)*4*u])}g.tube(Q,u=>3.2-u*1.8,'P',{n:40,f:(T,u)=>u>.86?'C3':T})}
  cape(g,[[c[0]-2,c[1]-8],[c[0]+10,c[1]-7]],[[p[0]+31+sin(q)*3,GR-22],[p[0]+8,GR-8]],q,'C',0);
  leg(g,[p[0]+3,p[1]+1],[p[0]+9,p[1]+13],[p[0]+13,GR-3],5,'M',-1);leg(g,[p[0]-3,p[1]+1],[p[0]-9,p[1]+13],[p[0]-9-(P.A?5:0),GR-3],5.2,'M',0);g.ell(p[0]-9,p[1]+13,3.8,3.6,'M');
  g.cap(c[0],c[1],p[0],p[1]-2,8.4,7,'D');g.poly([[c[0]-8,c[1]-8],[c[0]+7,c[1]-8],[c[0]+5,p[1]-3],[p[0]+9,p[1]+14],[p[0]-2,p[1]+9],[p[0]-9,p[1]+13],[c[0]-7,p[1]-3]],'C',{f:fold(q+.6)});g.cap(p[0]-7,p[1]-2,p[0]+7,p[1]-2,2,2,'O');g.ell(p[0]-2,p[1]-2,2.4,2.2,'G');g.ell(c[0]+3,c[1]-1,4,4,'G');g.ell(c[0]+3,c[1]-1,1.8,1.8,'E',{e:0,f:()=>4});
  const h1=P.up?[c[0]-7,c[1]-13]:P.A?[c[0]-21,c[1]+2]:P.B?[c[0]-13,c[1]-13]:[c[0]-17,c[1]+4],a=P.A?-.95:P.up?.3:P.B?-.12:.02,T=axis(h1,a),h2=P.up||P.B?[c[0]+15,c[1]-13]:[c[0]+11,c[1]+13];
  limb(g,[c[0]+9,c[1]-5],[mix(c[0]+9,h2[0],.5)+4,mix(c[1]-5,h2[1],.5)+2],h2,4.4,3.8,3.2,'M',{d:-1});g.ell(...h2,2.4,2.4,'D');
  g.cap(...T(-34,0),...T(24,0),1.1,1.1,'O');g.poly([T(24,-1.6),T(33,0),T(24,1.6)],'G',{f:()=>4});{const w=cos(q*2+k)*11;g.cap(...T(26,-w),...T(26,w),.9,.9,'G');g.poly([T(28.6,-w),T(26,-w-(w<0?-4:4)),T(23.4,-w)],'G');g.poly([T(28.6,w),T(26,w+(w<0?-4:4)),T(23.4,w)],'C')}for(let i=0;i<30;i++){const b=i/30*TAU;const[X,Y]=T(16+sin(b)*2.6,cos(b)*7);g.p(X,Y,'G',sin(b)>0?2:4)}
  limb(g,[c[0]-8,c[1]-5],[mix(c[0]-8,h1[0],.5)-1,mix(c[1]-5,h1[1],.5)+4],h1,4.6,4,3.4,'M');g.ell(...h1,2.8,2.8,'D');plate(g,[c[0]+9,c[1]-7],5.6,4.8,'M',-1);plate(g,[c[0]-9,c[1]-7],5.4,4.8,'M');
  g.poly([[d[0]-6,d[1]+7],[d[0]-7,d[1]-2],[d[0]-2,d[1]-8],[d[0]+5,d[1]-8],[d[0]+8,d[1]],[d[0]+8,d[1]+8],[d[0],d[1]+10]],'P',{f:(u,v)=>u<.35?4:u<.7?3:2});g.ell(d[0]-2,d[1]+.4,4,5.2,'S',{e:1,f:T=>max(3,T)});g.cap(d[0]-6,d[1]+7,d[0]+7,d[1]+7,2.4,2.8,'P',{d:-1});
  if(P.A||P.B||P.up){const o=T(26,0);for(let j=0;j<(P.B?7:4);j++)for(let i=0;i<=24;i++){const u=i/24,b=u*PI*1.7+j+k,r=(P.B?4+j*2.4:4+j*2.6);g.p((P.B?c[0]-22:o[0])+cos(b)*r,(P.B?GR-4-j*8:o[1])+sin(b)*r*(P.B?.34:.8),'V',i%3?4:3)}}
  return out(g)};
 // Hư Không Chúa: bộ giáp rỗng không có đầu, khí tím bốc lên từ cổ áo giáp
 const void_g=k=>{const g=mk(W,H),{P,q,p,c}=body(k,50);
  cape(g,[[c[0]-6,c[1]-9],[c[0]+13,c[1]-9]],[[p[0]+30+sin(q)*3,GR-6],[p[0]+2,GR-3]],q,'C',0);const dk=(T,u,X,Y)=>max(1,T-(floor(Y)%6===0?1:0));
  for(const[s,dd]of[[1,-1],[-1,0]]){const kx=p[0]+s*7-1,ax=p[0]+s*10-(P.A&&s<0?5:0);limb(g,[p[0]+s*4,p[1]+1],[kx,p[1]+13],[ax,GR-4],5.8,4.6,4.4,'M',{d:dd,f:dk});g.ell(kx-1,p[1]+13,4.4,4,'M',{d:dd});g.ell(kx-1.6,p[1]+12.6,1.6,1.6,'G',{e:0});g.poly([[ax+3,GR-6],[ax+3,GR],[ax-9,GR],[ax-4,GR-5]],'M',{f:u=>max(1,(u<.5?3:2)+dd)})}
  g.poly([[p[0]-8,p[1]-1],[p[0]+9,p[1]-1],[p[0]+13,p[1]+16],[p[0]+5,p[1]+13],[p[0]+1,p[1]+19],[p[0]-4,p[1]+13],[p[0]-11,p[1]+15]],'C',{f:fold(q)});for(const s of[-1,1])g.poly([[p[0]+s*4,p[1]-2],[p[0]+s*11,p[1]-1],[p[0]+s*12,p[1]+8],[p[0]+s*5,p[1]+9]],'M',{f:(u,v)=>v>.8?'G2':floor(v*3)%2?2:3});
  g.poly([[c[0]-12,c[1]-9],[c[0]+12,c[1]-9],[c[0]+12,c[1]+3],[p[0]+8,p[1]-2],[p[0]-8,p[1]-2],[c[0]-13,c[1]+3]],'M',{f:(u,v)=>v<.14?4:u<.36?3:u<.72?2:1});g.line(c[0]-3,c[1]-8,c[0]-2,p[1]-3,'M',4);g.line(c[0]-9,c[1]+5,c[0]+9,c[1]+4,'M',1);g.ell(c[0]-2.4,c[1]-1,3,3.2,'K',{f:()=>0});g.ell(c[0]-2.4,c[1]-1,1.7,1.9,'E',{e:0,f:()=>4});g.cap(p[0]-8,p[1]-2,p[0]+8,p[1]-2,2,2,'O');g.ell(p[0]-1,p[1]-2,2.6,2.4,'G');
  // cổ giáp rỗng, khí bốc lên
  g.poly([[c[0]-7,c[1]-8],[c[0]-8,c[1]-15],[c[0]+7,c[1]-16],[c[0]+8,c[1]-8]],'M',{f:(u,v)=>v<.2?'G3':u<.35?4:2});g.ell(c[0]-.6,c[1]-15,6.6,2.4,'K',{f:()=>0});
  const A=(s,h,dd)=>{const S=[c[0]+s*13,c[1]-5],E_=[mix(S[0],h[0],.5)+s*3,mix(S[1],h[1],.5)+3];limb(g,S,E_,h,4.4,4.4,3.8,'M',{d:dd,f:dk});g.ell(...h,3,3,'M',{d:dd});for(let i=-1;i<=1;i++)g.cap(h[0],h[1],h[0]+(s<0?-5:-1),h[1]+i*2.4+(s<0?0:4),1,.7,'M',{d:dd,e:0});for(let i=0;i<3;i++)g.ell(S[0]+s*(1-i*.6),S[1]-2+i*3.4,7.4-i*1.2,4.4,'M',{f:(T,u,v)=>v>.5?'G2':max(1,T+dd)})};
  if(P.up){A(1,[c[0]+20,c[1]-17],-1);A(-1,[c[0]-17,c[1]-19],0)}else if(P.A){A(1,[c[0]+15,c[1]+11],-1);A(-1,[c[0]-27,c[1]-3],0)}else if(P.B){A(1,[c[0]+20,c[1]+4],-1);A(-1,[c[0]-22,c[1]-10],0)}else{A(1,[c[0]+14,c[1]+16],-1);A(-1,[c[0]-19,c[1]+11],0)}
  g.out('EF');for(let i=0;i<4;i++)flame(g,c[0]-5+i*3,c[1]-15,(P.o>.3?17:11)-(i%2)*4,2.2,q+i,'E');if(P.A||P.B){const h=P.A?[c[0]-34,c[1]-3]:[c[0]-29,c[1]-10];for(let r=P.B?11:8;r>0;r--)for(let a=0;a<TAU;a+=.16)g.p(h[0]+cos(a)*r,h[1]+sin(a)*r,r<5?'K':'E',r<5?0:r===5?4:r%2?3:1)}
  return g};
 // Thái Cổ Giả: khổng lồ bằng đá và rễ cây, râu dài, trên lưng còn một mái nhà và rêu vàng
 const ancient=k=>{const g=mk(W+8,H),P=pose(k),q=P.w,x=58+P.l,y=48+P.b,rk=(d,sd)=>(T,u,v,X,Y)=>{const r=r2(X*.42+sd,Y*.42);return max(1,min(4,T+d-(r<.16?1:0)-(r2(X,Y)<.07?1:0)))},rock=(cx,cy,a,b,d=0)=>g.ell(cx,cy,a,b,'T',{f:rk(d,cx)}),bar=(a,b,r0,r1,d=0)=>g.cap(...a,...b,r0,r1,'T',{f:(T,u,X,Y)=>rk(d,3)(T,0,0,X,Y)});
  const root=(L,r=1.1)=>g.tube(L,u=>r*(1.2-u*.7),'O',{n:26});
  bar([x+9,y+12],[x+15,y+24],8,7,-1);bar([x+15,y+24],[x+14,GR-5],7,6.4,-1);rock(x+12,GR-4,8.4,4.6,-1);bar([x-5,y+12],[x-9,y+24],8.4,7);bar([x-9,y+24],[x-7,GR-5],7,6.6);rock(x-9,GR-4,9,4.6);
  const A=(s,h,d)=>{const S=[x+s*18,y-9],E_=[mix(S[0],h[0],.5)+s*5,mix(S[1],h[1],.5)];bar(S,E_,8.4,7,d);bar(E_,h,7.4,8.4,d);rock(h[0],h[1],9,8,d);for(let i=0;i<4;i++)rock(h[0]-6+i*3.6,h[1]+6,2.6,3,d);root([[S[0]+2,S[1]],[E_[0]+s*4,E_[1]-3],[h[0]+s*4,h[1]-2]],1.2);for(let i=0;i<9;i++)g.p(E_[0]-4+r2(i,2)*8,E_[1]-4+r2(i,3)*5,'G',i%2?3:2)};
  const R=P.up?[x+25,y-29]:P.B?[x+25,GR-9]:[x+26,GR-12],Lh=P.up?[x-21,y-31]:P.A?[x-31,GR-10]:P.B?[x-25,GR-9]:[x-25,GR-13];A(1,R,-1);
  // lưng: ụ đất, rêu vàng, mái nhà và nồi hơi cũ
  g.ell(x+4,y-13,23,15,'T',{f:rk(0,7)});g.poly([[x+3,y-27],[x+17,y-28],[x+17,y-21],[x+3,y-20]],'O',{f:(u,v)=>u>.55&&u<.8&&v>.3?0:u<.4?3:2});g.poly([[x-1,y-26],[x+4,y-34],[x+16,y-34],[x+21,y-27]],'Q',{f:(u,v,X)=>floor(X)%3===0?1:v<.4?3:2});g.cap(x-9,y-26,x-8,y-31,4,4,'M',{d:-1});g.line(x-12,y-28,x-5,y-28,'O',3);
  for(let i=0;i<34;i++){const u=i/33,X=mix(x-20,x+26,u),Y=y-14-sin(u*PI)*12+(i%3)*2;g.poly([[X-2.4,Y-1],[X+2.4,Y-1],[X+(i%2?1:-1),Y+5+(i%4)]],'C',{f:(a,v)=>v<.4?4:i%2?3:2})}
  g.ell(x,y+2,15,13,'T',{f:rk(0,5)});g.ell(x-3,y+9,10,6,'T',{e:0,f:rk(-1,2)});root([[x+10,y-6],[x+4,y+2],[x+7,y+12]],1.4);root([[x+10,y-4],[x+13,y+5],[x+9,y+14]],1.2);g.poly([[x-9,y+12],[x+10,y+12],[x+8,y+26],[x+2,y+21],[x-3,y+27],[x-8,y+20]],'C',{f:fold(q)});
  for(const[a,b,e,f]of[[-6,-2,-2,3],[-2,3,-5,8],[-2,3,4,5]])g.line(x+a,y+b,x+e,y+f,'E',P.o>.3?4:3);
  const hx=x-13+P.l*.5,hy=y-13+(P.A?4:P.up?-4:0);g.ell(hx,hy,8,9,'T',{e:2,f:rk(1,1)});g.cap(hx-7,hy-3,hx+3,hy-4,2,2,'T',{d:1});g.p(hx-5,hy-.6,'K',0);g.p(hx-4,hy-.6,'E',4);g.p(hx-1,hy-.6,'K',0);g.p(hx,hy-.6,'E',4);
  for(let i=0;i<7;i++)g.tube([[hx-6+i*1.9,hy+4],[hx-7+i*1.9,hy+11],[hx-6+i*1.6+sin(q+i*.6)*2,hy+17+(3-abs(i-3))*2]],u=>1.7-u*1,'C',{n:20,f:T=>i%2?T:max(1,T-1)});
  A(-1,Lh,0);if(P.A||P.B)for(let i=0;i<22;i++)g.p(Lh[0]-14+r2(i,1)*(P.B?74:28),GR-r2(i,2)*11,'T',i%2?3:4);
  return out(g)};
 // Cổ Oán Linh: kẻ gánh đèn hồn, lưng gù, bốn tay, đòn gánh treo đầy lồng đèn
 const hb_wraith=k=>{const g=mk(W+8,H),P=pose(k),q=P.w,x=58+P.l,y=48+P.b,yk=y-27+(P.up?-5:0);
  robe(g,[x+4,y-10],14,[x+9,GR-1],24,q,'C',{n:9,cut:6,f:fold(q)});robe(g,[x-5,y-4],7,[x-5,GR-2],13,q+1,'D',{n:6,cut:5,f:(u,v,X)=>floor(X)%4===0?1:u<.4?3:2});
  g.ell(x+7,y-12,18,14,'C',{f:(T,u,v,X,Y)=>max(1,T-(floor(X*.6+Y*.3)%4===0?1:0))});
  const Y1=[x-30,yk+4+sin(q)],Y2=[x+34,yk-3-sin(q)];g.tube([Y1,[x-6,yk+1],[x+12,yk-3],Y2],()=>1.9,'O',{n:50,f:(T,u,o,s)=>floor(s/5)%3===0?max(1,T-1):T});
  for(const[u,l]of[[.03,11],[.13,17],[.84,10],[.92,17],[.99,9]]){const X=mix(Y1[0],Y2[0],u),Y=mix(Y1[1],Y2[1],u)+(u>.1&&u<.9?-1:0),z=sin(q+u*9)*(P.A?3:1.4);chain(g,[X,Y],[X+z,Y+l],0);lamp(g,X+z,Y+l+3,.95)}
  const bone=(a,b,c_,d,ang)=>{g.cap(...a,...b,2.6,2,'B',{d});g.cap(...b,...c_,2,1.5,'B',{d,e:0});claw(g,c_,ang,'B',8)};
  bone([x+17,y-10],[x+25,y-16],[x+19,yk-1],-1,-1.6);bone([x-7,y-12],[x-17,y-15],[x-13,yk+2],0,-1.6);
  hood(g,x-10+P.l*.4,y-9+(P.A?4:P.up?-3:0),1.35);
  g.line(x+2,y-20,x-4,y+4,'O',3);g.line(x+3,y-20,x-3,y+4,'O',2);g.cap(x-12,y+7,x+17,y+5,1.8,1.8,'O');g.ell(x-3,y-4,2.4,2.4,'G');
  if(P.up){bone([x+6,y+2],[x-3,y-4],[x-23,y-17],-1,-2.4);bone([x-9,y+4],[x-21,y+1],[x-31,y-9],0,-2.4)}else if(P.A){bone([x+6,y+2],[x-9,y+11],[x-25,y+13],-1,3);bone([x-9,y+3],[x-21,y+4],[x-37,y-1],0,3.1)}else{bone([x+6,y+3],[x-3,y+15],[x-17,y+23],-1,2.2);bone([x-9,y+4],[x-19,y+14],[x-29,y+21],0,2.3)}
  if(P.B)for(let r=0;r<3;r++)for(let a=-1;a<=1;a+=.09)g.p(x-23-r*5-cos(a)*4,y-9+sin(a)*(8+r*5),'E',r?3:4);
  return out(g)};
 return{thunder_g,celestial,hb_guardian,hb_wind,hb_shadow,wraith,wind,void_g,ancient,hb_wraith}})());
