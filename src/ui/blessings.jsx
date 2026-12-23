// v1.1.4 — the blessing tree: a plum branch painted in ink. It grows from left (Lv.10) to right (Lv.90); every pick blooms in the colour of the hero's path.
// Picking is free and can be changed at any time outside a battle. At a rank-up the same window opens on the new rank.
const BT_ROWS=[.185,.51,.835];
const btNoise=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};           // the same tree every time it is drawn
function btPos(t,n,w,h){return[w*(t-.5+.28)/9.4,h*(BT_ROWS[n-1]+(btNoise(t*7+n)-.5)*(h>250?.07:.03))]}
// one brush stroke: a curve that starts w0 wide and ends w1 wide, with a slightly uneven edge
function btStroke([x0,y0],[x1,y1],w0,w1,seed){const N=28,dx=x1-x0,bow=(btNoise(seed)-.5)*Math.abs(dx)*.22;const P=[];
  for(let i=0;i<=N;i++){const t=i/N,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;P.push([a*x0+b*(x0+dx*.42)+c*(x0+dx*.58)+d*x1,a*y0+b*(y0+bow)+c*(y1+bow)+d*y1])}
  const L=[],R=[];P.forEach(([x,y],i)=>{const[ax,ay]=P[Math.max(0,i-1)],[bx,by]=P[Math.min(N,i+1)];const l=Math.hypot(bx-ax,by-ay)||1,nx=-(by-ay)/l,ny=(bx-ax)/l;const w=(w0+(w1-w0)*i/N)/2;
    const j=k=>{const q=i/3,f=Math.floor(q),z=q-f,e=z*z*(3-2*z),A=btNoise(seed*3+f*2.7+k),B=btNoise(seed*3+(f+1)*2.7+k);return w*(.84+(A+(B-A)*e)*.34)};L.push([x+nx*j(1),y+ny*j(1)]);R.unshift([x-nx*j(2),y-ny*j(2)])});
  return"M"+[...L,...R].map(p=>p.map(v=>v.toFixed(1)).join(" ")).join("L")+"Z"}
const BT_PETAL="M0 -7C-17 -14 -20 -37 -9 -45C-5 -48 -2 -46 0 -42C2 -46 5 -48 9 -45C20 -37 17 -14 0 -7Z";
function BtFlower({peak}){return <svg className="bt-fl" viewBox="-50 -50 100 100" aria-hidden="true">
  {peak&&<g className="bt-pt2" transform="rotate(36) scale(1.04)">{[0,1,2,3,4].map(i=><path key={i} d={BT_PETAL} transform={`rotate(${i*72})`}/>)}</g>}
  <g className="bt-pt" transform={peak?"scale(.92)":undefined}>{[0,1,2,3,4].map(i=><path key={i} d={BT_PETAL} transform={`rotate(${i*72})`}/>)}</g><circle className="bt-ct" r="28"/></svg>}
// the outline as a CSS property, so the browser can bend one stroke into the next (every stroke has the same number of points); the attribute stays for browsers without it
const btD=d=>({d,style:{d:`path("${d}")`}});
// sel: rank whose choices are shown; look: the path whose own branches are drawn (Lv.20 and Lv.90)
function BlessTree({picks,open,look,sel,focus,onNode,mini}){
  const box=useRef(null);const[[w,h],setSize]=useState([0,0]);
  useLayoutEffect(()=>{const el=box.current;if(!el)return;const f=()=>setSize([el.clientWidth,el.clientHeight]);f();const o=typeof ResizeObserver!=="undefined"?new ResizeObserver(f):null;o&&o.observe(el);return()=>o&&o.disconnect()},[]);
  const s=h/300,shown=t=>{const c=blessChoices(t,look||0);return t===1||c.length===3?c:[]};
  const twigs=[],main=[],buds=[];
  if(w>0){let from=[w*.035,h*.52];main.push(["r",btStroke([-34,h*.78],from,30*s,20*s,3)]);buds.unshift(<circle key="r" className="bt-knot" cx={from[0]} cy={from[1]} r={10.5*s}/>);
    for(let t=1;t<=9;t++){const p=picks[t-1],hit=p&&(!p.path||p.path===look);const wd=(20-t*1.75)*s;
      [1,2,3].forEach(n=>{const to=btPos(t,n,w,h);twigs.push(<path key={t+"."+n} className={(t<=open?"":"far")+(hit&&p.n===n?" is-on":"")} {...btD(btStroke(from,to,Math.max(1.6,4.6*s),Math.max(.9,1.8*s),t*11+n))}/>)});
      if(hit){const to=btPos(t,p.n,w,h);main.push([t,btStroke(from,to,wd,Math.max(2,wd-1.75*s),t*11)]);
        if(!mini&&t>1){const mx=(from[0]+to[0])/2,my=(from[1]+to[1])/2,up=to[1]>from[1]?-1:1,e=[mx+16*s+6,my+up*(20*s+6)];main.push([t+"b",btStroke([mx,my],e,3.4*s+1,1,t*17)]);buds.push(<circle key={t} r={3.2*s+1.2} style={{transform:`translate(${e[0].toFixed(1)}px,${e[1].toFixed(1)}px)`}}/>)}
        from=to}
      else from=btPos(t,2,w,h)}}
  return <div className={`bt${mini?" mini":""}`} ref={box}>
    {w>0&&!mini&&<i className="bt-band" style={{left:btPos(sel,2,w,h)[0],width:w/9.4}} aria-hidden="true"/>}
    {w>0&&<svg className="bt-ink" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><g className="bt-twig">{twigs}</g><g className="bt-main">{main.map(([k,d])=><path key={k} {...btD(d)}/>)}</g><g className="bt-buds">{buds}</g></svg>}
    {w>0&&BLESS_TIERS.map((x,i)=>{const t=i+1,p=picks[i],ch=shown(t);return(ch.length?ch:[1,2,3].map(n=>({n}))).map(n=>{const[x0,y0]=btPos(t,n.n,w,h);const on=!!n.id&&p?.id===n.id,ok=t<=open;
      const cls=`bt-n${on?" on":ok?" bud":" shut"}${t===9?" peak":""}${focus&&focus===n.id?" is-f":""}`;const st={left:x0,top:y0};
      if(mini)return <span key={t+"."+n.n} className={cls} style={st}>{on&&<BtFlower/>}</span>;
      return <button key={t+"."+n.n} className={cls} style={st} disabled={!n.id} onClick={()=>onNode(t,n)} aria-label={n.name||"Path"} aria-pressed={on} title={n.name}>
        {ok&&n.id&&<BtFlower peak={t===9}/>}<span className="bt-ic">{n.icon||"?"}</span></button>})})}
  </div>}
const pathCls=n=>n?` bp${n}`:"";
function BlessModal({run,rankUp,locked,onPick,onClose}){
  const picks=blessPicks(run.buffs),own=blessPath(picks);const open=Math.max(blessOpen(run.cl),rankUp||0);
  const gap=()=>{for(let t=1;t<=blessOpen(run.cl);t++)if(!picks[t-1])return t;return Math.max(1,blessOpen(run.cl))};
  const[sel,setSel0]=useState(()=>rankUp||gap());const[peek,setPeek]=useState(0);const[aim,setAim]=useState(null);const go=useRef(0);   // peek: another path looked at, not chosen; aim: the choice pointed at on the tree
  const setSel=(t,id)=>{clearTimeout(go.current);setSel0(t);setAim(id||null)};useEffect(()=>()=>clearTimeout(go.current),[]);   // a click of the player always wins over the step to the next free rank
  const look=peek||own;const opts=blessChoices(sel,look).filter(n=>sel===1||!n.path||n.path===look);const tier=BLESS_TIERS[sel-1];const cur=picks[sel-1];
  const other=(sel===2||sel===9)&&look!==own;const shut=locked&&sel!==rankUp;const can=!shut&&sel<=open&&!other;
  const pick=n=>{if(!can||(cur?.id===n.id&&sel!==rankUp))return;onPick(n.id,sel===rankUp);setPeek(0);setAim(null);
    if(sel!==rankUp){const after=blessPicks(pickBlessing(run.buffs,n.id));let t=0;for(let k=1;k<=blessOpen(run.cl)&&!t;k++)if(k!==sel&&!after[k-1])t=k;clearTimeout(go.current);if(t&&(!cur||sel===1))go.current=setTimeout(()=>setSel(t),450)}};
  // a new path starts its own branches again
  const turns=sel===1&&!!own&&!locked&&!!(picks[1]||picks[8]);
  const note=sel>open?`Opens with the rank-up at Lv.${tier.lv}`:shut?"Blessings cannot be changed during a battle":other?(own?"You are on another path":"Choose a path at Lv.10 first."):turns?"Another path starts its own two branches again":sel===rankUp?"Your choice completes the rank-up":null;
  return(<div className="ovl" onClick={e=>{if(e.target===e.currentTarget)onClose()}}><div className={`panel panel--main modal fade-in bl-modal${pathCls(look)}`} role="dialog" aria-modal="true" aria-label="Blessing tree">
    <div className="modal-h"><div className="modal-t">Blessing tree</div><HelpBtn k="c:blessings"/><button className="btn btn--icon" data-close onClick={onClose} aria-label="Close">✕</button></div>
    <BlessTree picks={picks} open={open} look={look} sel={sel} focus={aim} onNode={(t,n)=>{if(t===sel&&aim===n.id&&can){pick(n);return}setSel(t,n.id);if(t===1)setPeek(n.n===own?0:n.n)}}/>
    <div className="bl-ranks">{BLESS_TIERS.map((t,i)=>{const n=picks[i];return <button key={t.lv} className={`bl-rk${sel===i+1?" is-sel":""}${i<open?"":" shut"}`} aria-pressed={sel===i+1} onClick={()=>setSel(i+1)}>
      <span className="bl-lv">{`Lv.${t.lv}`}</span><span className={`bl-nm${i<open&&!n?" todo":""}`}>{n?n.name:i<open?"Choose":"🔒"}</span></button>})}</div>
    <div className="bl-q"><b>{tier.q}</b>{note&&<span className="fs-xs c-2">{note}</span>}</div>
    {opts.length?<div className="bl-opts" key={sel+"."+(sel===2||sel===9?look:0)}>{opts.map(n=><button key={n.id} className={`btn bl-opt${pathCls(sel===1?n.n:look)}${cur?.id===n.id?" on":""}${aim===n.id&&cur?.id!==n.id?" is-peek":""}`} disabled={!can} aria-pressed={cur?.id===n.id} onClick={()=>pick(n)}>
        <span className="bl-ic" aria-hidden="true">{n.icon}</span><span className="bl-tx"><b className="bl-on">{n.name}</b><span className="bl-ot">{blessText(n)}</span></span></button>)}</div>
      :<div className="inset fs-sm">Choose a path at Lv.10 first.</div>}
  </div></div>)}
// Character tab: the whole branch in small; it opens the window
function BlessSummary({run,onOpen}){const picks=blessPicks(run.buffs),miss=blessMissing(run);
  return <div className="bl-sum"><button className={`bl-mini${pathCls(blessPath(picks))}`} onClick={onOpen} aria-label="Blessing tree" title="Blessing tree"><BlessTree picks={picks} open={blessOpen(run.cl)} look={blessPath(picks)} mini/></button>
    {miss>0&&<button className="btn w-full btn--primary" onClick={onOpen}>{`${miss} blessings to choose`}</button>}</div>}
