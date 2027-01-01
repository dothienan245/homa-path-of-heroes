// Chặng 6: sáu tranh hồ sơ kiểu bìa sách. Mỗi tranh một nguồn sáng, một ý, người luôn là chủ thể; khuôn mặt để trống. Vẽ trong khung 150 × 200 rồi phóng vừa khít chỗ hiện.
// Màu tự do theo tính chất từng phe, không theo bảng màu của trận. paint(khoá, W, H) → canvas, giữ lại theo cỡ
const PXV=(()=>{
 const{Px,foeKit:{r2}}=PXK,TAU=Math.PI*2,{sin,cos,PI,abs,min,max,floor,round,hypot,sqrt,atan2,exp}=Math,mix=(a,b,t)=>a+(b-a)*t,cl=(v,a,b)=>v<a?a:v>b?b:v,B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],bay=(x,y)=>(B4[(y&3)*4+(x&3)]+.5)/16,hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),q=(v,a,b)=>cl((v-a)/(b-a),0,1);
 function stage(W,H,f=.4){const S=max(W/150,H/200),ox=(W-150*S)/2,oy=(H-200*S)*f,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d",{willReadFrequently:true}),T=(a,b)=>[ox+a*S,oy+b*S],L=P=>P.map(p=>T(...p)),R=r=>r*S,g=new Px(W,H);
  const spl=(P,n=8)=>{const o=[],k=P.length;for(let i=0;i<k;i++)for(let j=0;j<n;j++){const t=j/n,a=P[(i+k-1)%k],b=P[i],d=P[(i+1)%k],e=P[(i+2)%k];o.push([0,1].map(z=>.5*(2*b[z]+(d[z]-a[z])*t+(2*a[z]-5*b[z]+4*d[z]-e[z])*t*t+(3*b[z]-a[z]-3*d[z]+e[z])*t*t*t)))}return o};
  const K={W,H,S,c,x,T,g,R,L,
   // trời: ramp màu từ tối tới sáng, f(a, b) trong khung 150 × 200 trả về bậc
   sky(ramp,fn){const D=x.createImageData(W,H),rs=ramp.map(hex);for(let y=0;y<H;y++)for(let X=0;X<W;X++){const v=rs[cl(floor(fn((X-ox)/S,(y-oy)/S,X,y)+bay(X,y)),0,rs.length-1)],i=(y*W+X)*4;D.data[i]=v[0];D.data[i+1]=v[1];D.data[i+2]=v[2];D.data[i+3]=255}x.putImageData(D,0,0)},
   dot(a,b,w,h,k){const[X,Y]=T(a,b);x.fillStyle=k;x.fillRect(round(X),round(Y),max(1,round(w*S)),max(1,round(h*S)))},px(a,b,k,n=1){const[X,Y]=T(a,b);x.fillStyle=k;x.fillRect(round(X),round(Y),n,n)},
   shape(P,k,sm){const Q=L(sm?spl(P):P);x.fillStyle=k;let a=1e9,b=-1e9;for(const p of Q){a=min(a,p[1]);b=max(b,p[1])}for(let y=max(0,floor(a));y<=min(H-1,b);y++){const xs=[];for(let i=0,j=Q.length-1;i<Q.length;j=i++){const[xi,yi]=Q[i],[xj,yj]=Q[j];if(yi>y+.5!==yj>y+.5)xs.push((xj-xi)*(y+.5-yi)/(yj-yi)+xi)}xs.sort((p,r)=>p-r);for(let i=0;i+1<xs.length;i+=2)x.fillRect(round(xs[i]),y,max(1,round(xs[i+1])-round(xs[i])),1)}},
   // hình của người: khối trơn, khối cong
   poly(P,m,o={}){const Q=L(P);g.poly(Q,m,{e:o.e??1,f:o.f?(u,v,X,Y)=>o.f(u,v,(X-ox)/S,(Y-oy)/S):undefined});return K},blob(P,m,o={}){return K.poly(spl(P),m,o)},
   ell(a,b,r,s,m,o={}){const[X,Y]=T(a,b);g.ell(X,Y,R(r),R(s),m,{e:o.e??1,f:o.f?(t,u,v,xx,yy)=>o.f(t,u,v,(xx-ox)/S,(yy-oy)/S):undefined});return K},cap(a,b,d,e,r,s,m,o={}){g.cap(...T(a,b),...T(d,e),max(.6,R(r)),max(.5,R(s)),m,{e:o.e??1,d:o.d,f:o.f});return K},
   tube(P,r,m,o={}){g.tube(L(P),u=>max(.55,R(r(u))),m,{n:o.n||60,e:o.e??1,f:o.f});return K},line(a,b,d,e,m,t){g.line(...T(a,b),...T(d,e),m,t);return K},p(a,b,m,t){g.p(...T(a,b),m,t);return K},
   // vải: nếp chạy theo hướng (dx, dy), mặt sáng ở phía lx
   cloth(o={}){const a=o.a??1.4,w=o.w||9,ph=o.ph||0,b=o.b??2.4,k=o.k??1.5;return(u,v,X,Y)=>{const s=(X*sin(a)-Y*cos(a))/w+sin(Y*.05+X*.03+ph)*.9,z=s-floor(s),n=b+k*((o.lx??0)<.5?.5-u:u-.5)*1.6-v*(o.v??.6)+(z<.16?-1:z<.3?-.4:z>.82?.7:0);return cl(floor(n+bay(floor(X*S),floor(Y*S))*.9),o.lo??0,4)}},
   // ánh sáng: xa nguồn thì chìm; mép quay về nguồn thì viền sáng bằng vật liệu rim
   light(a,b,o={}){const[cx,cy]=T(a,b),N=W*H,t0=g.t.slice(),m0=g.m.slice(),M=200*S,sk=o.skip||"";for(let i=0;i<N;i++){const m=m0[i];if(!m||sk.includes(m))continue;const X=i%W,y=i/W|0,dx=cx-X,dy=cy-y,r=hypot(dx,dy)||1,f=r/M;let v=t0[i]-(o.dark||0)-max(0,f-(o.near??.3))*(o.fall??3);const n=floor(v),z=v-n;g.t[i]=cl(n+(z>.7?1:z<.3?0:bay(X,y)<(z-.3)/.4?1:0),0,4);
     if(o.rim&&f<(o.far??1)){let e=0;for(let k=1;k<=(o.w||2);k++){const X2=round(X+dx/r*k),Y2=round(y+dy/r*k);if(X2>=0&&Y2>=0&&X2<W&&Y2<H&&!m0[Y2*W+X2]){e=k;break}}if(e){g.m[i]=o.rim;g.t[i]=cl(round((e===1?4.3:3.1)-f*(o.rf??3)),1,4)}}}return K},
   put(pal){x.drawImage(g.img(pal),0,0);g.m.fill("");g.t.fill(0);return K}};return K}
 const SKIN=['#2a1410','#6a3524','#a8623c','#e09a62','#ffd9a0'],GOLD=['#2e1c08','#7a4c12','#c08a24','#f0c048','#fff2b0'];
 // đầu người nhìn chếch: cổ, tai, mặt trơn chỉ có hai mặt sáng tối. s = 1 nhìn sang phải, −1 sang trái
 const head=(K,x,y,s,k=1,o={})=>{const m=o.m||'S',P=(a,b)=>[x+a*s*k,y+b*k];K.poly([P(-6.4,7),P(5,10),P(5.4,16),P(9,21),P(-1,24),P(-11,21),P(-7,15)],m,{f:(u,v)=>v<.5?0:u>.6?2:1});K.blob([P(-9,-10),P(2,-15),P(11,-9),P(12.4,0),P(11,9),P(5.4,16),P(0,16.4),P(-6,10),P(-10,1)],m,{f:(u,v)=>{const w=s>0?u:1-u;return w>.62?(v>.78?2:3):w>.36?2:1}});if(!o.noEar)K.ell(...P(-6.6,2.4),2.6*k,4*k,m,{f:t=>max(1,t-1)});return P};

 // Tỉ lệ người, tính theo chiều cao đầu Hh = 35k: vai rộng khoảng 2,2 Hh; vai tới khuỷu 1,55 Hh; khuỷu tới cổ tay 1,25 Hh; nắm tay 0,4 Hh. Tay chỉ gập ở khuỷu, đoạn nào chĩa về phía người xem thì ngắn lại.
 // joints ghi lại các khớp để tệp thử đo lại
 const joints=[],arm=(K,A,E,Z,k,m,o={})=>{joints.push([A,E,Z,k]);const[p,e,w]=o.r||[8.4,7,4.6],f=o.f,mid=(a,b,d)=>{const x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return[(a[0]+b[0])/2-y/l*d,(a[1]+b[1])/2+x/l*d]},g=(E[0]-A[0])*(Z[1]-E[1])-(E[1]-A[1])*(Z[0]-E[0])>0?1:-1;
  K.tube([A,mid(A,E,-g*1.2*k),E],u=>(p+(e-p)*u)*k,m,{n:50,f});K.tube([E,mid(E,Z,-g*1.6*k),Z],u=>(u<.3?mix(e,e*1.04,u/.3):mix(e*1.04,w,(u-.3)/.7))*k,m,{n:50,f});if(o.cuff)K.cap(...[0,1].map(i=>mix(E[i],Z[i],o.cuff[1])),...Z,(o.cuff[2]||w+1)*k,(w+.4)*k,o.cuff[0],{f:o.cuff[3]})};
 // bàn tay nắm quanh một vật có trục g: lòng tay, bốn ngón xếp dọc trục, ngón cái vắt qua. d = 1 hoặc −1: phía đầu ngón
 const grip=(K,x,y,g,k,d=1,m='S')=>{const c=cos(g),n=sin(g),Q=(a,b)=>[x+(a*c-b*n*d)*k,y+(a*n+b*c*d)*k];K.blob([Q(-6.4,-3.6),Q(-5.8,3.2),Q(5.4,3),Q(6.2,-3.4),Q(3,-6),Q(-3.4,-6)],m,{f:u=>u>.5?3:2});for(let i=0;i<4;i++){const a=(i-1.5)*3.15,l=[4,4.7,4.5,3.6][i];K.cap(...Q(a,-3.2),...Q(a,l),1.75*k,1.55*k,m,{f:t=>min(4,t+1)})}K.cap(...Q(-6,-4),...Q(-2.6,1.2),1.8*k,1.5*k,m,{f:t=>min(4,t+1)})};
 const cl2=(K,o)=>(t,u,q_,s_,X,Y)=>K.cloth(o)(0,0,X/K.S,Y/K.S),flesh=(t,u,o)=>o>.4?max(1,t-1):t;

 // ===== Hỏa: người giữ lửa. Cả bức chỉ có một nguồn sáng là ngọn lửa trong lồng ôm trước ngực; khăn quàng bốc lên thành cổng lửa =====
 function fire(W,H){const K=stage(W,H,.3),{T,S}=K;
  K.sky(['#12060e','#240a16','#43101c','#701a1e','#a92c1e','#de5420','#ff8a30','#ffc052','#fff0b0'],(a,b)=>{const d=hypot(a-75,(b-118)*.92),t=atan2(b-118,a-75);let v=.7+3.2*exp(-d/46);const r=hypot(a-75,b-66),A=atan2(b-66,a-75);// vầng lửa tròn sau đầu, mép là những lưỡi lửa liếm lên
   {const lick=9*max(0,sin(A*9+b*.03))**2+6*max(0,sin(A*5+1.4))**2,up=max(0,-sin(A))*(10+9*sin(a*.35+sin(b*.12)*1.6)),e=(r-(40+lick*.7+up))/11;if(e<1)v=max(v,e<0?mix(6.9,5,q(r,8,44))-(r2(floor(A*14),floor(r/6))>.8?.5:0):4.9-e*2.4)}
   for(const s of[-1,1])for(let j=0;j<2;j++){const y=q(b,16+j*16,158),c=75+s*(66-j*12)*sin(PI*(.2+y*.62))+sin(b*.07+j*2+s)*3,w=(15-j*3)*(.25+y*.9),e=abs(a-c)/w;if(b>16+j*16&&b<160&&e<1)v=max(v,1.6+j*.8+(1-e)*3.6)}
   return v-1.6*q(b,160,205)-1*q(abs(a-75),52,80)});
  for(let i=0;i<70;i++){const a=8+r2(i,1)*134,b=4+r2(i,2)*165;K.px(a,b,r2(i,3)>.6?'#ffe08a':'#ff8a30',r2(i,4)>.86&&S>.8?2:1)}
  const C={lx:.2,w:10,b:2.1};
  // thân áo, khăn quấn ngực, tay ôm lồng
  K.blob([[54,92],[75,86],[96,92],[113,103],[113,140],[118,214],[32,214],[37,140],[37,103]],'C',{f:K.cloth({a:1.35,w:11,b:1.6,k:.4,v:.3})});
  K.poly([[58,88],[75,112],[92,88],[84,84],[75,98],[66,84]],'W',{f:(u,v)=>v<.4?3:2});K.poly([[75,110],[79,214],[70,214]],'C',{e:0,f:u=>u<.5?1:0});
  
  const P=head(K,75,64,1,1.22);
  // mái tóc búi cao, dải buộc trán
  K.blob([P(-12,-3),P(-12,-14),P(-2,-20),P(9,-17),P(13,-9),P(6,-10),P(0,-8),P(-4,-3),P(-6,9),P(-10,10)],'H',{f:(u,v,X)=>floor(X*.9+v*6)%3===0?1:u>.5?3:2});K.ell(70,37,8,8,'H',{f:(t,u,v,X)=>floor(X)%3===0?1:t});K.cap(63,43,77,43.6,2.4,2.4,'G');K.tube([P(-11,-8),P(0,-10.6),P(12.6,-7)],()=>1.9,'C',{f:t=>min(4,t+1)});
  K.tube([P(-11,-7),[50,62],[40,54],[26,60]],u=>2.6-u*1.4,'C',{f:t=>min(4,t+1)});K.tube([P(-11,-6),[52,70],[43,68],[32,78]],u=>2.2-u*1.2,'C');
  // khăn quàng: hai lớp trùm vai rồi bay ngược lên nối vào cổng lửa
  K.tube([[48,96],[60,101],[77,103],[94,97],[103,90]],u=>7.5+sin(PI*u)*2.6,'C',{f:(t,u,o,s)=>floor(s/(4*S)+o*1.6)%3===0?max(1,t-1):min(4,t+1)});
  // lồng lửa
  K.ell(75,142,21,25,'F',{e:0,f:(t,u,v)=>hypot(u,v)<.55?4:hypot(u,v)<.8?3:2});for(let i=0;i<34;i++){const j=i/34;K.ell(75+sin(j*7)*3*(1-j),156-j*34,8.4*(1-j)**.8*(.8+.2*sin(j*16)),1.6,'F',{e:0,f:()=>j<.55?4:3})}
  for(const a of[-19,-7,7,19])K.tube([[75+a*.45,114],[75+a*1.05,130],[75+a*1.05,154],[75+a*.62,170]],()=>1.5,'G',{e:0,f:t=>max(1,t-1)});K.cap(62,170,88,170,3.4,3.4,'G');K.cap(64,114,86,114,3,3,'G');K.ell(75,107,4.6,4.6,'G',{f:(t,u,v)=>hypot(u,v)<.5?0:t});
  // hai cánh tay vòng ra ôm lồng, bàn tay đỡ hai bên
  for(const s of[-1,1]){arm(K,[75+s*36,108],[75+s*49,156],[75+s*27,157],1.22,'C',{r:[9.4,8.2,6.2],f:cl2(K,{a:1.9*s,w:7,b:2.2,k:0,v:0}),cuff:['W',.72,5]});grip(K,75+s*20.5,153,PI/2,1.22,s)}
  K.light(75,140,{rim:'F',near:.2,fall:2.6,skip:'FG',far:.62,rf:2.4,w:2});K.put({S:SKIN,H:['#0c0608','#1e0f12','#3a1c1a','#6e3420','#c8702c'],C:['#24060c','#5a1016','#96201c','#d2461e','#ff9238'],W:['#3a1a14','#80462c','#c0804c','#ecb878','#ffeab8'],D:['#0c0508','#1c0b0e','#341414','#5a2418','#96441e'],G:GOLD,F:['#a02c10','#e25a1a','#ff9a34','#ffd460','#fffbe0']});
  for(let i=0;i<26;i++){const t=r2(i,8),a=75+(r2(i,6)-.5)*(18+t*70),b=112-t*100;K.px(a,b,'#fff0b0',t<.3&&S>.8?2:1)}return K.c}

 // ===== Thủy: người lái đò. Trăng rất lớn sau vành nón, dải lưng san hô bay ngang, con sóng cuộn ôm lấy thuyền =====
 function water(W,H){const K=stage(W,H,.35),{S}=K;
  K.sky(['#050d22','#08183a','#0c2a58','#124478','#1c6a96','#46a0b4','#9cd6cc','#f2f7de'],(a,b)=>{const r=hypot(a-79,b-66);if(r<50)return 7.2-(r2(floor(a/7),floor(b/5))>.8?.7:0)-(r2(floor((a+3)/12),floor(b/9)+4)>.82?.8:0)-max(0,(b-92))/60;return 1+2.8*exp(-(r-50)/26)+.7*sin(b*.16+sin(a*.05)*2)*q(b,60,110)-.4*q(b,60,0)});
  for(let i=0;i<46;i++)K.px(r2(i,1)*150,r2(i,2)*96,i%4?'#5f93ac':'#d6efe4');
  // mây mỏng vắt qua trăng
  for(const[a,b,l]of[[10,44,46],[88,98,62],[104,30,40],[0,86,40]])for(let j=0;j<3;j++)K.dot(a+j*5,b+j*2,l-j*11,1,j?'#124478':'#1c6a96');
  // nước xa và vệt trăng
  for(let y=128;y<200;y++)for(let i=0;i<7;i++){const w=(y-120)*.5*(.4+r2(i,y)*.8),c=79+(r2(y,i)-.5)*(y-112)*.9;if(r2(i*3,y)>.45)K.dot(c-w/2,y,w,1,r2(y,i+9)>.55?'#9cd6cc':'#46a0b4')}
  // thân người
  K.blob([[56,102],[75,95],[92,101],[106,114],[112,146],[120,210],[34,210],[42,146],[44,114]],'C',{f:K.cloth({a:1.3,w:10,b:2.1,k:1.3,lx:1,v:.4})});
  K.poly([[62,98],[76,122],[94,99],[86,95],[77,110],[70,95]],'W',{f:u=>u>.5?4:3});
  // dải lưng san hô
  K.cap(40,166,114,168,7,7,'R',{f:(t,u)=>floor(u*17)%4===0?max(1,t-1):t});for(const[y,l,p]of[[168,58,0],[176,48,1.8]])K.tube([[44,y],[28,y-6],[12,y-2-6*sin(p)],[-4,y-16],[-20,y-10]],u=>7-u*3,'R',{n:80,f:(t,u,o,s)=>floor(o*2.2+s*.05+p)%2?t:max(1,t-1)});
  const P=head(K,79,76,1,1.02,{});
  // bím tóc dài, nón rộng vành che nửa trên khuôn mặt
  K.tube([[70,82],[63,98],[60,116],[64,134],[58,150]],u=>5-u*1.8,'H',{n:70,f:(t,u,o,s)=>(floor(s/(4.4*S)+abs(o)*1.2)%2)?t:max(0,t-1)});K.cap(57,150,57,158,2.6,3.4,'R');
  K.poly([[35.6,72],[56.6,54],[78.5,36],[83.5,36],[103.7,52],[123.8,68],[107.0,77],[80.2,81],[53.3,79]],'Y',{f:(u,v,X,Y)=>{const a=atan2(Y-30,X-81);return(floor(a*22)%3===0?-1:0)+(u>.62?4:u>.32?3:2)-(v>.86?1:0)}});K.poly([[35.6,72],[53.3,79],[80.2,81],[107.0,77],[123.8,68],[107.0,80],[80.2,85],[52.4,83]],'Y',{e:0,f:()=>0});K.poly([[66,83],[93,82],[91,88],[68,88]],'S',{e:0,f:()=>0});K.tube([[66,84],[72,102],[86,102],[93,84]],()=>1.1,'R',{f:t=>3});
  // tay phải nắm sào, tay trái giữ vành nón
  // cổ áo vắt chéo che chân cổ
  K.tube([[64,95],[70,103],[79,113]],()=>3,'C',{f:t=>min(4,t+1)});K.tube([[93,95],[88,103],[78,114]],()=>3,'C',{f:t=>min(4,t+1)});
  arm(K,[99,107],[135,128],[112,91],1.02,'C',{r:[9.6,8,5.4],f:cl2(K,{a:2.4,w:7,b:2.6,k:0,v:0}),cuff:['W',.8,5.6]});grip(K,108,82,-.32,1.05,1);
  arm(K,[53,110],[37,152],[27,117],1.02,'C',{r:[9.4,8.4,5.2],f:cl2(K,{a:1.1,w:7,b:1.8,k:0,v:0}),cuff:['W',.8,5.4]});K.cap(15,206,31,14,1.8,1.6,'O',{f:t=>t});grip(K,23.4,108,-1.488,1.05,1);
  K.light(79,62,{rim:'Z',near:.35,fall:1.6,skip:'',far:.95,rf:1.6,w:2});K.put({S:['#2c1a24','#6a3e44','#a66e62','#dca888','#fde0b8'],H:['#050a16','#0c1a30','#183254','#2c5a80','#6aa4b8'],C:['#081430','#10285a','#1a4688','#2c72b2','#66b4d2'],W:['#2a4a66','#5c8aa0','#9cc6cc','#d8eee2','#ffffff'],R:['#4a1020','#98263a','#dc4a48','#ff8262','#ffc49a'],Y:['#2a2024','#5e4a3c','#97805a','#ccb880','#f6ecbe'],O:['#1a1218','#3c2a26','#6a4c38','#a07c54','#d8bc88'],Z:['#1c6a96','#46a0b4','#9cd6cc','#d6f2dc','#fffff0']});
  // con sóng lớn bên phải cuộn vào, sóng thấp trước thân
  const G=K.g,wave=(f,m,ph)=>{for(let X=0;X<W;X++){const a=(X-(W-150*S)/2)/S,top=f(a),Y0=K.T(a,top)[1];for(let y=max(0,round(Y0));y<H;y++){const v=y-Y0,s=sin(a*.09+v/S*.07+ph)+sin(a*.031-v/S*.11+ph*2)*.7;G.m[y*W+X]=m;G.t[y*W+X]=v<1.5?4:v<4*S?3:cl(floor(1.7+s*.8+bay(X,y)*.8-v/S*.012),0,3)}}};
  wave(a=>172+sin(a*.075+1)*5+sin(a*.19)*2-14*exp(-(((a-150)/22)**2)),'A',0);
  {const Q=[[154,210],[150,186],[149,162],[138,146],[122,142],[113,150],[117,158],[124,154],[133,160],[137,172],[131,192],[116,212]];K.blob(Q,'A',{f:(u,v,X,Y)=>{const s=sin(X*.12-Y*.09)+sin(Y*.05+X*.2)*.6;return cl(floor(2+s*.9+(u<.3?.8:0)),1,4)}});for(let i=0;i<40;i++){const t=i/39,a=mix(154,110,t**.8)+(r2(i,1)-.5)*7,b=mix(172,146,sin(t*PI*.62))+(r2(i,2)-.3)*8;K.ell(a,b,1.5+r2(i,3)*2.8,1.4+r2(i,4)*2,'F',{e:0,f:t_=>max(3,t_)})}for(const[a,b]of[[112,152],[116,160],[109,157],[122,163],[106,150]])K.cap(a,b,a-3,b+4,1.7,1.1,'F',{f:()=>4})}
  wave(a=>187+sin(a*.1+4)*4+sin(a*.23+1)*1.6,'B',2);
  K.put({A:['#0a2244','#113c68','#1c6a90','#4aaab4','#e2f8ec'],B:['#071a36','#0d2e54','#154e78','#328a9c','#d2f2e6'],F:['#46a0b4','#7cc4c4','#b4e2d6','#e8faf0','#ffffff']});
  for(let i=0;i<34;i++)K.px(98+r2(i,5)*52,126+r2(i,6)*40,'#f2fff4',r2(i,7)>.8&&S>.8?2:1);return K.c}

 // ===== Mộc: người gác rừng. Nắng rọi xuống khe rừng già, một chú chim đậu lên ngón tay; dương xỉ ôm khung =====
 function wood(W,H){const K=stage(W,H,.3),{S}=K;
  K.sky(['#04120e','#08231a','#0f3c26','#1c5c30','#3a8238','#74aa40','#bcd45a','#f6f4a4'],(a,b)=>{let v=1.1+3.6*exp(-hypot(a-108,(b-10)*.8)/46);for(const[o,w,k]of[[0,.075,1.8],[.2,.05,1.3],[-.21,.045,1.2],[.42,.04,.9]]){const t=atan2(b+34,a-124)-(PI*.66+o),e=abs(t)/w;if(e<1)v+=k*(1-e*e)*(1-b/260)}return v+.35*sin(a*.3+b*.21)*sin(b*.17-a*.12)-.9*q(b,120,200)});
  // thân cây cổ thụ, xa tới gần
  const trunk=(x,w,k,hi,sd)=>{for(let b=-4;b<204;b++){const z=w*(1+.5*exp(-b/16)+.75*exp(-(204-b)/20))+sin(b*.1+sd)*1.2;K.dot(x-z,b,z*2,1.2,k);K.dot(x+z-1.6,b,1.4,1.2,hi);if(r2(b>>1,sd)>.55)K.dot(x-z*.7+r2(b,sd+1)*z*1.2,b,1,2,hi)}};
  trunk(58,5,'#1c5c30','#3a8238',1);trunk(92,4,'#1c5c30','#74aa40',2);trunk(30,9,'#0f3c26','#2c6e34',3);trunk(128,8,'#0f3c26','#4a8e38',4);trunk(6,15,'#08231a','#1c5c30',5);trunk(152,13,'#08231a','#2c6e34',6);
  for(let i=0;i<150;i++){const a=r2(i,1)*150,b=r2(i,2)**2*46;K.dot(a,b,3+r2(i,3)*5,2+r2(i,4)*2,['#0f3c26','#1c5c30','#3a8238','#74aa40'][floor(r2(i,5)*4)])}
  // áo choàng lá: nhiều hàng lá xếp từ dưới lên
  K.blob([[48,98],[70,88],[94,96],[116,116],[132,160],[138,214],[4,214],[12,160],[28,116]],'C',{f:K.cloth({a:1.45,w:12,b:1.4,k:1,lx:1,v:.2})});
  for(let r=7;r>=0;r--){const y=108+r*13.5,w=30+r*8.4,n=6+r;for(let i=0;i<=n;i++){const u=i/n,a=71+(u-.5)*2*w+(r%2)*3,b=y+abs(u-.5)*17+r2(i,r)*3,l=15+r2(i,r+9)*4,d=(u-.5)*7;K.poly([[a-5.4,b-5],[a+5,b-6],[a+6+d*.3,b+l*.5],[a+d,b+l],[a-5+d*.3,b+l*.55]],r2(i,r+20)>.82?'L':'C',{f:(p,v,X,Y)=>abs(X-(a+d*v))<.7?1:cl((X>a+d*v?3:2)+(u>.62?1:0)-(r>5?1:0),1,4)})}}
  // mũ trùm sâu
  K.blob([[45,106],[42,76],[52,46],[74,31],[92,40],[102,64],[103,88],[94,106],[72,114]],'C',{f:(u,v,X,Y)=>cl(floor((u>.72?3.4:u>.4?2.3:1.4)+sin(X*.18+Y*.12)*.6+bay(floor(X*S),floor(Y*S))*.6),1,4)});
  K.blob([[59,98],[57,74],[65,56],[82,51],[93,63],[95,84],[89,100],[72,106]],'K',{f:()=>0});{const P=head(K,77,78,1,1.24,{noEar:1});K.blob([P(-13,-2),P(-10,-16),P(4,-18),P(14,-8),P(9,-9),P(2,-8),P(-4,1),P(-7,14),P(-11,14)],'H',{f:(u,v,X)=>floor(X*.8+v*5)%3?1:2});K.tube([P(-3,-9),P(-3,3),P(-8,14)],u=>1.6-u*.8,'H',{f:t=>2});}
  K.tube([[45,104],[40,76],[50,44],[74,28],[95,38],[105,64],[104,92]],()=>3,'C',{n:80,f:(t,u,o,s)=>floor(s/(3*S))%3?min(4,t+1):2});
  K.tube([[52,102],[64,110],[80,112],[96,104]],u=>6.4+sin(PI*u)*1.6,'C',{f:(t,u,o,s)=>floor(s/(5*S)+o)%3===0?max(1,t-1):t});K.ell(77,117,5,5.4,'G');K.ell(77,117,2.3,2.5,'L',{e:0});
  // tù và đeo chéo
  K.tube([[96,110],[70,140],[38,166]],()=>1.7,'O');K.tube([[22,150],[30,168],[48,176],[62,170]],u=>9.4-u*6,'B',{n:60,f:(t,u,o,s)=>u<.09?(abs(o)<.62?0:4):floor(s/(5*S))%4===0?max(1,t-1):t});
  // cánh tay đưa lên, chim đậu trên ngón
  arm(K,[108,122],[133,150],[121,105],1.2,'C',{r:[8.6,7.4,4.4],f:cl2(K,{a:2,w:6,b:2.8,k:0,v:0}),cuff:['O',.56,5]});for(let i=0;i<5;i++)K.line(118.5+i*1.1,109+i*3.6,127+i*.9,106+i*3.6,'O',4);
  K.blob([[115,104],[114,94],[119,89],[126,92],[127,102],[122,107]],'S',{f:u=>u>.45?4:3});K.cap(118,92,109,85,2.4,1.9,'S',{f:t=>min(4,t+1)});K.cap(122,92,115,84,2.2,1.7,'S');K.cap(125,95,122,87,2,1.7,'S');
  K.blob([[101,70],[106,62],[114,62],[120,68],[124,76],[116,80],[107,78]],'V',{f:(u,v)=>v>.62?4:u<.4?3:2});K.ell(106,63,5,4.7,'V');K.poly([[101,62],[95,64],[101,66]],'G');K.poly([[120,70],[136,78],[132,82],[116,78]],'V',{f:(u,v)=>v<.5?2:1});K.blob([[110,68],[118,66],[126,74],[118,76]],'V',{f:(u,v,X)=>floor(X)%3===0?1:2});K.p(104.4,62,'K',0);K.line(111,79,112,84,'G',2);K.line(115,79,115,84,'G',2);
  K.light(126,6,{rim:'Z',near:.4,fall:1.8,skip:'K',far:.86,rf:1.7,w:2});K.put({S:SKIN,H:['#0a0c08','#1a1a10','#33301a','#5a5028','#94843c'],C:['#061a12','#0f3822','#1f6032','#45903c','#9cc850'],L:['#2c1c08','#6a4410','#b07c1c','#e2b23a','#fbe88a'],K:['#030a08','#061410','#0a1e18','#102c20','#1a4030'],G:GOLD,O:['#1c1008','#442814','#744a22','#ac7a38','#e2b868'],B:['#3a3020','#7c6c48','#baa878','#e6dab0','#fffbe4'],V:['#102a4c','#1c5490','#3a8ccc','#84c8ee','#fff2d0'],Z:['#74aa40','#a4c84c','#d2e26a','#f4f2a0','#ffffe0']});
  // bụi nắng, dương xỉ gần
  for(let i=0;i<60;i++)K.px(20+r2(i,8)*124,8+r2(i,9)*150,i%3?'#e2ec86':'#fffde0');
  const fern=(x,y,a,l,k,h)=>{for(let i=0;i<l;i++){const t=i/l,b=a+t*t*(a<-PI/2?-1.1:1.1),X=x+cos(b)*i,Y=y+sin(b)*i,w=(1-t)*l*.24;K.dot(X,Y,1,1,h);if(i%2===0)for(const s of[-1,1])for(let j=0;j<w;j++)K.dot(X+cos(b+s*1.15)*j,Y+sin(b+s*1.15)*j,1,1,j>w*.7?h:k)}};
  for(const[x,y,a,l]of[[-4,204,-1.25,62],[10,208,-.95,50],[2,170,-.5,34],[152,206,-1.9,64],[140,210,-2.25,48],[154,176,-2.7,34],[62,212,-1.9,30],[92,212,-1.2,30]])fern(x,y,a,l,'#05190f','#165030');return K.c}

 // ===== Kim: người thợ rèn. Búa đang bổ xuống, tia lửa toé ra từ thỏi thép trắng; sau lưng là bánh răng khổng lồ và lò nung =====
 function metal(W,H){const K=stage(W,H,.35),{S}=K,ax=72,ay=158;
  K.sky(['#080a12','#101826','#1a2a40','#2a4460','#46688a','#7c3c1c','#d2621e','#ffa838','#fff0b8'],(a,b)=>{const d=hypot(a-ax,(b-ay)*1.1);let v=.6+1.5*exp(-hypot(a-92,b-54)/60);// bánh răng
   const R0=hypot(a-88,b-60),A=atan2(b-60,a-88)+.12,t=(sin(A*14)>.1?1:0),ro=62+t*9;if(R0<ro&&R0>46)v=2.6+(a<88?.5:-.3)-(R0<49||R0>ro-2?.9:0)-(R0>54&&R0<56?.8:0);if(R0<=46&&R0>16&&abs(sin(A*2.5))<.2)v=2.1-(a>88?.4:0);if(R0<=18)v=R0>8?2.7:1;
   const f=6.2*exp(-d/25);if(f>2.2)v=max(v,4.3+f*.62);return v});
  // lò nung và ống khói phía xa
  for(const[a,w,h]of[[4,11,120],[20,7,86],[139,12,104]]){for(let b=h>100?40:80;b<200;b++){K.dot(a-w*.5,b,w,1.2,'#0c1420');K.dot(a-w*.5,b,1.4,1.2,'#2a4460');if(b%9===0)K.dot(a-w*.5,b,w,1,'#1a2a40')}}for(const o of[1,0])for(let j=0;j<26;j++){const w=j<7?13*Math.sqrt(1-((6.6-j)/7)**2):13;if(o)K.dot(139-w/2-1.2,144+j,w+2.4,1.2,'#46688a');else K.dot(139-w/2,145+j,w,1.2,j<5?'#7c3c1c':j<11?'#d2621e':j<19?'#ffa838':'#fff0b8')}for(const a of[135.5,139,142.5])K.dot(a-.6,147,1.2,24,'#0c1420');
  // thân: tay trần bên vung búa, tạp dề da
  K.blob([[56,98],[76,92],[98,95],[114,107],[111,150],[116,212],[44,212],[47,150],[40,112]],'C',{f:K.cloth({a:1.35,w:11,b:1.8,k:1,v:.3})});
  K.poly([[60,104],[98,102],[104,140],[110,212],[50,212],[56,140]],'O',{f:(u,v,X,Y)=>cl(floor((u<.45?3:2)-(sin(X*.16+Y*.05)>.8?1:0)+bay(floor(X*S),floor(Y*S))*.7-v*.4),1,4)});K.line(62,106,56,140,'O',4);K.tube([[60,104],[64,92],[72,86]],()=>2.6,'O');K.tube([[98,102],[95,92],[88,86]],()=>2.6,'O');for(const[a,b]of[[62,107],[96,105]])K.ell(a,b,2.4,2.4,'G');K.cap(48,166,110,164,4.6,4.6,'O',{d:-1});K.ell(80,165,6,5.6,'G',{f:(t,u,v)=>hypot(u,v)<.5?0:t});
  // tay xa giữ kìm kẹp thỏi thép
  arm(K,[47,110],[24,143],[42,155],1.2,'S',{r:[8.4,6.8,4.4],f:flesh,cuff:['O',.34,5.8,(t,u)=>floor(u*4)%2?t:max(1,t-1)]});K.cap(49,155,68,158,1.6,1.4,'M');K.cap(49,160,68,162,1.6,1.4,'M');grip(K,49,157,.18,1.2,1);
  const P=head(K,76,68,-1,1.2);
  K.blob([P(-12,2),P(-13,-11),P(-6,-19),P(4,-20),P(12,-13),P(13,-6),P(6,-8),P(-2,-7),P(-6,2),P(-8,10)],'H',{f:(u,v,X,Y)=>floor(X*.7+Y*.5)%3===0?1:u<.4?3:2});for(let i=0;i<7;i++){const u=i/6;K.poly([P(-12+u*22,-12-sin(u*PI)*6),P(-10+u*24,-21-sin(u*PI)*6+(i%2)*3),P(-6+u*22,-12-sin(u*PI)*6)],'H',{f:p=>p<.5?3:2})}
  // kính thợ đẩy lên trán: đai da, hai mắt kính tròn
  K.tube([P(-12,-5),P(0,-8.6),P(12.6,-6)],()=>2.6,'O');for(const a of[2,10.4]){K.ell(...P(a,-7.4),5.4*(a>5?.8:1),5.4,'G');K.ell(...P(a,-7.4),3.4*(a>5?.8:1),3.4,'M',{e:0,f:(t,u,v)=>u+v<-.3?4:u>.2?1:2})}
  // giáp vai bạch kim ba lớp ở bên vung búa
  // cánh tay vung búa: vai cao, khuỷu gập trên đầu
  arm(K,[105,106],[135,72],[116,42],1.2,'S',{r:[9.6,7.4,4.6],f:flesh,cuff:['O',.42,6,(t,u)=>floor(u*4)%2?t:max(1,t-1)]});
  K.cap(124,44,76,11,2.8,2.8,'O');K.poly([[84,-2],[94,4],[76,34],[64,27]],'M',{f:(u,v)=>v<.25?4:u<.5?3:2});K.poly([[64,27],[76,34],[73,39],[61,32]],'M',{f:()=>4});K.poly([[84,-2],[94,4],[97,-1],[87,-7]],'M',{f:()=>1});K.poly([[73,12],[86,20],[83,25],[70,17]],'G',{f:u=>u<.5?4:3});
  grip(K,110.5,35,.602,1.2,-1);K.tube([[60,97],[76,104],[92,97]],()=>3.6,'C',{f:t=>min(4,t+1)});
  for(let i=2;i>=0;i--)K.ell(106+i*4,101+i*7,15-i*2,11-i*1,'M',{f:(t,u,v)=>v>.55?'G'+max(1,t):t});K.ell(104,97,4,3.6,'G');
  K.light(ax,ay,{rim:'F',near:.16,fall:1.5,skip:'',far:.72,rf:2,w:2});K.put({S:['#1c1420','#57343a','#95604e','#d0926a','#ffd8a6'],H:['#07080e','#141826','#2a3248','#566480','#98a8c0'],C:['#0a0e1a','#16223a','#26405e','#456a8c','#8cb4cc'],O:['#120c0c','#33201a','#5c3a28','#8e5e3a','#d09a5c'],G:GOLD,M:['#161c28','#46566c','#8496aa','#c4d2de','#ffffff'],F:['#7c3c1c','#d2621e','#ffa838','#ffd878','#fffbe6']});
  // đe và thỏi thép
  K.poly([[14,166],[112,166],[104,180],[88,184],[92,210],[40,210],[44,184],[26,178]],'M',{f:(u,v)=>v<.12?4:v<.4?2:1});K.poly([[14,166],[112,166],[110,170],[18,170]],'M',{e:0,f:u=>u>.3&&u<.7?4:3});K.poly([[62,156],[98,157],[100,165],[60,165]],'F',{f:(u,v)=>abs(u-.3)<.26?4:3});K.put({M:['#04060c','#101826','#2a4460','#7c8ca4','#ffd878'],F:['#d2621e','#ff8a28','#ffa838','#ffd878','#fffef0']});
  for(let i=0;i<120;i++){const a=-PI*(.04+r2(i,1)*.92),l=6+r2(i,2)**1.6*78,X=ax+cos(a)*l,Y=ay+sin(a)*l+l*l*.0035,n=l>40?1:3;for(let j=0;j<n;j++)K.px(X-cos(a)*j,Y-sin(a)*j,j?'#ffa838':l<30?'#fffef0':'#ffd878')}for(let i=0;i<9;i++){const a=-PI*(.08+i/8*.84);for(let j=4;j<15+(i%3)*7;j++)K.px(ax+cos(a)*j,ay+sin(a)*j,j<10?'#fffef0':'#ffd878')}
  return K.c}

 // ===== Thổ: người giữ núi. Hai tay đặt trên bia đá, sau lưng là mặt trời đỏ kẹp giữa hai vách; mọi thứ nặng và đứng yên =====
 function earth(W,H){const K=stage(W,H,.35),{S}=K;
  K.sky(['#2a1630','#4a2242','#7a3448','#b05048','#dc7c48','#f4ac5a','#fcd888','#fff6d0'],(a,b)=>{const r=hypot(a-75,b-66);if(r<42)return 6.9-q(b,66,110)*1.6-((floor(b/3)%4===0&&b>70)?.8:0);return 4.4-q(b,96,0)*3.2+1.2*exp(-(r-42)/20)+.35*sin(b*.3+sin(a*.04)*2)});
  const ridge=(y,h,k,hi,sd,step)=>{for(let X=0;X<W;X++){const a=(X-(W-150*S)/2)/S,t=y-h*(.6*abs(sin(a*.021+sd))+.3*abs(sin(a*.055+sd*2))+.12*r2(floor(a/step),sd));const Y=round(K.T(a,t)[1]);K.x.fillStyle=k;K.x.fillRect(X,Y,1,H-Y);K.x.fillStyle=hi;if(X%2)K.x.fillRect(X,Y,1,2)}};ridge(122,26,'#c0604c','#f4ac5a',.7,5);ridge(142,30,'#8a3e48','#dc7c48',2.1,7);
  // hai vách đá dựng đứng
  for(const s of[-1,1])for(let b=0;b<204;b++){const e=46-q(b,0,200)*16+r2(floor(b/9),s+4)*9+r2(b>>1,s+7)*2,x0=s<0?-30:150+30-(30+e)+0;const X=s<0?-30:150-e+4,w=s<0?30+e-4:e+30;K.dot(X,b,w,1.2,'#4a2242');const f=s<0?X+w-3:X;K.dot(f,b,3,1.2,floor(b/9)%2?'#dc7c48':'#b05048');if(b%3===0){const l=w*(.2+r2(b,s+1)*.6);K.dot(X+(w-l)*r2(b,s+2),b,l,1,'#2a1630')}for(let i=0;i<3;i++)if(r2(floor(b/14),i+s*3)>.5)K.dot(X+w*(.2+i*.27),b,1.6,1.2,'#7a3448')}
  // thân: áo dày, cổ lông
  K.blob([[48,108],[75,97],[102,108],[117,122],[118,166],[124,214],[26,214],[32,166],[33,122]],'C',{f:K.cloth({a:1.35,w:13,b:1.9,k:.9,v:.35})});
  K.poly([[56,120],[75,150],[94,120],[88,112],[75,132],[62,112]],'W',{f:u=>u<.5?4:3});
  const P=head(K,75,69,1,1.22);
  // khăn vấn, tóc bện dài qua vai
  K.blob([P(-13,-1),P(-14,-13),P(-4,-22),P(8,-20),P(14,-10),P(13,-4),P(4,-7),P(-6,-4)],'R',{f:(u,v,X,Y)=>floor((X*.5+Y*1.1)/4.4)%2?(u<.5?4:3):(u<.5?3:2)});K.ell(...P(3,-13),4,4,'G');
  K.tube([[62,72],[52,90],[50,112],[56,132],[52,152]],u=>5.4-u*1.4,'H',{n:70,f:(t,u,o,s)=>floor(s/(4.6*S)+abs(o)*1.2)%2?t:max(0,t-1)});K.cap(51,150,52,158,3.4,4,'G');
  // cổ lông thú
  for(let r=1;r>=0;r--)for(let i=0;i<19;i++){const u=i/18,a=mix(39,111,u),b=113-sin(u*PI)*13+r*8+(i%3)*2;if(a>66&&a<84&&r)continue;K.poly([[a-5,b-7],[a+5,b-7],[a+(u-.5)*9,b+9+(i%2)*4]],'W',{f:(p,v)=>v<.3?4:i%2?3:2})}
  // bia đá trước người
  K.poly([[46,160],[54,152],[96,152],[104,160],[108,214],[42,214]],'T',{f:(u,v,X,Y)=>cl((v<.09?4:u<.16?4:u<.6?3:2)-(r2(X/4,Y/3)<.12?1:0)-(u>.92?1:0),1,4)});
  {const G=[[54,200,75,166],[75,166,96,200],[66,200,75,184],[75,184,84,200],[54,206,96,206]];for(const[a,b,c,d]of G){K.cap(a,b,c,d,1.8,1.8,'E',{e:0,f:()=>3});K.cap(a,b,c,d,.7,.7,'E',{e:0,f:()=>4})}}K.line(98,158,92,172,'T',0);K.line(92,172,97,182,'T',0);
  // hai cánh tay đặt lên bia
  for(const s of[-1,1]){arm(K,[75+s*43,122],[75+s*51,164],[75+s*18,151],1.22,'C',{r:[8.6,7.8,5],f:cl2(K,{a:1.4*s,w:7,b:2.2,k:0,v:0}),cuff:['O',.42,6]});for(let i=0;i<4;i++)K.line(75+s*(34-i*4),152-i*1.4,75+s*(36-i*4),163-i*1.8,'O',4)}
  // giáp vai: phiến đá khắc
  for(const s of[-1,1]){K.poly([[75+s*33,104],[75+s*49,107],[75+s*58,124],[75+s*54,141],[75+s*39,137],[75+s*32,121]],'T',{f:(u,v,X,Y)=>{const p=s<0?u:1-u;return cl((v<.2?4:p<.5?3:2)-(r2(X/3,Y/3)<.14?1:0),1,4)}});K.line(75+s*38,114,75+s*50,117,'T',0);K.line(75+s*50,117,75+s*50,130,'T',0);K.line(75+s*50,130,75+s*42,128,'T',0);K.line(75+s*42,128,75+s*42,121,'T',0);K.line(75+s*42,121,75+s*46,122,'E',4)}
  K.blob([[64,140],[78,138],[88,144],[88,154],[76,157],[63,153]],'S',{f:u=>u<.5?4:3});for(let i=0;i<4;i++)K.cap(67+i*5,143+(i%2),68+i*5,155,2.5,2.2,'S',{f:t=>t});K.cap(63,146,69,152,2.4,2,'S');
  K.light(75,66,{rim:'Z',near:.5,fall:1.6,skip:'E',far:.8,rf:1.8,w:2});K.put({S:['#2a1426','#6a3038','#a85c46','#e09a64','#ffdca4'],H:['#140a14','#2a1620','#4a2a2c','#7c4c3c','#b8805a'],C:['#20101e','#46202e','#7a3c34','#b06a3e','#e4a85a'],W:['#3a2430','#7c5a50','#b8937a','#e4cca4','#fff6dc'],R:['#1c0a18','#4a1428','#8a2434','#c03c40','#f07858'],G:GOLD,O:['#1a0e12','#40241c','#724628','#a87440','#e0b070'],T:['#1c1624','#443a48','#746872','#a8989a','#e2d2c6'],E:['#7a4a10','#c08418','#f4bc34','#ffe27a','#fffbe0'],Z:['#dc7c48','#f4ac5a','#fcd888','#fff0b8','#fffdf0']});
  for(let i=0;i<50;i++)K.px(20+r2(i,1)*110,90+r2(i,2)*110,i%4?'#f4ac5a':'#fff6d0');
  // đá treo lơ lửng quanh người
  for(const[a,b,w]of[[24,84,5],[128,78,6],[34,56,3],[118,48,4],[14,120,4],[139,116,3.4]]){K.shape([[a-w,b-w*.3],[a-w*.3,b-w],[a+w*.8,b-w*.7],[a+w,b+w*.3],[a+w*.2,b+w],[a-w*.7,b+w*.7]],'#4a2242');K.shape([[a-w*.6,b-w*.3],[a-w*.2,b-w*.8],[a+w*.6,b-w*.6],[a+w*.2,b]],a<75?'#8a5060':'#b05048');K.dot(a+(a<75?w*.6:-w*.8),b-w*.3,1.4,w*.7,'#fcd888')}
  return K.c}

 // ===== Hạng nhất mùa 1: người nắm năm sợi xích. Thái Hư nhìn thẳng xuống từ phía sau, sừng khép thành vòng quanh Vết Nứt; năm sợi xích tụ lại trong một bàn tay =====
 // out: mảng nhận bốn lớp rời (trời, Thái Hư, người, khung) cho thẻ nghiêng; không có out thì trả về cả bức tranh
 function season(W,H,out){const K=stage(W,H,.35),{S}=K,cx=75,cy=31,cut=()=>{if(!out)return;const c=document.createElement("canvas");c.width=W;c.height=H;c.getContext("2d").drawImage(K.c,0,0);out.push(c);K.x.clearRect(0,0,W,H)};
  K.sky(['#06050e','#0e0a20','#1a1238','#2e1c5e','#4c2c94','#7848d0','#ac80f4','#e2c8ff','#fffaff'],(a,b)=>{const dx=a-cx,dy=b-cy,r=hypot(dx,dy*.94),A=atan2(dy,dx),z=(1-((b-30)/62)**2),w=z>0?(1.2+z*3.4)*(.7+.35*sin(b*.31)+.2*sin(b*.83)):0,e=abs(dx-sin(b*.12)*1.6)-w;if(z>0&&e<0)return 8.4;return .5+5.4*exp(-r/21)+2*exp(-max(0,e)/5)*max(0,z)+1.1*max(0,sin(A*13+sin(r*.09)))*exp(-r/52)+.35*sin(a*.07+b*.05+sin(b*.06)*2)-.8*q(b,130,200)});
  for(let i=0;i<90;i++){const a=r2(i,1)*150,b=r2(i,2)*190;if(hypot(a-cx,b-cy)>34)K.px(a,b,i%5?'#6a56a8':'#e2c8ff')}
  cut();
  // bờm đêm rủ hai bên như màn, có sao
  for(const s of[-1,1])for(let i=0;i<13;i++){const t=i/12;K.tube([[75+s*(16+t*8),52+t*10],[75+s*(34+t*16),70+t*8],[75+s*(46+t*22+sin(i*2)*4),112],[75+s*(40+t*34+sin(i*3)*6),168+(i%4)*12]],u=>7.6-u*5.6,'N',{n:80,f:(T,u,o,z)=>r2(floor(z),i+floor(o*3))<.004?'E3':floor(o*2.6+z*.03+i)%2?T:max(0,T-1)})}
  // sọ Thái Hư nhìn chính diện: trán rộng, hai hốc mắt sáng, mõm dài khuất sau đầu người
  const st=(d=0)=>(u,v,X,Y)=>{const w=abs(X-75)/26,n=3.9-w*1.5+d-(r2(floor(X/4),floor(Y/3))<.15?.8:0)-(X>75?.5:0);return cl(floor(n+bay(floor(X*S),floor(Y*S))*.8),0,4)};
  for(const s of[-1,1]){K.poly([[75+s*22,58],[75+s*46,48],[75+s*50,56],[75+s*30,72]],'T',{f:st(-1)})}
  K.blob([[75,48],[92,52],[101,64],[99,80],[91,96],[90,116],[84,130],[66,130],[60,116],[59,96],[51,80],[49,64],[58,52]],'T',{f:st()});K.poly([[75,50],[80,72],[78,112],[72,112],[70,72]],'T',{e:0,f:(u,v,X)=>X<75?4:3});
  for(const s of[-1,1]){K.poly([[75+s*8,76],[75+s*24,65],[75+s*28,75],[75+s*14,85]],'K',{f:()=>0});K.poly([[75+s*11,77],[75+s*22.6,69.4],[75+s*25,74.6],[75+s*14.6,81.6]],'E',{e:0,f:u=>4});K.poly([[75+s*7,73],[75+s*23,62],[75+s*28,66],[75+s*11,77]],'T',{f:st(1)})}
  for(const L of[[[72,52],[76,60],[71,68],[74,80],[70,92]],[[84,56],[80,64],[86,70]],[[60,84],[66,92],[63,104]]])for(let i=0;i<L.length-1;i++)K.cap(...L[i],...L[i+1],1,.8,'E',{e:0,f:()=>3});
  // sừng: hai nhánh khép thành vòng quanh Vết Nứt
  for(const s of[-1,1]){const Q=[[75+s*10,55]];for(let i=0;i<=12;i++){const a=mix(PI/2-.55,-PI/2+.06,i/12);Q.push([cx+s*cos(a)*31,cy+sin(a)*31])}K.tube(Q,u=>5.8-u*2.8,'P',{n:120,f:(t,u,o,z)=>cl(t-(floor(z/(5*S))%3===0?1:0),0,4)});for(const[u,l,k]of[[.24,22,.35],[.46,27,.8],[.7,20,1.25]]){const a=mix(PI/2-.55,-PI/2+.06,u),x=cx+s*cos(a)*31,y=cy+sin(a)*31;K.tube([[x,y],[x+s*l*.6,y-l*k*.25],[x+s*l*.85,y-l*k*.75]],v=>3.8-v*3,'P',{n:30})}}
  K.light(cx,cy+2,{rim:'E',near:.24,fall:2.2,skip:'EK',far:.62,rf:2.4,w:2});
  const Q0={S:SKIN,N:['#07060f','#130e28','#241a48','#40307c','#7058b8'],T:['#0c0a14','#2c2838','#5c5668','#9a92a0','#e2dadc'],K:['#040308','#0a0812','#120e1c','#1c162a','#2a2040'],E:['#4c2c94','#7848d0','#ac80f4','#e2c8ff','#fffaff'],P:['#1e1610','#4a3a2a','#84694a','#c4a878','#f6e6b8']};K.put(Q0);cut();
  // khoảng tối tách người khỏi bờm
  // năm sợi xích: đỏ, lam, lục, bạc, vàng đất
  const fist=[107,121],CH=[['1',[-10,176]],['2',[121,18]],['3',[124,222]],['4',[160,44]],['5',[162,104]]];
  const chain=([m,E])=>{const[a,b]=fist,l=hypot(E[0]-a,E[1]-b),n=round(l/8.4),ux=(E[0]-a)/l,uy=(E[1]-b)/l;for(let i=1;i<=n;i++){const u=i/n,X=mix(a,E[0],u),Y=mix(b,E[1],u)+sin(u*PI)*5;if(i%2)K.cap(X-ux*3.6,Y-uy*3.6,X+ux*3.6,Y+uy*3.6,1.7,1.7,m);else K.ell(X,Y,4.8,3.9,m,{f:(t,u_,v_)=>u_*u_+v_*v_<.2?0:min(4,t+1)})}};[1,3,4].forEach(i=>chain(CH[i]));
  // người: áo khoác dài sẫm, lót vàng; tóc buộc, áo choàng cắt từ bờm đêm khoác một vai
  K.blob([[44,132],[60,122],[78,120],[96,126],[106,142],[110,170],[114,214],[30,214],[34,170]],'C',{f:K.cloth({a:1.4,w:9,b:2.1,k:1.1,v:.3})});
  K.poly([[63,124],[77,168],[91,124],[86,121],[77,146],[68,121]],'W',{f:u=>u<.5?4:3});K.poly([[77,150],[82,214],[70,214]],'G',{e:0,f:(u,v)=>u<.5?2:1});
  K.blob([[34,140],[46,126],[62,123],[70,134],[62,160],[58,214],[16,214],[22,170]],'N',{f:(u,v,X,Y)=>r2(floor(X*S),floor(Y*S))<.006?'E3':cl(floor(2.4-u*1.2+(sin(X*.5+Y*.09)>.55?-1:0)+bay(floor(X*S),floor(Y*S))*.8),0,4)});K.tube([[46,126],[60,130],[74,140],[88,136]],()=>1.6,'G');K.ell(47,127,4.6,4.6,'G');
  const P=head(K,77,106,1,1.1);
  K.blob([P(-12,2),P(-13,-11),P(-5,-19),P(6,-18),P(13,-10),P(12.6,-3),P(8,-9),P(1,-8),P(-4,-1),P(-7,10),P(-13,15)],'H',{f:(u,v,X,Y)=>floor(X*.9+Y*.35)%3===0?1:u>.55?3:2});K.tube([P(-10,-6),P(-17,2),P(-16,16),P(-22,26)],u=>4.4-u*3,'H',{n:40,f:(t,u,o)=>floor(o*2.4+u*3)%2?t:max(0,t-1)});K.cap(...P(-11,-8),...P(-14,-3),2,2,'G');
  // cánh tay giơ nắm xích, sợi đỏ vắt ngang ngực, sợi lục buông xuống
  K.tube([[63,124],[69,131],[77,143]],()=>3.2,'C',{f:t=>min(4,t+1)});K.tube([[92,124],[87,131],[77,143]],()=>3.2,'C',{f:t=>min(4,t+1)});chain(CH[0]);arm(K,[99,139],[127,167],[112,130],1.1,'C',{r:[8.6,7.4,4.8],f:cl2(K,{a:2,w:6,b:2.4,k:0,v:0}),cuff:['O',.74,5]});chain(CH[2]);
  grip(K,108,120,PI/2-.25,1.15,-1);
  K.light(96,70,{rim:'Z',near:.42,fall:1.3,skip:'12345EN',far:.8,rf:1.4,w:1});
  K.put({...Q0,S:['#24121c','#5e3440','#a8685a','#e8ac80','#fff0cc'],H:['#08070e','#16121e','#2c2432','#54444e','#96806e'],C:['#0a0a16','#1a1c32','#30355a','#525c8c','#8c9cc8'],W:['#6a5a4a','#a8937a','#dccaa8','#fbf0d4','#ffffff'],G:['#4a2a08','#98620e','#dca02a','#ffd65a','#fffbd2'],O:['#140c0c','#3a2018','#6c3e26','#a46a3c','#e6b070'],Z:['#c08a24','#f0c048','#ffe48a','#fff6cc','#ffffff'],
   1:['#3a0c0c','#96201c','#e04a2c','#ff9a54','#ffe6b8'],2:['#08204a','#1a4e9a','#3a8ee0','#8accfa','#eafaff'],3:['#0a3016','#1f7032','#4cb044','#a0e06a','#f2ffcc'],4:['#262c3a','#5e6a80','#a2b0c4','#dce6f0','#ffffff'],5:['#3c2206','#8a5414','#d0902c','#f8ce62','#fff6cc']});
  for(let i=0;i<44;i++){const a=r2(i,5)*TAU,l=10+r2(i,6)*16;K.px(107+cos(a)*l,118+sin(a)*l,i%3?'#ffd65a':'#fffbd2',l<14&&S>.8?2:1)}for(let i=0;i<60;i++){const t=r2(i,7);K.px(cx+(r2(i,8)-.5)*(10+t*60),cy+20-t*60,i%2?'#ffffff':'#dcbcff')}
  cut();
  // khung vàng của người đứng đầu: hai đường, góc bậc thang, số La Mã của mùa và năm viên đá
  const X=K.x,w=W,h=H,o=['#4a2a08','#98620e','#dca02a','#ffd65a','#fffbd2'],e=max(3,round(S*5)),R=(a,b,c,d,k)=>{X.fillStyle=k;X.fillRect(a,b,c,d)};
  R(0,0,w,e,o[0]);R(0,h-e,w,e,o[0]);R(0,0,e,h,o[0]);R(w-e,0,e,h,o[0]);const i1=1,i2=e-1;for(const[k,c]of[[i1,3],[i2,2]]){R(k,k,w-2*k,1,o[c]);R(k,h-1-k,w-2*k,1,o[c-1]);R(k,k,1,h-2*k,o[c]);R(w-1-k,k,1,h-2*k,o[c-1])}
  const z=max(6,round(S*13));for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]])for(let j=0;j<z;j++){const l=z-j,Y=b?h-1-j:j,A=a?w-l:0;R(A,Y,l,1,j===0||l<3?o[4]:(j+l)%4===0?o[1]:o[2]);R(a?w-l:l-1,Y,1,1,o[0])}
  const pw=round(S*30)|1,ph=max(9,round(S*15)),px0=(w-pw)>>1;R(px0-1,0,pw+2,ph+1,o[0]);R(px0,0,pw,ph,o[2]);R(px0,0,pw,1,o[4]);R(px0+1,1,pw-2,ph-2,'#1a1238');const m=w>>1,sh=ph-5,t=max(1,round(S*2));R(m-t,2,t*2,sh+1,o[4]);R(m-t*2-1,2,t*4+2,t,o[3]);R(m-t*2-1,2+sh+1-t,t*4+2,t,o[3]);
  const by=h-max(8,round(S*12)),gs=max(3,round(S*6));[['#e04a2c','#ffb070'],['#3a8ee0','#b8e6ff'],['#4cb044','#d0f49a'],['#a2b0c4','#ffffff'],['#d0902c','#ffe48a']].forEach(([k,l],i)=>{const A=round(m+(i-2)*S*17-gs/2);R(A-1,by-1,gs+2,gs+2,o[0]);R(A-1,by-1,gs+2,1,o[3]);R(A-1,by-1,1,gs+2,o[3]);R(A,by,gs,gs,k);R(A,by,max(1,gs>>1),max(1,gs>>1),l)});
  cut();return K.c}
 const memo={},A={fire,water,wood,metal,earth,season},paint=(k,W,H)=>memo[k+W+"x"+H]??=A[k](W,H);
 // bốn lớp của thẻ: ba lớp tranh rộng hơn thẻ m ô mỗi bên để khi trượt không hở mép, khung vừa đúng thẻ
 const card=(W,H,m)=>memo["card"+W+"x"+H]??=(()=>{const a=[],b=[];season(W+2*m,H+2*m,a);season(W,H,b);return[a[0],a[1],a[2],b[3]]})();
 return{A,paint,joints,card}})();
