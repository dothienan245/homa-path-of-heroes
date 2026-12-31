// Bộ vẽ pixel: hình đã duyệt ở chặng 1 (sáu tư thế mỗi dáng). F = ánh sáng trong tay, lấy màu công pháp; E = ánh sáng của phe
const PXK=(()=>{
 // ---------- bộ vẽ: hình khối → điểm ảnh có 4 mức sáng, viền 1 điểm. Ánh sáng từ trên bên trái ----------
 const TAU=Math.PI*2,{sin,cos,PI,abs,min,max,floor,hypot,round,sqrt,atan2}=Math,mix=(a,b,t)=>a+(b-a)*t,cl=(v,a,b)=>v<a?a:v>b?b:v;
 const LX=-.45,LY=-.68,LZ=.58;
 class Px{constructor(w,h,ox=0,oy=0){this.w=w;this.h=h;this.ox=ox;this.oy=oy;this.m=new Array(w*h).fill('');this.t=new Uint8Array(w*h)}
  on(x,y){return x>=0&&y>=0&&x<this.w&&y<this.h&&this.m[y*this.w+x]!==''}
  p(x,y,m,t=2){x=round(x)+this.ox;y=round(y)+this.oy;if(x<0||y<0||x>=this.w||y>=this.h)return;const i=y*this.w+x;this.m[i]=m;this.t[i]=t}
  part(M,m,edge){// M: Map i→mức
   if(edge)for(const i of M.keys()){const x=i%this.w,y=i/this.w|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b,j=Y*this.w+X;if(X>=0&&Y>=0&&X<this.w&&Y<this.h&&this.m[j]!==''&&!M.has(j)){this.t[j]=0;if(edge===2)this.m[j]=m}}}
   for(const[i,v]of M){this.m[i]=typeof v==='string'?v[0]:m;this.t[i]=typeof v==='string'?+v[1]:v}}
  scan(x0,y0,x1,y1,f){const M=new Map,O=this.ox,Oy=this.oy;for(let y=max(0,floor(y0+Oy));y<=min(this.h-1,Math.ceil(y1+Oy));y++)for(let x=max(0,floor(x0+O));x<=min(this.w-1,Math.ceil(x1+O));x++){const v=f(x+.5-O,y+.5-Oy,x-O,y-Oy);if(v!=null)M.set(y*this.w+x,v)}return M}
  static tone(nx,ny){const nz=sqrt(max(0,1-nx*nx-ny*ny)),s=nx*LX+ny*LY+nz*LZ;return s>.86?4:s>.52?3:s>.08?2:1}
  cap(x0,y0,x1,y1,r0,r1,m,o={}){const dx=x1-x0,dy=y1-y0,l=dx*dx+dy*dy||1e-6,R=max(r0,r1)+1;this.part(this.scan(min(x0,x1)-R,min(y0,y1)-R,max(x0,x1)+R,max(y0,y1)+R,(x,y)=>{const u=cl(((x-x0)*dx+(y-y0)*dy)/l,0,1),r=mix(r0,r1,u),ax=x-x0-dx*u,ay=y-y0-dy*u,d=hypot(ax,ay);if(d>r)return null;const T=Px.tone(ax/r*.95,ay/r*.95);return o.f?o.f(T,u,x,y):T+(o.d||0)<1?1:min(4,T+(o.d||0))}),m,o.e??1);return this}
  ell(cx,cy,a,b,m,o={}){this.part(this.scan(cx-a,cy-b,cx+a,cy+b,(x,y)=>{const u=(x-cx)/a,v=(y-cy)/b;if(u*u+v*v>1)return null;const T=Px.tone(u*.95,v*.95);return o.f?o.f(T,u,v,x,y):T}),m,o.e??1);return this}
  poly(P,m,o={}){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const[x,y]of P){a=min(a,x);b=min(b,y);c=max(c,x);d=max(d,y)}this.part(this.scan(a,b,c,d,(x,y)=>{let k=0;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,yi]=P[i],[xj,yj]=P[j];if(yi>y!==yj>y&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)k^=1}if(!k)return null;const u=(x-a)/(c-a||1),v=(y-b)/(d-b||1);return o.f?o.f(u,v,x,y):u+v*.7<.45?3:u+v*.7<1.05?2:1}),m,o.e??1);return this}
  line(x0,y0,x1,y1,m,t=2){const n=max(1,round(max(abs(x1-x0),abs(y1-y0))));for(let i=0;i<=n;i++)this.p(mix(x0,x1,i/n)-.5,mix(y0,y1,i/n)-.5,m,t)}
  tube(P,r,m,o={}){// thân dài theo đường cong; r(u) bán kính; f(mức,u,lệch bên,dài)
   const Q=spl(P,o.n||60);let L=0;const S=[0];for(let i=1;i<Q.length;i++)S.push(L+=hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));const R=max(r(0),r(.5),r(1))+1;let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const[x,y]of Q){a=min(a,x);b=min(b,y);c=max(c,x);d=max(d,y)}
   const N=Q.length,I2=Q.map((_,i)=>1/r(i/(N-1))**2);this.part(this.scan(a-R,b-R,c+R,d+R,(x,y)=>{let D=1e9,k=0;for(let i=0;i<N;i++){const p=Q[i],X=x-p[0],Y=y-p[1],z=(X*X+Y*Y)*I2[i];if(z<D){D=z;k=i}}if(D>1)return null;const i=k,j=min(Q.length-1,i+1),g=max(0,i-1),tx=Q[j][0]-Q[g][0],ty=Q[j][1]-Q[g][1],tl=hypot(tx,ty)||1,rr=r(i/(Q.length-1)),ax=(x-Q[i][0])/rr,ay=(y-Q[i][1])/rr,off=(ax*-ty+ay*tx)/tl,T=Px.tone(ax*.95,ay*.95);return o.f?o.f(T,i/(Q.length-1),off,S[i],x,y):T}),m,o.e??1);return Q}
  st(x,y,rows,map){x=round(x);y=round(y);rows.forEach((r,j)=>[...r].forEach((c,i)=>{if(c!=='.'){const v=map[c];this.p(x+i,y+j,v[0],+v[1])}}))}
  out(skip='F'){const A=[];for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){if(this.on(x,y))continue;for(const[a,b]of[[0,1],[1,0],[-1,0],[0,-1]])if(this.on(x+a,y+b)){const j=(y+b)*this.w+x+a;if(skip.includes(this.m[j]))continue;A.push([x,y,this.m[j]]);break}}for(const[x,y,m]of A)this.p(x-this.ox,y-this.oy,m,0);return this}
  img(pal,flat){const c=document.createElement('canvas');c.width=this.w;c.height=this.h;const g=c.getContext('2d');for(let i=0;i<this.m.length;i++)if(this.m[i]!==''){g.fillStyle=flat||(pal[this.m[i]]||['#f0f','#f0f','#f0f','#f0f','#f0f'])[this.t[i]];g.fillRect(i%this.w,i/this.w|0,1,1)}return c}
  box(skip=''){let a=1e9,b=1e9,c=-1,d=-1;for(let i=0;i<this.m.length;i++)if(this.m[i]!==''&&!skip.includes(this.m[i])){const x=i%this.w,y=i/this.w|0;a=min(a,x);b=min(b,y);c=max(c,x);d=max(d,y)}return[a,b,c-a+1,d-b+1]}}
 const spl=(P,n)=>{const o=[];const k=P.length-1;for(let i=0;i<=n;i++){const u=i/n*k,j=min(k-1,floor(u)),t=u-j,p=q=>P[cl(q,0,k)];const[a,b,c,d]=[p(j-1),p(j),p(j+1),p(j+2)];o.push([0,1].map(z=>.5*(2*b[z]+(c[z]-a[z])*t+(2*a[z]-5*b[z]+4*c[z]-d[z])*t*t+(3*b[z]-a[z]-3*c[z]+d[z])*t*t*t)))}return o};

 // ---------- bảng màu: [viền, tối, vừa, sáng, chói] ----------
 const FA={fire:{C:['#2e0d12','#6b1d1c','#a8322a','#d9573a','#f79a5c'],E:['#7a1c08','#c8401c','#ff8a2e','#ffc94e','#fff4c4']},
  water:{C:['#0c1838','#1f3b78','#2f62b0','#5594dc','#a0d2f6'],E:['#0f3a78','#1f78c8','#49b4f2','#9be6ff','#f0fdff']},
  wood:{C:['#0f2416','#235232','#3b7d42','#6cab56','#b4dc84'],E:['#1c5a1c','#3a9a34','#7ad84a','#c4f57a','#f6ffd8']},
  metal:{C:['#1b1d2a','#454a60','#747c94','#a9b3c6','#e6edf4'],E:['#3a4a6a','#6a8ab4','#a8c8e8','#def0ff','#ffffff']},
  earth:{C:['#2a1a0c','#5e4020','#93682f','#c79a4e','#f0d08a'],E:['#6a3c08','#b87414','#f0b030','#ffe078','#fff8d0']}};
 const BASE={S:['#4a2420','#a5614a','#d18f68','#eab78a','#fbdcb4'],H:['#120d16','#2a1f2c','#443443','#64505c','#8c7278'],D:['#161019','#2c212a','#463540','#6a5254','#96796c'],W:['#3a2c2c','#80685a','#b59c80','#dcc8a4','#f8ecd0'],G:['#3a220c','#7c4e18','#b98028','#e6b548','#fff0a0'],
  F:['#8c1c0c','#d2401a','#ff852a','#ffc64a','#fff6cc'],B:['#2b2a22','#6c6a4c','#a8ab80','#d8d9b0','#f7f6de'],K:['#0a0810','#120e1a','#1c1626','#2a2236','#3e3450'],M:['#141a28','#364458','#61768e','#95adc0','#dcecf4'],
  O:['#1c100c','#44281a','#6d442a','#9a6a40','#c8986a'],Q:['#0b1a2c','#18395a','#2a6188','#4a93b0','#8fd0d8'],Y:['#4a3c28','#8a7a58','#bfae80','#e6dcb0','#fdf8dc'],V:['#14486e','#2a7aa6','#54b0d0','#a4e2ea','#ffffff'],R:['#3c0810','#8a1420','#cc2a30','#f45c50','#ffc0a8'],L:['#0e0b14','#221c2c','#383044','#5a4e66','#8c7e94']};
 const pal=f=>({...BASE,...FA[f]});

 // ---------- ngọn lửa ----------
 const flame=(g,x,y,h,w,ph=0,m='F')=>{for(let j=0;j<h;j++){const u=j/h,ww=w*(1-u)**.75*(.8+.25*sin(j*1.1+ph*2)),o=sin(j*.8+ph*2.1)*u*1.6;for(let i=-ww;i<=ww;i++){const d=abs(i)/(ww+.01);g.p(x+i+o,y-j,m,u<.35&&d<.45?4:u<.65&&d<.6?3:d<.85?2:1)}}};
 const limb=(g,a,b,c,r0,r1,r2,m,o)=>{g.cap(...a,...b,r0,r1,m,o);g.cap(...b,...c,r1,r2,m,{...o,e:0})};

 // ===================== NHÂN VẬT: Hội Lửa Thiêng, quay phải =====================
 const HERO=[
  {p:[17,23],c:[18.3,16.2],d:[19.9,11],f:[[21.6,28],[22,34]],b:[[14.6,28.4],[11.8,34]],a:[[24,19.6],[27.6,16.4]],o:[[13.6,19.8],[18.6,21.6]],s:0,l:6,back:1},
  {p:[17,23.4],c:[18.3,16.9],d:[19.9,11.7],f:[[21.8,28.3],[22,34]],b:[[14.4,28.6],[11.8,34]],a:[[24,20.2],[27.6,17.1]],o:[[13.6,20.4],[18.6,22.1]],s:1.6,l:7,back:1},
  {p:[15.5,23.5],c:[14.5,16.9],d:[16,11.7],f:[[20.6,28],[22,34]],b:[[12.6,29],[9,34]],a:[[9.5,18.5],[8,22.4]],o:[[19.5,18.6],[24,15.8]],s:.6,l:8,back:1},
  {p:[21,25],c:[24,18.6],d:[26.6,13.7],f:[[28,28.8],[28,34]],b:[[15.5,29.8],[8.5,34]],a:[[29.5,18.4],[34.5,17.4]],o:[[19,21],[14.5,20]],s:2.4,l:0,hit:1},
  {p:[21,25.4],c:[24.5,19.3],d:[27,14.4],f:[[28.4,29.2],[28,34]],b:[[15.5,30.2],[8.5,34]],a:[[30,17],[35,14]],o:[[29.5,21.5],[34.5,20.5]],s:3.4,l:0,hit:2},
  {p:[15.5,24],c:[13.5,17.8],d:[12.4,13],f:[[19.6,28.4],[22,34]],b:[[12,29.4],[8.5,34]],a:[[18,20],[21.5,23]],o:[[9,19],[6.5,15]],s:4.2,l:2}];
 const dn=(A,o)=>A.forEach(P=>{for(const k in o){const v=P[k];if(!v)continue;if(typeof v[0]==='number')v[1]+=o[k];else v.forEach(q=>q[1]+=o[k])}});dn(HERO,{p:1.2,c:2.2,d:3,a:2,o:2});for(const P of HERO){P.f[0][1]+=.5;P.b[0][1]+=.5}
 // Năm phe cùng một bộ xương và sáu tư thế, khác nhau ở đồ mặc: Hỏa khăn cháy và lồng lửa; Thủy khăn vấn, dải lưng dài, cuộn dây thừng; Mộc mũ trùm và áo choàng lá; Kim tạp dề da, giáp vai, búa đeo hông; Thổ cổ lông, giáp vai đá, tóc bện
 const hero=(k,el='fire')=>{const F=el==='fire',Wa=el==='water',Wo=el==='wood',Me=el==='metal',Ea=el==='earth';const P=HERO[k],g=new Px(52,37),[hx,hy]=P.p,[cx,cy]=P.c,[dx,dy]=[P.d[0],P.d[1]-1];
  // khăn: vải đỏ, đuôi khăn cháy thành than hồng
  if(Wa)for(const[y0,len,ph]of[[6.4,15,0],[8,11,1.4]]){const Q=[];for(let i=0;i<=5;i++){const u=i/5;Q.push([hx-2-u*len,hy-8+y0+u*(P.hit?1:4.5)+sin(u*5+P.s*1.3+ph)*2.2*u])}g.tube(Q,u=>1.5-u*.6,'C',{n:26,f:(T,u)=>u>.84?'W4':u>.7?'E3':T})}
  if(Wo){const w=sin(P.s)*.9,b=P.hit?3:0;for(const d of[1,0])for(let i=0;i<5;i++){const u=i/4,x0=cx-2.4+u*2,y0=cy-3.4+d*3+u*1,x1=cx-(10-u*7)-b+w,y1=hy+1.6+u*4-d*3.4-b*.6;g.poly([[x0-1,y0],[x0+1.4,y0],[mix(x0,x1,.6)+2,mix(y0,y1,.6)],[x1,y1],[mix(x0,x1,.6)-1.6,mix(y0,y1,.6)]],'C',{f:(p,v)=>max(1,(i%2?3:2)-d+(v<.25?1:0))})}}
  if(Me)for(const[a,l]of[[0,5],[1.6,6.4]])g.line(hx-2.6,hy-1.4+a*.6,hx-3.6-l+(P.hit?-2:0),hy+1+a+sin(P.s+a)*1.4+(P.hit?-1:2),'O',a?3:2);
  if(Ea)g.tube([[dx-2.4,dy-1],[dx-5,dy+2],[cx-5.4,cy+1+sin(P.s)*.6],[cx-6.6-(P.hit?2.4:0),cy+6]],u=>1.5-u*.5,'H',{n:24,f:(T,u,o,s)=>u>.86?'G3':floor(s/1.6)%2?T:max(1,T-1)});
  if(F)for(const[y0,len,ph]of[[1.2,13,0],[2.6,10,1.4]]){const Q=[];for(let i=0;i<=5;i++){const u=i/5;Q.push([cx-1.5-u*len,cy-4+y0+u*(P.hit?1.5:4.5)+sin(u*4.2+P.s*1.3+ph)*1.9*u])}g.tube(Q,u=>1.7-u*.8,'C',{n:26,f:(T,u,o,s)=>u>.8?(u>.92?'E4':'E3'):u>.66?'E2':T,e:1})}
  // tay phía xa
  const far=P.back?P.a:P.o;limb(g,[cx-.5,cy-1],far[0],far[1],1.7,1.4,1.1,'S',{d:-1});g.cap(...far[0],mix(far[0][0],far[1][0],.75),mix(far[0][1],far[1][1],.75),1.5,1.3,'W',{e:0,d:-1});if(k<2)g.ell(far[1][0]+.4,far[1][1],1.4,1.4,'S');
  // chân sau, chân trước: quần tối, xà cạp
  for(const[L,d]of[[P.b,-1],[P.f,0]]){limb(g,[hx+(d?-.8:.8),hy],L[0],L[1],2.2,1.6,1.2,'D',{d});g.cap(mix(L[0][0],L[1][0],.35),mix(L[0][1],L[1][1],.35),L[1][0],L[1][1],1.45,1.2,'W',{d:d-1});g.cap(L[1][0]-.4,L[1][1]+.7,L[1][0]+2.3,L[1][1]+.9,1,.8,'O',{d})}
  // áo ngắn, tà xẻ để chạy
  const lean=(cx-hx)/8;g.poly([[hx-3.4,hy-1.5],[hx+3.4,hy-1.5],[hx+5.4+lean,hy+5.4],[hx+1.6,hy+4.4],[hx+.6,hy+6],[hx-4.6,hy+5.6]],'C',{f:(u,v,x,y)=>v>.86?'G3':(floor(x*1+v*2)%4===0)?1:2});
  g.cap(cx,cy-.8,hx,hy-1.2,Ea?4.4:3.7,Ea?3.6:3,Me?'D':Ea?'O':'C',{d:-1});
  if(Me){g.poly([[cx-.6,cy-3.6],[cx+3.2,cy-3.2],[hx+3,hy-1.4],[hx+4.6+lean,hy+5.4],[hx-1.4,hy+5.6],[hx-1.6,hy-1.4]],'O',{f:(u,v)=>v>.93?1:u<.4?3:2});g.p(hx+1,hy+2,'M',4);g.p(hx+2,hy+2,'M',3)}
  else if(Wo){g.line(cx-2.6,cy-3,hx+2.4,hy-2,'O',3);g.p(cx,cy-.4,'G',4)}
  else if(Ea){g.line(cx-2,cy+1,cx+3,cy+.4,'G',3);g.line(cx-1.6,cy+3,cx+2.6,cy+2.6,'G',2)}
  else{g.line(cx+1.6,cy-4,hx+.6,hy-2.4,'W',3);g.line(cx+2.4,cy-3.6,hx+1.5,hy-2.4,Wa?'W':'G',Wa?4:3)}
  g.cap(hx-2.9,hy-1.6,hx+2.9,hy-1.6,1.1,1.1,'D');g.p(hx+1,hy-2,'G',4);g.p(hx+1,hy-1,'G',3);
  // lồng giữ lửa bên hông
  const lx=hx-4.6,ly=hy+1.6;
  if(Wa){for(let i=0;i<14;i++){const a=i/14*TAU;g.p(lx-.4+cos(a)*2.6,ly+1+sin(a)*3,'Y',i>6&&i<11?4:3);g.p(lx-.4+cos(a)*1.6,ly+1+sin(a)*2,'Y',2)}}
  if(Wo){g.tube([[lx-2,ly+2.6],[lx-.4,ly+1.4],[lx+1.8,ly-1.4]],u=>1.9-u*1.1,'B',{n:14});g.p(lx+1.4,ly-1,'G',4)}
  if(Me){g.cap(lx+.6,ly-2,lx-1.6,ly+4,.7,.7,'O');g.poly([[lx-4.6,ly+2.6],[lx+1,ly+4.4],[lx+.2,ly+7],[lx-5.2,ly+5.2]],'M',{f:(u,v)=>v<.45?4:2})}
  if(Ea){g.poly([[lx-2.4,ly-1.6],[lx+1.6,ly-2],[lx+2.2,ly+3],[lx-1.8,ly+3.6]],'T',{f:(u,v)=>u<.4?4:v>.7?1:3});g.p(lx-.6,ly+.4,'E',4)}
  if(F)g.poly([[lx-1.9,ly-2],[lx+1.9,ly-2],[lx+1.9,ly+3],[lx-1.9,ly+3]],'G',{f:(u,v)=>u>.25&&u<.75&&v>.2&&v<.85?(v>.5?'E4':'E3'):u<.3?3:2});if(F)g.p(lx-.5,ly-3,'G',2);
  // cổ, đầu: không vẽ nét mặt. Tóc búi, một dải buộc trán
  g.cap(cx+.8,cy-3.4,dx-.4,dy+2,1.2,1.2,'S',{d:-1});g.cap(cx-2.6,cy-3,cx+2.2,cy-2.6,1.2,1,'C',{d:1});
  g.st(dx-3,dy-6,Wa?['......','......','.CDDC.','CDDDDC','CCCCCD','WwWwWW','hhsSTT','hstSST','.tsSS.','..ts..']:Wo?['......','..C...','.CDC..','CCDDC.','CCCDDC','CCCCDD','cCsSTT','cCtSST','cCcsS.','.cCC..']:Me?['......','......','......','.hHHh.','hHhhHh','MNNNNM','hhsSTT','hstSST','.tsSS.','..ts..']:Ea?['......','......','......','.hHHh.','hHhHhh','GgGgGG','hhsSTT','hstSST','.tsSS.','..ts..']:['.hH...','.hhh..','..D...','.hHHh.','hHhhhs','CCCCDD','hhsSTT','hstSST','.tsSS.','..ts..'],{h:'H2',H:'H4',C:'C3',D:'C4',c:'C2',s:'S2',S:'S3',T:'S4',t:'S1',W:'W4',w:'W3',M:'M3',N:'M4',G:'G3',g:'G2'});
  if(F){g.p(dx-4.6,dy-.4,'C',3);g.p(dx-5.6,dy+.4,'C',2);g.p(dx-5.4,dy-1,'C',4)}if(Wa){g.p(dx-4.6,dy-2.4,'C',4);g.p(dx-5.6,dy-1.4,'C',3);g.p(dx-4.6,dy-.4,'C',2);g.p(dx-6.4,dy,'W',3)}if(Wo){g.p(dx-4,dy-1,'C',2);g.p(dx-4.6,dy+1,'C',2);g.p(dx-4,dy+2.6,'C',1)}
  if(Ea)for(let i=0;i<6;i++){const X=cx-4+i*1.4;g.poly([[X-1.2,cy-3.4],[X+1.4,cy-3.6],[X+(i%2?.8:-.6),cy-1.4-(i%3)*.4]],'W',{f:(u,v)=>v<.4?4:i%2?3:2})}
  // tay phía gần
  const near=P.back?P.o:P.a,own=P.back?P.o:P.a;if(!P.back||1){limb(g,[cx+.6,cy-.4],near[0],near[1],1.6,1.3,1.1,'S');g.cap(mix(near[0][0],near[1][0],.2),mix(near[0][1],near[1][1],.2),mix(near[0][0],near[1][0],.8),mix(near[0][1],near[1][1],.8),1.5,1.4,'W');g.ell(near[1][0]+.4,near[1][1],1.4,1.4,'S')}
  if(Me){g.ell(cx-1,cy-.6,2.9,2.4,'M');g.ell(cx+.2,cy+1.4,1.9,1.4,'M',{d:-1});g.p(cx-1.4,cy-1,'G',4)}
  else if(Ea){g.poly([[cx-3.6,cy-.6],[cx-1.4,cy-2.6],[cx+1.6,cy-1.6],[cx+1.8,cy+1.2],[cx-1.6,cy+1.8]],'T',{f:(u,v)=>u+v<.7?4:v>.7?1:3});g.p(cx-1,cy-.4,'E',3)}
  else g.cap(cx+.2,cy-.6,cx+.8,cy+.6,1.8,1.7,Wa?'W':'C');
  g.out('FE');
  return g};

 // ===================== CỐT CUNG THỦ, quay trái =====================
 const ARC=[{p:[25,21.5],c:[24,14.2],d:[21.6,8.4],b:[10.5,17],a:0,s:[18.5,16.5],w:0},{p:[25,22],c:[24,15],d:[21.6,9.2],b:[10.5,17.7],a:0,s:[18.5,17.2],w:1.4},{p:[25.5,22],c:[25,14.6],d:[22.6,8.8],b:[9.6,13.6],a:0,s:[26.5,13],w:.6},{p:[25,22],c:[24,14.6],d:[21.4,8.8],b:[9,13.6],a:0,s:[30,14.5],w:2.4,shot:1},{p:[26,22.4],c:[26.5,15],d:[25,8.8],b:[13,8.5],a:.62,s:[28.5,15.5],w:3,rain:1},{p:[27,22.6],c:[28.5,15.6],d:[27,6.6],b:[15,19],a:-.5,s:[33,20],w:4,hurt:1}];
 dn(ARC,{p:1.7,c:3.2,d:4.8,b:3.2,s:3.2});
 const archer=k=>{const P=ARC[k],g=new Px(52,36),[px,py]=P.p,[cx,cy]=P.c,[dx,dy]=P.d,bone=(a,b,r=.95)=>{g.cap(...a,...b,r,r,'B');};
  // áo choàng rách
  {const q=[[cx-1,cy-4.4],[cx+4,cy-3.6],[cx+8.6,cy+4+sin(P.w)],[cx+13.5,cy+10+sin(P.w+1)*1.4],[cx+10,cy+10.4],[cx+9.6,cy+14+sin(P.w)],[cx+6.4,cy+11.4],[cx+4.6,cy+15],[cx+2.6,cy+8]];g.poly(q,'C',{f:(u,v,x,y)=>(floor(x-y*.45)%4===0)?1:u<.45?3:2})}
  // ống tên đầy, tên cắm tua tủa
  {const bx=cx+5.6,by=cy+5;for(let i=0;i<6;i++){const ax=bx+1.6+i*1.35-2,ay=by-8.6-(i%3)*1.4;g.line(bx-1+i*.7,by,ax+1,ay+2,'O',3);g.p(ax+1,ay+1,'C',4);g.p(ax,ay,'C',3);g.p(ax+1.8,ay,'C',4)}g.cap(bx,by-1.8,bx-1.4,by+3.4,2.4,2,'O');g.line(bx-2,by-1.6,bx+2.4,by-1,'G',3)}
  // chân: xương đùi, gối, ống chân
  const F=[[[30.5,27.4],[33.5,33.4]],[[19.5,27],[17,33.4]]];F.forEach(([n,f],i)=>{const h=[px+(i?-1.6:1.6),py+.6];bone(h,n,1);g.ell(...n,1.5,1.4,'B');bone(n,f,.85);g.cap(f[0]-2.4,f[1]+.4,f[0]+.6,f[1]+.2,.8,.9,'B')});
  // xương chậu, sống lưng, lồng ngực
  g.poly([[px-3.4,py-1.6],[px+3.4,py-1.6],[px+2.2,py+1.6],[px,py+.8],[px-2.2,py+1.8]],'B');for(let i=0;i<4;i++)g.p(mix(px,cx,i/4)-.5,py-2.4-i,'B',i%2?2:3);
  for(let i=0;i<4;i++){const y=cy-2.4+i*1.9,w=3.7-i*.35;for(let x=-w;x<=w;x++)g.p(cx+x-.5,y+abs(x)*.12,'B',x<-1?4:x<1.6?3:2);for(let x=-w+.6;x<=w-1;x++)if(i<3)g.p(cx+x-.5,y+1,'K',1)}
  g.line(cx,cy-3,cx,cy+3.4,'B',2);
  // tay kéo dây (phía sau), tay cầm cung
  const el=P.shot||P.hurt?[cx+6,cy+1]:[mix(cx,P.s[0],.5)+3,cy+2.6-(P.s[0]>24?4:0)];bone([cx+2.6,cy-2.6],el,.8);bone(el,P.s,.8);
  bone([cx-2.6,cy-2.4],[mix(cx,P.b[0],.5),mix(cy,P.b[1],.5)+1],.85);bone([mix(cx,P.b[0],.5),mix(cy,P.b[1],.5)+1],P.b,.85);
  // cung: hai cánh cong, dây
  {const[bx,by]=P.b,c=cos(P.a),s=sin(P.a),T=(u,v)=>[bx+u*c-v*s,by+u*s+v*c],dr=P.s[0]>24&&!P.shot&&!P.hurt,Q=[T(4.6+(dr?1.4:0),-9.4),T(1.4,-7.2),T(-.4,-4),T(0,0),T(-.4,4),T(1.4,7.2),T(4.6+(dr?1.4:0),9.4)];const e0=Q[0],e1=Q[6];if(P.shot||P.hurt)g.line(...e0,...e1,'W',3);else{g.line(...e0,...P.s,'W',3);g.line(...P.s,...e1,'W',3)}
   g.tube(Q,u=>1.25-abs(u-.5)*.7,'O',{n:40,f:(t,u)=>abs(u-.5)<.07?'C3':abs(u-.5)>.46?'B4':max(2,t)});
   if(!P.shot&&!P.hurt){const a=P.rain?[-.2,0,.2]:[0];for(const z of a){const t=T(-5.4,z*18);g.line(...P.s,...t,'O',4);g.p(t[0]-1,t[1]-.5,'M',4);g.p(t[0],t[1]-1.4,'M',3);g.p(t[0],t[1]+.5,'M',3);g.p(P.s[0]+.4,P.s[1]-1.2,'C',4);g.p(P.s[0]+.4,P.s[1]+.2,'C',3)}}
   g.ell(bx+.3,by,1.2,1.2,'B')}
  // sọ: hốc mắt, mũi, răng
  g.st(dx-3.6,dy-3.6,['..bbbb..','.bBBbba.','bBBBbbaa','bkkBkkba','bkeBkeba','.bBkBba.','.bkbkba.','..bbba..'],{b:'B3',B:'B4',a:'B2',k:'K0',e:'E3'});
  if(!P.hurt)g.poly([[dx-1,dy-4.4],[dx+3,dy-4],[dx+5.4,dy],[dx+4.4,dy+5],[dx+2.8,dy+3.6],[dx+2.8,dy-1]],'C',{f:(u,v)=>u<.4?3:v>.7?1:2});
  g.out();if(P.shot){for(let i=0;i<9;i++)g.p(1+i,16,'O',i<2?4:3);g.p(0,16,'M',4);g.p(1,15,'M',4);g.p(1,17,'M',3);g.p(10,15,'C',4);g.p(10,17,'C',3)}
  return g};

 // ===================== THIẾT KỴ SĨ, quay trái =====================
 const KNI=[
  {p:[25,27.4],c:[25,20.4],d:[23.2,13.6],sh:[13.5,25],a:[[34,22.6],[37,26.4]],x:[.02],w:0},{p:[25,27.8],c:[25,21.1],d:[23.2,14.3],sh:[13.5,25.7],a:[[34,23.3],[37,27.1]],x:[.02],w:1.4},
  {p:[26.5,27.6],c:[28,20.6],d:[27,14],sh:[17,26.4],a:[[35.4,19.4],[38.6,17.4]],x:[.72],w:.7},{p:[22.5,28],c:[20.5,21.4],d:[18,14.8],sh:[7.5,23.6],a:[[29.5,21.6],[34,25.4]],x:[.35],w:2.4,bash:1},
  {p:[23,28.2],c:[21,21.8],d:[18.6,15.4],sh:[25,28],a:[[15,20.6],[12,25]],x:[-2.0],w:3.2,cut:1},{p:[27,27.8],c:[29,21],d:[30.4,14.6],sh:[18,28.4],a:[[37,23.4],[40,28]],x:[.3],w:4.2}];
 dn(KNI,{c:1.4,d:2.4,sh:1,a:1});for(const P of KNI)P.p[1]+=.4;
 const knight=k=>{const P=KNI[k],g=new Px(70,41,12),[px,py]=P.p,[cx,cy]=P.c,[dx,dy]=P.d;
  const axe=()=>{const[hx,hy]=P.a[1],an=P.x[0],ux=sin(an),uy=-cos(an),T=(u,v)=>[hx+ux*u-uy*v,hy+uy*u+ux*v];g.cap(...T(-6,0),...T(17,0),.95,.95,'O');g.p(...T(-7,0),'M',4);// lưỡi rìu lớn
   for(const s of[1]){g.poly([T(10.5,s*.6),T(8,s*5),T(8.6,s*8),T(13.5,s*9.4),T(18.6,s*8),T(19,s*5),T(16.5,s*.6)],'M',{f:(u,v,x,y)=>{const d=((x-hx)*-uy+(y-hy)*ux)*s;return d>7.3?4:d>5.4?3:d>2.6?2:1}})}g.poly([T(11.5,-.6),T(11.8,-3),T(13.5,-4.4),T(15,-3),T(15.4,-.6)],'M');g.cap(...T(10.6,0),...T(16.4,0),1.5,1.5,'G')};
  if(!P.cut)axe();
  // áo choàng ngắn sau lưng
  g.poly([[cx+1,cy-5],[cx+5,cy-4],[cx+9+sin(P.w),cy+9],[cx+7+sin(P.w+1),cy+17],[cx+3,cy+15]],'C',{f:(u,v,x)=>floor(x+v*3)%3===0?1:2});
  // tay cầm rìu
  const arm=()=>{limb(g,[cx+4.6,cy-3],P.a[0],P.a[1],2.7,2.4,2,'M');g.cap(...P.a[1],P.a[1][0]+.4,P.a[1][1]+.4,2,2,'D')};if(!P.cut)arm();
  // chân giáp, cựa thúc ngựa
  for(const[s,d]of[[1,-1],[-1,0]]){const kx=px+s*3.6+(P.bash||P.cut?s*2:0),fx=px+s*(P.bash||P.cut?8:4.6);limb(g,[px+s*2,py+1],[kx,py+6.6],[fx,37.4],3,2.5,2.1,'M',{d});g.ell(kx-.6,py+6.6,2.2,2,'M');g.cap(fx-3.4,38.2,fx+1,38.2,1.3,1.7,'M',{d});g.p(fx+3,37.6,'G',4);g.p(fx+4,38,'G',3)}
  // thân giáp tấm, tà áo phe
  g.poly([[px-5,py-2],[px+5,py-2],[px+6,py+6.4],[px+2,py+5],[px-.4,py+7.6],[px-3,py+5],[px-6,py+6.6]],'C',{f:(u,v,x)=>v>.84?'G3':floor(x)%4===0?1:u<.45?3:2});
  g.cap(cx,cy-1,px,py-1.4,5.9,4.6,'M');g.line(cx-1.4,cy-5,px-1,py-2,'M',4);g.line(cx-4.6,cy+3,cx+4.6,cy+3,'M',1);g.line(cx-4,cy+5.6,cx+4.6,cy+5.6,'M',1);g.cap(px-4.6,py-1.4,px+4.6,py-1.4,1.2,1.2,'D');g.p(px-1,py-2,'G',4);g.p(px,py-1.4,'G',3);
  // vai
  g.ell(cx+5,cy-3.8,3.6,3.2,'M');g.ell(cx-4.8,cy-3.6,3.3,3,'M');g.p(cx+5,cy-1.6,'G',3);
  // mũ trụ kín, khe mắt sáng, chỏm lông ngựa
  {const Q=[[dx-.4,dy-4.4],[dx+2.8,dy-5.2],[dx+5.4+sin(P.w)*.5,dy-3],[dx+6.2+sin(P.w+1)*.7,dy+1],[dx+6,dy+4.4]];g.tube(Q,u=>1.6-u*.6,'C',{n:26,f:(t,u,o,s)=>floor(s*1.1)%2?t:max(1,t-1)})}
  g.ell(dx,dy,4.3,4.8,'M');g.poly([[dx-5.2,dy-.6],[dx+.4,dy-1.4],[dx+.4,dy+4.6],[dx-3.4,dy+4.6]],'M',{f:(u,v)=>u<.35?4:u<.7?3:2,e:1});for(let i=0;i<5;i++)g.p(dx-4.6+i,dy-.6,'K',0);g.p(dx-3.6,dy-.6,'E',4);g.p(dx-2.6,dy-.6,'E',3);for(const[a,b]of[[-3.4,1.8],[-1.8,1.8],[-2.6,3.2]])g.p(dx+a,dy+b,'K',1);g.line(dx-.4,dy-5.4,dx+.2,dy-1.6,'G',3);
  // khiên lớn che nửa thân, núm nhọn để húc
  const shield=()=>{const[sx,sy]=P.sh,w=P.bash?4.2:5.6;g.cap(cx-4,cy-1,sx+2,sy,2.3,2,'M');const o=[[sx-w,sy-8.6],[sx,sy-10],[sx+w,sy-8.6],[sx+w,sy+2.6],[sx+w*.55,sy+8],[sx,sy+11],[sx-w*.55,sy+8],[sx-w,sy+2.6]];g.poly(o,'M',{f:(u,v)=>u<.3?4:u<.62?3:2});const q=o.map(([x,y])=>[sx+(x-sx)*.7,sy+(y-sy)*.78]);g.poly(q,'C',{f:(u,v)=>u+v*.4<.5?3:u+v*.4<1?2:1});g.line(sx,sy-7.6,sx,sy+8,'G',3);g.line(sx-w*.65,sy-1.6,sx+w*.65,sy-1.6,'G',3);g.ell(sx-.3,sy-1.4,2.3,2.4,'M');g.p(sx-1.4,sy-2.4,'M',4);if(P.bash){g.cap(sx-1,sy-1.4,sx-4.6,sy-1.4,1.3,.5,'M')}for(const[a,b]of[[-.8,-.72],[.8,-.72],[-.8,.2],[.8,.2]])g.p(sx+a*w-.5,sy+b*10,'G',4)};
  shield();if(P.cut){axe();arm()}
  g.out();if(P.bash)for(let i=0;i<3;i++)for(let j=-4+i;j<=4-i;j++)g.p(1-i,22+j*1.9,'V',3+(i===0));
  if(P.cut)for(let i=0;i<=26;i++){const a=-2.35-i/26*1.75,r=19;for(let j=0;j<2.6*sin(PI*i/26);j++)g.p(17+cos(a)*(r+j)*.95,24+sin(a)*(r+j)*.9,'V',j?3:4)}
  return g};

 // ===================== HẢI LONG, quay trái, trồi lên khỏi sóng =====================
 const DRG=[{n:[[45,80],[52,68],[51,55],[43,46],[36,38],[35,29]],h:[29,22],o:.12,w:0},{n:[[45,80],[52,68.6],[51,56],[43,47.2],[36,39.4],[35,30.4]],h:[29,23.4],o:.12,w:1.5},{n:[[45,80],[53,68],[55,55],[50,45],[45,36],[45,26]],h:[40,18],o:.25,w:.8,ch:1},{n:[[45,80],[52,69],[49,57],[40,51],[33,45],[30,38]],h:[23,33],o:1,w:2.6,br:1},{n:[[47,80],[54,62],[50,47],[40,42],[31,46],[26,54]],h:[20,60],o:.5,w:3.4,cr:1},{n:[[45,80],[54,69],[58,56],[54,45],[50,35],[50,26]],h:[47,17],o:.8,w:4.4,hu:1}];
 const dragon=k=>{const P=DRG[k],g=new Px(124,86,26);
  const body=(T,u,off,s)=>{if(off>.3)return'Y'+(floor(s/2.6)%2?max(1,T-1):min(4,T+1));const a=floor(s/3.2),b=floor((off+1)*3.2);return(s%3.2<1&&(b+a)%2===0)?max(1,T-1):T};
  const fin=(Q,r,a,b,H,sd,st=4)=>{for(let i=floor(a*60);i<b*60;i+=st){const p=Q[i],q=Q[min(60,i+st+1)],m=Q[min(60,i+3)],tx=q[0]-p[0],ty=q[1]-p[1],l=hypot(tx,ty)||1,nx=ty/l*sd,ny=-tx/l*sd,u=(i/60-a)/(b-a),h=H*(.5+.9*sin(PI*cl(u*.85+.12,0,1)));const R=r(i/60)*.8;g.poly([[p[0]+nx*R,p[1]+ny*R],[m[0]-tx/l*2.6+nx*(R+h),m[1]-ty/l*2.6+ny*(R+h)],[q[0]+nx*R,q[1]+ny*R]],'C',{f:(u,v,x,y)=>((x+y)|0)%3===0?2:3})}};
  // đuôi: vây quạt
  const cr=P.cr,tl=cr?[[68,82],[78,64],[80,48],[70,34]]:[[62,82],[73,68],[78,54],[75,43+sin(P.w)]],rt=u=>4.6-u*3;
  {const[tx,ty]=tl[3],A=cr?-2.5:-1.75;for(let i=-3;i<=3;i++){const a=A+i*.27,L=13-abs(i)*1.7;g.poly([[tx-1.4,ty+1],[tx+cos(a-.13)*L,ty+sin(a-.13)*L],[tx+cos(a+.13)*L*.86,ty+sin(a+.13)*L*.86],[tx+1.4,ty+1]],'C',{f:(u,v)=>i%2?3:2})}const Q=spl(tl,60);fin(Q,rt,.35,.92,3,1);g.tube(tl,rt,'Q',{f:body})}
  // vòng thân cuộn để nghiền
  const H=cr?-6:0,hp=[[45,84],[53,68+H*.5],[62,61+H],[70,66+H*.6],[73,84]],rh=u=>7.6-abs(u-.45)*3.4;{const Q=spl(hp,60);fin(Q,rh,.2,.82,4.6,1);g.tube(hp,rh,'Q',{f:(T,u,o,s)=>body(T,u,o,s)})}
  // cổ
  const rn=u=>8.4-u*3.2,Q=spl(P.n,60);fin(Q,rn,.16,.97,5,-1);g.tube(P.n,rn,'Q',{f:(T,u,o,s)=>{const r=body(T,u,-o,s);return P.ch&&u>.45&&u<.9&&-o>.3?(floor(s/2.6)%2?'E3':'E4'):r}});
  // vây ngực như chèo
  {const p=Q[26];for(let i=0;i<4;i++)g.poly([[p[0]-2,p[1]+1],[p[0]+9-i*3.4,p[1]+13+i*1.6+sin(P.w)],[p[0]+5.6-i*3.4,p[1]+13.6+i*1.4+sin(P.w)],[p[0]+2,p[1]-1]],'C',{f:()=>i%2?3:2})}
  // ---- đầu
  const[x,y]=P.h,o=P.o,j=o*6.4;
  // sừng san hô, vây tai
  {const hn=(ax,ay,d)=>{const Q=[[x+ax,y+ay],[x+ax+5,y+ay-2.4],[x+ax+9.6,y+ay-3],[x+ax+13.6,y+ay-6.4]];g.tube(Q,u=>1.7-u*1,'Y',{n:30,f:t=>max(1,t+d)});g.cap(x+ax+4.6,y+ay-2.4,x+ax+6.2,y+ay-6.8,.9,.6,'Y',{d});g.cap(x+ax+9,y+ay-3,x+ax+13.6,y+ay-1.8,.8,.5,'Y',{d})};hn(5,-4.4,-1);hn(2.4,-4,0)}
  for(let i=0;i<4;i++){const a=-.35+i*.42;g.poly([[x+5,y+1],[x+5+cos(a-.16)*12,y+1+sin(a-.16)*11],[x+5+cos(a+.12)*10,y+1+sin(a+.12)*9.4],[x+4.4,y+4]],'C',{f:()=>i%2?2:3})}
  // hàm dưới, lưỡi, miệng
  g.poly([[x+5,y+3],[x-3,y+3.4+j*.5],[x-11.6,y+3+j],[x-12,y+4.6+j],[x-4,y+7.4+j*.7],[x+4,y+7.6]],'Q',{f:(u,v)=>v>.62?'Y2':2});if(o>.3){g.poly([[x+4,y+2],[x-10,y+1.6],[x-10,y+3+j*.9],[x+2,y+5+j*.3]],'R',{f:(u,v)=>v>.55?2:1,e:0});g.cap(x+1,y+4+j*.3,x-7,y+2.6+j*.72,1.1,.8,'R',{d:2,e:0});for(let i=0;i<4;i++){g.p(x-10.5+i*3,y+2.4+j*.86-i*.55*o,'Y',4);g.p(x-10.5+i*3,y+1.6+j*.86-i*.55*o,'Y',4)}}
  // sọ, mõm
  g.ell(x+2.4,y,6.2,5.4,'Q');g.poly([[x+2,y-4],[x-3.6,y-2.8],[x-8,y-2.6],[x-12.6,y-3.4],[x-14.4,y-1],[x-13.4,y+1.6],[x-4,y+2.8],[x+3,y+3]],'Q',{f:(u,v,X,Y)=>v<.22?4:v<.5?3:v<.8?2:1});g.p(x-13,y-2,'K',0);g.p(x-12,y-2,'K',1);g.cap(x-1.4,y-4,x+4.4,y-4.6,1.4,1.2,'Q',{d:1});
  for(const i of[0,1,2,3])if(o>.05){g.p(x-12+i*3,y+2.4,'Y',4);if(i===0||i===2)g.p(x-12+i*3,y+3.4,'Y',4)}
  g.p(x-.6,y-1.8,'K',0);g.p(x+.4,y-1.8,'E',4);g.p(x+1.4,y-1.8,'E',3);g.p(x+.4,y-.8,'E',2);g.p(x-1.4,y-2.6,'K',0);g.p(x-.2,y-2.8,'K',0);
  // râu
  for(const[a,b,s]of[[-11,2,1],[-9,3,2.3]]){const R=[[x+a,y+b],[x+a-3,y+b+5+j*.4],[x+a+1+sin(P.w+s)*2,y+b+11+j*.5],[x+a-1.5+sin(P.w*1.2+s)*3,y+b+17+j*.4]];spl(R,30).forEach(([u,v],i)=>g.p(u,v,'C',i<14?4:3))}
  // sóng: nền nước và bọt
  {const wv=(X,q,a)=>sin(X*.17+P.w*1.5+q)*a+sin(X*.41-P.w+q*2)*a*.5;for(let y=79;y<g.h;y++)for(let x=0;x<g.w;x++)g.m[y*g.w+x]='';for(let X=6;X<90;X++){const e=min(1,(X-6)/9,(89-X)/9),d=abs(X-48),top=75-e*(3.4+wv(X,0,1.4))-(abs(X-41)<4||abs(X-75)<4||abs(X-60)<3?1.6:0);for(let Y=round(top);Y<83-(1-e)*4;Y++){const v=Y-round(top);g.p(X,Y,'V',v===0?4:v===1?3:(floor(X*.5+Y*1.3+P.w*2)%5===0?2:1))}if(e>=1&&(X*7+k*5)%17<3)g.p(X,top-2,'V',4)}}
  if(P.cr)for(let i=0;i<26;i++){const a=-PI*(.08+.84*i/25),r=9+((i*7)%5)*2.6;g.p(17+cos(a)*r*1.25,72+sin(a)*r*1.35,'V',i%3?4:3);g.p(18+cos(a)*r*1.25,72+sin(a)*r*1.35,'V',3)}
  g.out('FV');
  /* luồng hơi do px-fx.js vẽ tới tận mục tiêu */
  if(P.ch){for(let i=0;i<9;i++){const a=i/9*TAU+k,r=6+(i%3)*2;g.p(x-10+cos(a)*r,y+4+sin(a)*r*.8,'E',i%2?4:3)}}
  return g};

 // ===================== TRANG BỊ BỘ LONG, 24 × 24 =====================
 const GEAR={
  helmet:()=>{const g=new Px(24,24);// mũ tạc thành đầu rồng: sừng, bờm, nanh ôm lấy mặt
   for(const[s,d]of[[1,-1],[-1,0]]){g.tube([[12+s*4,8],[12+s*8.6,5.4],[12+s*9.4,.8]],u=>2-u*1.3,'G',{n:20,f:(t,u,o,q)=>floor(q)%3===0?max(1,t-1):t})}
   g.tube([[12,6],[12.4,2.6],[15,1.2]],u=>1.9-u,'R',{n:14});g.ell(12,11.4,7.6,7.4,'L');g.poly([[4.6,11],[19.4,11],[19,19],[16.4,22.4],[15,16],[9,16],[7.6,22.4],[5,19]],'L',{f:(u,v)=>u<.24?3:u>.8?1:2});
   for(let i=0;i<3;i++)for(let j=0;j<5-i;j++)g.p(8+j*2+i,9.6-i*2,'G',i%2?2:3);g.poly([[8,12.6],[12,10.6],[16,12.6],[14.6,16],[9.4,16]],'G',{f:(u,v)=>v<.35?4:v<.7?3:2});g.p(8.6,13,'R',4);g.p(14.6,13,'R',4);g.p(9.6,13.2,'R',2);g.p(13.6,13.2,'R',2);g.p(11,14.6,'K',0);g.p(12.4,14.6,'K',0);
   for(const x of[9,14.4]){g.p(x,16.4,'Y',4);g.p(x,17.4,'Y',4);g.p(x,18.4,'Y',3)}for(const x of[11,12.6])g.p(x,16.4,'Y',3);return g.out()},
  weapon:()=>{const g=new Px(24,24);// lưỡi kiếm phun ra từ miệng rồng, mũi nhọn có ngạnh để phá giáp
   const T=(u,v)=>[4.4+(u-v)*.707,19.6-(u+v)*.707];g.poly([T(6,-1.7),T(6,1.7),T(17,1.6),T(17.4,2.8),T(19.4,1.4),T(24.4,0),T(19.4,-1.4),T(17.4,-2.8),T(17,-1.6)],'M',{f:(u,v,x,y)=>{const d=(x-4.4)*-.707+(19.6-y)*.707;return d>.35?4:d>-.45?3:1}});for(let i=0;i<4;i++)g.p(...T(8.4+i*2.6,0),'R',i%2?3:2);
   g.cap(...T(-2.4,0),...T(3.6,0),1.25,1.25,'O',{f:(t,u)=>floor(u*7)%2?'R'+t:t});for(const s of[-1,1]){g.tube([T(4,s*1.2),T(4.6,s*4.4),T(2.6,s*6)],u=>1.3-u*.7,'G',{n:14});g.p(...T(6.6,s*2.1),'Y',4);g.p(...T(7.4,s*2),'Y',4)}g.ell(...T(4.8,0),2.5,2.3,'G');g.p(...T(5.2,1.1),'R',4);g.p(...T(5.2,-1.2),'R',3);g.ell(...T(-3.2,0),1.5,1.5,'G');g.tube([T(-4,0),[2.6,20.4],[3,23]],()=>.8,'R',{n:10});return g.out()},
  armor:()=>{const g=new Px(24,24);// vảy rồng xếp lớp, vai là hai đầu rồng
   g.poly([[6,5],[9.4,3],[14.6,3],[18,5],[18.4,13],[17.4,15],[20,22.4],[4,22.4],[6.6,15],[5.6,13]],'L',{f:(u,v,x,y)=>{const r=floor(y/2.2),c=(x+(r%2)*1.5)%3;return v>.94?'G3':c<1&&y%2.2<1.1?'G'+(u<.4?3:u<.75?2:1):u<.35?3:u<.75?2:1}});g.poly([[9.4,3],[14.6,3],[12,6.6]],'K',{f:()=>1});g.poly([[8.6,8],[12,6.6],[15.4,8],[14.4,13],[12,15],[9.6,13]],'G',{f:(u,v)=>u<.45?(v<.4?4:3):2});g.ell(12,10.4,1.7,1.8,'R');g.cap(6,15.8,18,15.8,1.2,1.2,'R');g.p(12,15,'G',4);g.p(12,16,'G',3);
   for(const s of[-1,1]){const x=12+s*7.6;g.ell(x,6,3.4,3.1,'G');g.tube([[x+s*1.4,4],[x+s*3.4,2.4],[x+s*3,.8]],u=>1.1-u*.5,'Y',{n:10});g.p(x+s*1.2-.5,5.4,'R',4);g.p(x+s*2.2-.5,8.8,'Y',4);g.p(x+s*.4-.5,9,'Y',4)}return g.out()},
  ring:()=>{const g=new Px(24,24);// rồng cuộn tròn ngậm đuôi, giữa trán là ngọc
   const Q=[];for(let i=0;i<=16;i++){const a=-1.15+i/16*(TAU-.7);Q.push([12+cos(a)*7.4,14+sin(a)*7.2])}g.tube(Q,u=>2.5-u*1.5,'G',{n:70,f:(t,u,o,s)=>o>.35?'L2':floor(s)%3===0?max(1,t-1):t});for(let i=8;i<60;i+=7){const a=-1.15+i/70*(TAU-.7);g.p(12+cos(a)*10,14+sin(a)*9.8,'R',3)}
   g.ell(13.6,6.2,3.6,3,'G');g.poly([[11,5],[6.4,4.6],[6,7],[11,8.6]],'G',{f:(u,v)=>v<.45?4:2});g.tube([[15.4,4.4],[18,2.8],[19.6,.8]],u=>1.1-u*.6,'Y',{n:10});g.p(11.6,5.4,'K',0);g.p(7,8,'Y',4);g.p(9,8.4,'Y',4);g.ell(14.6,4.6,1.9,1.9,'R');g.p(14,3.6,'R',4);return g.out()},
  necklace:()=>{const g=new Px(24,24);// bùa: thẻ khắc rồng treo dây, có tua
   g.tube([[10.6,6],[6,3.6],[9,.6],[15,.6],[18,3.6],[13.4,6]],()=>.8,'R',{n:40});g.cap(9.4,6.4,14.6,6.4,1.3,1.3,'G');g.poly([[6.6,7.4],[17.4,7.4],[18,17],[12,19.6],[6,17]],'L',{f:(u,v,x,y)=>u<.12||u>.88||v<.1?'G3':u<.4?3:2});
   g.tube([[12.6,13.4],[13.8,12.4],[12.4,10.8],[9.6,12],[9.8,15.2],[13,16.4],[15.6,14.4],[15.4,10.8]],u=>.75+u*.45,'G',{n:60,e:0,f:t=>max(2,t)});g.p(14.6,8.8,'G',4);g.p(15.6,8.8,'G',4);g.p(13.6,9.6,'G',4);g.p(12.8,10,'G',3);g.p(16.2,7.8,'Y',4);g.p(14.6,7.8,'Y',4);g.p(14.8,9.8,'R',4);g.p(8.2,14,'G',3);g.p(11,17.6,'G',3);g.p(16.6,15.6,'G',3);g.p(12,13.4,'R',4);g.p(12,14,'R',3);for(let i=0;i<3;i++)g.line(11+i,20,11+i,23,'R',i===0?3:2);g.p(11.6,19.6,'G',4);return g.out()},
  boots:()=>{const g=new Px(24,24);// ủng vảy, mũi là vuốt rồng
   for(const[x,y,d]of[[8,-1,-1],[0,0,0]]){g.poly([[x+4,y+3],[x+11,y+3],[x+11,y+15],[x+13.6,y+18],[x+13.6,y+22],[x+3,y+22],[x+3.6,y+14]],'L',{f:(u,v,X,Y)=>{const r=floor(Y/2.3);return(X+(r%2)*1.5)%3<1&&Y%2.3<1.1&&v<.72?'G'+max(1,(u<.45?3:2)+d):max(1,(u<.35?3:u<.75?2:1)+d)}});g.cap(x+4,y+3.6,x+11,y+3.6,1.3,1.3,'R',{d});g.cap(x+3.8,y+13,x+11.4,y+13,1,1,'G',{d});for(const i of[0,1,2])g.cap(x+10.4+i*1.4-i*.2,y+19.4+i*.9,x+13+i*1.1,y+21.4+i*.3,1,.6,'Y',{d})}return g.out()}};
 const CELLS=['Đứng 1','Đứng 2','Lấy đà','Ra đòn 1','Ra đòn 2','Trúng đòn'];

return{Px,flame,hero,archer,knight,dragon,GEAR,pal,FA,BASE}})();
