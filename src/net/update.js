// v1.1.6c — a tab left open brings itself up to date. version.json is a plain file beside the page (tools/build.js writes it), so asking for it costs nothing of the
// server's daily calls: every quarter of an hour, and when the player comes back to the tab. The server's answers name the version too (NEWER).
// A newer version is loaded only when nobody can notice or lose anything: never during a battle, never with a window open or text half typed; on the main menu after a minute
// without a touch, or in any tab of the menu once the page has been out of sight for a while. The new page is fetched whole first: with no connection nothing happens.
// It is tried once for each version. If the page is still the old one after that, the button "New version" is there as before.
const UPDATE=(()=>{const KEY="homa_up",T={ask:15*60e3,back:2*60e3,still:60e3,away:20e3,file:5*60e3,again:10*60e3,beat:5e3};
  let last=Date.now(),touch=Date.now(),hidden=0,going=false,next=0,app=null;
  const tried=()=>{try{return JSON.parse(sessionStorage.getItem(KEY)||"null")}catch(e){return null}};
  const mark=o=>{try{sessionStorage.setItem(KEY,JSON.stringify(o));return true}catch(e){return false}};
  const ask=()=>{last=Date.now();return fetch("version.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{NEWER.see({gv:j&&j.v})}).catch(()=>{})};
  const typing=()=>{const e=document.activeElement;return!!e&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)&&e.type!=="range"&&!!e.value};
  const safe=()=>{if(!app||typing()||document.querySelector('[aria-modal="true"]'))return false;const w=app();if(!w)return false;const now=Date.now();
    return document.hidden?!!hidden&&now-hidden>=T.away&&now>=touch:w==="home"&&now-touch>=T.still};
  const step=()=>{const v=NEWER.get();if(!v||going||Date.now()<next||!safe())return;const t=tried();if(t&&t.v===v)return;going=true;next=Date.now()+T.again;   // the page is large: not found or not reached, it is asked for again after ten minutes
    // the page as it is out there now; it goes into the browser's own store, so loading it takes no time
    fetch(location.pathname+location.search,{cache:"reload"}).then(r=>r.ok?r.text():"").then(h=>{if(h.includes(`ver:"${v}"`)||h.includes(`ver: "${v}"`)){if(safe()&&mark({v,from:CHANGE_LOGS[0].ver,tab:app()}))location.reload();else next=0}}).catch(()=>{}).finally(()=>{setTimeout(()=>{going=false},T.beat*6)})};
  const beat=()=>{if(Date.now()-last>=T.ask)ask();step()};
  if(typeof document!=="undefined"){
    ["pointerdown","pointermove","keydown","wheel","touchstart","scroll"].forEach(k=>document.addEventListener(k,()=>{touch=Math.max(touch,Date.now())},{passive:true,capture:true}));
    // choosing a file: the window of the system lies over the page, on a phone the page is even out of sight
    document.addEventListener("click",e=>{if(e.target&&e.target.type==="file")touch=Date.now()+T.file},true);document.addEventListener("change",e=>{if(e.target&&e.target.type==="file")touch=Date.now()},true);
    document.addEventListener("visibilitychange",()=>{hidden=document.hidden?Date.now():0;if(!document.hidden){touch=Math.max(touch,Date.now());if(Date.now()-last>=T.back)ask()}});if(document.hidden)hidden=Date.now();
    const run=()=>setTimeout(()=>{beat();run()},T.beat);run()}
  return{T,ask,step,watch(f){app=f},
    // after loading: which tab was open, told once; null when this was no update
    done(){const t=tried();const own=CHANGE_LOGS[0].ver;if(!t||t.told||t.from===own)return null;mark({v:t.v,told:1});return{tab:t.tab,v:own}}}})();
