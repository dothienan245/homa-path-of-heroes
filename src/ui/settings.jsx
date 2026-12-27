// v1.0.3: language picker (first launch) and the Settings view
// v1.0.4: one language at a time — the picker speaks the browser's language and can be flipped before choosing
const LANG_PICK_TXT={en:{t:"Language",d:"Choose a language. You can change it later from the ⚙ icon at the top right.",b:{en:"English",vi:"Tiếng Việt"}},
  vi:{t:"Ngôn ngữ",d:"Chọn ngôn ngữ. Có thể đổi lại ở biểu tượng ⚙ góc trên bên phải.",b:{en:"English",vi:"Tiếng Việt"}}};   // v1.0.6: endonyms
function LangPickModal({onPick}){
  const[ui,setUi]=useState(()=>/^vi/i.test(navigator.language||"")?"vi":"en");
  const tx=LANG_PICK_TXT[ui];
  return <Win title={tx.t} size="s"><div data-notr>
    <p className="mb-3">{tx.d}</p>
    <div className="lang-pick">
      {LANGS.map(x=><button key={x.k} className={`btn${x.k===ui?" btn--primary":""}`} onMouseEnter={()=>setUi(x.k)} onFocus={()=>setUi(x.k)} onClick={()=>onPick(x.k)}>{tx.b[x.k]}</button>)}</div></div></Win>;
}

const ICON_CREDITS=[{"a": "Lorc", "n": 77, "icons": ["angel-wings", "ankh", "aura", "big-wave", "black-hole-bolas", "bleeding-heart", "bleeding-wound", "body-swapping", "bolt-shield", "brain", "brain-freeze", "bright-explosion", "bubbling-flask", "burning-embers", "burning-meteor", "chained-heart", "checked-shield", "cracked-shield", "crystal-growth", "curled-tentacle", "cycle", "dervish-swords", "evil-bat", "evil-moon", "fanged-skull", "fire-punch", "fire-wave", "fist", "fizzing-flask", "gems", "ghost-ally", "grim-reaper", "ground-sprout", "hawk-emblem", "hazard-sign", "heart-drop", "hourglass", "imp", "implosion", "lightning-arc", "lightning-branches", "lightning-slashes", "lightning-storm", "magic-portal", "mailed-fist", "marrow-drain", "meditation", "mountains", "open-book", "pill", "pill-drop", "poison-bottle", "potion-ball", "scroll-unfurled", "shadow-follower", "shadow-grasp", "shield-reflect", "shouting", "snail", "snake-bite", "snowflake-1", "spark-spirit", "spiral-bloom", "split-cross", "sprint", "standing-potion", "star-swirl", "stone-block", "sword-clash", "syringe", "turtle-shell", "unstable-orb", "volcano", "vortex", "walking-boot", "wind-slap", "wolf-head"]}, {"a": "Delapouite", "n": 53, "icons": ["ancient-columns", "armor-downgrade", "armor-punch", "armor-upgrade", "backward-time", "biceps", "book-cover", "chart", "check-mark", "detonator", "devil-mask", "dragon-orb", "dragon-shield", "dream-catcher", "eagle-head", "eye-of-horus", "falcon-moon", "falling-rocks", "falling-star", "fast-forward-button", "galaxy", "hamburger-menu", "healing", "health-potion", "heart-armor", "hole", "knocked-out-stars", "magic-potion", "medicine-pills", "night-sleep", "oak-leaf", "pagoda", "rolling-dices", "running-shoe", "scroll-quill", "secret-book", "shield-impact", "sparkles", "speaker", "speaker-off", "spell-book", "spiked-shield", "split-arrows", "star-medal", "stone-pile", "stone-wall", "swords-power", "templar-shield", "tiger-head", "upgrade", "vibrating-shield", "wooden-crate", "yin-yang"]}, {"a": "badges", "n": 4, "icons": ["anvil", "cog", "moon", "shield"]}, {"a": "Sbed", "n": 4, "icons": ["cancel", "death-skull", "poison-cloud", "regeneration"]}, {"a": "Skoll", "n": 1, "icons": ["drop-weapon"]}, {"a": "DarkZaitzev", "n": 1, "icons": ["hooded-assassin"]}, {"a": "Felbrigg", "n": 1, "icons": ["dodge"]}, {"a": "Various artists", "n": 1, "icons": ["infinity"]}, {"a": "starseeker", "n": 1, "icons": ["potion-of-madness"]}, {"a": "Caro Asercion", "n": 1, "icons": ["round-potion"]}];
// v1.0.7: colour sets and motion
const THEMES=[{k:"giay-do",l:"Giấy Dó"},{k:"kim-da",l:"Kim Dạ"}];
function getTheme(){try{const t=localStorage.getItem("homa_theme");return THEMES.some(x=>x.k===t)?t:"giay-do"}catch(e){return"giay-do"}}
function applyTheme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem("homa_theme",t)}catch(e){}
  const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==="kim-da"?"#16182a":"#f3ecdd"}
const MOTIONS=[{k:"full",l:"Full"},{k:"reduced",l:"Reduced"},{k:"off",l:"Off"}];
// v1.0.9: loot is collected automatically; the window only opens for rare finds (Legendary or better) unless the player asks otherwise
const LOOT_POPS=[{k:"rare",l:"Rare finds"},{k:"always",l:"Every wave"},{k:"never",l:"Never show"}];
function getLootPop(){try{const m=localStorage.getItem("homa_lootpop");if(LOOT_POPS.some(x=>x.k===m))return m}catch(e){}return"rare"}
function setLootPopLS(v){try{localStorage.setItem("homa_lootpop",v)}catch(e){}}
function lootNeedsWindow(loot,mode){if(mode==="always")return true;if(mode==="never")return false;
  const li=RARITIES.indexOf("legend");return(loot||[]).some(l=>RARITIES.indexOf(l.rarity)>=li)}
function getMotion(){try{const m=localStorage.getItem("homa_motion");if(MOTIONS.some(x=>x.k===m))return m}catch(e){}
  return window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches?"reduced":"full"}
const TAB_MODES=[{k:"full",l:"Standard"},{k:"compact",l:"Compact"},{k:"hidden",l:"Hidden"}];
function getTabMode(){try{const m=localStorage.getItem("homa_tabs");if(TAB_MODES.some(x=>x.k===m))return m}catch(e){}return"full"}
function applyTabMode(m){document.documentElement.dataset.tabs=m;document.documentElement.classList.remove("tabs-open");try{localStorage.setItem("homa_tabs",m)}catch(e){}}
function TabModeRow(){const[m,setM]=useState(getTabMode);
  return <div className="set-row"><span>Tab bar</span><div className="seg">{TAB_MODES.map(x=><button key={x.k} className={`btn${m===x.k?" is-sel":""}`} onClick={()=>{applyTabMode(x.k);setM(x.k)}}>{x.l}</button>)}</div></div>}
function applyMotion(m){document.documentElement.dataset.motion=m;try{localStorage.setItem("homa_motion",m)}catch(e){}}
// v1.0.7: screen changes go through the browser's View Transitions (like PowerPoint transitions):
// "zoom" = the clicked card grows into the battle (Morph), "back" = fade back to the hub, "push-l/-r" = tabs slide.
// Without the API (or with motion Off) the change is instant; Reduced turns every kind into a short cross-fade.
let _vtBusy=false,_slideT=0;
function withTransition(kind,fn,srcEl){
  const root=document.documentElement;const m=root.dataset.motion||"full";
  // v1.1.4c: a tab changes at once and slides in by CSS. A View Transition took two pictures of the whole screen and let no click through until it was over
  if(kind==="push-l"||kind==="push-r"){clearTimeout(_slideT);if(m!=="off"){root.dataset.slide=kind;_slideT=setTimeout(()=>delete root.dataset.slide,240)}fn();return}
  if(m==="off"||!document.startViewTransition||_vtBusy){fn();return}
  root.dataset.vt=m==="reduced"?"fade":kind;
  if(srcEl&&kind==="zoom"&&m!=="reduced")srcEl.style.viewTransitionName="vt-mode";
  _vtBusy=true;
  let t;try{t=document.startViewTransition(()=>{ReactDOM.flushSync(fn)})}catch(e){_vtBusy=false;delete root.dataset.vt;fn();return}
  const done=()=>{_vtBusy=false;delete root.dataset.vt;if(srcEl)srcEl.style.viewTransitionName=""};
  t.finished.then(done,done);
}
// v1.0.4: Settings and Menu merged into one small icon (top right)
// v1.0.8: opens as a dialog in the middle of the screen, like Change Logs
// v1.1.1: volume typed as a number, 0–100; anything else is pulled back into range when the field is left
function VolNum({v,label,onSet}){const[d,setD]=useState(String(v));const focused=useRef(false);
  useEffect(()=>{if(!focused.current)setD(String(v))},[v]);
  const commit=raw=>{const n=Math.round(+raw);if(raw===""||!isFinite(n))return false;onSet(Math.max(0,Math.min(100,n)));return true};
  return <span className="vol-num"><input type="number" inputMode="numeric" min="0" max="100" step="1" value={d} aria-label={label}
    onFocus={()=>{focused.current=true}} onChange={e=>{const t=e.target.value.replace(/[^0-9]/g,"").slice(0,3);setD(t);if(t!==""&&+t<=100)commit(t)}}
    onBlur={()=>{focused.current=false;if(!commit(d))setD(String(v));else setD(String(Math.max(0,Math.min(100,Math.round(+d)))))}}
    onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}}/><span aria-hidden="true">%</span></span>}
// v1.1.7c: light and dark, one switch
function DaySwitch({theme,setTheme}){const dark=theme==="kim-da";
  return <button type="button" className={`day-sw${dark?" on":""}`} role="switch" aria-checked={dark} aria-label="Dark" onClick={()=>setTheme(dark?"giay-do":"kim-da")}>
    <span className="ds-l">Light</span><span className="ds-t" aria-hidden="true"><i><svg viewBox="0 0 24 24">{dark?<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>:<g><circle cx="12" cy="12" r="4.600"/><path className="ray" d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/></g>}</svg></i></span><span className="ds-r">Dark</span></button>}
// v1.1.7c: the songs lie on a record. Turned past SD_TURN degrees, either way, it plays the next one; a tap, Enter and the arrow keys do the same.
// The rim fills while it is being turned. It goes round slowly by itself, unless animations are reduced.
const SD_TURN=75,SD_HOLES=[[55.5,[0,14,40,62,75,118,150,171,205,232,260,300,331]],[45.5,[8,50,88,109,160,190,221,246,284,322]],[35.5,[30,95,140,215,275,345]]];
function SongDisc({song,onSong}){const el=useRef(),face=useRef(),rim=useRef(),st=useRef({a:0,d:0,k:0,h:null}).current,now=useRef();
  const at=Math.max(0,SONGS.findIndex(x=>x.k===song));now.current=by=>{SFX.ui("toggle");onSong(SONGS[(at+by+SONGS.length)%SONGS.length].k)};
  const next=by=>now.current(by),tap=by=>{st.k+=140*by;next(by)};
  useEffect(()=>{let id=0,t0=0;const draw=t=>{const s=Math.min(.05,(t-t0)/1000);t0=t;const full=(document.documentElement.dataset.motion||"full")==="full";
      if(!st.h){if(full)st.a+=30*s;st.d*=Math.exp(-s*9);const q=full?st.k*(1-Math.exp(-s*7)):st.k;st.a+=q;st.k-=q}
      face.current.setAttribute("transform",`rotate(${(st.a%360).toFixed(2)} 70 70)`);const l=Math.min(360,Math.abs(st.d)/SD_TURN*360),r=rim.current;
      r.style.opacity=l<2?0:1;r.setAttribute("stroke-dasharray",`${l.toFixed(1)} 360`);r.setAttribute("transform",st.d<0?"rotate(-90 70 70) translate(0 140) scale(1 -1)":"rotate(-90 70 70)");id=requestAnimationFrame(draw)};
    id=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(id);SFX.tryMenu(false)}},[]);
  const dir=e=>{const r=el.current.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI};
  const down=e=>{if(e.button||st.h)return;try{el.current.setPointerCapture(e.pointerId)}catch(x){}st.h={id:e.pointerId,a:dir(e),x:e.clientX,y:e.clientY,on:false};st.d=0};
  const move=e=>{const h=st.h;if(!h||h.id!==e.pointerId)return;if(!h.on&&Math.hypot(e.clientX-h.x,e.clientY-h.y)<6)return;h.on=true;const a=dir(e),d=((a-h.a+540)%360)-180;h.a=a;st.a+=d;st.d+=d;if(Math.abs(st.d)>=SD_TURN){const by=Math.sign(st.d);st.d=0;next(by)}};
  const up=e=>{const h=st.h;if(!h||h.id!==e.pointerId)return;st.h=null;if(!h.on&&e.type==="pointerup")tap(1)};
  const key=e=>{const by={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1,Enter:1," ":1}[e.key];if(!by)return;e.preventDefault();e.stopPropagation();tap(by)};
  return <button type="button" ref={el} className="song-disc" aria-label="Turn the record to change the song" title="Turn the record to change the song" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
    <svg viewBox="0 0 140 140" aria-hidden="true"><circle className="sd-e" cx="70" cy="70" r="67"/><circle className="sd-r" ref={rim} cx="70" cy="70" r="67" pathLength="360"/><circle className="sd-b" cx="70" cy="70" r="62"/>
      <g ref={face}>{[58,53,48,43,38,33].map(r=><circle key={r} className="sd-g" cx="70" cy="70" r={r}/>)}{SD_HOLES.map(([r,l])=>l.map(a=><rect key={r+"_"+a} className="sd-h" x="68.400" y={70-r-2.6} width="3.200" height="5.200" rx="1.500" transform={`rotate(${a} 70 70)`}/>))}</g>
      <path className="sd-s" d="M70 70L42 14.500A62 62 0 0 1 98 14.500ZM70 70L98 125.500A62 62 0 0 1 42 125.500Z"/><circle className="sd-m" cx="70" cy="70" r="27"/>
      <g className={`sd-i${at===0?" on":""}`}><path d="M52 66l9-13 6 8 8-12 13 17" strokeWidth="2.600"/><path d="M60 90c2-6 17-5 16-10s-12-3-10-9" strokeWidth="4"/></g>
      <g className={`sd-i${at===1?" on":""}`}><path d="M63.500 53.500a18 18 0 0 0-8 29.500M76.500 53.500a18 18 0 0 1 8 29.500M62 87a18 18 0 0 0 16 0" strokeWidth="5"/><path className="sd-c" d="M70 59c4 6 4 16 0 23-4-7-4-17 0-23z"/></g></svg></button>}
function SettingsMenu({onData,onFeedback,lang,setLang,aud,setAud,theme,setTheme,motion,setMotion,lootPop,setLootPop,onReturnMenu,onChangelog,onCredits,onClose,logNew,onNewChar,onDelChar,onCode}){
  // v1.1.6b: two columns, so that nothing scrolls on a phone; version and copyright stand at the foot
  const seg=(L,v,set,raw)=><div className="seg" {...(raw?{"data-notr":true}:{})}>{L.map(x=><button key={x.k} className={`btn${v===x.k?" is-sel":""}`} onClick={()=>set(x.k)}>{x.l}</button>)}</div>;
  return <Win title="Settings" size="l" cls="set-modal" onClose={onClose} note={<span className="c-2" data-notr>v1.1.7c · © 2026 Đỗ Thiên Ân</span>} foot={onReturnMenu?<button className="btn set-home" onClick={()=>{onClose();onReturnMenu()}}>Main menu</button>:null}>
    <div className="set-2"><div>
    <div className="set-row"><span>Language</span>
      {/* v1.0.6: each language is named in itself and never translated */}
      <div className="seg" data-notr>{[["en","English"],["vi","Tiếng Việt"]].map(([k,l])=><button key={k} lang={k} className={`btn${lang===k?" is-sel":""}`} onClick={()=>setLang(k)}>{l}</button>)}</div></div>
    {setTheme&&<div className="set-row"><span>Brightness</span><DaySwitch theme={theme} setTheme={setTheme}/></div>}
    {setMotion&&<div className="set-row"><span>Animations</span>{seg(MOTIONS,motion,setMotion)}</div>}
    <TabModeRow/>
    {setLootPop&&<div className="set-row"><span>Loot window</span>{seg(LOOT_POPS,lootPop,setLootPop)}</div>}
    {(onNewChar||onDelChar)&&<div className="set-row set-danger"><span>Character</span><div className="row gap-2">
      {onNewChar&&<button className="btn btn--danger" onClick={()=>{onClose();onNewChar()}}>New…</button>}
      {onDelChar&&<button className="btn btn--danger" onClick={()=>{onClose();onDelChar()}}>Delete…</button>}</div></div>}
    </div><div>
    {/* v1.1.0: sound — one switch and a volume for each layer */}
    <div className="set-row"><span>Sound</span>{aud.on&&<b className="set-song" aria-live="polite">{(SONGS.find(x=>x.k===aud.song)||SONGS[0]).n}</b>}
      <button className={`btn${aud.on?" is-sel":""}`} aria-pressed={aud.on} onClick={()=>setAud({on:!aud.on})}>{aud.on?"On":"Off"}</button></div>
    {aud.on&&<div className="set-snd"><SongDisc song={aud.song} onSong={k=>{SFX.tryMenu(true);setAud({song:k})}}/><div className="set-vols">{[["music","Music"],["sfx","Battle"],["ui","Interface"]].map(([k,l])=><label key={k} className="set-vol">
      <span>{l}</span><input type="range" min="0" max="100" step="1" value={Math.round(aud[k]*100)} onChange={e=>setAud({[k]:+e.target.value/100})} aria-label={`${l} volume`}/>
      <VolNum v={Math.round(aud[k]*100)} label={`${l} volume`} onSet={n=>setAud({[k]:n/100})}/></label>)}</div></div>}
    <div className={`set-links${onCode?" set-3":""}`}><button className="btn has-dot" onClick={()=>{onClose();onChangelog()}}>What's new{logNew&&<span className="dot-new" aria-label="New"/>}</button>
      <button className="btn" onClick={()=>{onClose();onCredits&&onCredits()}}>Credits</button>
      {TEL.ready()&&<button className="btn" data-act="data" onClick={()=>{onClose();onData()}}>Your data</button>}
      {TEL.ready()&&<button className="btn" data-act="feedback" onClick={()=>{onClose();onFeedback()}}>Feedback</button>}
      {/* v1.1.6h: the recovery code is the one way to another device; save files are gone */}
      {onCode&&<button className="btn" data-act="code" onClick={()=>{onClose();onCode()}}>Recovery code</button>}</div>
    </div></div></Win>;
}
// v1.0.8: Credits as a dialog built like Change Logs (folding sections)
function CreditsModal({onClose}){
  // v1.1.3: the whole game is the author's; work by others is listed under it and keeps its own licence
  const secs=[{k:"copy",t:"Copyright",sub:"© 2026 Đỗ Thiên Ân · All rights reserved"},{k:"icons",t:"Icons",sub:"game-icons.net · CC BY 3.0"},...ICON_CREDITS.map(c=>({k:"a-"+c.a,t:c.a,sub:`${c.n} icons`,a:c})),
    {k:"music",t:"Music",sub:"Path of Heroes · FluidR3 CC BY 3.0, MIT"},{k:"sfx",t:"Sound effects",sub:"Kenney · CC0 + Path of Heroes"},
    {k:"fonts",t:"Fonts",sub:"SIL Open Font License 1.1"},{k:"code",t:"Libraries",sub:"React · MIT"}];
  const[open,setOpen]=useState(()=>new Set(["copy"]));
  const tog=v=>setOpen(o=>{const n=new Set(o);n.has(v)?n.delete(v):n.add(v);return n});
  const body=x=>x.k==="copy"?<div className="mt-2 fs-sm cr-own">
      <div className="mb-1"><b data-notr>Path of Heroes · Con đường Anh Hùng</b> <span data-notr>© 2026 Đỗ Thiên Ân.</span></div>
      <div className="mb-1">The code, pictures, music, texts and design of this game belong to its author. You are free to play it. Copying, changing, publishing or selling it, or any part of it, needs the author's written permission.</div>
      <div>The icons, sounds, fonts and libraries listed below belong to their authors, under the licences shown.</div></div>
    :x.k==="icons"?<div className="mt-2 fs-sm"><span>Icons:</span> <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a> — CC BY 3.0 (<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">license</a>). <span>Recoloured and packed into a font.</span></div>
    :x.a?<div className="mt-2 fs-sm c-2" data-notr>{x.a.icons.join(", ")}</div>
    :x.k==="music"?<div className="mt-2 fs-sm"><div className="mb-1">The theme “Đường Anh Hùng” was written for Path of Heroes and is played live by the game. Đàn tranh, đàn bầu and the cồng are synthesised.</div>
        <div><span>Single notes for sáo trúc, t'rưng, trống cơm, trống đại and mõ:</span> <span data-notr>FluidR3_GM by Frank Wen, via</span> <a href="https://github.com/gleitz/midi-js-soundfonts" target="_blank" rel="noopener">midi-js-soundfonts</a> — <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>. <span>Trimmed, softened and converted to MP3.</span></div><div className="mt-1"><span>“Before the Shackle Closes” was written for Path of Heroes. Its hammer, steam, đàn tranh and đàn bầu are synthesised; the orchestra is</span> <span data-notr>FluidR3_GM by Frank Wen — MIT.</span></div></div>
    :x.k==="sfx"?<div className="mt-2 fs-sm"><span>Interface Sounds, UI Audio, RPG Audio and Impact Sounds by</span> <a href="https://kenney.nl" target="_blank" rel="noopener">Kenney</a> — CC0. <span>The element layer of each martial school's skill sounds was made for Path of Heroes.</span></div>
    :x.k==="fonts"?<div className="mt-2 fs-sm">Noto Serif, Noto Sans — SIL Open Font License 1.1.</div>
    :<div className="mt-2 fs-sm"><a href="https://react.dev" target="_blank" rel="noopener">React</a> 18 — MIT, © Meta Platforms, Inc.</div>;
  return(<Win title="Credits" size="l" cls="log-m" onClose={onClose}>
    {secs.map(x=><div className="inset cl-ver" key={x.k}>
      <button className={`sect-h cl-h${open.has(x.k)?" open":""}`} onClick={()=>tog(x.k)} aria-expanded={open.has(x.k)}>
        <span><span className="sect-n" data-notr={x.a?"":undefined}>{x.t}</span> <span className="sect-s">{x.sub}</span></span><span className="chev"/></button>
      {open.has(x.k)&&body(x)}</div>)}</Win>)}



