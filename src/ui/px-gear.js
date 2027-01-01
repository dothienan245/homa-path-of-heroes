// 84 món trang bị, 32 × 32, vẽ theo tên bộ và tác dụng của bộ. v1.1.7i: vẽ lại để nhìn dáng là biết loại, trong một bộ mỗi loại có chất liệu chính riêng (giày da, dây chuyền xích, giáp có vải).
// 32 chứ không phải 24: ở màn hình phóng 125% lưới 24 chỉ lấp được hai phần ba ô
const PXG=(()=>{
  const{sin,cos,PI,min,max,floor,abs,hypot}=Math,TAU=PI*2;
  // A vật liệu chính, B thứ hai, C viền, D ngọc hay điểm sáng: mỗi dải [viền, tối, vừa, sáng, chói]
  const PAL={
    dragon:{A:["#120d18","#2c2436","#4a3f58","#73648a","#a899c0"],B:["#3c0810","#8a1420","#cc2a30","#f45c50","#ffc0a8"],C:["#3a220c","#7c4e18","#c08a2c","#ecc050","#fff0a0"],D:["#5a1408","#c23c14","#ff8a2a","#ffd052","#fff8d0"]},
    plain:{A:["#15181f","#3a434e","#667380","#98a5b0","#d4dde2"],B:["#1c100c","#44281a","#6d442a","#9a6a40","#c8986a"],C:["#1c1a18","#4a443c","#7c7262","#aea28a","#dcd2b8"],D:["#1b2a3a","#3a5a78","#6a90b0","#a0c4dc","#e0f2fa"]},
    guardian:{A:["#0a2420","#1a5048","#2e8272","#56b49a","#a8e6c8"],B:["#2a2416","#5c4e2c","#94804c","#c8b478","#f0e4b0"],C:["#10301a","#2a6434","#4e9c4a","#8acc68","#d0f4a0"],D:["#0c3a1a","#1e7a34","#4cc45a","#9cf08c","#f0ffe0"]},
    phoenix:{A:["#3a0c0c","#8a1f14","#d2481e","#f6842e","#ffc060"],B:["#4a240a","#9a5a10","#e09a22","#ffcf4e","#fff2b0"],C:["#4a0a14","#a01c28","#de3c34","#ff7a54","#ffc0a0"],D:["#5a1a00","#d2501a","#ff9a30","#ffe070","#fffbe0"]},
    immortal:{A:["#16141c","#38343f","#5e5866","#8a8490","#c0bac4"],B:["#26103a","#502a72","#8048ac","#b078d8","#e0b8fa"],C:["#3a260c","#7a5418","#b8882e","#e6bc5a","#fff0b0"],D:["#3a0c1c","#8a2440","#d04a62","#f68e94","#ffdcd8"]},
    shadow:{A:["#07060d","#14121f","#242036","#3a3452","#5c5478"],B:["#120c24","#2c1e50","#4c3684","#7a5cc0","#b8a0f0"],C:["#10121c","#2e3446","#565f7a","#8e98b4","#dce4f4"],D:["#2a0a3a","#6a1e90","#b04ae0","#e09cff","#fbeaff"]},
    jade:{A:["#0e3228","#24705a","#4cae88","#8edcb4","#dcfae6"],B:["#1c4a3a","#3a8a6c","#74c8a0","#b4f0cc","#f4fff4"],C:["#3a260c","#8a6018","#cc9a34","#f2cc64","#fff4b8"],D:["#1a4a50","#3a98a0","#80dcd8","#c4fbf0","#ffffff"]},
    berserker:{A:["#22080a","#54141a","#8c2226","#c0402e","#ec7a50"],B:["#1a100c","#3e2618","#684228","#946640","#c49a6c"],C:["#2e261c","#706048","#a89878","#d8ccaa","#fbf6dc"],D:["#3c0206","#96060e","#e01c1c","#ff6a4a","#ffd0b0"]},
    gambler:{A:["#0e0c14","#231e30","#3a3250","#5a4e78","#8a7ea8"],B:["#3a0810","#8a1420","#cc2a30","#f45c50","#ffc0a8"],C:["#3a240a","#8c5c12","#d49c28","#ffd552","#fff6b4"],D:["#50505a","#9a98a0","#d8d4d0","#f6f0e4","#ffffff"]},
    sage:{A:["#0c1c3c","#1e4078","#3870b4","#6aa4de","#b4dcfa"],B:["#3c3626","#88795a","#c4b48c","#ebe0bc","#fffbe8"],C:["#26304a","#53658c","#8ea4c8","#c6d6ec","#ffffff"],D:["#0a3a5a","#1a86b0","#4cd0ec","#a4f4ff","#ffffff"]},
    phantom:{A:["#1c1238","#403070","#6a56a8","#9a8ad8","#d4ccfa"],B:["#0e2c3c","#22647c","#48a4b8","#8adce0","#dcfcfa"],C:["#241a44","#52449a","#8878d4","#beb4f6","#f2eeff"],D:["#2a1050","#6c2cb0","#b468f0","#e2b8ff","#ffffff"]},
    aegis:{A:["#26304a","#66789c","#a4b4d0","#d6e0f0","#ffffff"],B:["#0e2050","#20489c","#3c7cdc","#7ab4fa","#d0eaff"],C:["#3e280a","#926418","#d8a432","#ffd864","#fff8c0"],D:["#0c3464","#2470c0","#58b4ff","#b4e6ff","#ffffff"]},
    warlord:{A:["#2a160a","#643814","#a86424","#dc9840","#fcd488"],B:["#320a10","#74141e","#b02830","#dc5048","#fc9c80"],C:["#3a2608","#8e6212","#d8a428","#ffda58","#fffabc"],D:["#1a1c26","#424a5c","#76829a","#b0bed0","#f0f6fc"]},
    mirage:{A:["#26183c","#5a3a7c","#9a68bc","#d29ce4","#fadcff"],B:["#0e3a40","#22787c","#4cbcb4","#9aece0","#eefffa"],C:["#4a3020","#a07448","#dcb47c","#fae0b0","#fffbe8"],D:["#50204a","#c050a4","#ff94d4","#ffd0f0","#ffffff"]}};
  const K=PXK.BASE.K,M=PXK.BASE.M,O=PXK.BASE.O,Y=PXK.BASE.Y,G=PXK.BASE.G,R=PXK.BASE.R;
  // ---- sáu khuôn. Nhìn bóng là biết loại: kiếm nằm chéo, mũ hở cằm, giáp có tay và tà, nhẫn nghiêng thấy lòng trong, dây chuyền là sợi xích hở với mặt nhỏ, giày hình chữ L có gót.
  // Góc trên phải và góc dưới trái để trống cho nhãn cấp và nhãn bộ. Mọi hình nằm trong lề 1 điểm
  const T=(u,v)=>[24.4-(u-v)*.707,24.4-(u+v)*.707],inv=(x,y)=>{const a=(24.4-x)/.707,b=(24.4-y)/.707;return[(a+b)/2,(b-a)/2]};   // trục của kiếm: u từ chuôi (dưới phải) tới mũi (trên trái), v ngang
  const blade=(g,L,w,m,o={})=>{g.part(g.scan(0,0,32,32,(x,y)=>{const[u,v0]=inv(x,y),v=v0-(o.bend?o.bend(u):0);if(u<(o.from||4)||u>L)return null;const W=(o.w?o.w(u):w)*(u>L-4?(L-u)/4:1);if(v>W||v<-(o.single?W*.5:W))return null;return o.f?o.f(u,v,W,x,y):v>W*.4?4:v>-W*.15?3:2}),m,1)};
  const hilt=(g,gm,gr,pm,o={})=>{g.cap(...T(-3.4,0),...T(4,0),1.45,1.45,gr,{f:(t,u)=>floor(u*8)%2?max(1,t-1):t});if(o.guard!==0){const s=o.guard||5.6;g.cap(...T(4.4,-s),...T(4.4,s),1.5,1.5,gm)}g.ell(...T(-4,0),2,2,pm)};
  const flip=P=>P.map(([x,y])=>[32-x,y]);
  const helm=(g,m,o={})=>{const a=o.a||9,x=16-a;g.poly([[11,13],[21,13],[21,24.6],[18.6,27],[13.4,27],[11,24.6]],"K",{f:(u,v)=>v>.72?2:1});g.ell(16,o.y||13,a,o.b||9.6,m,{f:o.f?(t,u,v,X,Y)=>Y>16?null:o.f(t,u,v,X,Y):(t,u,v,X,Y)=>Y>16?null:t});
    const c=[[x,14.6],[x+5,14.6],[x+5.6,21],[x+5,o.low||28.6],[x+1.8,(o.low||28.6)-1.6],[x+.2,20]];g.poly(c,o.cm||m,{f:o.cf||(u=>u<.35?4:u<.7?3:2)});g.poly(flip(c),o.cm||m,{f:o.cf||(u=>u<.4?2:1)});
    if(o.brow)g.cap(x+.2,14.8,32-x-.2,14.8,1.5,1.5,o.brow)};
  const armor=(g,o)=>{const sl=o.sleeve||"B";if(o.arm!==0)for(const s of[-1,1])g.cap(16+s*10,11,16+s*(o.armx||11.6),18+(o.arml||0),2.4,o.armw||2.1,sl,{d:s>0?-1:0});
    const t=[[10,20],[13.6,20],[13,28],[7.4,27]],sk=o.skirt||"B";for(const P of[t,flip(t)])g.poly(P,sk,{f:o.sf||((u,v)=>v>.86?1:u<.4?3:2)});g.poly([[13.9,20],[18.1,20],[19,28.4],[16,30],[13,28.4]],o.mid||sk,{f:o.mf||((u,v)=>v>.88?1:u<.4?4:3)});
    g.poly([[11.4,3.4],[20.6,3.4],[20,9],[12,9]],"K",{f:(u,v)=>v<.3?3:1});
    g.poly([[8.6,6.4],[11.4,3.6],[12.8,6.4],[16,8.6],[19.2,6.4],[20.6,3.6],[23.4,6.4],[23.4,12],[21.6,19],[10.4,19],[8.6,12]],o.m||"A",{f:o.f||((u,v)=>u<.28?4:u<.52?3:u<.8?2:1)});
    if(o.chest)o.chest();g.cap(10.4,19.4,21.6,19.4,1.4,1.4,o.belt||"O");if(o.buckle)g.ell(16,19.4,1.9,1.8,o.buckle);
    if(o.pad)for(const s of[-1,1])o.pad(16+s*9.4,8.6,s)};
  const ring=(g,m,o={})=>{const w=o.w||2.2,E=(dy,rx,ry)=>Array.from({length:25},(_,i)=>[16+cos(i/24*TAU)*rx,20.6+dy+sin(i/24*TAU)*ry]);g.tube(E(-1.8,8.2,6.6),()=>w*.8,o.back||m,{n:80,f:()=>1});g.tube(E(0,8.6,7.2),u=>w*(.8+.34*max(0,sin(u*TAU))),m,{n:90,f:o.f})};
  const chain=(g,m,o={})=>g.tube([[5.4,2.4],[6.4,9],[10.4,14.8],[16,17],[21.6,14.8],[25.6,9],[26.6,2.4]],()=>o.r||1.15,m,{n:90,f:o.f||((t,u,q,s)=>floor(s/1.7)%2?max(2,t):1)});
  // một chiếc giày duy nhất, cỡ ngang với năm loại kia (khoảng 25 × 27 điểm). Các nét bên dưới ghi theo cỡ cũ của chiếc giày trước (rộng 17, cao 26); one() phóng chúng lên, kể cả tọa độ đưa vào f
  const one=g=>{const sx=1.27,sy=.95,r=1.06,X=x=>(x-21.2)*sx+16,Y=y=>(y-17)*sy+16.5,ix=x=>(x-16)/sx+21.2,iy=y=>(y-16.5)/sy+17,F=(o={})=>o.f?{...o,f:(a,b,c,d,...e)=>o.f(a,b,...(d===undefined?[c]:e.length?[c,ix(d),iy(e[0])]:[ix(c),iy(d)]))}:o;
    return{p:(x,y,m,t)=>{const a=Math.round(X(x+.5)-.5),b=Math.round(Y(y+.5)-.5);g.p(a,b,m,t);g.p(a+1,b,m,t)},poly:(P,m,o)=>g.poly(P.map(([x,y])=>[X(x),Y(y)]),m,F(o)),cap:(a,b,c,d,p,q,m,o)=>g.cap(X(a),Y(b),X(c),Y(d),p*r,q*r,m,o),ell:(x,y,a,b,m,o)=>g.ell(X(x),Y(y),a*sx,b*sy,m,F(o)),
      tube:(P,q,m,o)=>g.tube(P.map(([x,y])=>[X(x),Y(y)]),u=>q(u)*r,m,o),line:(a,b,c,d,m,t)=>g.line(X(a),Y(b),X(c),Y(d),m,t)}};
  const boots=(g0,m,o={})=>{const g=one(g0);
     g.poly([[13.4,5],[22.6,5],[21.4,12],[21.4,17.4],[25.4,19.4],[28.8,22],[29.4,26.4],[13,26.4],[13.6,20],[14.2,12]],m,{f:(u,v,X,Y)=>o.f?o.f((X-13)/9,v,X,Y):X<16.4?4:X<19.6||Y>19&&Y<22?3:2});
     g.poly([[12.6,26],[29.8,26],[29.8,28],[19,28],[18.4,30],[12.6,30]],o.sole||"O",{f:(u,v)=>v<.4?3:2});if(o.on)o.on(0,0,0,g)};
  const cuff=(g,x,y,d,m,r=1.7,dy=0)=>g.cap(x+13.6,y+5.4+dy,x+22.4,y+5.4+dy,r,r,m,{d});
  const strap=(g,x,y,d,m,at,r=1.1,sl=0)=>g.cap(x+14.2,y+at,x+21.2,y+at+sl,r,r,m,{d});
  const toe=(g,x,y,d,m)=>g.poly([[x+23.6,y+19],[x+26.6,y+20],[x+29,y+22],[x+29.6,y+26.6],[x+23,y+26.6]],m,{f:(u,v)=>max(1,(v<.35?4:u<.6?3:2)+d)});
  const shin=(g,x,y,d,m,f)=>g.poly([[x+17,y+7.6],[x+22,y+8],[x+21.8,y+16.6],[x+19.8,y+18.6],[x+17,y+16]],m,{f:f||(u=>max(1,(u<.45?4:u<.75?3:2)+d))});
  const spike=(g,x,y,dx,dy,w,m)=>g.poly([[x-dy*w,y+dx*w],[x+dy*w,y-dx*w],[x+dx,y+dy]],m,{f:(u,v)=>u+v<.9?4:2});
  const tri=(g,P,m,a=3,b=2)=>g.poly(P,m,{f:u=>u<.5?a:b});
  const feather=(g,x,y,a,L,w,m)=>g.tube([[x,y],[x+cos(a)*L*.5,y+sin(a)*L*.5],[x+cos(a+.18)*L,y+sin(a+.18)*L]],u=>w*(1-u*.8)+.35,m,{n:22,f:(t,u,o)=>u>.78?4:abs(o)<.22?1:t});
  const gem=(g,x,y,r,m="D")=>{g.ell(x,y,r,r,m);g.p(x-r*.45,y-r*.45,m,4)};
  const crack=(g,P,m="K")=>{for(let i=1;i<P.length;i++)g.line(...P[i-1],...P[i],m,1)};
  const riv=(g,L,m="C")=>L.forEach(([x,y])=>g.p(x,y,m,4));
  const die=(g,x,y,r,n)=>{g.poly([[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]],"D",{f:(u,v)=>u<.18||v<.18?4:u>.86||v>.86?1:3});const q=r*.52;(n===2?[[-q,-q],[q,q]]:n===5?[[-q,-q],[q,-q],[0,0],[-q,q],[q,q]]:[[-q,-q],[0,0],[q,q]]).forEach(([a,b])=>{if(r>4)for(const[c,d]of[[-1,-1],[0,-1],[-1,0],[0,0]])g.p(x+a+c,y+b+d,"B",c+d<-1?3:2);else g.p(x+a-.5,y+b-.5,"B",2)})};
  const shield=(g,x,y,r,m="B",tr="C")=>{const P=k=>[[x-r*k,y-r*k],[x+r*k,y-r*k],[x+r*k,y+r*.2*k],[x,y+r*1.35*k],[x-r*k,y+r*.2*k]];g.poly(P(1),tr,{f:u=>u<.4?4:2});g.poly(P(.66),m,{f:(u,v)=>u<.5?4-(v>.5):2,e:0})};
  const crown=(g,x,y,w,h,m="C")=>g.poly([[x-w,y],[x-w,y-h*.8],[x-w*.52,y-h*.35],[x,y-h],[x+w*.52,y-h*.35],[x+w,y-h*.8],[x+w,y]],m,{f:(u,v)=>v>.82?1:u<.3?4:u<.7?3:2});
  const wave=(x,y)=>floor((y+sin(x*.7)*1.6)/3)%2;
  const I={
   plain:{
    helmet:g=>{helm(g,"A",{brow:"C"});g.line(16,4.4,16,13,"A",4);g.line(17,4.4,17,13,"A",1);g.poly([[14.8,14],[17.2,14],[16.8,22],[15.2,22]],"C");riv(g,[[9,14],[22,14]])},
    weapon:g=>{blade(g,28.6,2.4,"A");hilt(g,"C","B","C")},
    armor:g=>armor(g,{buckle:"C",pad:(x,y)=>g.ell(x,y,3.7,3.3,"A"),chest:()=>{g.line(16,9,16,16,"A",1);riv(g,[[11,8],[20,8]])}}),
    ring:g=>{ring(g,"C");g.poly([[12.4,8],[19.6,8],[18.4,12.6],[13.6,12.6]],"C");gem(g,16,7.4,3.4)},
    necklace:g=>{chain(g,"O",{r:1,f:t=>t});g.ell(16,23,5.6,5.6,"C");g.ell(16,23,3.4,3.4,"A",{e:0});g.p(14.6,21.4,"A",4)},
    boots:g=>boots(g,"B",{on:(x,y,d,g)=>{cuff(g,x,y,d,"O");strap(g,x,y,d,"C",15)}})},
   // Long: vảy đen, sừng và móng vàng, lửa đỏ
   dragon:{
    helmet:g=>{for(const s of[-1,1])g.tube([[16+s*7,10],[16+s*12,9],[16+s*13,3]],u=>2.3-u*1.7,"C",{n:24});helm(g,"A",{a:8.4,f:(t,u,v,x,y)=>(floor(x)+floor(y/2)*2)%4===0&&floor(y)%2?"C3":t,brow:"C"});for(const s of[-1,1])g.p(16+s*2.6-.5,18,"D",4);feather(g,16,6,-1.2,5.4,1.6,"B");g.poly([[14.6,13],[17.4,13],[16,19]],"C",{f:u=>u<.5?4:2})},
    weapon:g=>{blade(g,28.6,2.7,"A",{f:(u,v,W)=>abs(v)<.6?"D"+(floor(u/2)%2?3:2):v>W*.5?4:v>0?3:2});for(const s of[-1,1])g.tube([T(3.6,s*1),T(5.4,s*4.4),T(9,s*5.6)],u=>1.9-u*1.3,"C",{n:18});hilt(g,"C","B","C",{guard:0});gem(g,...T(4,0),1.8)},
    armor:g=>armor(g,{sleeve:"B",mid:"B",skirt:"A",sf:(u,v)=>v>.8?"C3":floor(v*5)%2?2:3,f:(u,v,x,y)=>(floor(x/2)+floor(y/2))%2?(u<.4?4:3):2,belt:"B",buckle:"C",chest:()=>gem(g,16,12.4,2.4),pad:(x,y,s)=>{g.ell(x,y,3.8,3.3,"A");spike(g,x+s*1,y-2.6,s*3,-5,.4,"C");g.cap(x-3.4,y+2.8,x+3.4,y+2.8,.9,.9,"C")}}),
    ring:g=>{ring(g,"C",{f:(t,u,o,s)=>floor(s/2.2)%2?max(1,t-1):t});g.ell(16,8.6,5.4,4.4,"A",{f:(t,u,v)=>abs(u)<.13&&abs(v)<.7?"K1":hypot(u*1.1,v)<.62?"D"+(v<0?4:3):t});for(const s of[-1,1])spike(g,16+s*4.4,6,s*2.4,-4,.4,"C")},
    necklace:g=>{chain(g,"C");for(const s of[-1,0,1])g.tube([[16+s*3.4,18+abs(s)*-.6],[16+s*4.6,23],[16+s*2.4,29-abs(s)*2.4]],u=>1.9*(1-u)+.3,"Y",{n:16});g.cap(11.6,18,20.4,18,1.7,1.7,"B");gem(g,16,18,1.6)},
    boots:g=>boots(g,"B",{on:(x,y,d,g)=>{cuff(g,x,y,d,"C");shin(g,x,y,d,"A",(u,v)=>max(1,(floor(v*4+u)%2?3:2)+d+(u<.3?1:0)));for(let i=0;i<3;i++)spike(g,x+23.6+i*2.2,y+25.4,2.4,1.4,.5,"C")}})},
   // Thủ Hộ: mai rùa, đá và dây leo
   guardian:{
    helmet:g=>{helm(g,"A",{a:9,f:(t,u,v)=>abs(u)<.07||abs(abs(u)-.55)<.06||abs(v+.35)<.06?1:t,cm:"B"});g.cap(4.4,15.2,27.6,15.2,1.8,1.8,"B");g.tube([[21,4],[25,6],[27,11]],u=>1.4-u*.7,"C",{n:14});g.p(23,3,"C",4);g.p(26,7,"C",4)},
    weapon:g=>{blade(g,27.4,4.3,"A",{f:(u,v,W)=>abs(v)<.8?(floor(u/3)%2?"D4":"D3"):v>W*.6?4:v>0?3:2});hilt(g,"B","O","B",{guard:6.4});for(const s of[-1,1])g.ell(...T(4.4,s*6),2,2,"B")},
    armor:g=>armor(g,{sleeve:"O",skirt:"B",mid:"A",belt:"B",buckle:"D",f:(u,v)=>floor(v*3.6)%2?(u<.4?4:3):u<.5?3:2,chest:()=>{for(const y of[9,13])g.line(9.6,y,22.4,y,"A",1);g.poly([[13,10],[19,10],[18.4,14.6],[16,17],[13.6,14.6]],"D",{f:u=>u<.5?4:2})},pad:(x,y)=>g.ell(x,y,4,3.6,"A",{f:(t,u,v)=>abs(u)<.1||abs(v-.2)<.1?1:t})}),
    ring:g=>{ring(g,"B",{w:2.6});g.ell(16,8.4,6.4,5,"A",{f:(t,u,v)=>abs(u)<.08||abs(abs(u)-.55)<.08||abs(v)<.1?1:t})},
    necklace:g=>{chain(g,"C",{r:1,f:t=>t});for(const[x,y]of[[5.6,8],[9.6,15.6],[22.4,15.6],[26.4,8]])g.ell(x,y,1.9,1.4,"C");g.ell(16,23,5.6,6.2,"A",{f:(t,u,v)=>hypot(u,v)<.36?"D"+(u<0?4:3):abs(u)<.09||abs(v)<.09?1:t})},
    boots:g=>boots(g,"O",{sole:"B",on:(x,y,d,g)=>{cuff(g,x,y,d,"C",1.5);g.ell(x+18.6,y+10.6,4.4,4.2,"A",{f:(t,u,v)=>abs(u)<.1||abs(v)<.1?1:max(1,t+d)});toe(g,x,y,d,"A")}})},
   // Phượng Hoàng: lông vũ, lửa và vàng
   phoenix:{
    helmet:g=>{for(const[a,L]of[[-2.15,10],[-1.57,11],[-1,10]])feather(g,16,9,a-.09,L*.8,2,"A");helm(g,"C",{a:8.6,y:15,b:8.6,cm:"A",cf:(u,v)=>floor(v*4+u)%2?3:2});for(const s of[-1,1])for(let i=0;i<3;i++)feather(g,16+s*7,17+i*2.6,s>0?-.75+i*.3:PI+.75-i*.3,7-i*.8,1.5,i%2?"B":"A");g.poly([[8,15.6],[11,11.6],[16,10.4],[21,11.6],[24,15.6],[18.4,15.4],[16,22],[13.6,15.4]],"B",{f:(u,v)=>v<.35?4:u<.5?3:2});gem(g,16,12.6,1.5)},
    weapon:g=>{blade(g,28.8,2.6,"B",{bend:u=>sin(u*.5)*.7,f:(u,v,W)=>v>W*.35?"D4":v>-W*.2?3:"A2"});for(const s of[-1,1])for(let i=0;i<3;i++)feather(g,...T(5+i*.4,s*1.8),-2.356+s*(1.3+i*.34),7.4-i*1.2,1.6,"A");hilt(g,"B","C","B",{guard:0});g.ell(...T(4.4,0),2.6,2.6,"B");gem(g,...T(4.4,0),1.5)},
    armor:g=>armor(g,{sleeve:"C",skirt:"A",mid:"B",sf:(u,v)=>v>.8?"D4":floor(u*4)%2?3:2,m:"C",belt:"B",buckle:"D",chest:()=>{for(let r=0;r<2;r++)for(let i=0;i<4-r;i++)feather(g,11+i*3.3+r*1.7,9.6+r*3.2,1.57,5,1.6,r?"A":"B")},pad:(x,y,s)=>{for(let i=0;i<3;i++)feather(g,x-s*3,y+1,s>0?-.95+i*.5:PI+.95-i*.5,7.4,1.7,"A")}}),
    ring:g=>{ring(g,"B",{w:1.8});for(const s of[-1,1])for(let i=0;i<3;i++)feather(g,16+s*2,11,s>0?-.25-i*.42:PI+.25+i*.42,8.6-i*.8,1.5,"A");PXK.flame(g,15.5,12,10,2.8,0,"D")},
    necklace:g=>{chain(g,"B");for(let i=-2;i<=2;i++)feather(g,16+i*1.2,19,1.4-i*.3,11-abs(i)*1.6,1.8,i%2?"B":"A");g.ell(16,18.6,3.2,2.8,"B");gem(g,16,18.6,1.7)},
    boots:g=>boots(g,"C",{on:(x,y,d,g)=>{cuff(g,x,y,d,"B");if(!d)for(let i=0;i<3;i++)feather(g,x+15.6,y+18-i*2.4,PI+.55+i*.2,8-i*.8,1.5,i%2?"B":"A");toe(g,x,y,d,"B")}})},
   // Bất Khuất: thép sứt mẻ, đinh vàng, khăn tím
   immortal:{
    helmet:g=>{helm(g,"A",{brow:"C"});g.poly([[4,3],[11.6,3],[9.6,7.6],[6,10]],"K",{f:()=>null,e:0});crack(g,[[17,5],[20,8],[18.4,10],[21,13]]);g.tube([[23,15],[27.6,17],[26.4,22],[28.6,28]],u=>2-u*.8,"B",{n:20});riv(g,[[18,9],[21,10],[9,15],[15,14]]);g.line(12,18,20,24,"B",3);g.line(12,19,19,25,"B",2)},
    weapon:g=>{blade(g,27.4,3.1,"A",{f:(u,v,W)=>{if(u>12&&u<13.6&&v>W*.4||u>19&&u<20.8&&v<-W*.25)return null;return v>W*.45?4:v>-W*.2?3:1}});crack(g,[T(16,2.6),T(17.4,0),T(16.4,-2.6)]);riv(g,[T(15,0),T(18.6,0)]);g.cap(...T(6.4,0),...T(9.6,0),3,2.8,"B",{f:(t,u)=>floor(u*5)%2?t:max(1,t-1)});hilt(g,"C","B","C",{guard:5})},
    armor:g=>armor(g,{sleeve:"O",skirt:"O",mid:"B",belt:"O",buckle:"C",chest:()=>{crack(g,[[11.6,8],[14,11],[12,14],[14.6,17]]);riv(g,[[11,11],[14.6,12],[11,15]]);g.poly([[19.4,4.6],[23.6,8.4],[13.4,18.4],[10,18]],"B",{f:(u,v,x,y)=>floor((x+y)/2.4)%3?3:2})},pad:(x,y,s)=>{if(s>0){g.ell(x,y,3.8,3.4,"A",{f:(t,u,v)=>u>.1&&v<-.3?null:t});return}g.ell(x,y,3.8,3.4,"A");riv(g,[[x-1,y-.6]])}}),
    ring:g=>{ring(g,"A",{f:(t,u)=>abs(u-.14)<.025||abs(u-.4)<.025?1:t});for(const a of[.55,2.5])g.cap(16+cos(a)*6.6,20.6+sin(a)*5.4,16+cos(a)*10.8,20.6+sin(a)*9.2,1.4,1.4,"C");g.poly([[11.4,5],[20.6,5],[21.6,9.4],[16,13],[10.4,9.4]],"C",{f:u=>u<.4?4:2});gem(g,16,8,2.8)},
    necklace:g=>{chain(g,"A");g.poly([[10.6,17.6],[21.4,17.6],[21,24],[16,30],[11,24]],"A",{f:u=>u<.4?4:u<.7?3:2});crack(g,[[16,18],[14.4,22],[17.4,24],[15.4,28]]);riv(g,[[13,21],[18.4,21],[17,26]]);g.cap(10.6,17.8,21.4,17.8,1.3,1.3,"C")},
    boots:g=>boots(g,"O",{sole:"A",on:(x,y,d,g)=>{cuff(g,x,y,d,"C",1.3);shin(g,x,y,d,"A");strap(g,x,y,d,"B",11,1.5,3);strap(g,x,y,d,"B",15.4,1.3,-3);if(!d)toe(g,x,y,d,"A")}})},
   // Bóng: vải đen, chỉ tím, lưỡi mảnh
   shadow:{
    helmet:g=>{g.poly([[17,1.6],[24,5],[27,14],[28,28.4],[20.4,30],[16,27],[11.6,30],[4,28.4],[5,14],[8,5]],"A",{f:(u,v)=>u<.16?4:u<.36?3:u<.78?2:1});g.ell(16,16.4,6.4,8.4,"K",{f:()=>1});for(const x of[12,18]){g.p(x,15.4,"D",4);g.p(x+1,15.4,"D",4);g.p(x+(x<16?2:-1),16.4,"D",3)}g.poly([[9.4,20],[22.6,20],[20.6,26],[16,28.4],[11.4,26]],"B",{f:(u,v)=>v<.2?4:u<.4?3:2})},
    weapon:g=>{const b=u=>-((u-15)**2)/46+3;blade(g,29,2.1,"C",{bend:b,single:1,f:(u,v,W)=>v>W*.45?4:v>0?3:"B2"});g.cap(...T(4,-3),...T(4,4.2),1.3,1.3,"B");hilt(g,"B","A","B",{guard:0});g.tube([T(-4.4,0),[25,29],[21,30]],()=>.9,"D",{n:12})},
    armor:g=>armor(g,{sleeve:"A",arml:3,armw:2,skirt:"A",mid:"B",belt:"B",m:"A",f:(u,v,x,y)=>u<.3?4:u<.6?3:2,chest:()=>{g.poly([[8.6,8],[12,4.8],[22.4,16],[21,18.4]],"B",{f:u=>u<.5?4:3});riv(g,[[13,9],[15.6,12],[18.4,15]])},pad:(x,y,s)=>g.poly([[x-3,y-1.4],[x+s*1,y-3.4],[x+3,y-1.4],[x+s*4.4,y+3.4],[x-s*2.4,y+2.6]],"B",{f:u=>u<.4?3:2})}),
    ring:g=>{ring(g,"C",{w:1.7});g.poly([[16,1.8],[20.4,8],[16,14],[11.6,8]],"B",{f:(u,v)=>u<.45?(v<.5?4:3):2});g.p(15,7,"D",4);g.p(15,8,"D",4)},
    necklace:g=>{chain(g,"B",{r:1});g.poly([[16,18],[18.4,20.4],[17.6,26.6],[16,30.6],[14.4,26.6],[13.6,20.4]],"C",{f:u=>u<.45?4:u<.6?3:2});g.cap(11.6,19.4,20.4,19.4,1.3,1.3,"A");gem(g,16,19,1.7)},
    boots:g=>boots(g,"A",{sole:"K",f:(u,v)=>u<.3?4:u<.62?3:2,on:(x,y,d,g)=>{for(let i=0;i<4;i++)strap(g,x,y,d,"B",9+i*2.8,.8,i%2?1.6:-1.6);cuff(g,x,y,d,"B",1.1);if(!d)g.poly([[x+26,y+20.4],[x+29.6,y+23],[x+29.6,y+26.4],[x+25.4,y+26.4]],"C",{f:u=>u<.5?4:2})}})},
   // Ngọc: ngọc chạm và chỉ vàng
   jade:{
    helmet:g=>{helm(g,"A",{f:(t,u,v,x,y)=>floor(x)%4===0?"C3":floor(y)%4===0?1:min(4,t+1),brow:"C",cf:(u,v,x,y)=>floor(y)%4===0?1:u<.4?4:3});g.poly([[16,.8],[18.6,5],[16,8.6],[13.4,5]],"D",{f:u=>u<.5?4:2})},
    weapon:g=>{blade(g,28,3,"A",{f:(u,v,W)=>v>W*.5?4:abs(v)<.7&&floor(u/2.4)%2?"C4":v>0?3:2});hilt(g,"C","C","A",{guard:0});for(const s of[-1,1])g.tube([T(4,0),T(5.6,s*4),T(3,s*6),T(1.8,s*4)],u=>1.5-u*.5,"C",{n:18})},
    armor:g=>armor(g,{sleeve:"D",skirt:"C",mid:"A",sf:(u,v,x,y)=>floor(y)%3===0?1:u<.4?4:3,f:(u,v,x,y)=>{const i=floor(x)%4,j=floor(y)%4;return i===0&&j===0?"C4":i===0||j===0?1:u<.45?4:3},belt:"C",buckle:"A",chest:()=>{g.ell(16,12.6,3.6,3.6,"C");g.ell(16,12.6,2.4,2.4,"D",{e:0});g.p(15,11.4,"D",4)},pad:(x,y)=>{g.ell(x,y,3.8,3.4,"A");g.cap(x-3,y+2.8,x+3,y+2.8,.9,.9,"C")}}),
    ring:g=>{ring(g,"A",{w:2.6,f:(t,u,o)=>abs(o)<.16?4:t});for(const a of[.5,2.64])g.cap(16+cos(a)*6,20.6+sin(a)*5,16+cos(a)*11,20.6+sin(a)*9.4,1.4,1.4,"C");g.ell(16,8.8,5.4,4.6,"C");g.ell(16,8,3.8,3.2,"D");g.p(14.4,6.6,"D",4)},
    necklace:g=>{chain(g,"C");g.ell(16,22.4,5.8,5.8,"A",{f:(t,u,v)=>hypot(u,v)<.3?"C2":abs(hypot(u,v)-.66)<.08?1:min(4,t+1)});g.cap(16,16.8,16,18,1.5,1.5,"C");g.tube([[16,27.6],[16,30.4]],()=>1.2,"B",{n:8})},
    boots:g=>boots(g,"D",{sole:"C",f:(u,v)=>u<.3?4:u<.65?3:2,on:(x,y,d,g)=>{cuff(g,x,y,d,"C");shin(g,x,y,d,"A",(u,v,X,Y)=>max(1,(floor(Y)%4===0?1:u<.5?4:3)+d));toe(g,x,y,d,"A")}})},
   // Cuồng Chiến: da thú, xương, máu
   berserker:{
    helmet:g=>{for(const s of[-1,1])g.tube([[16+s*7,12],[16+s*13,11],[16+s*13,3]],u=>2.9-u*2.2,"C",{n:24});helm(g,"B",{a:8.6,f:(t,u,v)=>floor(u*9+v*4)%3===0?max(1,t-1):t,cm:"A"});for(const s of[-1,1])g.p(16+s*2.6-.5,18.4,"D",4);g.cap(8,14.8,24,14.8,1.4,1.4,"C");for(const x of[12,15,18.4])tri(g,[[x-1.2,16],[x+1.6,16],[x+.2,20]],"C",4,3)},
    weapon:g=>{blade(g,27.4,3,"C",{w:u=>2.8+(floor(u/3.2)%2?1.6:0),f:(u,v,W)=>v>W*.45?4:v>-W*.1?3:2});for(let i=0;i<3;i++)spike(g,...T(10+i*5.4,-2.6),-.4*3.4,.9*3.4,.5,"C");hilt(g,"C","B","A",{guard:4.6});g.line(...T(22,1),...T(13,.6),"D",3);g.line(...T(19,0),...T(14,-.4),"D",2)},
    armor:g=>armor(g,{arm:0,skirt:"B",mid:"A",sf:(u,v)=>v>.78&&floor(u*6)%2?null:floor(u*5)%2?3:2,m:"B",f:(u,v,x,y)=>floor(x*1.1+y*.6)%4===0?1:u<.4?4:3,belt:"A",chest:()=>{g.poly([[8.4,8],[11.6,5.6],[23,16],[21,18.4]],"A");g.poly([[23.6,8],[20.4,5.6],[9,16],[11,18.4]],"A");g.ell(16,12.4,3.8,3.4,"C");for(const x of[13.6,17.2]){g.p(x,12,"K",1);g.p(x+1,12,"K",1)}g.p(15.4,14.4,"K",1)},pad:(x,y,s)=>{for(let i=-1;i<=1;i++)spike(g,x+i*2.4,y-1,s*1+i*.8,-6,.34,"C");g.ell(x,y+1,4.2,3.4,"B",{f:(t,u)=>floor(u*6)%2?t:max(1,t-1)})}}),
    ring:g=>{ring(g,"A",{w:2.3});for(const a of[-2.5,-2,-1.57,-1.14,-.64])spike(g,16+cos(a)*8,20+sin(a)*7.4,cos(a)*8.6,sin(a)*9,.24,"C");g.ell(16,11.6,2.8,2.4,"D");g.p(15,10.6,"D",4)},
    necklace:g=>{chain(g,"B",{r:1.1,f:t=>t});for(const[x,y,L]of[[8,12.4,6],[11.6,15.4,7.6],[16,17,12],[20.4,15.4,7.6],[24,12.4,6]])g.tube([[x,y],[x+(x-16)*.06,y+L*.6],[x-(x-16)*.05,y+L]],u=>(L>10?2.6:1.9)*(1-u)+.35,"C",{n:16});for(const[x,y]of[[16,17.4],[11.6,15.4],[20.4,15.4]])g.ell(x,y,1.6,1.3,"A")},
    boots:g=>boots(g,"O",{on:(x,y,d,g)=>{g.ell(x+18,y+8,5.8,4.6,"B",{f:(t,u,v)=>floor(u*6+v*2)%2?max(1,t+d):1});for(let i=0;i<3;i++)spike(g,x+23+i*2.4,y+25.6,2.6,1.6,.5,"C");strap(g,x,y,d,"A",15.4,1.2)}})},
   // Đổ Thần: xúc xắc, đồng tiền, quân bài
   gambler:{
    helmet:g=>{g.poly([[8,5],[24,5],[23,21],[9,21]],"A",{f:u=>u<.18?4:u<.42?3:u<.8?2:1});g.ell(16,5,8,2.2,"A");g.cap(4.6,22.4,27.4,22.4,2.3,2.3,"A");g.cap(9,18.6,23,18.6,1.7,1.7,"B");g.poly([[19.6,6.4],[25,7.6],[23,17],[17.8,15.8]],"D",{f:(u,v)=>u<.2?4:3});g.p(21,10,"B",2);g.p(20,11,"B",3);g.p(21,11,"B",3);g.p(22,11,"B",2);g.p(21,12,"B",2)},
    weapon:g=>{blade(g,28.4,2.3,"D",{f:(u,v,W)=>v>W*.35?4:v>-W*.1?3:1});for(const u of[12,17,22]){g.p(...T(u,0),"B",3);g.p(...T(u+1,0),"B",2)}hilt(g,"C","A","C",{guard:0});g.ell(...T(4.6,0),4.4,4.4,"C",{f:(t,u,v)=>abs(u)+abs(v)<.5?"B"+(u<0?3:2):hypot(u,v)>.8?4:t})},
    armor:g=>armor(g,{sleeve:"A",arml:4,armw:2,m:"A",skirt:"A",mid:"D",mf:(u,v)=>v>.5?null:u<.4?4:3,belt:"B",buckle:"C",f:u=>u<.2?4:u<.4?3:u<.8?2:1,chest:()=>{g.poly([[13,5],[19,5],[17.6,17.4],[14.4,17.4]],"D",{f:u=>u<.5?4:3});tri(g,[[12.6,4.4],[15.6,12],[10.4,9.6]],"B",4,3);tri(g,[[19.4,4.4],[16.4,12],[21.6,9.6]],"B",3,2);tri(g,[[13.4,6.6],[13.4,9.8],[16,8.2]],"B");tri(g,[[18.6,6.6],[18.6,9.8],[16,8.2]],"B");g.p(15.5,12,"C",4);g.p(15.5,15,"C",4)}}),
    ring:g=>{ring(g,"C",{w:2});die(g,16,8,5.4,5)},
    necklace:g=>{chain(g,"B",{r:1.1,f:t=>t});g.ell(16,23,6.2,6.2,"C",{f:(t,u,v)=>max(abs(u),abs(v))<.3?"K1":abs(hypot(u,v)-.78)<.08?1:t});for(const[x,y]of[[15.5,18.6],[15.5,26.4],[11.6,22.5],[19.4,22.5]])g.p(x,y,"B",2)},
    boots:g=>boots(g,"D",{sole:"K",f:(u,v)=>u<.4?4:3,on:(x,y,d,g)=>{g.poly([[x+13.4,y+5],[x+22.6,y+5],[x+21.4,y+12],[x+21.2,y+16.4],[x+13.8,y+16.4],[x+14.2,y+12]],"A",{f:u=>max(1,(u<.3?4:u<.6?3:2)+d)});cuff(g,x,y,d,"B",1.5);toe(g,x,y,d,"A");for(const k of[9,12,15])g.p(x+20,y+k,"C",4+min(0,d))}})},
   // Hiền Giả: vải xanh, sách, giấy và bút
   sage:{
    helmet:g=>{g.poly([[9.6,13],[22.4,13],[23.4,23],[21,28],[17.6,25],[14.4,25],[11,28],[8.6,23]],"A",{f:u=>u<.35?3:u<.7?2:1});g.ell(16,20,4.6,4.8,"K",{f:()=>1});g.poly([[3,9.4],[16,3],[29,9.4],[16,15.8]],"A",{f:(u,v)=>u+v<.8?4:u<.6?3:2});g.cap(9,16,23,16,1.4,1.4,"B");g.tube([[16,9],[24,10.4],[25.4,16],[25,21]],()=>.9,"C",{n:22});g.ell(25,23,1.8,3,"D");gem(g,16,16,1.6)},
    weapon:g=>{g.cap(...T(-4,0),...T(20,0),1.5,1.4,"B",{f:(t,u)=>floor(u*10)%3?t:max(1,t-1)});blade(g,29.4,3,"A",{from:18,w:u=>3.1-abs(u-22)*.16,f:(u,v,W)=>u>25?"K2":v>W*.3?4:v>-W*.2?3:2});g.cap(...T(17.4,-1.6),...T(17.4,1.6),1.8,1.8,"C");g.ell(...T(-4.4,0),2,2,"D");g.tube([T(-3,0),[29.4,24],[28.4,19.6]],()=>.9,"D",{n:12});for(const[u,v]of[[24,5],[15,4.6],[20,-5.4]])g.p(...T(u,v),"D",4)},
    armor:g=>armor(g,{sleeve:"A",armx:11.6,arml:2.4,armw:3.4,skirt:"A",mid:"B",sf:(u,v)=>v>.84?"B4":u<.45?3:2,belt:"C",m:"A",chest:()=>{g.poly([[11.4,5],[14,4.4],[19.6,17.8],[15.6,17.8]],"B",{f:u=>u<.5?4:3});g.poly([[20.6,5],[18,4.4],[16,9],[17.4,12]],"B",{f:()=>2});gem(g,20,13,1.6)}}),
    ring:g=>{ring(g,"C",{w:1.8});g.poly([[9,4.4],[16,6.2],[23,4.4],[23,12.4],[16,14.2],[9,12.4]],"B",{f:(u,v)=>abs(u-.5)<.06?1:v>.84?2:4});for(const y of[7,9]){g.line(11,y,14.6,y+.8,"A",2);g.line(17.8,y+.8,21.4,y,"A",2)}g.p(15.5,2,"D",4)},
    necklace:g=>{chain(g,"A",{r:1,f:t=>t});g.poly([[11,18],[21,18],[21,28],[11,28]],"B",{f:u=>u<.14?4:3});for(const y of[18,28.4])g.cap(10.4,y,21.6,y,1.7,1.7,"O");for(const y of[21,23,25])g.line(13,y,y===23?17.6:19.6,y,"A",2)},
    boots:g=>boots(g,"A",{sole:"B",on:(x,y,d,g)=>{g.poly([[x+13,y+4],[x+23,y+4],[x+22.6,y+10.4],[x+13.6,y+10.4]],"B",{f:u=>max(1,(u<.45?4:3)+d)});strap(g,x,y,d,"C",15.4,1);g.poly([[x+25,y+18.4],[x+29.8,y+18.6],[x+29.6,y+24],[x+26,y+23]],"A",{f:u=>max(1,(u<.5?4:3)+d)})}})},
   // Ảo Ảnh: mỗi món kéo theo một bản mờ
   phantom:{
    helmet:g=>{g.ell(20,15,8.4,10.6,"B",{f:(t,u,v,x,y)=>(floor(x)+floor(y))%2?t:null});g.poly([[5,10],[9.6,3.4],[17,3.4],[21.6,10],[20.6,21],[13.4,29.4],[6,21]],"C",{f:u=>u<.3?4:u<.65?3:2});g.poly([[7,13],[12,14.6],[11.4,17.6],[7.6,16.6]],"K",{f:()=>1});g.poly([[19.8,13],[14.8,14.6],[15.4,17.6],[19.2,16.6]],"K",{f:()=>1});g.poly([[13.4,3.6],[15,9],[13.4,12.6],[11.8,9]],"D",{f:u=>u<.5?4:3});g.line(13.4,18,13.4,28,"A",3)},
    weapon:g=>{blade(g,27.4,2,"B",{bend:()=>-3.8,f:(u,v,W,x,y)=>(floor(x)+floor(y))%2?3:null});blade(g,28.8,2.1,"C");hilt(g,"D","A","D",{guard:4.6})},
    armor:g=>{g.poly([[14,6],[28,8],[29,27],[17,29.6]],"B",{f:(u,v,x,y)=>(floor(x)+floor(y))%2?3:null});armor(g,{sleeve:"C",skirt:"A",mid:"C",m:"A",f:(u,v,x,y)=>wave(x,y)?(u<.4?4:3):2,sf:(u,v)=>v>.7?(floor(u*5)%2?null:3):u<.5?3:2,belt:"D",chest:()=>g.poly([[16,9],[18.6,12.6],[16,17],[13.4,12.6]],"D",{f:u=>u<.5?4:3}),pad:(x,y,s)=>g.tube([[x-s*3,y],[x+s*1,y-2.6],[x+s*4.4,y+2.6]],u=>3-u*1.9,"C",{n:16})})},
    ring:g=>{g.tube(Array.from({length:25},(_,i)=>[19.6+cos(i/24*TAU)*8,18.4+sin(i/24*TAU)*6.8]),()=>1.7,"B",{n:80,f:(t,u,o,s,x,y)=>(floor(x)+floor(y))%2?t:null,e:0});ring(g,"C",{w:1.9});g.poly([[16,2.4],[21,8.6],[16,14],[11,8.6]],"D",{f:(u,v)=>u<.45?(v<.45?4:3):2})},
    necklace:g=>{chain(g,"C",{r:1});g.ell(19.4,23,5,6,"B",{f:(t,u,v,x,y)=>(floor(x)+floor(y))%2?t:null});g.poly([[9.8,19.4],[13,17],[17.6,17],[20.6,19.4],[19.6,25.4],[15.2,30.4],[10.8,25.4]],"A",{f:u=>u<.35?4:u<.7?3:2});g.poly([[11.4,21],[14.4,22],[13.8,24],[11.6,23.4]],"K",{f:()=>1});g.poly([[19,21],[16,22],[16.6,24],[18.8,23.4]],"K",{f:()=>1})},
    boots:g=>{boots(g,"A",{f:(u,v)=>u<.3?4:u<.62?3:2,on:(x,y,d,g)=>{for(let k=0;k<3;k++)g.line(10.4,11+k*4,13,11+k*4,"B",3);g.tube([[x+13,y+7],[x+18,y+4.4],[x+23,y+7]],()=>1.6,"C",{n:14});strap(g,x,y,d,"D",15,1.1);if(!d)toe(g,x,y,d,"C")}})}},
   // Thánh Thuẫn: thép trắng, viền vàng, khiên xanh
   aegis:{
    helmet:g=>{for(const s of[-1,1])for(let i=0;i<3;i++)feather(g,16+s*7.6,14+i*1.6,s>0?-1.05+i*.32:PI+1.05-i*.32,8.4-i*1.2,1.7,"A");helm(g,"A",{a:8,brow:"C"});shield(g,16,9,3.8)},
    weapon:g=>{blade(g,28.8,2.8,"A",{f:(u,v,W)=>abs(v)<.7?"B3":v>W*.5?4:v>0?3:2});hilt(g,"C","B","C",{guard:0});g.poly([T(3,-6),T(9.6,-4.4),T(11,0),T(9.6,4.4),T(3,6),T(2,0)],"C",{f:u=>u<.5?4:2});g.poly([T(4,-3.8),T(8.4,-2.8),T(9.4,0),T(8.4,2.8),T(4,3.8),T(3.4,0)],"B",{e:0});gem(g,...T(6.4,0),1.3)},
    armor:g=>armor(g,{sleeve:"B",skirt:"B",mid:"C",sf:(u,v)=>v>.82?"C4":u<.45?3:2,belt:"C",chest:()=>shield(g,16,11.4,4.4),pad:(x,y)=>{g.ell(x,y,3.9,3.5,"A");g.cap(x-3.2,y+2.8,x+3.2,y+2.8,.9,.9,"C")}}),
    ring:g=>{ring(g,"C",{w:2});shield(g,16,7,5.2,"B","A");g.p(14,5,"D",4);g.p(15,5,"D",4)},
    necklace:g=>{chain(g,"C");shield(g,16,22,5.6);gem(g,16,21.4,2)},
    boots:g=>boots(g,"B",{sole:"C",on:(x,y,d,g)=>{cuff(g,x,y,d,"C");shin(g,x,y,d,"A");if(!d)shield(g,x+18.6,y+9.6,3.2);toe(g,x,y,d,"A")}})},
   // Chiến Vương: vương miện, áo choàng đỏ, giáp đồng
   warlord:{
    helmet:g=>{helm(g,"A",{a:8.6,y:15,b:8});crown(g,16,14,9.4,11.6);g.cap(6.8,15.2,25.2,15.2,1.6,1.6,"C");riv(g,[[9,12],[15.5,11.4],[22,12]],"B");g.poly([[14.6,15.6],[17.4,15.6],[16.8,24],[15.2,24]],"A")},
    weapon:g=>{blade(g,28,3.6,"D",{w:u=>u>20?4.8:u>8?3:2.6,f:(u,v,W)=>abs(v)<.7?1:v>W*.55?4:v>0?3:2});hilt(g,"C","B","C",{guard:6});gem(g,...T(4.4,0),2,"B");g.tube([T(-4,0),[29.6,24.4],[29.4,20]],()=>1.1,"B",{n:12})},
    armor:g=>{g.poly([[6,8],[26,8],[29.4,29],[2.6,29]],"B",{f:(u,v,x)=>floor(x/2.6)%2?3:2});armor(g,{arm:0,skirt:"A",mid:"C",f:(u,v,x,y)=>floor(y)%4===0&&y>11?1:u<.3?4:u<.7?3:2,belt:"C",buckle:"B",chest:()=>g.poly([[11.6,8.4],[20.4,8.4],[18.6,13.6],[16,16],[13.4,13.6]],"C",{f:u=>u<.45?4:2}),pad:(x,y,s)=>{for(const i of[0,1])spike(g,x+s*(i*3-.8),y-1.6,s*(1+i*1.6),-5.4+i,.4,"C");g.ell(x,y+.4,4,3.4,"A");g.cap(x-3.4,y+3,x+3.4,y+3,.9,.9,"C")}})},
    ring:g=>{ring(g,"A",{w:2.4});crown(g,16,13.4,7.4,11);gem(g,16,10.4,1.9,"B");g.p(11,11,"D",4);g.p(20,11,"D",4)},
    necklace:g=>{chain(g,"C");for(const P of[[[12,22],[16,23],[14,30.4],[11.8,28.4],[9.4,29.4]],[[20,22],[16,23],[18,30.4],[20.2,28.4],[22.6,29.4]]])g.poly(P,"B",{f:u=>u<.5?3:2});g.ell(16,21,5.2,5.2,"C",{f:(t,u,v)=>floor((Math.atan2(v,u)+PI)/PI*6)%2&&hypot(u,v)>.7?1:t});gem(g,16,21,2.7,"B")},
    boots:g=>boots(g,"A",{on:(x,y,d,g)=>{crown(g,x+18,y+10,5.6,7.4);shin(g,x,y+3,d,"B");if(!d)spike(g,x+14,y+24,-4,-1,.45,"C");strap(g,x,y,d,"C",17.6,1.1)}})},
   // Ảo Cảnh: gương vỡ và cát
   mirage:{
    helmet:g=>{g.part(g.scan(3,2,29,30,(x,y)=>{const o=sin(y*.7)*1.6,u=(x-16-o)/9,v=(y-16)/12.4;return u*u+v*v>1?null:wave(x,y)?(u<-.2?4:3):(u<0?3:2)}),"A",1);g.poly([[9.6,15],[22.4,15],[21,20.4],[16,22.4],[11,20.4]],"B",{f:(u,v)=>u+v<.6?4:u<.7?3:1});for(const[x,y]of[[5,6],[27,8]])g.poly([[x,y-3.6],[x+2.4,y],[x,y+3.6],[x-2.4,y]],"D",{f:u=>u<.5?4:2})},
    weapon:g=>{blade(g,28.4,2.7,"B",{bend:u=>sin(u*.62)*1.6,f:(u,v,W)=>floor(u/4)%2?(v>0?"D4":"D3"):v>W*.2?4:3});hilt(g,"C","A","C",{guard:0});g.poly([T(4.6,-6),T(7,0),T(4.6,6),T(2.2,0)],"C",{f:u=>u<.5?4:2});gem(g,...T(4.6,0),1.7)},
    armor:g=>armor(g,{sleeve:"C",skirt:"C",mid:"B",m:"A",f:(u,v,x,y)=>wave(x,y)?(u<.45?4:3):2,belt:"C",chest:()=>{for(const P of[[[11,8],[15.6,10.4],[12.4,16]],[[16.8,10],[21.6,8],[19.4,15]],[[15.6,12],[18,16.6],[13.6,17]]])g.poly(P,"B",{f:(u,v)=>u+v<.7?4:u<.6?3:2})},pad:(x,y,s)=>g.poly([[x-4,y+3],[x-s*1,y-6],[x+4,y+2],[x+s*2.4,y+4.6]],"D",{f:u=>u<.45?4:2})}),
    ring:g=>{ring(g,"C",{w:2.2,f:(t,u,o,s)=>floor(s/1.8)%3===0?max(1,t-1):t});g.poly([[16,1.4],[21.6,7],[16,14],[10.4,7]],"B",{f:(u,v)=>u<.45?(v<.4?4:3):v<.4?"D4":2})},
    necklace:g=>{chain(g,"A",{r:1.1,f:t=>t});g.poly([[11,18.6],[21,18.6],[16.8,24],[21,29],[11,29],[15.2,24]],"B",{f:(u,v)=>v<.3?(u<.3?4:3):v>.7?"C3":u<.45?4:3});g.cap(10.4,18.4,21.6,18.4,1.4,1.4,"C");g.cap(10.4,29,21.6,29,1.4,1.4,"C");g.line(16,22,16,27,"C",4)},
    boots:g=>boots(g,"C",{sole:"A",on:(x,y,d,g)=>{cuff(g,x,y,d,"A",1.8);if(!d)g.poly([[x+18.4,y+7.4],[x+21.6,y+12],[x+18.4,y+17],[x+15.2,y+12]],"B",{f:u=>u<.5?4:2});g.poly([[x+22.6,y+18.6],[x+29.6,y+22],[x+29.4,y+26.4],[x+24,y+26.4]],"A",{f:(u,v)=>max(1,(v<.4?4:3)+d)})}})}};
  const img={},url={};
  // vẽ trên nền rộng hơn rồi cắt lại quanh hình, để món nào cũng đứng đúng giữa ô
  const get=(set,slot)=>{const k=set+"_"+slot;if(img[k])return img[k];const f=I[set]?.[slot];if(!f)return null;const g=new PXK.Px(40,40,4,4);f(g);g.out("");const[x,y,w,h]=g.box(),a=g.img({K,M,O,Y,G,R,...PAL[set]}),c=document.createElement("canvas");c.width=c.height=32;
    c.getContext("2d").drawImage(a,Math.round((32-w)/2-.01)-x,Math.round((32-h)/2-.01)-y);return img[k]=c};
  return{get,url:(set,slot)=>{const k=set+"_"+slot;return url[k]||(url[k]=get(set,slot)?.toDataURL()||null)},sets:Object.keys(I)}})();
