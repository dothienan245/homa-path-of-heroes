// Khung và sáu tab bằng pixel: con đường, ba dòng khí, cây phúc tinh, vòng khắc hệ, cột tinh thông, cờ phe, đĩa nhạc đều xếp bằng ô vuông.
// Màu lấy từ biến CSS lúc vẽ, nên giao diện ngày và đêm dùng chung một bản vẽ. Từ v1.1.7g đây là kiểu duy nhất; data-style="pixel" nằm sẵn trong page.html
try{localStorage.removeItem("homa_style")}catch(e){}
const PXLOOK=(()=>{const fs=new Set();let n=0;const root=document.documentElement;
  new MutationObserver(()=>{n++;[...fs].forEach(f=>f(n))}).observe(root,{attributes:true,attributeFilter:["data-theme"]});
  return{on:f=>{fs.add(f);return()=>fs.delete(f)}}})();
// vẽ lại khi đổi sáng tối
function usePxLook(){const[n,set]=useState(0);useEffect(()=>PXLOOK.on(set),[]);return`${document.documentElement.dataset.theme}|${n}`}
const pxDay=()=>document.documentElement.dataset.theme!=="kim-da";
// cỡ một ô pixel tính bằng px của trang: luôn là số nguyên điểm màn hình, nên không ô nào bị nhoè
const pxCell=want=>{const d=window.devicePixelRatio||1;return Math.max(1,Math.round(want*d))/d};
const PXU=(()=>{
  const{round,floor,ceil,max,min,abs,sin,cos,PI,sqrt,hypot}=Math,rn=(i,s=0)=>{const v=sin(i*127.1+s*311.7+7.3)*43758.5453;return v-floor(v)};
  const hex=c=>{c=c.trim();if(c[0]==="#"){if(c.length===4)c="#"+[...c.slice(1)].map(x=>x+x).join("");return[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))}const m=c.match(/[\d.]+/g)||[128,128,128];return m.slice(0,3).map(Number)};
  const mix=(a,b,t)=>{a=hex(a);b=hex(b);return"#"+a.map((v,i)=>round(v+(b[i]-v)*t).toString(16).padStart(2,"0")).join("")};
  const R=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),max(1,round(w)),max(1,round(h)))};
  // nét đi theo ô: điểm nào cũng rơi vào lưới, nên đường chéo thành bậc thang
  const line=(g,P,w,c)=>{g.fillStyle=c;const o=(w-1)/2;for(let i=1;i<P.length;i++){const[a,b]=P[i-1],[d,e]=P[i],n=max(1,ceil(max(abs(d-a),abs(e-b))));for(let k=0;k<=n;k++)g.fillRect(round(a+(d-a)*k/n-o),round(b+(e-b)*k/n-o),w,w)}};
  // dòng khí: viền sẫm, thân, một vệt sáng ở mép trên
  const flow=(g,P,w,c,edge)=>{line(g,P,w+2,edge);line(g,P,w,c);if(w>2)line(g,P.map(([x,y])=>[x,y-floor((w-1)/2)]),1,mix(c,"#ffffff",.45))};
  const dots=(g,P,s,c,gap)=>{let L=gap;for(let i=1;i<P.length;i++){const[a,b]=P[i-1],[d,e]=P[i],l=hypot(d-a,e-b);for(let k=0;k<l;k++){if(++L>gap){L=0;const t=k/l;R(g,a+(d-a)*t-s/2,b+(e-b)*t-s/2,s,s,c)}}}};
  // phiến đá: mặt trên sáng dần lên mép, thân sẫm bên dưới
  const slab=(g,x,y,w,c,dk,hi)=>{const h=max(2,round(w*.42)),t=max(1,round(w*.2));x=round(x-w/2);y=round(y-h/2);R(g,x+1,y+h+t,w-1,1,"rgba(0,0,0,.28)");R(g,x,y+h,w,t,dk);R(g,x,y,w,h,c);R(g,x,y,w,1,hi);R(g,x+w-1,y+1,1,h-1,mix(c,dk,.5))};
  const disc=(g,x,y,r,c)=>{for(let j=-r;j<=r;j++){const s=floor(sqrt(r*r+r*.6-j*j));if(s>=0)R(g,x-s,y+j,s*2+1,1,c)}};
  const poly=(g,P,c)=>{let y0=1e9,y1=-1e9;for(const[,y]of P){y0=min(y0,y);y1=max(y1,y)}for(let y=round(y0);y<=y1;y++){const s=[];P.forEach(([ax,ay],i)=>{const[bx,by]=P[(i+1)%P.length];if(ay<=y&&by>y||by<=y&&ay>y)s.push(ax+(y-ay)/(by-ay)*(bx-ax))});s.sort((a,b)=>a-b);for(let i=0;i+1<s.length;i+=2)R(g,s[i],y,max(1,s[i+1]-s[i]),1,c)}};

  // ---- nơi chốn: chín cảnh, mỗi cảnh một hàm vẽ nhỏ (Ân duyệt 31/12)
  // n = đêm, d = ngày. sky/void từ trên xuống, khí = dải khí, rock = [mặt, thân, đáy] của mảnh đất, acc = màu riêng của nơi đó
  const S={
    story:{n:{sky:["#1b2150","#27336e","#3d4c86"],orb:"#f2e4b0",far:"#2f3c72",mid:"#263160",land:["#2c4058","#25364e"],road:"#4a4a66",ink:"#141a34",wood:"#6a4a3c",tile:"#8a4438",wall:"#4e587e",cloth:"#8a7a6a",lit:"#ffd06a",smoke:"#4a5688",rift:["#5a48c0","#a88cf4","#f2ecff"]},
      d:{sky:["#9ccbd8","#bedfd8","#e4eccc"],orb:"#fff0b0",far:"#a2c2ac",mid:"#84aa88",land:["#b8c484","#a2b474"],road:"#d2bc8c",ink:"#4c4636",wood:"#9a6e48",tile:"#b8583c",wall:"#9a9a92",cloth:"#dccca0",lit:"#5a4a3a",smoke:"#f2f0e4",rift:["#6a50b8","#a488e0","#fbf4ff"]}},
    endless:{n:{sky:["#0d0b24","#17123c","#241a56"],khi:["#33287a","#4b3aa0"],rock:["#5a5490","#3a3468","#241f48"],ink:"#0a0818",acc:"#a88cf4"},d:{sky:["#cfcbe6","#dcd9ec","#eae7f0"],khi:["#bdb4de","#a99cd2"],rock:["#a8a0b8","#8a809e","#6c6284"],ink:"#4a4260",acc:"#6a4ab8"}},
    lair:{n:{sky:["#160a1c","#26102a","#3a1830"],khi:["#5a2436","#7e3438"],rock:["#7a4c4a","#50303a","#321c2a"],ink:"#12070f",acc:"#ff8a3a"},d:{sky:["#ecd2c2","#f1dccb","#f6e8d8"],khi:["#e2b49a","#d69a7c"],rock:["#b98a74","#96674f","#74483a"],ink:"#4a2820",acc:"#e2581e"}},
    palace:{n:{sky:["#071a1e","#0c2a2e","#143c3e"],khi:["#1e5a56","#2c7a6c"],rock:["#4a7a74","#2e5452","#1c3839"],ink:"#04100f",acc:"#6fe0b0"},d:{sky:["#c8e2d8","#d6eae0","#e6f2e8"],khi:["#a8d2c0","#88c0aa"],rock:["#8ab0a0","#6a9284","#4e7468"],ink:"#22463c",acc:"#2c9a74"}},
    spire:{n:{sky:["#1c0e24","#321632","#4e203a"],khi:["#7a3440","#a04c40"],rock:["#7c5862","#543848","#352232"],ink:"#140818",acc:"#ffb03a"},d:{sky:["#f2dcb8","#f6e6c8","#faf0da"],khi:["#ecc48a","#e4ae6a"],rock:["#c0a084","#9c7a60","#785844"],ink:"#54341f",acc:"#ea7a1c"}},
    abyss:{n:{sky:["#0a0818","#120e26","#1a1436"],khi:["#2a2050","#3a2c6c"],rock:["#4c4670","#312c52","#1e1a38"],ink:"#040308",acc:"#7a5ae0"},d:{sky:["#c6c2d4","#d2cede","#dfdce8"],khi:["#b0a8c8","#988eb8"],rock:["#908aa4","#706a88","#544e6c"],ink:"#262038",acc:"#5a3aa8"}}};
  S.bottom=S.abyss;S.duel=S.story;
  const pal=(n,day)=>S[n][day?"d":"n"];
  // mảnh đất trôi: mặt phẳng có mép sáng, thân vát dần xuống thành mũi lởm chởm
  const shard=(g,x,y,w,h,[top,body,deep],sd)=>{x=round(x);y=round(y);const L=round(w/2);for(let i=-L;i<=L;i++){const t=abs(i)/(L+.5),d=max(1,round(h*pow(1-t,.75)*(.72+rn(floor(i/2),sd)*.42)));R(g,x+i,y,1,d+1,body);if(d>2)R(g,x+i,y+round(d*.55),1,d-round(d*.55)+1,deep)}R(g,x-L,y,L*2+1,1,mix(top,"#ffffff",.22));R(g,x-L+1,y+1,L*2-1,max(1,round(h*.1)),top)},pow=Math.pow;
  const voidSky=(g,W,H,Z,u,q)=>{const m=Z.sky.length,K=[mix(Z.khi[0],Z.sky[1],.55),mix(Z.khi[1],Z.sky[1],.55)];for(let y=0;y<H;y++){const v=y/H*(m-.01),i=floor(v),f=v-i;q(0,y,W,1,Z.sky[i]);if(f>.7&&i<m-1)for(let x=y&1;x<W;x+=2)q(x,y,1,1,Z.sky[i+1])}
    // khí đặc: những dải uốn lượn, mép loang bằng ô chấm
    for(let k=0;k<4;k++){const y0=H*(.12+k*.24),a=(4+k*1.6)*u,l=W*(.16+rn(k,1)*.1),th=(1.6+rn(k,2)*2.4)*u;for(let x=0;x<W;x++){const y=y0+sin(x/l+k*1.9)*a+sin(x/(l*.42)+k)*a*.3,t=th*(.55+.45*sin(x/(l*.7)+k*2.3));if(t<.6)continue;q(x,y-t/2,1,t,K[k&1]);if(x&1){q(x,y-t/2-1,1,1,K[k&1]);q(x,y+t/2,1,1,K[k&1])}}}
    for(let i=0;i<W*H/420;i++)q(rn(i,41)*W,rn(i,42)*H,1+(rn(i,43)>.7),1,K[1])};
  function scene(n,W,H,day,o={}){const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d"),Z=pal(n,day),hz=round(H*(o.hz||.66)),u=max(.55,hz/28),q=(x,y,w,h,k)=>R(g,x,y,w,h,k),cx=round(W*(o.cx||.5)),one=max(1,round(u*.9));
    if(!Z.wall){voidSky(g,W,H,Z,u,q);const far=Z.rock.map((k,i)=>mix(k,Z.sky[1],.62)),mid=Z.rock.map(k=>mix(k,Z.sky[1],.3)),N=max(4,round(W/(16*u)));
      for(let i=0;i<N;i++){const x=(i+.2+rn(i,51)*.6)*W/N,y=hz*(.12+rn(i,52)*.75),w=(4+rn(i,53)*8)*u;if(o.solo||abs(x-cx)>15*u||n==="endless")shard(g,x,y,w,w*.55,i%2?far:mid,i)}
      if(n==="bottom"){// đáy Vết Nứt: ánh sáng chỉ còn một khe ở tít trên, dưới là những mảnh vỡ chồng lên nhau
        for(let r=6;r>0;r--){const w=r*1.5*u;for(let y=0;y<hz*.55;y++){const z=w*(1-y/(hz*.55));if(z>.5)q(cx-z,y,z*2,1,mix(Z.sky[1],Z.acc,(7-r)*.09))}}}
      if(o.floor){// mặt đất của trận: một mảnh lớn chiếm hết bề ngang, mép xa lởm chởm, bên kia mép là hư không
        const r=Z.rock;for(let x=0;x<W;x++){const e=hz-(rn(floor(x/5),61)>.5?1:0)-(rn(floor(x/9),62)>.7?1:0);q(x,e,1,H-e,r[1]);q(x,e,1,1,mix(r[0],"#ffffff",.12));q(x,e+1,1,2,r[0])}
        const d=(H-hz)/3;q(0,hz+d*2,W,H,mix(r[1],r[2],.5));for(let x=0;x<W;x+=2)q(x,hz+d*2-1,1,1,mix(r[1],r[2],.5));for(let i=0;i<W/7;i++){const x=rn(i,63)*W,y=hz+4+rn(i,64)*(H-hz-6),l=3+rn(i,65)*7;q(x,y,l,1,r[2]);if(i%3===0)q(x+l-1,y+1,1,1+rn(i,66)*2,r[2])}}
      else if(n==="endless"){if(!o.bare){shard(g,W*.3,hz*.98,20*u,11*u,Z.rock,7);shard(g,W*.66,hz*.62,14*u,8*u,Z.rock,9);shard(g,W*.86,hz*1.16,17*u,9*u,Z.rock,12)}}
      else if(n==="bottom"){for(let i=0;i<W/(5*u);i++){const x=rn(i,86)*W,w=(5+rn(i,87)*9)*u,y=H-(1+rn(i,88)*5)*u;poly(g,[[x-w/2,H],[x-w*.2,y-w*.22],[x+w*.3,y-w*.1],[x+w/2,H]],i%2?Z.rock[1]:Z.rock[2]);R(g,x-w*.18,y-w*.2,w*.42,one,Z.rock[0])}}
      else if(n!=="abyss")shard(g,cx,hz,min(W*.8,44*u),13*u,Z.rock,7);
      const b=hz+(o.floor?1:0),k=o.floor?mix(Z.rock[2],Z.ink,.2):Z.rock[2],A=Z.acc,hi=mix(A,"#ffffff",day?.32:.55);
      if(n==="lair"){// hang: khối đá có miệng, lửa của rồng hắt từ bên trong
        const w=17*u,h=16*u;for(let j=0;j<h;j++){const t=j/h,z=w*sqrt(max(0,1-pow(t,1.7)))+(rn(floor(j/2),71)-.5)*2*u;q(cx-z,b-j,z*2,1,mix(k,Z.rock[1],.35+t*.4));q(cx-z,b-j,one,1,Z.rock[0])}
        for(const s of[-1,1])for(let j=0;j<7*u;j++){const t=j/(7*u);q(cx+s*(8.6+t*4.6)*u,b-h*.78-j,max(1,(2.6-t*2)*u),1,Z.rock[1])}
        for(let j=0;j<9.6*u;j++){const z=7*u*sqrt(max(0,1-pow(j/(9.6*u),2.2)));q(cx-z,b-j,z*2,1,Z.ink);const y=z*(1-j/(9.6*u))*.86;if(y>.6)q(cx-y,b-j,y*2,1,j<2.4*u?hi:j<5*u?A:mix(A,Z.ink,.45))}
        for(const i of[-2,-1,1,2])for(let j=0;j<2.4*u;j++)q(cx+i*2.5*u-(1-j/(2.4*u))*.8*u,b-9.2*u+abs(i)*u*.9+j,max(1,(1-j/(2.4*u))*1.6*u),1,Z.rock[0])}
      if(n==="palace"){// cung tạc từ ngọc: bậc thềm, hàng cột, hai tháp canh
        const J=[mix(A,Z.ink,.62),mix(A,Z.ink,.38),mix(A,"#ffffff",day?.25:.12),hi],B=(x,y,w,h,c)=>q(cx+x*u,b-y*u,w*u,h*u,c);B(-18,1.6,36,1.8,J[1]);B(-18,1.6,36,.8,J[2]);B(-16,3.2,32,1.7,J[1]);B(-16,3.2,32,.8,J[2]);
        B(-13,11,26,7.9,J[0]);for(let i=-6;i<=6;i++)if(i)B(i*2-.6,10.4,1.2,7.2,J[1]);B(-1.7,8,3.4,4.8,Z.ink);B(-1.1,7.2,2.2,4,hi);B(-14.4,12.4,28.8,1.7,J[2]);B(-14.4,11.2,28.8,.8,J[1]);B(-7,16,14,3.7,J[1]);B(-8,17.2,16,1.4,J[2]);B(-1.2,19.6,2.4,2.5,J[3]);
        for(const s of[-1,1]){const x=s*15.4-1.9;B(x,15,3.8,11.8,J[1]);B(x-.6,16,5,1.4,J[2]);B(x+1.1,18.4,1.6,2.5,J[2]);B(x+1.3,12.6,1.2,2,hi)}}
      if(n==="spire"){// tháp cao, lửa phượng xoè hai cánh trên đỉnh
        const h=14*u;for(let j=0;j<h;j++){const t=j/h,z=(4.6-t*2.2)*u;q(cx-z,b-j,z*2,1,mix(k,Z.rock[1],.5));q(cx-z,b-j,one,1,Z.rock[0])}for(let i=0;i<3;i++){const y=(3+i*4.6)*u,z=(6-i*.8)*u;q(cx-z,b-y,z*2,max(1,1.2*u),Z.rock[0]);q(cx-z+u*.6,b-y+max(1,1.2*u),z*2-1.2*u,one,Z.rock[2]);q(cx-u*.5,b-y-2.4*u,max(1,u),max(1,1.5*u),A)}
        const m=[".#...........#.","##...........##","###.........###","####...o...####","#####.ooo.#####",".######*######.","..#####*#####..","....##***##....","......***......","......*#*......",".....#.#.#....."],p=max(1,1.15*u);m.forEach((r,y)=>[...r].forEach((v,x)=>{if(v!==".")q(cx+(x-7.5)*p,b-h-(m.length-1-y)*p,p+.4,p+.4,v==="#"?A:v==="*"?hi:"#fff6dc")}))}
      if(n==="abyss"){// vực: mảnh đất nứt làm đôi, khí trút xuống khe tối không thấy đáy
        const top=o.floor?b-9*u:b-5*u,end=o.floor?b:H,gap=9*u;for(let y=round(top-4*u);y<end;y++){const t=(y-top)/(H-top);q(cx-gap*1.5,y,gap*3,1,mix(Z.sky[1],Z.ink,min(1,.35+t*1.6)))}
        for(let i=-3;i<=3;i++){const l=(o.floor?8:14+rn(i,82)*10)*u;for(let j=0;j<l;j++){const t=j/l;if(((round(j)+i)&3)||t<.4)q(cx+i*2.2*u*(1-t*.45)+sin(j/(4*u)+i)*u*.7,top-3*u+j,max(1,(1.3-t)*u),1,mix(Z.khi[1],Z.ink,.1+t*.75))}}
        for(const s of[-1,1])for(let x=0;x<W;x++){if((x-cx)*s<0)continue;const D=abs(x-cx),e=gap*(.72+0);if(D<e)continue;const y0=round(top-(rn(floor(x/(3*u)),83)*2.4+min(4,(D-e)/(5*u)))*u*.8),t=max(0,1-(D-e)/(16*u)),y1=o.floor?end:min(H,round(top+(12+t*26+rn(floor(x/2),84)*5)*u));q(x,y0,1,y1-y0,Z.rock[1]);q(x,y0,1,max(1,round(1.4*u)),Z.rock[0]);if(D<e+3*u)q(x,y0+one,1,y1-y0-one,mix(Z.rock[2],Z.ink,.25));else if(rn(x,85)>.86)q(x,y0+3*u,1,4*u,Z.rock[2])}}
      return c}
    // ---- cảnh của Cốt truyện
    const m=3;for(let y=0;y<hz;y++){const v=y/hz*(m-.01),i=floor(v),f=v-i;q(0,y,W,1,Z.sky[i]);if(f>.7&&i<m-1)for(let x=y&1;x<W;x+=2)q(x,y,1,1,Z.sky[i+1])}
    if(!day)for(let i=0;i<W*hz/170;i++)q(rn(i,3)*W,rn(i,4)*hz*.6,1,1,mix(Z.sky[0],"#ffffff",.25+rn(i,5)*.35));disc(g,round(W*(o.p!=null?.12:.3)),round(hz*.26),max(2,round(2.6*u)),Z.orb);
    const hill=(b,a,s,l,k)=>{for(let x=0;x<W;x++){const h=round(a*(.62*abs(sin(x/(l*1.9)+s))+.3*abs(sin(x/(l*.8)+s*2.1))+.08*abs(sin(x/(l*.3)+s))));q(x,b-h,1,h+2,k)}},L=max(14,W*.22);hill(hz,hz*.36,1.2,L,Z.far);hill(hz+1,hz*.17,3.3,L*.7,Z.mid);
    // một vết rách dựng đứng giữa trời
    const rift=(x,s)=>{const h=17*u*s,y0=hz-h*1.12;for(let r=3;r>=0;r--)for(let j=0;j<h;j++){const t=j/h,z=(sin(t*PI)*(1.3+r*.95)+(r?0:.1))*u*s*(.75+rn(floor(j/(2*u)),91)*.5),X=x+sin(t*7)*1.5*u*s;q(X-z,y0+j,max(1,z*2),1,r===3?mix(Z.rift[0],Z.sky[1],.55):r===2?Z.rift[0]:r===1?Z.rift[1]:Z.rift[2])}};
    const lamp=k=>day?mix(k,Z.lit,.7):Z.lit;
    const house=(x,s,d)=>{const w=5.4*s*u,h=4.4*s*u,y=hz+d;q(x-w,y-h,w*2,h,Z.wood);for(let i=-2;i<=2;i++)q(x+i*w*.44,y-h,one,h,mix(Z.wood,Z.ink,.35));for(let j=0;j<3.6*s*u;j++){const z=w*1.22-j*1.45;if(z>0)q(x-z,y-h-j,z*2,1,j%2?Z.tile:mix(Z.tile,Z.ink,.22))}q(x-w*.6,y-h*.68,1.6*s*u,1.5*s*u,lamp(Z.wood));q(x+w*.3,y-h*.62,1.7*s*u,h*.62,Z.ink);q(x+w*.62,y-h-3.6*s*u,one,2*s*u,mix(Z.wall,Z.ink,.4))};
    const smoke=(x,y,s,sd)=>{for(let i=0;i<5;i++){const r=max(1,round((.8+i*.42)*s*u));disc(g,round(x+(i*1.7+rn(i,sd)*1.2)*s*u),round(y-(1+i*1.9)*s*u),r,mix(Z.smoke,Z.sky[0],.18+i*.14))}};
    const works=(x,s,d)=>{const w=6*s*u,h=6*s*u,y=hz+d,k=Z.wall,dk=mix(k,Z.ink,.4);smoke(x-w*.55,y-h-7.4*s*u,s,5);q(x-w*.72,y-h-7.4*s*u,2.2*s*u,8*s*u,dk);q(x-w*.72-one*.5,y-h-7.4*s*u,2.2*s*u+one,one,mix(k,"#ffffff",.15));q(x-w,y-h,w*2,h,k);for(let j=0;j<h;j+=max(2,round(1.5*u*s)))for(let i=(j/2|0)%2;i<w*2;i+=max(3,round(3*u*s)))q(x-w+i,y-h+j,1,1,dk);q(x-w*1.08,y-h-u*s,w*2.16,max(1,1.2*u*s),mix(Z.wood,Z.ink,.25));for(const i of[-.5,.05])q(x+w*i,y-h*.7,1.6*s*u,2*s*u,lamp(k));
      // ống chạy dọc tường
      q(x+w*.55,y-h-2.4*s*u,one,h*.9+2.4*s*u,Z.tile);q(x+w*.55,y-h-2.4*s*u,w*.7,one,Z.tile);q(x+w*1.22,y-h-2.4*s*u,one,h+2.4*s*u,Z.tile)};
    const fort=(x,s,d)=>{const w=13*s*u,h=7*s*u,y=hz+d,k=mix(Z.wall,Z.ink,.12),dk=mix(k,Z.ink,.4),hi=mix(k,"#ffffff",.16);q(x-w,y-h,w*2,h,k);q(x-w,y-h,w*2,one,hi);for(let i=-w;i<w;i+=max(2,round(2.6*s*u)))q(x+i,y-h-1.4*s*u,max(1,1.4*s*u),1.5*s*u,k);for(const t of[-1,1]){const X=x+t*w*.98-2.6*s*u;q(X,y-h-4*s*u,5.2*s*u,h+4*s*u,k);q(X,y-h-4*s*u,one,h+4*s*u,hi);for(let i=0;i<3;i++)q(X-.4*s*u+i*2.2*s*u,y-h-5.6*s*u,1.4*s*u,1.7*s*u,k);q(X+2*s*u,y-h-1.6*s*u,max(1,1.1*s*u),2*s*u,lamp(k))}q(x-2.2*s*u,y-4.6*s*u,4.4*s*u,4.6*s*u,dk);q(x-1.6*s*u,y-5.4*s*u,3.2*s*u,one,dk);for(let i=0;i<4;i++)q(x-1.6*s*u+i*1.1*s*u,y-4.4*s*u,1,4.4*s*u,Z.ink);for(let i=0;i<w*h/26;i++)q(x-w+rn(i,95)*w*2,y-h+2+rn(i,96)*(h-3),2,1,dk)};
    const tent=(x,s,d)=>{const h=5*s*u,y=hz+d;for(let j=0;j<h;j++){const z=j*.92;q(x-z,y-h+j,z*2+1,1,Z.cloth);q(x+z*.1,y-h+j,z*.9+1,1,mix(Z.cloth,Z.ink,.28))}for(let j=0;j<h*.6;j++)q(x-j*.3,y-h*.6+j,j*.6+1,1,j>h*.2?lamp(Z.ink):Z.ink);q(x,y-h-1.4*s*u,one,1.6*s*u,Z.ink)};
    // chòi gỗ trên chân cao, có đèn
    const post=(x,s,d)=>{const y=hz+d;for(const t of[-1,1])line(g,[[x+t*2.8*s*u,y],[x+t*1.7*s*u,y-8*s*u]],one,Z.ink);line(g,[[x-2.4*s*u,y-3*s*u],[x+2*s*u,y-6*s*u]],one,Z.ink);q(x-2.8*s*u,y-11*s*u,5.6*s*u,3.2*s*u,Z.wood);q(x-1.2*s*u,y-10.4*s*u,2.4*s*u,1.5*s*u,lamp(Z.wood));for(let j=0;j<2*s*u;j++)q(x-(3.6-j/(s*u)*1.4)*s*u,y-11*s*u-j,(3.6-j/(s*u)*1.4)*2*s*u,1,Z.tile)};
    const l=Z.land,P=o.p;
    if(P==null)rift(W*.9,1);else if(P>.55)rift(W*(P>.85?.6:.7),.5+P*.75);
    q(0,hz,W,H-hz,l[0]);const d=round((H-hz)*.52);q(0,hz+d,W,H-hz-d,l[1]);for(let x=0;x<W;x+=2)q(x,hz+d-1,1,1,l[1]);q(0,hz,W,1,mix(l[0],Z.sky[2],.3));
    if(o.floor){for(let x=0;x<W;x++)q(x,hz-(rn(floor(x/3),9)>.62?1:0),1,1,l[0])}
    for(let i=0;i<W*(H-hz)/170;i++)q(rn(i,11)*W,hz+2+rn(i,12)*(H-hz-3),1+rn(i,13)*3*u,1,mix(l[1],Z.ink,.22));
    if(P==null){const w=W/u;fort(W*.55,w>70?.85:.6,u*.6);house(W*.09,w>70?.9:.8,u);if(w>70)house(W*.2,.7,.2*u);works(W*(w>70?.33:.27),w>70?.85:.72,u*.8);if(w>70){tent(W*.74,.9,u);tent(W*.8,.7,0)}post(W*(w>70?.84:.78),.85,u*.4);if(w>70)tent(W*.97,.8,u)}
    else if(P<.36){house(W*.14,1,1);house(W*.3,.8,0);works(W*.62,.9,0);house(W*.86,.95,1)}
    else if(P<.7){fort(W*.62,1.15,0);works(W*.16,.95,1);house(W*.34,.75,0)}
    else{tent(W*.1,1.1,1);tent(W*.24,.85,0);post(W*.4,1.1,0);fort(W*.9,.8,0);tent(W*.76,.95,1)}
    return c}
  // nền của trận: cùng cảnh ấy nhưng dìm xuống, để thân và chiêu luôn nổi hơn. k = giữ lại bao nhiêu phần chênh màu
  function quiet(c,k,day){const g=c.getContext("2d",{willReadFrequently:true}),D=g.getImageData(0,0,c.width,c.height),d=D.data;let m=[0,0,0];for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)m[j]+=d[i+j];m=m.map(v=>v/(d.length/4));const l=(m[0]+m[1]+m[2])/3,want=day?186:50;m=m.map(v=>(v-l)*.62+want);const M=[0,0,0].map((_,j)=>m[j]);let a=[0,0,0];for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)a[j]+=d[i+j];a=a.map(v=>v/(d.length/4));for(let i=0;i<d.length;i+=4){const v=[0,1,2].map(j=>(d[i+j]-a[j])*k),n=hypot(...v),z=n>30?(30+(n-30)*.4)/n:1;for(let j=0;j<3;j++)d[i+j]=max(0,min(255,M[j]+v[j]*z))}g.putImageData(D,0,0);return c}
  // dấu của năm phe mới, lấy từ nét của faction-marks.js rồi đổ vào lưới n ô
  const marks={};
  const mark=(k,n)=>marks[k+n]??=(()=>{const z=6,c=document.createElement("canvas");c.width=c.height=n*z;const g=c.getContext("2d",{willReadFrequently:true});g.scale(n*z/100,n*z/100);g.fill(new Path2D(NF_MARK[k]),"evenodd");const d=g.getImageData(0,0,n*z,n*z).data,o=[];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){let s=0;for(let j=0;j<z;j++)for(let i=0;i<z;i++)s+=d[((y*z+j)*n*z+x*z+i)*4+3];if(s>255*z*z*.42)o.push([x,y])}return o})();
  return{R,line,flow,dots,slab,shard,disc,poly,scene,quiet,mark,mix,rn,pal}})();
// một khung vẽ phủ kín cha của nó. draw(g, bề ngang, bề cao tính bằng ô, màu(biến), cỡ ô)
function PxDraw({cell=3,draw,dep,cls}){const cv=useRef(null),look=usePxLook(),[b,set]=useState(null);
  useLayoutEffect(()=>{const el=cv.current.parentElement,f=()=>{const w=el.clientWidth,h=el.clientHeight;set(o=>o&&o[0]===w&&o[1]===h?o:w&&h?[w,h]:o)};f();if(typeof ResizeObserver==="undefined")return;const o=new ResizeObserver(f);o.observe(el);return()=>o.disconnect()},[]);
  useLayoutEffect(()=>{if(!b)return;const c=cv.current,z=pxCell(typeof cell==="function"?cell(b[0],b[1]):cell),W=Math.ceil(b[0]/z),H=Math.ceil(b[1]/z),st=getComputedStyle(c),C=n=>n[0]==="-"?st.getPropertyValue(n).trim()||"#888888":n;c.width=W;c.height=H;c.style.width=`${W*z}px`;c.style.height=`${H*z}px`;const g=c.getContext("2d");g.imageSmoothingEnabled=false;draw(g,W,H,C,z)},[b&&b[0],b&&b[1],cell,look,dep]);
  return <canvas ref={cv} className={`px-draw${cls?" "+cls:""}`} aria-hidden="true"/>}
// cảnh nhỏ thì ô nhỏ theo, để cả nơi chốn vẫn nằm trọn trong khung
const PxPlace=({n,hz,cx,cell=(w,h)=>h<46?1:h<76?1.5:h<150?2.5:3})=><PxDraw cell={cell} dep={n} draw={(g,W,H)=>g.drawImage(PXU.scene(n,W,H,pxDay(),{hz,cx}),0,0)}/>;
// tranh bìa của boss mùa (px-hollow.js), vẽ vừa khít khung của nó
const PxCover=()=><PxDraw cell={(w,h)=>Math.min(w,h)<300?1.3:2.5} draw={(g,W,H)=>g.drawImage(PXC.paint(W,H),0,0)}/>;
// nhân vật đứng thở. cell = cỡ một ô, không có thì phóng to hết mức vừa khung cha. Áo theo màu phe; dáng riêng của từng phe ở px-kit.js
function PxHero({elem,cell,flip,pose,pad=1}){const cv=useRef(null),look=usePxLook(),[z0,setZ]=useState(0),B=PX_BODY.hero,w=B.L+B.R+2,h=B.a[1]+3,z=cell||z0;
  useLayoutEffect(()=>{if(cell)return;const el=cv.current.parentElement,f=()=>{const d=window.devicePixelRatio||1,k=Math.floor(Math.min(el.clientWidth*pad/w,el.clientHeight*pad/h)*d);setZ(Math.max(1,k)/d)};f();if(typeof ResizeObserver==="undefined")return;const o=new ResizeObserver(f);o.observe(el);return()=>o.disconnect()},[cell]);
  useEffect(()=>{const c=cv.current,g=c.getContext("2d");let k=0,id=0;const put=()=>{g.clearRect(0,0,w,h);g.drawImage(PXI.get("hero",pose??k,ELEM_MAP[elem]?elem:"fire"),B.L-B.a[0]+1,1)};put();
    if(pose==null&&(document.documentElement.dataset.motion||"full")==="full")id=setInterval(()=>{if(document.hidden)return;k^=1;put()},620);return()=>clearInterval(id)},[elem,pose,look]);
  return <canvas ref={cv} width={w} height={h} className={`px-hero${flip?" flip":""}`} style={{width:w*z,height:h*z}} aria-hidden="true"/>}
// chân dung tạm: nhân vật đứng trên phiến đá trong cảnh của mình (chân dung thật là chặng 6)
// tranh hồ sơ (px-portraits.js): lưới luôn rộng khoảng 120 ô, ô vuông tròn điểm ảnh; khung quá nhỏ thì vẽ đủ 120 ô rồi thu lại cho khỏi mất nét
function PxPortrait({elem,k}){const ref=useRef(null),[b,set]=useState(null);k=k||elem;
  useLayoutEffect(()=>{const el=ref.current,f=()=>{const w=el.clientWidth,h=el.clientHeight;set(o=>o&&o[0]===w&&o[1]===h?o:w&&h?[w,h]:o)};f();if(typeof ResizeObserver==="undefined")return;const o=new ResizeObserver(f);o.observe(el);return()=>o.disconnect()},[]);
  useLayoutEffect(()=>{if(!b)return;const c=ref.current.firstChild,d=window.devicePixelRatio||1,p=b[0]*d,sm=p<100,z=sm?p/120:Math.max(1,Math.round(p/120)),W=Math.ceil(p/z-.01),H=Math.ceil(b[1]*d/z-.01);c.width=W;c.height=H;c.style.width=`${W*z/d}px`;c.style.height=`${H*z/d}px`;c.style.imageRendering=sm?"auto":"pixelated";c.getContext("2d").drawImage(PXV.paint(k,W,H),0,0)},[b,k]);
  return <span className="hero-por px-por" data-k={k} ref={ref}><canvas aria-hidden="true"/></span>}
// cùng bức tranh, cắt lấy phần đầu cho khung tròn
function PxPorFace({k}){const ref=useRef(null);useLayoutEffect(()=>{const c=ref.current;c.width=c.height=64;c.getContext("2d").drawImage(PXV.paint(k,150,200),45,72,64,64,0,0,64,64)},[k]);return <canvas ref={ref} className="hero-face" aria-hidden="true"/>}
// màn mở đầu: cảnh Cốt truyện nằm sau cửa sổ, thay cho nền trống
const PxOpen=()=><div className="px-open" aria-hidden="true"><PxPlace n="story"/></div>;
// ngôi sao tương khắc ở màn tạo nhân vật, cùng nét với vòng năm phe
function PxStar({elem,nodes,S}){const[ref,b]=useBox(),P=useMemo(()=>{if(!b)return null;const k=b.w/S,at={};nodes.forEach(n=>{at[n.e.id]=[n.x*k,n.y*k]});return{at,z:b.w*.19,f:b.w/420}},[b&&b.w]);
  return <span className="px-star" ref={ref}>{P&&<PxDraw cell={P.f<.7?2:3} dep={elem} draw={pxRing(P,elem)}/>}{P&&elem&&ELEMENTS.map(e=>{const up=e.id===elem,dn=e.counters===elem;if(!up&&!dn)return null;const a=P.at[e.id],c=P.at[e.counters];return <span key={e.id} className={`fr-n ${up?"up":"dn"}`} style={{left:a[0]+(c[0]-a[0])*(up?.42:.5),top:a[1]+(c[1]-a[1])*(up?.42:.5)}}>{elemPct(up?ELEM_UP:ELEM_DOWN)}</span>})}</span>}
// ---- con đường: mỗi phiến đá là một ải
let _rdLast=null;
// con đường cong mềm qua mười điểm, 20 bước mỗi đoạn: toạ độ là phần của khung, nên màn nào cũng cùng một đường
const RD_LINE=(P=>{const o=[],m=P.length-1;for(let i=0;i<m;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(m,i+2)];for(let k=0;k<20;k++){const t=k/20,f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);o.push([f(0),f(1)])}}o.push(P[m]);return o})
  ([[-.03,1],[.1,.86],[.235,.77],[.375,.8],[.5,.71],[.625,.55],[.745,.53],[.84,.44],[.905,.36],[.95,.33]]);
function PxRoad({story,at,base,next,past,ahead,boss,elem,children}){const[ref,b]=useBox(),n=story?2:Math.max(1,Math.min(10,at-base)),z=pxCell(!b?3:b.h>420?4:b.h>250?3:2);
  const key=`${story}|${at}`,[go,setGo]=useState(()=>_rdLast===key||(document.documentElement.dataset.motion||"full")!=="full"?n:Math.max(0,n-3));
  useEffect(()=>{_rdLast=key;if(go===n)return;const t=setTimeout(()=>setGo(go<n?go+1:n),260);return()=>clearTimeout(t)},[go,n]);
  const kAt=i=>3.72+(i-1)/9*.98,xy=k=>{const f=k*20,i=Math.max(0,Math.min(RD_LINE.length-2,Math.floor(f))),t=f-i,a=RD_LINE[i],c=RD_LINE[i+1];return[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]};
  const px=k=>{const[x,y]=xy(k);return{left:`${x*100}%`,top:`${y*100}%`}},foot=b?(([x,y])=>({left:Math.round(x*b.w/z)*z,top:Math.round(y*b.h/z)*z}))(xy(go<1?3.45:kAt(go))):null,sm=b&&(b.h<300||b.w<560);
  const draw=(g,W,H,C)=>{const day=pxDay(),nm=story?"story":"endless",Z=PXU.pal(nm,day);g.drawImage(PXU.scene(nm,W,H,day,{hz:.37,cx:.62,bare:1}),0,0);
    const at2=k=>{const[x,y]=xy(k);return[x*W,y*H]},w=k=>Math.max(5,Math.round((13-k*1.05)*Math.max(.7,W/235))),done=["#c9a45c","#7a5a2a","#f0d48e"],far=story?(day?["#a49c7c","#7c7458","#c4bc9c"]:["#4a5486","#2c345c","#6470a6"]):[Z.rock[0],Z.rock[2],PXU.mix(Z.rock[0],"#ffffff",.25)];
    const T=[];for(let k=.02,g=0;k<3.3&&g<60;g++){T.push([k,done]);const[a,e]=at2(k);let q=k;for(;q<3.4;q+=.02){const[c,d]=at2(q);if(Math.hypot(c-a,(d-e)*1.6)>w(k)*1.12)break}k=q}
    for(let i=1;i<=10;i++)T.push([kAt(i),i<=n?done:far]);for(let k=5.95;k<(ahead.length>1?8.1:ahead.length?6.9:5.9);k+=.21)T.push([k,far]);
    T.sort((a,c)=>at2(a[0])[1]-at2(c[0])[1]).forEach(([k,c])=>{const[x,y]=at2(k),q=Math.round(w(k)*(k>3.6&&k<5?.74:1));if(!story)PXU.shard(g,x,y+q*.2,q-1,q*.8,[c[0],c[1],PXU.mix(c[1],'#000000',.35)],Math.round(k*50));PXU.slab(g,x,y,q,...c)})};
  return <section ref={ref} className={`panel road px-road${sm?" sm":""}`} aria-label={MODES[story?"normal":"endless"].name}>
    <PxDraw cell={z} dep={[story,n,ahead.length].join()} draw={draw}/>
    {past.map((v,i)=><span key={v} className="rd-n done" style={px(3.45-i*1.15)}>{v}</span>)}
    {ahead.map((v,i)=><span key={v} className="rd-n far" style={px(7+i*1.2)}>{v}</span>)}
    <span className="rd-n boss" style={px(5.4)}><PxFace art={boss.id}/></span>
    <span className="rd-l" style={px(5.4)}><b>{`Stage ${next}`}</b><span>{boss.name}</span></span>
    {foot&&<span className="rd-h" style={{...foot,"--rf":`${38*z}px`,marginTop:go!==n&&go%2?-z*2:0}}><span className="rd-f">{`Stage ${at}`}</span><PxHero elem={elem} cell={z} pose={go!==n?1:undefined}/></span>}
    {children}</section>}
// ---- Vô tận: mỗi chặng mười ải là một dải đất trôi trong hư không, mỗi mảnh đất là một ải. Mảnh thứ mười lớn hơn, boss mốc đứng sẵn ở đó.
// Chạm vào mảnh nào đã tới được thì mở cửa sổ chọn ải ngay tại ải ấy. Hai mũi tên xem chặng trước và sau. Càng vào sâu màu của hư không càng đổi.
const PX_ISLE=[[.055,.80],[.135,.655],[.225,.775],[.315,.62],[.41,.735],[.505,.575],[.60,.68],[.69,.515],[.775,.605],[.89,.45]];
const PX_DEPTH=[null,"#1f6f8a","#8a2f6a","#a8452a","#2a7a62"];   // tông của từng chặng, lặp lại sau năm chặng cùng nhịp với năm boss mốc
const pxDepth=(g,W,H,n,k=.8)=>{const c=PX_DEPTH[(Math.floor((n-1)/10))%PX_DEPTH.length];if(!c)return;g.save();g.globalCompositeOperation="hue";g.globalAlpha=k;g.fillStyle=c;g.fillRect(0,0,W,H);g.restore()};
// một quái đứng thở, cỡ ô cho trước; chân ở giữa đáy
function PxFoe({id,elem,cell}){const cv=useRef(null),look=usePxLook(),B=PX_BODY[id],w=B.L+B.R+4,h=B.top+6,el=elem||FOE_ART[id].e[0];
  useEffect(()=>{const g=cv.current.getContext("2d");let k=0,t=0;const put=()=>{g.clearRect(0,0,w,h);g.drawImage(PXI.get(B.f,k,el),B.L-B.a[0]+2,h-2-B.a[1])};put();if((document.documentElement.dataset.motion||"full")==="full")t=setInterval(()=>{if(document.hidden)return;k^=1;put()},620);return()=>clearInterval(t)},[id,el,look]);
  return <canvas ref={cv} width={w} height={h} className="px-foe" style={{width:w*cell,height:h*cell,marginLeft:-(B.L+2)*cell}} aria-hidden="true"/>}
const lootSign=n=>{const k=lootMain("endless",n);return k?MAIN_DROPS.find(d=>d.k===k):null};
function PxEndless({at,top,best,elem,onPick,children}){const[ref,b]=useBox(),dec=Math.floor((at-1)/10),[page,setPage]=useState(dec),last=Math.max(dec,Math.floor(top/10));useEffect(()=>setPage(dec),[dec]);
  const sm=b&&(b.h<300||b.w<560),z=(d=>Math.max(1,Math.floor(Math.min(3,b?Math.min(b.h*(sm?.4:.45)/(sm?82:88),b.w*.38/88):3)*d+.05))/d)(window.devicePixelRatio||1),low=b?Math.min(.8,(b.h-(sm?84:126))/b.h):.8,base=page*10,n=page===dec?at-base:0;
  const key=`e|${at}`,[go,setGo]=useState(()=>_rdLast===key||(document.documentElement.dataset.motion||"full")!=="full"?at-dec*10:Math.max(1,at-dec*10-2));useEffect(()=>{_rdLast=key;const to=at-dec*10;if(go===to)return;if(go>to){setGo(to);return}const t=setTimeout(()=>setGo(go+1),300);return()=>clearTimeout(t)},[go,at]);
  const pos=i=>{const[x,y]=PX_ISLE[i-1];return[x,.45+(y-.45)*(low-.45)/.35+(sm&&i===10?.045:0)]},boss=BOSS_DEFS[(base+9)%10],sp=BOSS_SPECIALS[milestoneSpecial(base+10)];
  const draw=(g,W,H)=>{const day=pxDay(),Z=PXU.pal("endless",day);g.drawImage(PXU.scene("endless",W,H,day,{hz:.3,cx:.5,bare:1}),0,0);pxDepth(g,W,H,base+1);
    const w0=Math.max(8,Math.round(W*.036)),P=i=>[Math.round(pos(i)[0]*W),Math.round(pos(i)[1]*H)],done=["#c9a45c","#7a5a2a","#f0d48e","#4a3416"],open=["#9a8f7a","#5c5446","#c8bda2","#35302a"],far=[Z.rock[0],Z.rock[2],PXU.mix(Z.rock[0],"#ffffff",.25),PXU.mix(Z.rock[2],"#000000",.35)];
    const tone=i=>base+i<=best?done:base+i<=top?open:far;
    // đá trôi nối hai mảnh đất
    for(let i=1;i<10;i++){const[a,c]=P(i),[d,e]=P(i+1),t=tone(i+1);for(let j=1;j<5;j++){const u=j/5,x=a+(d-a)*u,y=c+(e-c)*u-Math.sin(u*Math.PI)*H*.03+w0*.3;PXU.R(g,Math.round(x-2),Math.round(y),4,1,t[2]);PXU.R(g,Math.round(x-2),Math.round(y)+1,4,1,t[0]);PXU.R(g,Math.round(x-1),Math.round(y)+2,2,1,t[1])}}
    for(let i=1;i<=10;i++){const[x,y]=P(i),t=tone(i),w=i===10?Math.round(w0*1.75):w0,h=Math.round(w*1.15);
      for(let j=0;j<h;j++){const u=j/h,q=w*(1-u**1.7)*(.88+PXU.rn(j+i*7,3)*.2);PXU.R(g,Math.round(x-q),y+j,Math.round(q*2),1,j<2?t[0]:u<.45?t[1]:t[3]);PXU.R(g,Math.round(x-q),y+j,1,1,t[0])}
      PXU.R(g,x-w,y-1,w*2,1,t[2]);PXU.R(g,x-w+1,y-2,w*2-2,1,t[2]);
      if(base+i<=best&&i!==10&&!(n===i)){const X=x+w-4,H0=Math.round(w0*.95);PXU.R(g,X,y-1-H0,1,H0,"#4a3416");PXU.poly(g,[[X+1,y-1-H0],[X+1+w0*.5,y-H0+w0*.12],[X+1,y-1-H0+w0*.42]],"#f0b030")}}};
  const spot=(i)=>{const[x,y]=pos(i);return{left:`${x*100}%`,top:`${y*100}%`}},iw=b?Math.max(sm?34:44,b.w*.082):44;
  return <section ref={ref} className={`panel road px-road px-end${sm?" sm":""}`} aria-label={MODES.endless.name}>
    <PxDraw cell={z} dep={[page,at,top,best].join()} draw={draw}/>
    {b&&Array.from({length:10},(_,j)=>{const i=j+1,s=base+i,ok=s<=top&&!!onPick,L=lootSign(s);return <button key={i} className={`isle${s<=best?" done":s<=top?" open":" far"}${s===at?" here":""}${i===10?" boss":""}`} style={{...spot(i),width:i===10?iw*1.5:iw}} disabled={!ok} onClick={()=>onPick(s)} aria-label={`Stage ${s}`}>
      {L&&s!==at&&i!==10&&<span className="isle-i" aria-hidden="true">{L.i}</span>}<b data-notr>{s}</b></button>})}
    {b&&<span className="isle-b" style={spot(10)}><PxFoe id={boss.id} cell={z}/></span>}
    {b&&<span className="isle-l" style={{right:sm?8:18,top:sm?b.h>400?108:6:14}}><b>{`Stage ${base+10}`}</b> <span>{boss.name}</span>{sp&&<span className="isle-s">{sp.name}</span>}</span>}
    {b&&page===dec&&<span className="isle-h" style={spot(Math.min(10,Math.max(1,go))===10?9:Math.min(10,Math.max(1,go)))}><PxHero elem={elem} cell={z} pose={go!==at-dec*10?1:undefined}/></span>}
    <div className="isle-nav"><button className="btn btn--sm" disabled={page<=0} onClick={()=>setPage(page-1)} aria-label="Earlier stages" data-notr>◀</button><b>{`Stages ${base+1}–${base+10}`}</b><button className="btn btn--sm" disabled={page>=last} onClick={()=>setPage(page+1)} aria-label="Later stages" data-notr>▶</button></div>
    {children}</section>}
// cửa sổ chọn ải: cùng mười mảnh đất ấy xếp thành một hàng
function PxStages({st,top,best,go}){const base=Math.floor((st-1)/10)*10;
  return <div className="stp-p"><button className="btn" disabled={base<=0} onClick={()=>go(st-10)} aria-label="10 stages down" data-notr>◀</button>
    <div className="stp-row" role="group" aria-label="Stage">{Array.from({length:10},(_,j)=>{const s=base+j+1,L=lootSign(s);return <button key={s} className={`stp-c${s===st?" is-sel":""}${s<=best?" done":""}${j===9?" boss":""}`} aria-pressed={s===st} disabled={s>top} onClick={()=>go(s)} aria-label={`Stage ${s}`}><span className="isle-i" aria-hidden="true">{L?L.i:j===9?"\uE011":""}</span><b data-notr>{s}</b></button>})}</div>
    <button className="btn" disabled={base+10>=top} onClick={()=>go(st+10)} aria-label="10 stages up" data-notr>▶</button></div>}
// ---- ba dòng khí: đi thẳng, tới mốc thì tách bằng bậc thang; nhánh đã chọn liền nét, nhánh kia chấm rời
function pxFlow(b,lv,side,mid,up){return(g,W,H,C,z)=>{const x=l=>flX(l)*b.w/z,c=C("--cat"),ink=C("--line"),dk=PXU.mix(c,"#000000",.62),w=b.h>=70?3:2;
    const run=(p,q,ch)=>{const P=[];for(let l=p;l<=q+.001;l+=.05){let y=mid;for(const G of BR_LV)if(l>G-FL_SP&&l<G+FL_SP){const v=(l-G+FL_SP)/(2*FL_SP),s=ch(G);if(s>=0)y=mid+(s?1:-1)*up*Math.min(1,Math.min(v,1-v)*3.1)}P.push([x(l),y/z])}return P};
    PXU.dots(g,run(0,15,()=>-1).filter(([X])=>!BR_LV.some(G=>X>x(G-FL_SP)&&X<x(G+FL_SP))),w-1,ink,w+1);for(const G of BR_LV)for(const s of[0,1])PXU.dots(g,run(G-FL_SP,G===15?15:G+FL_SP,()=>s),w-1,ink,w+1);
    if(lv>0){const P=run(0,lv,G=>{const s=side(G);return s>=0||lv<=G?s:0});PXU.flow(g,P,w,c,dk);const[X,Y]=P[P.length-1];PXU.R(g,X-w,Y-w,w*2+1,w*2+1,dk);PXU.R(g,X-w+1,Y-w+1,w*2-1,w*2-1,PXU.mix(c,"#ffffff",.55))}}}
// ---- cây phúc tinh: cành mai, nụ và hoa năm cánh (blessings.jsx dựng hình), chỉ đổ vào lưới ô rồi tô ba mức sáng
// ink(g, đường hay hình tròn, cỡ ô, màu): mép trên bắt sáng, mép dưới tối, viền sẫm
function pxInk(g,W,H,z,shapes,c,o={}){const t=document.createElement("canvas");t.width=W;t.height=H;const x=t.getContext("2d",{willReadFrequently:true});x.scale(1/z,1/z);x.fillStyle="#fff";for(const s of shapes)x.fill(s);const d=x.getImageData(0,0,W,H).data,on=(i,j)=>i>=0&&j>=0&&i<W&&j<H&&d[(j*W+i)*4+3]>(o.cut||96),hi=PXU.mix(c,"#ffffff",.32),lo=PXU.mix(c,"#000000",.34),rim=o.rim;
  if(rim)for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(!on(i,j)&&(on(i-1,j)||on(i+1,j)||on(i,j-1)||on(i,j+1)))PXU.R(g,i,j,1,1,rim);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(on(i,j))PXU.R(g,i,j,1,1,o.flat?c:!on(i,j-1)?hi:!on(i,j+1)?lo:c)}
function pxTree({twigs,main,buds,mini}){return(g,W,H,C,z)=>{const wood=C("--bt-ink"),far=C("--bt-far"),rim=PXU.mix(wood,"#000000",.62),P=e=>new Path2D(e.props.d),ring=(x,y,r)=>{const p=new Path2D();p.arc(x,y,r,0,Math.PI*2);return p};
  const T=twigs.filter(e=>!/is-on/.test(e.props.className));pxInk(g,W,H,z,T.filter(e=>/far/.test(e.props.className)).map(P),far,{flat:1,cut:40});pxInk(g,W,H,z,T.filter(e=>!/far/.test(e.props.className)).map(P),PXU.mix(wood,far,.45),{flat:1,cut:40});
  pxInk(g,W,H,z,main.map(([,d])=>new Path2D(d)),wood,{rim:mini?0:rim,cut:mini?70:96});
  for(const b of buds){const q=b.props,k=q.className==="bt-knot",m=/translate\(([-\d.]+)px,([-\d.]+)px/.exec(q.style?.transform||"");pxInk(g,W,H,z,[m?ring(+m[1],+m[2],q.r):ring(q.cx,q.cy,q.r)],k?wood:C("--pc"),{rim})}}}
// hoa năm cánh trên lưới ô: cánh sau xoay lệch cho hoa ở đỉnh, mỗi cánh có mép sáng riêng, nhuỵ sẫm ở giữa để biểu tượng nổi lên
const PxFlower=({peak})=><span className="bt-fl px-fl"><PxDraw cell={w=>w<30?1.5:w<60?2:3} dep={!!peak} draw={(g,W,H,C,z)=>{const pc=C("--pc"),rim=PXU.mix(pc,"#000000",.66),n=Math.min(W,H)*z,k=n/100,M=(a,s)=>new DOMMatrix().translate(W*z/2,H*z/2).rotate(a).scale(k*s),petal=(a,s)=>{const p=new Path2D();p.addPath(new Path2D(BT_PETAL),M(a,s));return p};
  if(peak)for(let i=0;i<5;i++)pxInk(g,W,H,z,[petal(36+i*72,1.04)],PXU.mix(pc,"#000000",.3),{rim});for(let i=0;i<5;i++)pxInk(g,W,H,z,[petal(i*72,peak?.94:1)],i===0||i===4?PXU.mix(pc,"#ffffff",.12):pc,{rim});const c=new Path2D();c.arc(W*z/2,H*z/2,28*k,0,7);pxInk(g,W,H,z,[c],PXU.mix(pc,pxDay()?"#000000":"#ffffff",.16),{flat:1})}}/></span>;
// ---- vòng năm phe: mũi tên là một hàng gạch
function pxRing(P,sel){return(g,W,H,C,z)=>{const L=ELEMENTS.map(e=>({a:P.at[e.id],c:P.at[e.counters],k:e.id===sel?"--hp":e.counters===sel?"--danger":""})).sort((a,b)=>!!a.k-!!b.k);
    for(const{a,c,k}of L){const l=Math.hypot(c[0]-a[0],c[1]-a[1]),ux=(c[0]-a[0])/l,uy=(c[1]-a[1])/l,s=k?Math.max(3,Math.round(P.f*4)):Math.max(2,Math.round(P.f*2)),q=C(k||"--line-strong"),dk=PXU.mix(q,"#000000",.5),step=(s+2)*z,p0=P.z/2+10*P.f+4,p1=l-P.z/2-14*P.f-6;
      for(let u=p0;u<p1-step*1.2;u+=step){const x=(a[0]+ux*u)/z,y=(a[1]+uy*u)/z;if(k)PXU.R(g,x-s/2+1,y-s/2+1,s,s,dk);PXU.R(g,x-s/2,y-s/2,s,s,q)}
      const tx=(a[0]+ux*(p1+4))/z,ty=(a[1]+uy*(p1+4))/z,h=s*2.2,A=[[tx,ty],[tx-ux*h-uy*h*.8,ty-uy*h+ux*h*.8],[tx-ux*h+uy*h*.8,ty-uy*h-ux*h*.8]];if(k)PXU.poly(g,A.map(([x,y])=>[x+1,y+1]),dk);PXU.poly(g,A,q)}}}
function pxSpine(lv,b){return(g,W,H,C,z)=>{const X=(b.h>380?26:15)/z,s=b.h>380?4:3,c=C("--cat"),far=C("--line"),y=l=>b.h*(l/10-.5)/10/z,q=s+1;for(let v=y(10);v<y(100);v+=q){const l=(v*z/b.h*10+.5)*10,on=l<=lv;if(on)PXU.R(g,X-s/2+1,v+1,s,s,PXU.mix(c,"#000000",.5));PXU.R(g,X-s/2,v,on?s:s-1,on?s:s-1,on?c:far)}}}
// ---- cờ của năm phe mới
function pxFlag(k,i,on){return(g,W,H,C)=>{const c=C(on?"--c":"--cloth"),dk=PXU.mix(c,"#000000",.45),hi=PXU.mix(c,"#ffffff",.16),t=5,B=H-3,dep=Math.round(W*.16);PXU.R(g,0,1,W,3,C("--rod"));PXU.R(g,0,1,W,1,PXU.mix(C("--rod"),"#ffffff",.35));for(const x of[0,W-2])PXU.R(g,x,0,2,5,PXU.mix(C("--rod"),"#000000",.25));
    for(let x=3;x<W-3;x++){const u=Math.abs((x-W/2)/(W/2)),e=B-Math.round((1-u)*dep)-(PXU.rn(x>>1,i)>.62?2:0),f=(x-3)%Math.round(W/5);PXU.R(g,x,t-1,1,e-t+1,f===0?dk:f===1?hi:c);PXU.R(g,x,e-1,1,1,dk)}
    PXU.R(g,3,t-1,1,B-t-2,dk);PXU.R(g,W-4,t-1,1,B-t-2,dk);const y=C("--hem");PXU.R(g,6,t+2,W-12,1,y);for(const x of[6,W-7])PXU.R(g,x,t+2,1,B-t-dep*.4-8,y)}}
const PxMark=({k})=><PxDraw cell={w=>w<70?2:3} dep={k} draw={(g,W,H,C)=>{const n=Math.min(W,H),m=n-6,o=[(W-m)>>1,(H-m)>>1],c=C("--c");PXU.R(g,0,0,W,H,"#f3ead6");PXU.R(g,0,0,W,1,c);PXU.R(g,0,H-1,W,1,c);PXU.R(g,0,0,1,H,c);PXU.R(g,W-1,0,1,H,c);PXU.mark(k,m).forEach(([x,y])=>PXU.R(g,x+o[0],y+o[1],1,1,c))}}/>;
// ---- hình nhỏ của Cài đặt: đĩa nhạc 47 ô, mặt trời, mặt trăng
const PX_SUN=["....#....","#...#...#",".#.....#.","...###...","..#####..","##.....##","..#####..","...###...",".#..#..#."].map((r,i)=>i===5?"#.#####.#":r),PX_MOON=["...###...",".###.....",".##......","###......","###......","###.....#",".###...##",".#######.","...####.."];
const PxBits=({rows,s=2})=><svg className="px-bits" viewBox={`0 0 ${rows[0].length} ${rows.length}`} style={{width:rows[0].length*s,height:rows.length*s}} shapeRendering="crispEdges" aria-hidden="true">{rows.flatMap((r,y)=>[...r].map((c,x)=>c==="#"&&<rect key={x+"_"+y} x={x} y={y} width="1" height="1"/>))}</svg>;
const PX_SONG=[["......##.....","......###....","......####...","......##.##..","......##..#..","......##.....","......##.....","...#####.....","..######.....","..######.....","...####......"],["..####.####..",".##..###..##.","##....#....##","##....#....##","##...###...##","##...###...##","##....#....##","##....#....##",".##..###..##.","..####.####..",".....###....."]];
function pxDisc(g,a,rim,at){const N=47,c=23,q=Math.round(a/12)*12*Math.PI/180;g.clearRect(0,0,N,N);const day=pxDay(),T=day?["#6e5a33","#2c261d","#40372a","#d8caad","#f3ead6","#5c430f"]:["#7a68b4","#0e0a1c","#2a2146","#a89ad8","#f3ead6","#5c430f"];PXU.disc(g,c,c,23,T[0]);PXU.disc(g,c,c,21,T[1]);
    for(const r of[19,16,13])for(let i=0;i<160;i++){const t=i/160*Math.PI*2;PXU.R(g,c+Math.cos(t)*r,c+Math.sin(t)*r,1,1,T[2])}SD_HOLES.forEach(([r,l])=>l.forEach(d=>{const t=d*Math.PI/180+q;PXU.R(g,c+Math.sin(t)*r*.34,c-Math.cos(t)*r*.34,1,1,T[3])}));
    if(Math.abs(rim)>2)for(let i=0;i<Math.min(360,Math.abs(rim)/SD_TURN*360);i+=2){const t=(i*Math.sign(rim)-90)*Math.PI/180;PXU.R(g,c+Math.cos(t)*22-.5,c+Math.sin(t)*22-.5,2,2,"#ffcf5c")}
    PXU.disc(g,c,c,9,T[0]);PXU.disc(g,c,c,8,T[4]);PX_SONG[at%PX_SONG.length].forEach((r,y)=>[...r].forEach((v,x)=>{if(v==="#")PXU.R(g,x+c-6,y+c-5,1,1,T[5])}))}

// ---- hình của trang bị, chiêu và vật phẩm. Cỡ luôn là bội số nguyên của lưới (px-ui.css dùng --dpr để làm tròn), nên không ô nào to nhỏ khác nhau
const pxDpr=()=>document.documentElement.style.setProperty("--dpr",String(window.devicePixelRatio||1));pxDpr();window.addEventListener("resize",pxDpr);
function SkIc({m}){const id=m?skillPic(m):null,u=id&&PXSK.url(id);return u?<img className="px-sk" src={u} alt="" draggable={false}/>:m?.icon||null}
const PX_ITEM={enh:"enhance",rf:"reforge"};
function ItIc({k,icon}){const u=PXSK.url(PX_ITEM[k]||k);return u?<img className="px-sk" src={u} alt="" draggable={false}/>:icon}
