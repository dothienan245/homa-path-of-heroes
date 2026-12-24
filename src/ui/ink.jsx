// v1.1.5 — ink lines shared by the road of the Adventure page, the three flows of Martial Arts and the ring of factions. Everything is drawn for the size
// the box really has (useBox), so a line keeps its thickness on every screen; the same numbers always give the same drawing (btNoise).
function useBox(){const ref=useRef(null),[b,set]=useState(null);
  useLayoutEffect(()=>{const el=ref.current;if(!el)return;const f=()=>{const w=el.clientWidth,h=el.clientHeight;set(o=>o&&o.w===w&&o.h===h?o:w&&h?{w,h}:o)};f();
    if(typeof ResizeObserver==="undefined"){window.addEventListener("resize",f);return()=>window.removeEventListener("resize",f)}const o=new ResizeObserver(f);o.observe(el);return()=>o.disconnect()},[]);return[ref,b]}
// a smooth line through the points: n steps between two of them
function inkLine(P,n=14){const o=[],m=P.length-1;for(let i=0;i<m;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(m,i+2)];
    for(let k=0;k<n;k++){const t=k/n,f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);o.push([f(0),f(1)])}}o.push(P[m]);return o}
// one brush stroke along a line: w0 wide at the start, w1 at the end, with an uneven edge (j = how uneven, st = how slowly it changes)
function inkBrush(P,w0,w1,seed=1,j=.34,st=6){const L=[],R=[],N=P.length-1;P.forEach(([x,y],i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(N,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,w=(w0+(w1-w0)*i/N)/2;
    const q=k=>{const u=i/st,f=Math.floor(u),z=u-f,e=z*z*(3-2*z),A=btNoise(seed*3+f*2.7+k),B=btNoise(seed*3+(f+1)*2.7+k);return w*(1-j/2+(A+(B-A)*e)*j)};L.push([x+nx*q(1),y+ny*q(1)]);R.unshift([x-nx*q(2),y-ny*q(2)])});
  return"M"+[...L,...R].map(p=>p.map(v=>v.toFixed(1)).join(" ")).join("L")+"Z"}
const Ink=({children})=><svg className="ink-l" aria-hidden="true">{children}</svg>;
// a painted place behind a card or a scene: mini = the small picture
const placeBg=(n,mini)=>({"--day":`url(assets/bg/${mini?"mini_":""}${n}_day.webp)`,"--night":`url(assets/bg/${mini?"mini_":""}${n}_night.webp)`});
