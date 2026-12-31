// Thái Hư. Một bản vẽ cho mọi cỡ: draw(g, gốc x, gốc y, cỡ S, tư thế). Trong trận S nhỏ, ở tranh bìa của Bảng Anh Hùng S lớn gấp bốn năm lần và thêm sợi bờm, vết nứt, mắt xích.
// Chủ thể theo đúng boss mùa: thú móng guốc bằng đá nứt, hai sừng ôm thành vòng, bờm và đuôi là bầu trời đêm, gông và xích ở cổ và bốn chân. Toạ độ lấy theo khung 340 × 355, mặt đất ở 355
const PXH=(()=>{
 const{Px,foeKit:{pose,r2}}=PXK,TAU=Math.PI*2,{sin,cos,PI,abs,min,max,floor,round,hypot,sqrt}=Math,mix=(a,b,t)=>a+(b-a)*t,cl=(v,a,b)=>v<a?a:v>b?b:v;
 function draw(g,ox,oy,S,P,o={}){
  const T=(x,y)=>[ox+(x-180)*S,oy+(y-355)*S],big=S>.45,R=r=>r*S,w=P.w||0,bob=(P.b||0)*(big?0:5),hx=P.A?-34:P.up?18:(P.l||0)*4,hy=P.A?62:P.up?-14:bob;
  const Hd=(x,y)=>T(x+hx,y+hy);   // điểm của đầu và sừng
  // đá: đốm lõm và mặt vỡ, cỡ đốm theo S
  const q=big?S*7:2.4,dk=big?-1:0,stone=(d=0)=>(t,u,_,s,X,Y)=>{X=X??s;const a=r2(X/q+50,Y/q+50),b=r2(X/(q*2.7)+9,Y/(q*1.9)+3);return cl(t+d-(a<.13?1:0)-(b<.16?1:0)+(b>.9&&t>2?1:0),1,4)},se=d=>(t,u,v,X,Y)=>stone(d)(t,0,0,0,X,Y),sp=d=>(u,v,X,Y)=>stone(d)(v<.22?4:v<.55?3:2,0,0,0,X,Y);
  const seg=(a,b,r0,r1,d,e=1)=>g.cap(...a,...b,R(r0),R(r1),'T',{e,f:(t,u,X,Y)=>stone(d)(t,0,0,0,X,Y)});
  const crack=(L,m=3)=>{for(let i=0;i<L.length-1;i++){const[a,b]=[T(...L[i]),T(...L[i+1])];if(big)g.cap(...a,...b,R(2.6),R(1.8),'E',{e:2,f:t=>m});g.line(...a,...b,'E',big?4:m)}};
  // sợi đêm: bờm và đuôi, có sao
  const strand=(A,D,r,ph,k,d=0)=>{const Q=[];for(let i=0;i<=4;i++){const u=i/4;Q.push(T(A[0]+D[0]*u+sin(w+ph+u*3.4)*k*u,A[1]+D[1]*u*u*.35+D[1]*u*.65+cos(w*1.2+ph+u*4)*k*.6*u))}g.tube(Q,u=>max(.55,R(r)*(1-u*.86)),'C',{n:big?90:34,e:1,f:(t,u,of,s,X,Y)=>r2(X,Y)<(big?.022:.035)?'E4':big?cl(t-d-(floor(of*4+s*.03+ph)%2?1:0),1,4):cl(t-d+(u<.5&&t>2?1:0),1,4)})};
  // xích
  const chain=(a,b,sag,n)=>{const m=n||max(2,round(hypot(b[0]-a[0],b[1]-a[1])/(big?S*11:3)));for(let i=0;i<=m;i++){const u=i/m,x=mix(a[0],b[0],u),y=mix(a[1],b[1],u)+sin(PI*u)*sag;if(big){if(i%2)g.ell(x,y,R(6.4),R(4.4),'M',{f:(t,U,V)=>U*U+V*V<.22?'K0':max(1,t-1)});else g.ell(x,y,R(3.4),R(5),'M',{f:t=>max(1,t-1)})}else{g.p(x,y,'M',i%2?2:3);if(i%2)g.p(x+1,y,'M',1)}}};
  const cuff=(c,rx,d)=>{const[x,y]=c;g.poly([[x-R(rx),y-R(9)],[x+R(rx),y-R(9)],[x+R(rx+1),y+R(9)],[x-R(rx+1),y+R(9)]],'K',{f:(u,v)=>v<.2?'M'+(d<0?1:2):u<.3?4:u<.7?3:2});if(big){for(const k of[-.6,0,.6])g.ell(x+R(rx)*k,y,R(2),R(2),'M')}else g.p(x-1,y,'M',3)};
  const hoof=(c,d)=>{const[x,y]=c;g.poly([[x-R(13),y-R(14)],[x+R(12),y-R(14)],[x+R(15),y],[x-R(20),y]],'K',{f:(u,v)=>cl((u<.35?4:u<.7?3:2)+d,1,4)})};
  const legF=(sh,kn,an,ft,r,d)=>{seg(T(...sh),T(...kn),r,r*.6,d);seg(T(...kn),T(...an),r*.62,r*.5,d,0);seg(T(kn[0]-1,kn[1]-3),T(kn[0]+1,kn[1]+3),r*.68,r*.66,d,0);hoof(T(ft[0],ft[1]),d);cuff(T(...an),r*.74,d)};
  // đuôi
  if(!o.bust){const n=big?16:5;for(let i=0;i<n;i++)strand([266+i%3*4,176+i%4*3],[50+(i*7%5)*11,150+(i*5%7)*4],(big?8:12)-(i%3)*1.6,i*1.3,12,i%2)}
  // chân xa
  if(!o.bust){legF(P.up?[132,215]:[132,225],P.up?[96,196]:[126,276],P.up?[84,240]:[130,318],P.up?[80,262]:[130,355],15,-1);legF([238,212],[226,276],[212,318],[208,355],17,-1);if(P.up)chain(T(84,240),T(110,300),0)}
  // thân
  const body=(a,b)=>g.tube([T(272,196+bob),T(222,200+bob),T(168,203+bob),T(118,196+bob)],u=>R(38-sin(PI*u)*5+u*9),'T',{n:70,f:(t,u,of,s,X,Y)=>stone(dk)(t,u,of,s,X,Y)});body();g.ell(...T(260,200+bob),R(38),R(43),'T',{e:0,f:se(0)});
  if(!o.bust)legF([262,216],[266,280],[250,318],[244,355],21,0);
  legF([116,222],P.A?[86,268]:[104,278],P.A?[60,316]:[102,318],P.A?[52,355]:[100,355],20,0);
  g.ell(...T(112,200+bob),R(36),R(48),'T',{e:0,f:se(dk)});
  const C=[[[128,168],[140,190],[132,206],[146,226],[138,246]],[[140,190],[160,196],[170,214]],[[196,178],[214,196],[208,214],[226,232]],[[214,196],[240,190],[256,204],[276,200]],[[92,196],[104,214],[96,236]]];C.forEach((L,i)=>crack(L.map(([x,y])=>[x,y+bob]),i%2?3:P.o>.3?4:3));
  // cổ: dày ở gốc, ngẩng cao
  g.tube([T(124,190+bob),T(108,150+bob+hy*.4),Hd(92,112)],u=>R(42-u*17),'T',{n:60,f:stone(dk)});crack([[104,186+bob],[98,162+bob+hy*.4],[108,146+bob+hy*.5]]);
  // bờm đêm: hai lớp, phủ từ trán xuống vai
  {const n=big?46:13,L=o.mane||1;for(let i=0;i<n;i++){const u=big?.1+.9*((i*.618)%1):(i*.618)%1,a=[mix(86+hx,168,u),mix(82+hy,150+bob,u)+sin(u*PI)*-10],far=i<n*.4;strand(a,[(far?(big?96:128):62)*L*(1-u*.25)+(i%4)*7,(far?(big?34:6-(i%3)*16):88)*(1-u*.35)+(i%5)*6],(big?9:15)-(i%3)*2,i*1.7,(big?9:7)+(i%3)*3,far?1:0)}}
  // gông cổ và xích
  {const a=T(70+hx*.5,152+bob+hy*.5),b=T(140+hx*.4,170+bob+hy*.3);g.cap(...a,...b,R(8),R(8),'K',{f:t=>min(4,t+1)});g.line(a[0],a[1]-R(6),b[0],b[1]-R(6),'M',3);if(big){for(let i=0;i<5;i++)g.ell(mix(a[0],b[0],i/4),mix(a[1],b[1],i/4),R(2.6),R(2.6),'M')}else{g.p(mix(a[0],b[0],.3),mix(a[1],b[1],.3),'E',4);g.p(mix(a[0],b[0],.7),mix(a[1],b[1],.7),'E',4)}if(!o.chains){chain(T(82+hx*.5,160+bob+hy*.5),T(72+hx*.4+sin(w)*4,226),0);chain(T(108,322),T(122+sin(w)*3,350),0);chain(T(256,322),T(272+sin(w)*3,350),0)}}
  // đầu
  g.poly([[100,96],[84,88],[66,96],[50,122],[32,146],[29,160],[36,171],[52,172],[72,156],[98,144],[108,122]].map(p=>Hd(...p)),'T',{f:sp(0)});g.poly([[84,90],[68,98],[54,122],[38,146],[46,148],[66,126],[84,108]].map(p=>Hd(...p)),'T',{e:0,f:()=>4});
  g.ell(...Hd(37,158),R(3.4),R(2.6),'K',{e:0,f:()=>0});{const a=Hd(38,169),b=Hd(62,156);g.line(...a,...b,'K',1);if(big)g.line(a[0],a[1]+1,b[0],b[1]+1,'K',1)}
  if(P.o>.6&&!big){const a=Hd(40,176);g.cap(...Hd(74,164),...a,R(8),R(6),'T',{d:-1})}
  if(big){g.line(...Hd(98,142),...Hd(74,154),'K',1);g.line(...Hd(74,154),...Hd(56,170),'K',1);g.line(...Hd(52,146),...Hd(66,150),'T',2);g.poly([Hd(56,118),Hd(70,108),Hd(86,114),Hd(70,116)],'T',{e:0,f:()=>1})}{const e=Hd(70,122);if(big){g.poly([Hd(60,123),Hd(68,117),Hd(80,119),Hd(76,126),Hd(66,127)],'K',{f:()=>0});g.poly([Hd(64,123),Hd(70,120),Hd(77,121),Hd(71,124)],'E',{e:0,f:()=>4})}else{g.p(e[0]-1,e[1],'K',0);g.p(e[0],e[1],'E',4);g.p(e[0]+1,e[1],'E',3)}}
  for(const[a,b,c,d]of[[100,98,126,84,0],[96,104,118,110,-1]])g.poly([Hd(a,b),Hd(c,d-8),Hd(c-2,d+5)],'T',{f:()=>2});
  {const L=[[84,98],[78,112],[84,126],[76,140]];for(let i=0;i<3;i++)g.line(...Hd(...L[i]),...Hd(...L[i+1]),'E',3)}
  // sừng: hai nhánh từ trán ôm thành vòng; nhánh phụ chĩa ra ngoài. Khi mở vòng, đỉnh tách ra và khí trào lên
  const cx=76,cy=44,rr=50,gap=P.B?.62:o.gap||.05,horn=(s,d)=>{const base=s<0?[64,100]:[92,98],Q=[Hd(...base)];const a0=PI/2-s*.62,a1=-PI/2+(s<0?-TAU+PI*1:0);for(let i=0;i<=14;i++){const u=i/14,a=s>0?mix(PI/2-.5,-PI/2+gap,u):mix(PI/2+.5,PI*1.5-gap,u);Q.push(Hd(cx+cos(a)*rr,cy+sin(a)*rr))}
   g.tube(Q,u=>max(.9,R(8.4-u*4.6)),'P',{n:big?120:60,f:(t,u,of,s_,X,Y)=>cl(t+d-(floor(s_/(big?S*9:3))%3===0?1:0)-(r2(X/2,Y/2)<.12?1:0),1,4)});
   for(const[u,L_,b]of[[.2,34,.5],[.42,40,.12],[.66,26,-.3]]){const a=s>0?mix(PI/2-.5,-PI/2+gap,u):mix(PI/2+.5,PI*1.5-gap,u),x=cx+cos(a)*rr,y=cy+sin(a)*rr;g.tube([Hd(x,y),Hd(x+s*L_*.55,y-L_*(.1+b*.5)),Hd(x+s*L_*.8,y-L_*.75)],v=>max(.6,R(5-v*3.6)),'P',{n:20,f:t=>cl(t+d,1,4)})}};
  horn(1,-1);horn(-1,0);
  return{ring:Hd(cx,cy),rr:R(rr)}}
 const cell=k=>{const P=pose(k),g=new Px(100,96),{ring,rr}=draw(g,54,88,.214,P);
  g.out('EF');if(P.B||P.up){const n=P.B?46:18;for(let i=0;i<n;i++){const r=sqrt(r2(i,1))*rr*.82,a=r2(i,2)*TAU;g.p(ring[0]+cos(a)*r,ring[1]+sin(a)*r,'E',i%3?3:4)}}
  // mảnh đá treo quanh thân
  for(const[a,b,r]of[[88,30,2.2],[94,46,1.5],[8,60,1.8],[84,16,1.3]])g.ell(a,b+(P.b?1:0),r,r*.8,'T',{f:t=>max(1,t)});
  return g};
 return{draw,cell}})();
PXK.boss_season=PXH.cell;
// Tranh bìa của Thái Hư (Bảng Anh Hùng). Một luồng sáng duy nhất đi ra từ Vết Nứt nằm trọn trong vòng sừng, như con mắt đang mở; năm sợi xích căng ra ngoài khung; một chiến binh cầm đèn đứng trên mảnh đất trôi để thấy nó lớn tới đâu
const PXC=(()=>{const{Px,hero,pal,foeKit:{r2,pose}}=PXK,{sin,cos,PI,abs,min,max,floor,round,hypot,sqrt,atan2}=Math,mix=(a,b,t)=>a+(b-a)*t,cl=(v,a,b)=>v<a?a:v>b?b:v,TAU=PI*2,B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
 // sáu bậc trời, từ mép tối tới lõi sáng; chuyển bậc bằng lưới chấm
 const SKY=["#07060f","#0e0b1e","#191234","#2a1b54","#452a86","#6d44c0","#a377ee","#dcbcff","#fff8ff"],hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
 const memo={};
 function paint(W,H){const key=W+"x"+H;if(memo[key])return memo[key];const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d",{willReadFrequently:true}),S=max(.3,min(H,W*1.05)*.0037),D=x.createImageData(W,H),d=D.data;
  // chỗ của vòng sừng: hơi lệch phải, một phần ba trên
  const ox=W*.44+S*104,oy=H*.315+S*311,g=new Px(W,H);
  // xích căng từ gông cổ ra khỏi khung, nằm sau đầu
  const link=(A,B)=>{const l=hypot(B[0]-A[0],B[1]-A[1]),n=round(l/(S*15)),ux=(B[0]-A[0])/l,uy=(B[1]-A[1])/l;for(let i=0;i<=n;i++){const X=mix(A[0],B[0],i/n),y=mix(A[1],B[1],i/n);if(i%2)g.cap(X-ux*S*6,y-uy*S*6,X+ux*S*6,y+uy*S*6,S*2.6,S*2.6,"M",{f:t=>max(1,t-1)});else g.ell(X,y,S*7.4,S*5.4,"M",{f:(t,u,v)=>u*u+v*v<.2?"K0":max(1,t-1)})}};
  const nk=(X,y)=>[ox+(X-180)*S,oy+(y-355)*S];for(const[a,b]of[[nk(76,158),[-6,H*.6]],[nk(84,166),[-6,H*.86]],[nk(104,172),[W*.3,H+8]],[nk(120,172),[W*.62,H+8]],[nk(136,170),[W+8,H*.93]]])link(a,b);
  const{ring:[cx,cy],rr}=PXH.draw(g,ox,oy,S,{...pose(0),o:.1,w:.9},{chains:1,mane:1.7,gap:.05});
  const put=(i,h)=>{const v=hex(h);d[i*4]=v[0];d[i*4+1]=v[1];d[i*4+2]=v[2];d[i*4+3]=255},M=min(W,H);
  const rift=y=>{const t=(y-cy)/(M*.62);return abs(t)>1?0:(1-t*t)*rr*.15*(.62+.38*sin(t*9+1)+.25*sin(t*23))+.4},bend=y=>cx+sin((y-cy)/M*7)*rr*.09;
  for(let y=0;y<H;y++)for(let X=0;X<W;X++){const dx=X-cx,dy=y-cy,r=hypot(dx,dy),a=atan2(dy,dx),e=max(0,abs(X-bend(y))-rift(y));
   let v=5.4*Math.exp(-r/(M*.3))+2.5*Math.exp(-e/(M*.045))*(1-min(1,abs(dy)/(M*.7)))+.5;   // hào quang và vết rách
   v+=.75*max(0,sin(a*9+sin(r*.05)*1.4))*Math.exp(-r/(M*.42));   // tia sáng
   v+=.5*sin(X*.045+y*.02+sin(y*.05)*2)*sin(y*.06-X*.018);v-=1.1*max(0,(r-M*.52)/M);if(r<rr*.94)v+=.7;
   if(rift(y)>.5&&abs(X-bend(y))<rift(y))v=8.6;const b=(B4[(y&3)*4+(X&3)]+.5)/16;put(y*W+X,SKY[cl(floor(v+b),0,8)])}
  x.putImageData(D,0,0);const q=(X,y,w,h,k)=>{x.fillStyle=k;x.fillRect(round(X),round(y),max(1,round(w)),max(1,round(h)))};
  for(let i=0;i<W*H/210;i++){const X=r2(i,1)*W,y=r2(i,2)*H;if(hypot(X-cx,y-cy)>rr*1.3)q(X,y,1,1,r2(i,3)>.75?"#cbb4ff":"#6a56a8")}
  // mảnh đất trôi ở xa, mặt hướng về Vết Nứt bắt sáng
  const shard=(X,y,w,h,near)=>{for(let j=0;j<h;j++){const t=j/h,z=w*(1-t**.8)*(.82+r2(j,X)*.3);q(X-z,y+j,z*2,1,near?(j<2?"#3a2a60":"#120d22"):j<1?"#6b50a8":"#0b0818");const s=cx>X?1:-1;q(X+(s>0?z-1:-z),y+j,1,1,near?"#7a55c8":"#54399a")}};
  for(const[a,b,w,h]of[[.08,.2,.055,.07],[.9,.13,.05,.06],[.95,.42,.06,.09],[.05,.5,.04,.06],[.2,.08,.03,.03],[.75,.05,.028,.03]])shard(a*W,b*H,w*M,h*M);
  // ánh sáng của tranh: càng xa vòng sừng càng chìm, mép quay về phía sáng thì viền tím sáng
  const N=g.m.length,t0=g.t.slice();for(let i=0;i<N;i++){if(!g.m[i]||g.m[i]==="E")continue;const X=i%W,y=i/W|0,r=hypot(X-cx,y-cy),f=r/M,b=(B4[(y&3)*4+(X&3)]+.5)/16,horn=g.m[i]==='P',v=t0[i]-(horn?.9:.35)-max(0,f-.3)*2.6,n=floor(v),z=v-n;g.t[i]=cl(n+(z>.72?1:z<.28?0:b<(z-.28)/.44?1:0),0,4);const ux=(cx-X)/(r||1),uy=(cy-y)/(r||1);let edge=0;for(const k of[1,2]){const nx=round(X+ux*k),ny=round(y+uy*k);if(nx>=0&&ny>=0&&nx<W&&ny<H&&!g.m[ny*W+nx]){edge=k;break}}if(edge&&f<.9&&r>rr*.2){g.m[i]="E";g.t[i]=cl(round((edge===1?4.4:3.2)-f*3),1,4)}}
  const im=g.img(pal("void"));x.drawImage(im,0,0);
  // vòng sừng: lõi sáng còn sót lại trước trán, bụi khí trào ra
  for(let i=0;i<90;i++){const a=r2(i,5)*TAU,r=rr*(.2+r2(i,6)*1.9);const X=cx+cos(a)*r,y=cy+sin(a)*r*.96;q(X,y,1,1,r<rr?"#fff8ff":r2(i,7)>.5?"#dcbcff":"#a377ee")}
  // khoảng tối phía dưới cho tên
  for(let y=floor(H*.8);y<H;y++)for(let X=0;X<W;X++){const v=(y-H*.8)/(H*.2)*1.5+((X&1)===(y&1)?.1:0);if((B4[(y&3)*4+(X&3)]+.5)/16<v)q(X,y,1,1,"#07060f")}
  // chiến binh cầm đèn trên mảnh đất gần
  const gx=W*.15,gy=H*.7;shard(gx,gy,M*.13,M*.12,1);const hm=hero(0);{const P=pal("fire"),h=document.createElement("canvas");h.width=hm.w;h.height=hm.h;const k=h.getContext("2d");for(let i=0;i<hm.m.length;i++){const m=hm.m[i];if(!m)continue;const X=i%hm.w,y=i/hm.w|0,free=!hm.m[i+1];k.fillStyle=m==="E"||m==="F"?P[m][hm.t[i]]:free?"#a377ee":(m==="C"?["#1a0c1c","#34122a","#5a1f34","#7a2c3a","#9a4048"]:["#07060f","#0e0b1e","#191234","#2a1b54","#3a2a60"])[hm.t[i]];k.fillRect(X,y,1,1)}const s=M>120?1:.5;x.imageSmoothingEnabled=false;x.drawImage(h,round(gx-18*s),round(gy-35*s),h.width*s,h.height*s);if(s===1){for(let i=0;i<60;i++){const a=r2(i,8)*TAU,r=r2(i,9)*9;q(gx-6+cos(a)*r,gy-10+sin(a)*r,1,1,r<4?"#ffc94e":"#7a3a20")}x.drawImage(h,round(gx-18),round(gy-35))}}
  return memo[key]=c}
 return{paint}})();
