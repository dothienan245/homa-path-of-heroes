// v1.1.5: the size a drawn box really has, so every drawing is made for it
function useBox(){const ref=useRef(null),[b,set]=useState(null);
  useLayoutEffect(()=>{const el=ref.current;if(!el)return;const f=()=>{const w=el.clientWidth,h=el.clientHeight;set(o=>o&&o.w===w&&o.h===h?o:w&&h?{w,h}:o)};f();
    if(typeof ResizeObserver==="undefined"){window.addEventListener("resize",f);return()=>window.removeEventListener("resize",f)}const o=new ResizeObserver(f);o.observe(el);return()=>o.disconnect()},[]);return[ref,b]}
