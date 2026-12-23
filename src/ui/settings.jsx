// v1.0.3: language picker (first launch) and the Settings view
// v1.0.4: one language at a time — the picker speaks the browser's language and can be flipped before choosing
const LANG_PICK_TXT={en:{t:"Language",d:"Choose a language. You can change it later from the ⚙ icon at the top right.",b:{en:"English",vi:"Tiếng Việt"}},
  vi:{t:"Ngôn ngữ",d:"Chọn ngôn ngữ. Có thể đổi lại ở biểu tượng ⚙ góc trên bên phải.",b:{en:"English",vi:"Tiếng Việt"}}};   // v1.0.6: endonyms
function LangPickModal({onPick}){
  const[ui,setUi]=useState(()=>/^vi/i.test(navigator.language||"")?"vi":"en");
  const tx=LANG_PICK_TXT[ui];
  return <div className="ovl"><div className="fade-in mod mw-420" data-notr>
    <div className="fs-lg c-g mb-2">{tx.t}</div>
    <div className="fs-sm c-1 mb-4">{tx.d}</div>
    <div className="lang-pick jc-c">
      {LANGS.map(x=><button key={x.k} className={`btn${x.k===ui?" btn--primary":""}`} onMouseEnter={()=>setUi(x.k)} onFocus={()=>setUi(x.k)} onClick={()=>onPick(x.k)}>{tx.b[x.k]}</button>)}</div>
  </div></div>;
}

const ICON_CREDITS=[{"a": "Lorc", "n": 111, "icons": ["angel-wings", "ankh", "anvil-impact", "aura", "battered-axe", "big-wave", "black-hole-bolas", "bleeding-heart", "bleeding-wound", "bloody-sword", "body-swapping", "bolt-shield", "book-aura", "boots", "brain", "brain-freeze", "bright-explosion", "broadsword", "bubbling-flask", "burning-embers", "burning-meteor", "chained-heart", "checked-shield", "cloak-dagger", "cracked-shield", "crossed-axes", "crossed-swords", "crystal-cluster", "crystal-growth", "curled-tentacle", "cycle", "dervish-swords", "eagle-emblem", "emerald", "evil-bat", "evil-moon", "fanged-skull", "fire-punch", "fire-silhouette", "fire-tail", "fire-wave", "fist", "fizzing-flask", "frozen-orb", "gem-pendant", "gems", "ghost-ally", "grim-reaper", "ground-sprout", "harpy", "haunting", "hawk-emblem", "hazard-sign", "heart-drop", "hourglass", "imp", "imp-laugh", "implosion", "laurel-crown", "leeching-worm", "lightning-arc", "lightning-branches", "lightning-slashes", "lightning-storm", "linked-rings", "magic-portal", "mailed-fist", "marrow-drain", "meditation", "minotaur", "mirror-mirror", "mountains", "open-book", "padlock", "pill", "pill-drop", "poison-bottle", "potion-ball", "scroll-unfurled", "sea-dragon", "shadow-follower", "shadow-grasp", "shield-reflect", "shouting", "snail", "snake-bite", "snowflake-1", "spark-spirit", "spectre", "spiral-bloom", "split-cross", "sprint", "standing-potion", "star-swirl", "stone-block", "stopwatch", "sword-clash", "syringe", "turtle", "turtle-shell", "two-shadows", "unstable-orb", "vintage-robot", "visored-helm", "volcano", "vortex", "walking-boot", "whirlwind", "wind-slap", "wolf-head", "wyvern"]}, {"a": "Delapouite", "n": 72, "icons": ["ancient-columns", "angry-eyes", "armor-downgrade", "armor-punch", "armor-upgrade", "backward-time", "biceps", "black-knight-helm", "book-cover", "chart", "check-mark", "chest-armor", "cloud-download", "cloud-upload", "detonator", "devil-mask", "dragon-orb", "dragon-shield", "dream-catcher", "eagle-head", "enrage", "evasion", "eye-of-horus", "fairy", "falcon-moon", "falling-rocks", "falling-star", "fast-forward-button", "galaxy", "hamburger-menu", "healing", "health-potion", "heart-armor", "hole", "knocked-out-stars", "magic-potion", "medicine-pills", "night-sleep", "oak-leaf", "padlock-open", "pagoda", "power-ring", "rattlesnake", "rock-golem", "rolling-dices", "running-shoe", "save", "scroll-quill", "secret-book", "shield-impact", "sparkles", "speaker", "speaker-off", "spell-book", "spiked-shield", "split-arrows", "star-medal", "stone-pile", "stone-wall", "sun-priest", "swords-power", "templar-shield", "thor-hammer", "tiger-head", "tortoise", "trash-can", "trophy-cup", "upgrade", "vibrating-shield", "wizard-face", "wooden-crate", "yin-yang"]}, {"a": "badges", "n": 6, "icons": ["anvil", "cog", "crown", "fire", "moon", "shield"]}, {"a": "Sbed", "n": 5, "icons": ["cancel", "death-skull", "poison-cloud", "regeneration", "water-drop"]}, {"a": "Skoll", "n": 5, "icons": ["drop-weapon", "evil-eyes", "raise-skeleton", "rank-1", "rank-2"]}, {"a": "Faithtoken", "n": 2, "icons": ["dragon-head", "ore"]}, {"a": "DarkZaitzev", "n": 2, "icons": ["hooded-assassin", "hooded-figure"]}, {"a": "Felbrigg", "n": 1, "icons": ["dodge"]}, {"a": "Various artists", "n": 1, "icons": ["infinity"]}, {"a": "starseeker", "n": 1, "icons": ["potion-of-madness"]}, {"a": "Caro Asercion", "n": 1, "icons": ["round-potion"]}];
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
  return <div className="set-row"><span>Tab bar</span><div className="seg">{TAB_MODES.map(x=><button key={x.k} className={`btn btn--sm${m===x.k?" is-sel":""}`} onClick={()=>{applyTabMode(x.k);setM(x.k)}}>{x.l}</button>)}</div></div>}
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
function SettingsMenu({onData,onFeedback,lang,setLang,aud,setAud,theme,setTheme,motion,setMotion,lootPop,setLootPop,onReturnMenu,onChangelog,onCredits,onClose,logNew,onNewChar,onDelChar}){
  return <div className="ovl" onClick={onClose}><div className="panel panel--main modal fade-in set-modal mw-480 ta-l" role="dialog" aria-modal="true" aria-label="Settings" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">⚙ Settings</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    <div className="set-row"><span>Language</span>
      {/* v1.0.6: each language is named in itself and never translated */}
      <div className="seg" data-notr>{[["en","English"],["vi","Tiếng Việt"]].map(([k,l])=><button key={k} lang={k} className={`btn${lang===k?" is-sel":""}`} onClick={()=>setLang(k)}>{l}</button>)}</div></div>
    {/* v1.1.0: sound — one switch and a volume for each layer */}
    <div className="set-row"><span>Sound</span>
      <button className={`btn${aud.on?" is-sel":""}`} aria-pressed={aud.on} onClick={()=>setAud({on:!aud.on})}>{aud.on?"🔊 On":"🔇 Off"}</button></div>
    {aud.on&&<div className="set-vols">{[["music","Music"],["sfx","Battle effects"],["ui","Interface"]].map(([k,l])=><label key={k} className="set-vol">
      <span>{l}</span><input type="range" min="0" max="100" step="1" value={Math.round(aud[k]*100)} onChange={e=>setAud({[k]:+e.target.value/100})} aria-label={`${l} volume`}/>
      <VolNum v={Math.round(aud[k]*100)} label={`${l} volume`} onSet={n=>setAud({[k]:n/100})}/></label>)}</div>}
    {setTheme&&<div className="set-row"><span>Colours</span>
      <div className="seg" data-notr>{THEMES.map(t=><button key={t.k} className={`btn${theme===t.k?" is-sel":""}`} onClick={()=>setTheme(t.k)}>{t.l}</button>)}</div></div>}
    {setMotion&&<div className="set-row"><span>Animations</span>
      <div className="seg">{MOTIONS.map(x=><button key={x.k} className={`btn btn--sm${motion===x.k?" is-sel":""}`} onClick={()=>setMotion(x.k)}>{x.l}</button>)}</div></div>}
    <TabModeRow/>
    {setLootPop&&<div className="set-row"><span>Loot window</span>
      <div className="seg">{LOOT_POPS.map(x=><button key={x.k} className={`btn btn--sm${lootPop===x.k?" is-sel":""}`} onClick={()=>setLootPop(x.k)}>{x.l}</button>)}</div></div>}
    <div className="set-row"><span>Version</span><span className="c-2">v1.1.4e</span></div>
    <div className="set-row"><span>Copyright</span><span className="c-2" data-notr>© 2026 Đỗ Thiên Ân</span></div>
    {TEL.ready()&&<div className="set-row"><span>Play data</span><button className="btn" data-act="data" onClick={()=>{onClose();onData()}}>{"Manage…"}</button></div>}
    {TEL.ready()&&<div className="set-row"><span>Feedback</span><button className="btn" data-act="feedback" onClick={()=>{onClose();onFeedback()}}>{"💬 Send feedback"}</button></div>}
    <div className="set-links"><button className="btn has-dot" onClick={()=>{onClose();onChangelog()}}>📋 Change Logs{logNew&&<span className="dot-new" aria-label="New"/>}</button>
      <button className="btn" onClick={()=>{onClose();onCredits&&onCredits()}}>📜 Credits</button></div>
    {/* v1.0.9b: the battle screen shows the same Settings as the main menu, plus a way back to it (not red: nothing is lost) */}
    {onReturnMenu&&<button className="btn set-home" onClick={()=>{onClose();onReturnMenu()}}>☰ Back to the main menu</button>}
    {onNewChar&&<div className="set-danger"><span className="fs-xs c-2">Replaces the character saved in this browser.</span>
      <button className="btn btn--danger" onClick={()=>{onClose();onNewChar()}}>New character…</button></div>}
    {onDelChar&&<div className="set-danger"><span className="fs-xs c-2">Erases this character and takes it off the Hero Board.</span>
      <button className="btn btn--danger" onClick={()=>{onClose();onDelChar()}}>Delete character…</button></div>}
  </div></div>;
}
// v1.0.8: Credits as a dialog built like Change Logs (folding sections)
function CreditsModal({onClose}){
  // v1.1.3: the whole game is the author's; work by others is listed under it and keeps its own licence
  const secs=[{k:"copy",t:"Copyright",sub:"© 2026 Đỗ Thiên Ân · All rights reserved"},{k:"icons",t:"Icons",sub:"game-icons.net · CC BY 3.0"},...ICON_CREDITS.map(c=>({k:"a-"+c.a,t:c.a,sub:`${c.n} icons`,a:c})),
    {k:"music",t:"Music",sub:"Path of Heroes · FluidR3 CC BY 3.0"},{k:"sfx",t:"Sound effects",sub:"Kenney · CC0 + Path of Heroes"},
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
        <div><span>Single notes for sáo trúc, t'rưng, trống cơm, trống đại and mõ:</span> <span data-notr>FluidR3_GM by Frank Wen, via</span> <a href="https://github.com/gleitz/midi-js-soundfonts" target="_blank" rel="noopener">midi-js-soundfonts</a> — <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>. <span>Trimmed, softened and converted to MP3.</span></div></div>
    :x.k==="sfx"?<div className="mt-2 fs-sm"><span>Interface Sounds, UI Audio, RPG Audio and Impact Sounds by</span> <a href="https://kenney.nl" target="_blank" rel="noopener">Kenney</a> — CC0. <span>The element layer of each martial school's skill sounds was made for Path of Heroes.</span></div>
    :x.k==="fonts"?<div className="mt-2 fs-sm">Noto Serif, Noto Sans — SIL Open Font License 1.1.</div>
    :<div className="mt-2 fs-sm"><a href="https://react.dev" target="_blank" rel="noopener">React</a> 18 — MIT, © Meta Platforms, Inc.</div>;
  return(<div className="ovl" onClick={onClose}><div className="panel panel--main modal fade-in mw-720 ta-l" role="dialog" aria-modal="true" aria-label="Credits" onClick={e=>e.stopPropagation()}>
    <div className="modal-h"><span className="modal-t">📜 Credits</span><button onClick={onClose} data-close className="btn btn--icon" aria-label="Close">✕</button></div>
    {secs.map(x=><div className="inset cl-ver" key={x.k}>
      <button className={`sect-h cl-h${open.has(x.k)?" open":""}`} onClick={()=>tog(x.k)} aria-expanded={open.has(x.k)}>
        <span><span className="sect-n" data-notr={x.a?"":undefined}>{x.t}</span> <span className="sect-s">{x.sub}</span></span><span className="chev"/></button>
      {open.has(x.k)&&body(x)}</div>)}
  </div></div>)}



