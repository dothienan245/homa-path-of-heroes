// v1.1.3c: a drop-down list that can show an icon and a colour on every line (a browser's own <select> shows neither).
// options: {v, l, i: icon, r: rarity colour, c: any other colour, b: the icon as a white badge without a colour (gear sets, so only rarity is coloured)}
function PickList({value,options,onPick,label,cls}){
  const[open,setOpen]=useState(false);const[at,setAt]=useState(0);const btn=useRef(null),pop=useRef(null);
  const cur=options.find(o=>o.v===value)||options[0]||{};
  const show=()=>{setAt(Math.max(0,options.findIndex(o=>o.v===value)));setOpen(true)};
  const pick=o=>{setOpen(false);onPick(o.v);btn.current&&btn.current.focus()};
  useLayoutEffect(()=>{if(!open)return;const place=()=>{const b=btn.current,p=pop.current;if(!b||!p)return;const r=b.getBoundingClientRect(),H=window.innerHeight,W=window.innerWidth;
      const below=H-r.bottom-8,above=r.top-8,down=below>=Math.min(p.scrollHeight,260)||below>=above;p.style.maxHeight=`${Math.max(120,Math.min(380,down?below:above))}px`;p.style.minWidth=`${r.width}px`;
      p.style.left=`${Math.max(6,Math.min(r.left,W-p.offsetWidth-6))}px`;p.style.top=down?`${r.bottom+4}px`:`${r.top-4-p.offsetHeight}px`;p.style.visibility="visible"};place();
    const out=e=>{if(!pop.current?.contains(e.target)&&!btn.current?.contains(e.target))setOpen(false)};const sc=e=>{if(!pop.current?.contains(e.target))setOpen(false)};
    window.addEventListener("pointerdown",out,true);window.addEventListener("scroll",sc,true);window.addEventListener("resize",sc);
    return()=>{window.removeEventListener("pointerdown",out,true);window.removeEventListener("scroll",sc,true);window.removeEventListener("resize",sc)}},[open]);
  useEffect(()=>{if(open)pop.current?.querySelector(`[data-n="${at}"]`)?.scrollIntoView({block:"nearest"})},[open,at]);
  const key=e=>{const k=e.key;if(!open){if(k==="ArrowDown"||k==="ArrowUp"||k==="Enter"||k===" "){e.preventDefault();e.stopPropagation();show()}return}
    if(k==="Escape"||k==="Tab"){if(k==="Escape"){e.preventDefault();e.stopPropagation()}setOpen(false)}
    else if(k==="ArrowDown"||k==="ArrowUp"){e.preventDefault();setAt(n=>(n+(k==="ArrowDown"?1:-1)+options.length)%options.length)}
    else if(k==="Home"||k==="End"){e.preventDefault();setAt(k==="Home"?0:options.length-1)}
    else if(k==="Enter"||k===" "){e.preventDefault();e.stopPropagation();pick(options[at])}};
  const line=o=><React.Fragment>{o.r?<i className={`pl-dot r--${o.r}`} aria-hidden="true"/>:o.i?<span className={`pl-i${o.b?" badge":""}`} style={o.c?{"--c":o.c}:undefined} data-notr aria-hidden="true">{o.i}</span>:null}
    <span className={`pl-l${o.r?` cat-t r--${o.r}`:""}`}>{o.l}</span></React.Fragment>;
  return <React.Fragment><button type="button" ref={btn} className={`sel plist${cls?" "+cls:""}`} data-value={value} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={()=>open?setOpen(false):show()} onKeyDown={key}>
      {line(cur)}<span className="pl-v" aria-hidden="true"/></button>
    {open&&ReactDOM.createPortal(<div className="pl-pop panel" ref={pop} role="listbox" aria-label={label}>{options.map((o,n)=><button type="button" key={o.v} data-n={n} data-v={o.v} role="option" tabIndex={-1} aria-selected={o.v===value} className={`pl-o${n===at?" at":""}${o.v===value?" on":""}`}
      onPointerEnter={()=>setAt(n)} onClick={()=>pick(o)}>{line(o)}</button>)}</div>,document.body)}</React.Fragment>}
// v1.1.4: the same list with ticks — up to max choices, it stays open while you tick; everything ticked must be there
function PickMulti({values,options,onChange,label,all,max=4,note,names}){
  const[open,setOpen]=useState(false);const btn=useRef(null),pop=useRef(null);
  useLayoutEffect(()=>{if(!open)return;const b=btn.current,p=pop.current,r=b.getBoundingClientRect(),H=window.innerHeight,W=window.innerWidth,below=H-r.bottom-8,above=r.top-8,down=below>=Math.min(p.scrollHeight,300)||below>=above;
      p.style.maxHeight=`${Math.max(120,Math.min(440,down?below:above))}px`;p.style.minWidth=`${r.width}px`;p.style.left=`${Math.max(6,Math.min(r.left,W-p.offsetWidth-6))}px`;p.style.top=down?`${r.bottom+4}px`:`${r.top-4-p.offsetHeight}px`;p.style.visibility="visible";
    const out=e=>{if(!p.contains(e.target)&&!b.contains(e.target))setOpen(false)},key=e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setOpen(false);b.focus()}},sc=e=>{if(!p.contains(e.target))setOpen(false)};
    window.addEventListener("pointerdown",out,true);window.addEventListener("keydown",key,true);window.addEventListener("scroll",sc,true);window.addEventListener("resize",sc);
    return()=>{window.removeEventListener("pointerdown",out,true);window.removeEventListener("keydown",key,true);window.removeEventListener("scroll",sc,true);window.removeEventListener("resize",sc)}},[open]);
  return <React.Fragment><button type="button" ref={btn} className="sel plist" data-value={values.join()} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={()=>setOpen(!open)}>
      {values.length?names?<span className="pl-l">{names(values)}</span>:<span className="pl-l">{values.map(k=>STAT_LABEL[k]).join(" + ")}</span>:<span className="pl-l">{all}</span>}<span className="pl-v" aria-hidden="true"/></button>
    {open&&ReactDOM.createPortal(<div className="pl-pop panel pl-multi" ref={pop} role="listbox" aria-multiselectable="true" aria-label={label}><div className="pl-h"><span>{note||`Up to ${max}, all of them on the piece`}</span><button type="button" className="btn btn--sm" disabled={!values.length} onClick={()=>onChange([])}>Untick all</button></div>
      {options.map(o=>{const on=values.includes(o.v),off=!on&&(values.length>=max||!o.n);return <button type="button" key={o.v} data-v={o.v} role="option" aria-selected={on} disabled={off} className={`pl-o${on?" on":""}`} onClick={()=>onChange(on?values.filter(x=>x!==o.v):[...values,o.v])}><span className={`tick${on?" on":""}`} aria-hidden="true"/>{o.i&&<span className={`pl-i${o.b?" badge":""}`} data-notr aria-hidden="true">{o.i}</span>}<span className="pl-l">{o.l}</span></button>})}</div>,document.body)}</React.Fragment>}
// the option lists shared by the filters, the clean-up bar and the Gear Advisor
const OPT={
  rarity:(all,n)=>[...(all?[{v:"",l:all}]:[]),...RARITIES.map(r=>({v:r,l:n?`${R_NAME[r]} (${n[r]||0})`:R_NAME[r],r}))],
  slot:n=>[{v:"all",l:"All types"},...EQUIP_SLOTS.map(s=>{const l={weapon:"Sword",necklace:"Amulet",helmet:"Helmet",armor:"Armor",ring:"Ring",boots:"Boots"}[s.id]||s.name;return{v:s.id,l:n?`${l} (${n[s.id]||0})`:l,i:s.icon}})],
  set:(all,o={})=>[{v:"",l:all},...(o.none?[{v:"_none",l:o.count?`No set (${o.count._none||0})`:"No set",n:o.count?o.count._none||0:1}]:[]),...EQUIP_SETS.filter(o.keep||(()=>true)).map(s=>({v:s.id,l:o.count?`${s.name} (${o.count[s.id]||0})`:s.name,i:s.icon,b:true,n:o.count?o.count[s.id]||0:1}))],
  // v1.1.3h: gear stats; keep = which ones, count = pieces per stat
  stat:(all,o={})=>[{v:"",l:all},...ALL_STATS.filter(o.keep||(()=>true)).map(k=>({v:k,l:o.count?`${STAT_LABEL[k]} (${o.count[k]||0})`:STAT_LABEL[k],n:o.count?o.count[k]||0:1}))],
  school:()=>[{v:"",l:"All schools"},...MARTIAL_SCHOOLS.map(s=>({v:s.id,l:s.name,i:s.moves[0].icon,c:s.color}))],
  tier:()=>[{v:"",l:"T1 + T2"},{v:"1",l:"T1"},{v:"2",l:"T2"}],
};
