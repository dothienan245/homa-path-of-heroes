// v1.1.6g — the five factions of season 2, to look at: nothing of the game of today changes. Shown once on the main menu, later from the Factions tab
const NEW_FACTIONS=[
  {k:"cl",n:"Elder Calendar",s:"Holds the continent together through old ties",t:"They governed nearly the whole continent before the Rift opened, and they still do. But they aren't strong enough to put down any of the other factions, so what holds the continent together now is a set of ties they keep alive one at a time."},
  {k:"nc",n:"Last Cut",s:"Puts an end to anyone who can no longer control qi",t:"They are the continent's main army, and to them qi is simply something to be used. In their eyes, anyone who loses control of it has stopped being human. The great purge grew out of that belief, and they hold it to this day."},
  {k:"ct",n:"Still Awake",s:"Brings the stricken out of quarantine to live among them",t:"They go into the quarantine zones and bring people out, convinced that whoever qi has changed is still awake inside. Whether those people are another species or patients in need of a cure is something they have yet to settle among themselves."},
  {k:"nv",n:"Thousand Scars",s:"Carries the pain of people they have never met",t:"The Rift reached this tribe before anyone else, and they take qi as the source of their strength. Qi carries the pain of everyone it has passed through, so each time they draw on it, they hurt for someone they have never met."},
  {k:"dl",n:"Quiet Anvil",s:"Holds the key techniques and would rather go unnoticed",t:"Ask about them and few people can tell you much, which is how they like it. They hold key techniques no other faction has, but they seldom say so, and they would rather nobody brought them up."}];
const nfLine=(a,b,bend=0,sd=1)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=Math.max(6,Math.round(L/7)),o=[];for(let i=0;i<=n;i++){const t=i/n,q=Math.sin(Math.PI*t)*bend+(btNoise(sd*7+Math.floor(i/9))-.5)*.8;o.push([a[0]+(b[0]-a[0])*t-(b[1]-a[1])/L*q,a[1]+(b[1]-a[1])*t+(b[0]-a[0])/L*q])}return o};
const nfSoft=(sd,x)=>{const f=Math.floor(x),z=x-f,e=z*z*(3-2*z),a=btNoise(sd+f*2.7),b=btNoise(sd+(f+1)*2.7);return a+(b-a)*e};
const nfRing=sd=>{const P=[];for(let i=0;i<=64;i++){const a=(-100+i*5.45)*Math.PI/180;P.push([50+46.5*Math.cos(a),50+46.5*Math.sin(a)])}return inkBrush(P,5.5,1.6,sd,.55,5)};
// a banner of inked cloth, w × h, worn at its lower edge. The same number always gives the same banner
function nfCloth(w,h,n){const g=Math.min(1,h/420),sd=n*31+5,top=9*g+2,dep=Math.min(h*.1,w*.26),L=[],R=[],H=[];
  for(let y=top;y<h-16*g;y+=6){L.push([3+nfSoft(sd,y/34)*6*g,y]);R.unshift([w-3-nfSoft(sd+9,y/31)*6*g,y])}
  const N=Math.round(w/3.2);for(let i=0;i<=N;i++){const u=i/N;H.push([3*g+u*(w-6*g),h-4*g-dep*(1-Math.abs(2*u-1))-Math.pow(btNoise(sd+i*1.7),2)*20*g-nfSoft(sd+4,i/5)*7*g])}
  const body="M"+[...L,...H,...R].map(p=>p.map(v=>v.toFixed(1)).join(" ")).join("L")+"Z",hy=x=>h-4*g-dep*(1-Math.abs(2*x/w-1));let gap="",pale="";const K=Math.round(w/11),m=11*g;
  for(let i=0;i<K;i++){const x=(i+.2+btNoise(sd+i*5.3)*.7)*w/K,len=(16+Math.pow(btNoise(sd+i*3.9),2)*62)*g,y=hy(x);gap+=inkBrush(nfLine([x,y+6],[x+(btNoise(sd+i)-.5)*5,y-len],0,i),(1.4+btNoise(sd+i*2.2)*3.4)*g,.4,i+sd,.7,3)}
  for(let i=0;i<7;i++){const x=(i+.35+btNoise(sd+i*8.1)*.5)*w/7;pale+=inkBrush(nfLine([x,top+4],[x+(btNoise(sd+i*2)-.5)*9,hy(x)-10*g],(btNoise(i+sd)-.5)*7,i),(3+btNoise(sd+i*4)*15)*g,(1+btNoise(sd+i*6)*6)*g,i+sd,.8,7)}
  return{body,gap,pale,hem:inkBrush(nfLine([m,top+9*g],[m,h-26*g],2,sd),2.6*g+.5,1.4,sd,.7,6)+inkBrush(nfLine([w-m,top+9*g],[w-m,h-26*g],-2,sd+2),2.4*g+.5,1.5,sd+3,.7,6)+inkBrush(nfLine([m-3,top+11*g],[w-m+4,top+10*g],1.5,sd+4),2.6*g+.4,1.2,sd+6,.7,5),
    rod:inkBrush(nfLine([-7*g,top],[w+7*g,top-1],1,sd+7),11*g,8*g,sd+8,.4,9)}}
function NewFlag({f,n,on,onPick}){const[ref,b]=useBox(),c=useMemo(()=>b&&b.w>40?nfCloth(b.w,b.h,n):null,[b&&b.w,b&&b.h]);
  return <button ref={ref} type="button" role="tab" aria-selected={on} className={`nf-flag nf-${f.k}${on?" on":""}`} onClick={onPick}>
    {c&&<svg className="nf-cloth" aria-hidden="true"><mask id={`nfm${n}`} maskUnits="userSpaceOnUse" x="-20" y="-20" width={b.w+40} height={b.h+40}><rect x="-20" y="-20" width={b.w+40} height={b.h+40} fill="#fff"/><path d={c.gap} fill="#000"/></mask>
      <g mask={`url(#nfm${n})`}><path className="nf-bg" d={c.body}/><path className="nf-pale" d={c.pale}/><path className="nf-hem" d={c.hem}/></g><path className="nf-rod" d={c.rod}/></svg>}
    <span className="nf-md"><svg viewBox="0 0 100 100" aria-hidden="true"><path d={nfRing(n*3+2)}/><path fillRule="evenodd" transform="translate(14.5 14.5) scale(.71)" d={NF_MARK[f.k]}/></svg></span><b>{f.n}</b></button>}
function NewFactionsModal({onClose}){const[sel,setSel]=useState(0),f=NEW_FACTIONS[sel];
  const key=e=>{const d={ArrowLeft:4,ArrowRight:1}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();const i=(sel+d)%5;setSel(i);e.currentTarget.children[i].focus()};
  return <Win title="Five new factions in season 2" size="xl" cls="nf-win" onClose={onClose} foot={<button className="btn btn--primary" onClick={onClose}>Got it</button>}
      note={<span className="fs-sm"><b className="c-w">⚠ </b><b>When season 2 begins, every hero starts over.</b> <span>You keep your name and the pictures you have unlocked.</span></span>}>
    <div className="nf-row" role="tablist" aria-label="Factions" onKeyDown={key}>{NEW_FACTIONS.map((x,i)=><NewFlag key={x.k} f={x} n={i} on={i===sel} onPick={()=>setSel(i)}/>)}</div>
    <div className={`nf-tx nf-${f.k}`} role="tabpanel" aria-live="polite" key={f.k}><b>{f.s}</b><p>{f.t}</p></div></Win>}
// once for every browser, and only for somebody who has played a little
const S2NEWS={due:p=>{try{return!localStorage.getItem("homa_s2")&&(p?.achievements?.stages||0)>0}catch(e){return false}},seen:()=>{try{localStorage.setItem("homa_s2","1")}catch(e){}}};
