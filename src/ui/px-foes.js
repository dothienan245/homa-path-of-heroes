// Quái và boss của chặng 5: 28 dáng, mỗi dáng sáu tư thế (đứng 1, đứng 2, lấy đà, ra đòn 1, ra đòn 2, trúng đòn), quay trái. Dựng theo tên và chiêu của từng con trong data/.
// Cỡ theo sáu khung của frames.jsx, 16 ô mỗi mét. Không vẽ nét mặt cho hình người. Màu C, E đi theo hệ; các màu khác cố định
Object.assign(PXK,(()=>{
 const{Px,flame}=PXK,mk=(w,h)=>new Px(w+24,h+14,12,14),TAU=Math.PI*2,{sin,cos,PI,abs,min,max,floor,round,hypot}=Math,mix=(a,b,t)=>a+(b-a)*t;
 PXK.FA.void={C:['#120c1c','#2c2140','#54407a','#8a6cc0','#c8b0f0'],E:['#3a1a70','#6a34c0','#a068f0','#d0a8ff','#f8f0ff']};
 Object.assign(PXK.BASE,{N:['#0c0a16','#1a1630','#2c264a','#453c6c','#6e6298'],T:['#1a1a1c','#3c3c40','#66656a','#97959a','#cfcbc8'],J:['#08281e','#14543e','#2a8a64','#5cc294','#c0f4d4'],I:['#123a5c','#2c78a8','#64b6dc','#b0e6f6','#ffffff'],P:['#4a4034','#8c7e66','#c2b496','#e6dcc0','#fffbec']});
 const r2=(x,y)=>{const s=sin(floor(x)*12.9898+floor(y)*78.233)*43758.5453;return s-floor(s)};
 // tư thế chung: b nhún, l ngả (âm = chồm tới), s tay đánh (−1 giơ, 1 bổ xuống), o miệng mở, w pha gió, H trúng đòn, B đòn thứ hai
 const POSE=[{b:0,l:0,s:0,o:.05,w:0},{b:1,l:0,s:0,o:.05,w:1.5},{b:1,l:3,s:-1,o:.35,w:.8,up:1},{b:1,l:-5,s:1,o:1,w:2.5,A:1},{b:0,l:-3,s:.7,o:.9,w:3.3,B:1},{b:1,l:4,s:.1,o:.5,w:4.3,H:1}];
 const pose=k=>POSE[k];
 const fur=(d=.3)=>(T,u,o,s,x,y)=>r2(x*.7,y*.5)<d?max(1,T-1):T;
 const limb=(g,a,b,c,r0,r1,r2_,m,o={})=>{g.cap(...a,...b,r0,r1,m,o);g.cap(...b,...c,r1,r2_,m,{...o,e:o.e??0})};
 // cánh màng: gốc, khuỷu, các đầu ngón; màng tối dần về mép
 const wing=(g,R,E_,tips,m,o={})=>{const P=[R,E_];tips.forEach((t,i)=>{P.push(t);const n=tips[i+1];if(n)P.push([mix(t[0],n[0],.5)+(R[0]-mix(t[0],n[0],.5))*.16,mix(t[1],n[1],.5)+(R[1]-mix(t[1],n[1],.5))*.16])});P.push(o.end||R);g.poly(P,m,{f:(u,v,x,y)=>max(1,(v<.3?3:2)-(o.d||0)-(floor(x+y*.6)%7===0?1:0))});g.line(...R,...E_,o.b||m,4-(o.d||0));tips.forEach(t=>g.line(...E_,...t,o.b||m,3-(o.d||0)))};
 // cánh lông: hàng lông xoè
 const plume=(g,R,a0,a1,n,L,m,o={})=>{for(let i=0;i<n;i++){const u=i/(n-1),a=mix(a0,a1,u),l=L*(o.len?o.len(u):.6+.4*sin(PI*min(1,u*.9+.2))),x=R[0]+cos(a)*l,y=R[1]+sin(a)*l;g.cap(R[0]+cos(a)*l*.15,R[1]+sin(a)*l*.15,x,y,o.r||1.9,(o.r||1.9)*.5,m,{e:1,f:(T,v)=>v>(o.tip||.8)?(o.tm||m)+(o.tv||4):max(1,(i%2?2:3)-(o.d||0)+(T>3?1:0)-(v<.3?1:0))})}};
 // cánh chim: vai, cổ cánh, rồi lông dài xoè từ cổ cánh và lông ngắn rủ dọc cánh tay
 const fwing=(g,R,W,a0,a1,L,n,m,o={})=>{const d=o.d||0,q=o.r||1.5,F=(b,a,l,i)=>g.cap(b[0],b[1],b[0]+cos(a)*l,b[1]+sin(a)*l,q,q*.55,m,{e:1,f:(T,v)=>v>(o.tip||.78)?(o.tm||m)+(o.tv||4):max(1,(i%2?3:2)-d)});
  const M=max(2,round(n*.7));for(let i=0;i<M;i++){const u=i/M;F([mix(R[0],W[0],u),mix(R[1],W[1],u)],a1+(1-u)*(o.sag||.12),L*(.42+.22*u),i)}for(let i=n-1;i>=0;i--){const u=i/(n-1);F(W,mix(a0,a1,u),L*(1-.36*u),i)}g.cap(...R,...W,q*1.35,q*1.1,m,{e:1,f:T=>max(1,min(4,T+1-d))})};
 const eye=(g,x,y,m='E')=>{g.p(x,y,m,4);g.p(x+1,y,m,3)};
 // áo dài không chân, vạt rách
 const robe=(g,top,w0,bot,w1,ph,m,o={})=>{const n=o.n||5,P=[[top[0]-w0,top[1]],[top[0]+w0,top[1]]];for(let i=0;i<=n*2;i++){const u=1-i/(n*2);P.push([bot[0]-w1+u*2*w1+sin(ph+i)*.8,bot[1]-(i%2?(o.cut||2.4):0)+sin(ph*1.3+i*2)*.5])}g.poly(P,m,{f:o.f||((u,v,x,y)=>{const q=floor(x*.9-(x-top[0])*v*.35+ph*.6)%4;return q===0?1:u<.38?3:2})})};
 const out=(g,s='EF')=>g.out(s);

 // ===== nhỏ: khoảng 20 × 19 ô =====
 // Tinh Linh: đốm khí bốc như lửa, hai tay ngắn, đuôi cuộn. Ra chiêu thì bùng sáng
 const sprite=k=>{const P=pose(k),g=mk(36,36),x=18+P.l*.7,y=17+P.b;
  g.tube([[x+1,y+4],[x+4,y+8],[x+2,y+11],[x-2+sin(P.w),y+12.5]],u=>2.6-u*2,'C',{n:24});
  for(const[a,h,w,q]of[[-3.6,9,2.2,0],[.4,12,3,1],[4,8.4,2.1,2]])for(let j=0;j<h;j++){const u=j/h,z=w*(1-u)**.8;for(let i=-z;i<=z;i++)g.p(x+a+i+sin(j*.5+P.w*2+q)*u*2+(P.A?u*3:0),y-3-j,'C',u<.4?3:u<.75?2:1)}
  g.ell(x,y,6.2,5.8,'C');g.ell(x-.6,y+.8,3.9,3.7,'E',{e:0,f:T=>max(2,T)});g.ell(x-1,y+1.2,1.9,1.8,'E',{e:0,f:()=>4});
  for(const s of[-1,1]){const Y=y+1.5-(P.up?5:P.A?2:0),X=x+s*7.6-(P.A?3:0);g.cap(x+s*5,y+1,X,Y,1.3,1,'C');g.p(X-.5,Y-1.5,'E',4);g.p(X-.5,Y-.5,'E',3)}
  g.p(x-3.4,y-1.4,'K',0);g.p(x-3.4,y-.4,'K',0);g.p(x+.6,y-1.4,'K',0);g.p(x+.6,y-.4,'K',0);
  if(P.A||P.B)for(let i=0;i<8;i++){const a=i/8*TAU+k,r=11+(i%2)*2.5;g.p(x+cos(a)*r,y+sin(a)*r*.9,'E',i%2?4:3)}
  return out(g)};
 // Dơi Bóng: thân lông tối, cánh màng rộng, tai nhọn
 const bat=k=>{const P=pose(k),g=mk(44,34),x=22+P.l*.8,y=15+P.b*2+(P.A?3:0),f=P.up?-9:P.A?-3:P.b?4:-5;
  for(const s of[1,-1])wing(g,[x+s*2.4,y-1],[x+s*7,y-4+f*.45],[[x+s*13.4,y+f*.9],[x+s*11.6,y+5.5+f*.25],[x+s*7,y+6.6+f*.1]],'C',{b:'N',d:s>0?1:0,end:[x+s*2,y+4]});
  g.ell(x,y+1.6,3.4,4.8,'N',{f:fur(.25)});g.ell(x-1,y-3.4,3.4,3,'N');for(const[a,b]of[[-3.4,-1.6],[1,2.8]]){g.poly([[x+a-.4,y-4.6],[x+(a+b)/2+(a<0?-.8:.8),y-9.4],[x+b+.4,y-4.8]],'N',{f:(u,v)=>v>.4?2:3})}
  eye(g,x-3.4,y-4);g.p(x,y-4,'E',4);if(P.o>.3){g.cap(x-2.8,y-1.6,x-1,y-1.4,1,1,'K',{f:()=>1});}g.p(x-3.2,y-1.4,'B',4);g.p(x-1,y-1.4,'B',4);
  g.line(x-1,y+6,x-1.6,y+8,'N',3);g.line(x+1,y+6,x+1.4,y+8,'N',3);
  if(P.B)for(let i=0;i<3;i++)for(let a=-.8;a<=.8;a+=.16)g.p(x-6-i*2.8-cos(a)*2.4,y-2+sin(a)*(3+i*2.4),'E',i?3:4);
  return out(g)};
 // Phong Ưng: chim săn mồi, mỏ và vuốt vàng, ngực sáng
 const hawk=k=>{const P=pose(k),g=mk(44,36),x=23+P.l*.7,y=16+P.b+(P.A?3:0),d=P.A?.5:0,up=P.up?-.5:P.A?-.35:P.b?.35:0;
fwing(g,[x+2,y-1.4],[x+(P.b&&!P.A&&!P.up?6:4),y-(P.b&&!P.A&&!P.up?3:8)],P.b&&!P.A&&!P.up?.1:-1.0,P.b&&!P.A&&!P.up?.9:.35,9.5,4,'C',{d:1,r:1.3});g.cap(x+4,y+2.6,x+11,y+5.6-d*4,1.9,1.1,'C',{d:-1});g.cap(x+4,y+3.4,x+10,y+8-d*4,1.5,.9,'C');
  g.cap(x-3,y-.6+d*2,x+4,y+2.4,4,2.6,'C');g.cap(x-4,y+1.4+d*2,x+1,y+4,2.6,1.8,'P');for(let i=0;i<4;i++)g.p(x-4+i*1.7,y+1.6+(i%2)*1.6+d*2,'O',3);
{const lo=P.b&&!P.A&&!P.up;fwing(g,[x-1,y-1],lo?[x+3,y-2]:[x-2,y-(P.up?9:7)],lo?.35:P.A?-.5:-1.35,lo?1.25:P.A?.6:.25,lo?11:12.5,5,'C',{r:1.45,tm:'E',tv:3})}
  const hx=x-6.4,hy=y-3.4+d*4;g.ell(hx,hy,3.1,2.9,'C');g.poly([[hx-2,hy-1],[hx-6,hy+.6],[hx-5.4,hy+2.6],[hx-1.6,hy+1.6]],'G',{f:(u,v)=>v<.4?4:3});if(P.o>.3)g.line(hx-4,hy+2.4,hx-1.6,hy+2.2,'K',1);g.p(hx-1.6,hy-1,'K',0);g.p(hx-.8,hy-1,'E',4);g.line(hx-2,hy-2.4,hx+1,hy-2,'C',4);
  for(const s of[0,3.4]){const X=x-1+s-(P.A?5:0),Y=y+8-(P.A?1:0);g.line(x-.6+s,y+4.6,X,Y,'G',3);g.p(X-1.4,Y,'G',4);g.p(X-1.6,Y+1,'G',4);g.p(X+.6,Y+1,'G',3)}
  if(P.B)for(let i=0;i<=12;i++){const a=2.2+i/12*1.9;g.p(x-7+cos(a)*8,y+sin(a)*9,'V',4);g.p(x-6.2+cos(a)*8,y+sin(a)*9,'V',3)}
  return out(g)};
 // Đỉa Máu: thân đốt phồng máu, miệng tròn đầy răng
 const leech=k=>{const P=pose(k),g=mk(40,30),y=27,hx=12+P.l*1.1+(P.up?3:0),hy=(P.A?16:P.up?7:10.5)+P.b;
  g.tube([[31,y-1.4],[26,y-3],[21,y-4.4],[17.6,y-9],[hx+2.5,hy+1]],u=>1.6+sin(PI*min(1,u*1.05))*3.7+u*1.3,'C',{n:60,f:(T,u,o,s)=>{if(o<-.42)return'R'+max(1,T-1);return floor(s/2.2)%2?max(1,T-1):T}});
  for(let i=0;i<4;i++)g.p(25-i*2.6,y-6.6-i*1.1,'E',3);
  g.ell(hx,hy,3.8,4.7,'R',{f:T=>max(2,T)});g.ell(hx-.7,hy+.2,2.4+P.o*.6,3.2+P.o*.5,'K',{e:0,f:()=>0});for(let i=0;i<8;i++){const a=i/8*TAU;g.p(hx-1.1+cos(a)*2.3,hy-.2+sin(a)*3.1,'B',4)}g.p(hx-1,hy,'R',3);
  if(P.o>.3)for(let i=0;i<3;i++)g.p(hx-4-i%2,hy+4+i*2,'R',3);
  if(P.B)for(let i=0;i<14;i++)g.p(hx-3-r2(i,1)*8,hy-6+r2(i,2)*13,'R',i%3?3:4);
  return out(g)};
 // Rắn Độc: cuộn hai vòng, cổ dựng, hai nanh nhỏ nọc
 const serpent=k=>{const P=pose(k),g=mk(40,30),y=27,hx=12+P.l*1.3,hy=(P.A?17:P.up?6:9)+P.b,sc=(T,u,o,s)=>o<-.45?'Y'+max(2,T):floor(s/3)%2&&abs(o)<.55?max(1,T-1):T;
  g.tube([[34,y-.6],[36,y-3+sin(P.w)],[33,y-6]],u=>1.1-u*.5,'C',{n:20});g.ell(25,y-2.2,9,3.1,'C',{f:(T,u,v,x)=>floor(x/2.4)%2?max(1,T-1):T});g.ell(24.6,y-6,6.6,2.9,'C',{f:(T,u,v,x)=>floor(x/2.4)%2?T:max(1,T-1)});
  g.tube([[27,y-7],[21.6,y-9.4],[21,y-13],[17.6+P.l*.4,hy+2.4],[hx+2.6,hy+.6]],u=>2.7-u*.8,'C',{n:50,f:sc});
  g.poly([[hx+4,hy-2.4],[hx+1,hy-3.4],[hx-3,hy-1.8],[hx-4.6,hy+.4],[hx-1,hy+1.4],[hx+4,hy+2.2]],'C',{f:(u,v)=>v<.35?4:v<.7?3:2});const j=P.o*4;g.poly([[hx+3.6,hy+1.6],[hx-3.4,hy+1.2+j],[hx-2.6,hy+2.6+j],[hx+3,hy+3.6+j*.3]],'C',{f:()=>2});if(j>1){g.line(hx+2,hy+2,hx-2.6,hy+1.6+j*.6,'R',3);g.p(hx-3.4,hy+1.4,'B',4);g.p(hx-3.4,hy+2.4,'B',4);g.p(hx-1.4,hy+1.6,'B',4);g.p(hx-5,hy+4,'E',4)}else{g.line(hx-5,hy+1.4,hx-7.6,hy+2,'R',3);g.p(hx-8.4,hy+1.2,'R',3)}eye(g,hx-.6,hy-1.4);
  if(P.B)for(let i=0;i<10;i++)g.p(hx-4-r2(i,3)*8,hy+r2(i,4)*9,'E',i%2?3:4);
  return out(g)};

 // ===== lớn: khoảng 29 × 27 ô =====
 // Bóng Ma: áo choàng rỗng, chỉ có hai đốm mắt và đôi tay móc
 const shade=k=>{const P=pose(k),g=mk(52,42),x=26+P.l,y=12+P.b,q=P.w;
  robe(g,[x+3,y+1],6,[x+9,y+25],7,q+1,'N',{n:4,cut:4,f:()=>1});robe(g,[x,y-1],5.4,[x+3.4,y+27],10,q,'N',{n:5,cut:5,f:(u,v,X,Y)=>{const c=floor(X-Y*.25+q)%4;return v>.72&&r2(X,Y)>.55?'C2':c===0?1:u<.36?3:2}});
  for(const[s,d]of[[1,-1],[-1,0]]){const ex=x+s*6.6,ey=y+7,hx=P.up?x+s*8:x-9-(P.A?5:0)+(s>0?5:0),hy=P.up?y-7:y+9+(P.A?0:2)+s*2;g.cap(x+s*4,y+2,ex,ey,2.4,1.9,'N',{d});g.cap(ex,ey,hx,hy,1.8,1.1,'N',{d});for(let i=-1;i<=1;i++)g.line(hx,hy,hx+(P.up?i*2.2:-3.6),hy+(P.up?-3.6:i*2.2),'B',d?2:4)}
  g.poly([[x-5.4,y+2.4],[x-5.8,y-4],[x-2,y-8.6],[x+3,y-8.4],[x+6,y-3],[x+5.6,y+3],[x,y+5]],'N',{f:(u,v)=>u<.35?4:u<.7?3:2});g.ell(x-1.6,y-1.6,3.5,4.4,'K',{e:0,f:()=>0});g.p(x-4,y-2.4,'E',4);g.p(x-3,y-2.4,'E',3);g.p(x-.2,y-2.4,'E',4);g.p(x+.8,y-2.4,'E',3);g.p(x-4,y-1.4,'E',2);g.p(x-.2,y-1.4,'E',2);
  if(P.B)for(let i=0;i<20;i++){const a=i/20*TAU;g.p(x-1+cos(a)*17,y+8+sin(a)*13,'E',i%2?3:2)}
  return out(g)};
 // Ác Mộng: khối mây tối trôi, một con mắt lớn, nhiều mắt nhỏ, tua dài
 const nightmare=k=>{const P=pose(k),g=mk(48,42),x=24+P.l,y=15+P.b;
  for(let i=0;i<6;i++){const X=x-9+i*3.8,q=P.w+i;g.tube([[X,y+5],[X+sin(q)*2,y+11],[X-(P.A?6:0)+sin(q+1)*3,y+16+(i%2)*4],[X-(P.A?10:2)+sin(q+2)*3,y+19+(i%3)*2]],u=>2.3-u*1.8,'N',{n:26,f:(T,u)=>u>.78?'C3':T})}
  for(const[a,b,r]of[[8,1,6],[-7,2,5.6],[4,-5.4,6],[-4,-5,5.6],[0,1,9.4],[9,-3,4]])g.ell(x+a,y+b,r,r*.86,'N',{f:(T,u,v,X,Y)=>r2(X*.6,Y*.6)<.18?'C'+max(1,T-1):T});
  for(const s of[-1,1])g.tube([[x+s*6,y-7],[x+s*10,y-11],[x+s*8.6,y-15]],u=>1.9-u*1.4,'B',{n:16});
  g.ell(x-3,y,5,P.H?1.6:4.6,'B',{f:T=>max(3,T)});g.ell(x-4+(P.l<0?-1:0),y,2.6,P.H?1.3:3.4,'E',{e:0,f:T=>max(2,T)});g.ell(x-4.2+(P.l<0?-1:0),y,.8,P.H?1.1:2.8,'K',{e:0,f:()=>0});
  for(const[a,b]of[[6,-2],[9,3],[4.6,5],[-10,-2],[3,-7]])if(!P.b||a>5)eye(g,x+a,y+b);
  if(P.B)for(let i=0;i<3;i++)for(let a=-.9;a<=.9;a+=.15)g.p(x-10-i*3-cos(a)*2.6,y+sin(a)*(5+i*2.6),'E',i?2:4);
  return out(g)};
 // Thạch Quái: đá tảng ghép, khe nứt sáng, hai nắm tay to
 const golem=k=>{const P=pose(k),g=mk(56,38),x=30+P.l*.6,y=17+P.b,gr=36;const rock=(cx,cy,a,b,d=0,sd=1)=>{const Q=[];for(let i=0;i<8;i++){const t=i/8*TAU+.3,r=.86+r2(i,sd)*.24;Q.push([cx+cos(t)*a*r,cy+sin(t)*b*r])}g.poly(Q,'T',{f:(u,v,X,Y)=>{const t=u*.8+v;return max(1,(t<.45?4:t<.9?3:t<1.4?2:1)+d-(r2(X,Y)<.1?1:0))}})};
  rock(x+5.4,gr-4,4.4,4.6,-1,3);rock(x-4.6,gr-4,4.6,4.6,0,4);rock(x+5,gr-10,3.6,3.4,-1,5);rock(x-4,gr-10,3.8,3.4,0,6);
  const fist=(s,d)=>{const up=P.up&&s<0,th=P.A&&s<0,X=th?x-15:up?x-7:x+s*13,Y=th?gr-5:up?y-10:gr-11+(s>0?1:0);rock((x+s*8+X)/2,(y-2+Y)/2,3.4,3.6,d,s+8);rock(X,Y,5,4.8,d,s+12);if(P.B&&s<0)rock(X-6,Y-14,3.8,3.6,1,9)};
  fist(1,-1);rock(x,y+1.6,10.4,9.4,0,1);rock(x+8.4,y-4,4.6,4.4,-1,14);rock(x-8,y-3.4,4.8,4.6,0,15);rock(x-2.4,y-8.4,4.4,4,1,2);
  for(const L of[[[x-5,y-1],[x-1,y+2],[x-2,y+6]],[[x-1,y+2],[x+4,y+1],[x+6,y+5]],[[x+3,y-4],[x+5,y-1]]])for(let i=0;i<L.length-1;i++)g.line(...L[i],...L[i+1],'E',P.o>.3?4:3);
  g.line(x-6,y-8,x-2,y-8,'K',0);g.p(x-5.4,y-8,'E',4);g.p(x-3,y-8,'E',4);for(let i=0;i<9;i++)g.p(x+2+r2(i,7)*9,y-7+r2(i,8)*3,'C',i%2?3:2);
  fist(-1,0);if(P.A)for(let i=0;i<9;i++)g.p(x-22+i*1.9,gr-1-(i%3)*1.6,'T',3);
  return out(g)};

 // ===== tinh anh: khoảng 24 × 32 ô =====
 // người đứng: hông, ngực, đầu theo tư thế
 const man=(k,x,gr,H)=>{const P=pose(k),y=gr-H*.46+P.b*.6;return{P,p:[x+P.l*.2,y],c:[x+P.l*.7,y-H*.23],d:[x+P.l-(P.H?-1:1),y-H*.4+(P.H?1:0)]}};
 // Hỏa Pháp Sư: áo choàng trùm, trong mũ chỉ có hai đốm lửa, gậy đội một ngọn lửa
 const e_mage=k=>{const g=mk(60,42),gr=40,{P,p,c,d}=man(k,32,gr,31),q=P.w;
  robe(g,[c[0]+2,c[1]-2],4,[p[0]+5,gr-1],9.4,q+1,'D',{n:4,cut:2,f:()=>1});
  const st=P.up?[c[0]-3,c[1]-3]:P.A?[c[0]-10,c[1]+1]:[c[0]-9,c[1]+3],an=P.A?-.75:P.up?.2:-.04,T=(u,v)=>[st[0]+sin(an)*u+cos(an)*v,st[1]-cos(an)*u+sin(an)*v];
  g.cap(...T(-15,0),...T(12,0),.85,.85,'O');for(const s of[-1,1])g.tube([T(11,0),T(13,s*3),T(17,s*2.4)],u=>1-u*.4,'G',{n:14});
  robe(g,[c[0],c[1]-3],4.2,[p[0]+1,gr],9,q,'D',{n:5,cut:1.6,f:(u,v,X,Y)=>v>.93?'G3':v>.8?'C'+(floor(X)%3?3:2):floor(X-(X-c[0])*v*.4)%4===0?1:u<.4?3:2});g.poly([[c[0]-2.2,c[1]],[c[0]+2.2,c[1]],[p[0]+2.4,gr-1],[p[0]-3,gr-1]],'C',{e:0,f:(u,v,X,Y)=>floor(Y)%5===0?'G3':u<.5?3:2});
  g.cap(p[0]-4,p[1]-1,p[0]+4,p[1]-1,1.2,1.2,'G');
  limb(g,[c[0]+3,c[1]-1],[c[0]+7,c[1]+5],[c[0]+3+(P.B?-8:0),c[1]+8-(P.B?9:0)],2.4,2.6,2.8,'D',{d:-1});limb(g,[c[0]-3,c[1]-1],[(c[0]+st[0])/2-1,(c[1]+st[1])/2+2],st,2.3,2.4,2.4,'D');g.ell(...st,1.5,1.5,'W');
  g.tube([[d[0]+2,d[1]-3],[d[0]+6.4,d[1]-2.6],[d[0]+8.4,d[1]+2+sin(q)*.6]],u=>2.6-u*1.8,'D',{n:20});g.ell(d[0]+.2,d[1]-.2,5,5.4,'D',{f:T=>min(4,T+1)});g.poly([[d[0]-5,d[1]+3],[d[0]+5.4,d[1]+2.4],[d[0]+6,d[1]+6],[d[0],d[1]+7],[d[0]-5.6,d[1]+5.6]],'C',{f:(u,v)=>u<.4?3:2});g.ell(d[0]-1.5,d[1]+.6,3,3.5,'K',{e:0,f:()=>0});g.cap(d[0]-4.6,d[1]-3,d[0]+4.4,d[1]-3.6,.9,.9,'C',{d:1});for(const s of[-1.4,1.6])g.poly([[d[0]+s-1,d[1]-4],[d[0]+s,d[1]-7.6],[d[0]+s+1.4,d[1]-4]],'G',{f:u=>u<.5?4:3});g.p(d[0]-3.6,d[1],'E',4);g.p(d[0]-.4,d[1],'E',4);g.p(d[0]-3.6,d[1]+1,'E',2);g.p(d[0]-.4,d[1]+1,'E',2);
  g.out('EF');const f=T(15,0);flame(g,f[0]-.5,f[1]+2,P.o>.3?11:8,P.o>.3?3.4:2.5,q,'E');if(P.B)for(let i=0;i<9;i++){const a=i/9*TAU+k;g.p(c[0]-5+cos(a)*10,c[1]+cos(a*2)*2+sin(a)*10,'E',i%2?4:3)}
  return g};
 // Linh Y: áo nhạt, khăn che kín mặt, gậy treo vòng chuông, khí tụ thành dải quanh người
 const e_healer=k=>{const g=mk(58,42),gr=40,{P,p,c,d}=man(k,31,gr,30),q=P.w;
  g.tube([[c[0]+4,c[1]-2],[c[0]+12,c[1]+2+sin(q)],[c[0]+10,c[1]+10],[c[0]+15,c[1]+15+sin(q+1)*2]],u=>1.6-u*.9,'E',{n:30,f:(T,u)=>u>.8?4:T>2?3:2});
  const st=P.up?[c[0]-5,c[1]-2]:P.A||P.B?[c[0]-10,c[1]+1]:[c[0]-8.6,c[1]+4],an=P.A?-.9:P.B?-.2:.03,T=(u,v)=>[st[0]+sin(an)*u+cos(an)*v,st[1]-cos(an)*u+sin(an)*v];
  g.cap(...T(-15,0),...T(12,0),.8,.8,'O');for(let i=0;i<18;i++){const a=i/18*TAU;g.p(T(16.4,0)[0]+cos(a)*4.4-.5,T(16.4,0)[1]+sin(a)*4.4-.5,'G',i>8&&i<15?4:3)}g.ell(...T(16.4,0),1.6,1.6,'E',{f:T=>max(3,T)});g.line(...T(12,-2.6),...T(9.6,-2.8),'G',3);g.line(...T(12,2.6),...T(9.6,2.8),'G',3);
  g.cap(c[0]-4,c[1]-1.6,c[0]+4.4,c[1]-1.6,2.4,2.4,'P');robe(g,[c[0],c[1]-3],4.6,[p[0]+1,gr],8.4,q,'P',{n:5,cut:1.4,f:(u,v,X,Y)=>v>.86?'C'+(floor(X)%2?3:2):floor(X-(X-c[0])*v*.4)%4===0?2:u<.45?4:3});g.poly([[c[0]-1.2,c[1]-1],[c[0]+1.8,c[1]-1],[p[0]+2,gr-3],[p[0]-2.2,gr-3]],'C',{e:0,f:u=>u<.5?3:2});g.cap(p[0]-3.6,p[1]-1.4,p[0]+3.6,p[1]-1.4,1.3,1.3,'C',{d:-1});
  limb(g,[c[0]+3,c[1]-1],[c[0]+6,c[1]+5],[c[0]+2-(P.B?9:0),c[1]+8-(P.B?6:0)],2,2.2,2.4,'P',{d:-1});limb(g,[c[0]-3,c[1]-1],[(c[0]+st[0])/2-1,(c[1]+st[1])/2+2.4],st,2,2.1,2.1,'P');g.ell(...st,1.3,1.3,'W');
  g.poly([[d[0]-1.4,d[1]+1],[d[0]+4,d[1]],[d[0]+7,d[1]+7.4],[d[0]+3,d[1]+6.4],[d[0]-1,d[1]+7]],'P',{f:(u,v,X)=>floor(X)%3===0?2:3});g.ell(d[0]+.4,d[1]-.4,3.7,4.3,'P');g.poly([[d[0]-3.4,d[1]-.8],[d[0]+1.4,d[1]-1],[d[0]+1.2,d[1]+3.4],[d[0]-1,d[1]+4.6],[d[0]-3,d[1]+3]],'P',{e:0,f:(u,v)=>u<.45?4:3});g.cap(d[0]-3.2,d[1]-1.6,d[0]+3.8,d[1]-2.2,1,1,'C');g.p(d[0]-2.4,d[1]-2.2,'E',4);
  g.out('E');if(P.B)for(let i=0;i<24;i++){const a=i/24*TAU;g.p(p[0]+cos(a)*15,gr-3+sin(a)*3.4,'E',i%2?4:3);if(i%4===0)for(let j=0;j<4;j++)g.p(p[0]+cos(a)*13,gr-8-j*2-(i%3)*3,'E',3)}
  return g};
 // Ảnh Đao: người cúi thấp, khăn dài, mặt nạ trơn, hai lưỡi đao ngược
 const e_assassin=k=>{const g=mk(62,40),gr=38,P=pose(k),q=P.w,x=32+P.l*1.1,lo=P.A?3:P.up?1.4:0,h=[x+1,gr-13+lo+P.b*.6],c=[x-2.4+(P.up?2.4:0),gr-20.6+lo*1.5+P.b],d=[c[0]-2.6,c[1]-6.2+(P.H?1:0)];
  for(const[y0,L,s]of[[0,17,0],[2.4,13,1.6]]){const Q=[];for(let i=0;i<=5;i++){const u=i/5;Q.push([c[0]+2+u*L,c[1]-4+y0+sin(u*4+q*1.4+s)*2.2*u-(P.A?u*3:0)])}g.tube(Q,u=>1.8-u*1.1,'C',{n:26})}
  const blade=(H,a,d_)=>{const T=(u,v)=>[H[0]+cos(a)*u-sin(a)*v,H[1]+sin(a)*u+cos(a)*v];g.poly([T(1,-1.1),T(8,-2),T(14.4,.6),T(8,1.3),T(1,1)],'M',{f:(u,v,X,Y)=>((X-H[0])*-sin(a)+(Y-H[1])*cos(a))<-.4?4:max(1,2+d_)});g.line(...T(-2.4,0),...T(1,0),'O',3);g.p(...T(1,-1.6),'G',3);g.p(...T(1,1.4),'G',3)};
  const A=P.up?[[c[0]+6,c[1]-5],-2.4]:P.A?[[c[0]-9,c[1]+4],2.9]:P.B?[[c[0]-8,c[1]-5],-2.4]:[[c[0]-7,c[1]+7],2.5],B=P.up?[[c[0]-6,c[1]+4],2.5]:P.A?[[c[0]+7,c[1]-3],-.5]:[[c[0]+6.4,c[1]+7],.7];
  blade(B[0],B[1],0);limb(g,[c[0]+2.6,c[1]-2],[(c[0]+B[0][0])/2+2.6,(c[1]+B[0][1])/2+1],B[0],2,1.6,1.4,'L',{d:-1});
  for(const[s,dd]of[[1,-1],[-1,0]]){const fx=h[0]+s*(P.A?10:6),kx=h[0]+s*(P.A?6.4:4.6)-1.6;limb(g,[h[0]+s*1.2,h[1]],[kx,h[1]+6],[fx,gr-1.6],2.7,2,1.4,'L',{d:dd});g.cap(mix(kx,fx,.35),mix(h[1]+6,gr-1.6,.35),fx,gr-2,1.7,1.4,'W',{d:dd-1});g.cap(fx-2.6,gr-1,fx+.6,gr-1,1,1.2,'L',{d:dd})}
  g.cap(...c,...h,3.9,3.1,'L');g.line(c[0]-3,c[1]-2,h[0]+2,h[1]-1,'C',3);g.line(c[0]-3,c[1]-1,h[0]+2,h[1],'C',2);g.cap(h[0]-3,h[1]-1,h[0]+3,h[1]-1,1.2,1.2,'C');g.poly([[h[0]-3,h[1]],[h[0]+3,h[1]],[h[0]+4,h[1]+6],[h[0],h[1]+4.6],[h[0]-3.6,h[1]+6]],'L',{f:u=>u<.4?3:2});
  g.ell(d[0],d[1],3.5,3.8,'L');g.poly([[d[0]-3.8,d[1]-1.6],[d[0]-.4,d[1]-2],[d[0]-.2,d[1]+3],[d[0]-3,d[1]+3.2]],'P',{f:(u,v)=>u<.5?4:3});g.line(d[0]-4,d[1]-.2,d[0]-.6,d[1]-.4,'K',0);g.p(d[0]-3.4,d[1]-.2,'E',4);g.cap(d[0]-2.6,d[1]+4,d[0]+3,d[1]+3.6,1.5,1.7,'C');
  limb(g,[c[0]-2.4,c[1]-2],[(c[0]+A[0][0])/2,(c[1]+A[0][1])/2+1.6],A[0],2,1.6,1.4,'L');blade(A[0],A[1],1);g.ell(...A[0],1.3,1.3,'W');
  g.out('E');if(P.A)for(let i=0;i<=20;i++){const a=2.5+i/20*1.7,r=17;for(let j=0;j<2.2*sin(PI*i/20);j++)g.p(x-3+cos(a)*(r+j),gr-15+sin(a)*(r+j)*.8,'V',j?3:4)}
  if(P.B)for(let i=0;i<9;i++)g.ell(x-12+i*3.2,gr-2-r2(i,4)*4,2+r2(i,5)*1.6,1.6+r2(i,6),'N',{e:0});
  return g};
 return{sprite,bat,hawk,leech,serpent,shade,nightmare,golem,e_mage,e_healer,e_assassin,foeKit:{mk,pose,fur,limb,wing,fwing,plume,eye,robe,man,r2,out}}})());
