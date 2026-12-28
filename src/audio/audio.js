// v1.1.0 — SOUND: music, battle and interface effects, one volume per layer.
// Files live in assets/audio (sfx/ effects, music/ the songs) and load only once sound is on and the player has touched the page.
const AUDIO_DEF={on:true,music:0.5,sfx:0.7,ui:0.5,song:"road"};
// v1.1.7c: two songs, chosen on the record in Settings. The chosen one plays through the whole game: menus, battles and Hunts alike, without starting over
const SONGS=[{k:"road",n:"Đường Anh Hùng",piece:"menu"},{k:"gong",n:"Before the Shackle Closes",piece:"gong"}];
const songPiece=k=>(SONGS.find(x=>x.k===k)||SONGS[0]).piece;
function getAudioPrefs(){try{const v=JSON.parse(localStorage.getItem("homa_audio")||"null");if(v&&typeof v==="object")return{...AUDIO_DEF,...v}}catch(e){}return{...AUDIO_DEF}}
// v1.1.0d — MUSIC: the theme "Đường Anh Hùng" on Vietnamese instruments (đàn tranh, đàn bầu, sáo trúc, t'rưng, trống, mõ, cồng).
// v1.1.6h: the pieces are rendered beforehand (tools/music/player.js → tools/music_render.py) and played as one looping sound. Until then hundreds of notes a minute were made while
// the game ran. Each file holds its piece once around and a little more, so the loop has no seam wherever the decoder begins. The music has nothing above 4 kHz: it is
// kept at 12,000 values a second, a quarter of the memory
// v1.1.7c: never two songs at once. The one that plays is silenced the moment another is chosen, also when that one is still on its way; the new one begins once the
// choice has rested for a moment. A song that comes back goes on from where it was. Quick turns of the record used to leave up to four sounds over each other.
const MUS=(()=>{
  const SECS={menu:120,gong:161.5},RATE=12000,FADE=.12,REST=260,AGAIN=[2000,6000,15000,60000];
  let ctx=null,out=null,base="",want="menu",cur=null,running=false,timer=0,turn=0,fails=0;const bufs={},pos={};   // cur: {piece, src, g, t0, from}
  const load=k=>bufs[k]||(bufs[k]=fetch(base+"music/"+k+".mp3").then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>{const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    return new Promise((ok,no)=>{const p=new O(2,1,RATE).decodeAudioData(b,ok,no);if(p&&p.catch)p.catch(no)})}).catch(()=>{delete bufs[k];return null}));
  const end=()=>{const c=cur;if(!c)return;cur=null;const t=ctx.currentTime;pos[c.piece]=(c.from+Math.max(0,t-c.t0))%SECS[c.piece];
    const off=()=>{try{c.src.disconnect();c.g.disconnect()}catch(e){}};c.src.onended=off;if(ctx.state!=="running"){try{c.src.stop()}catch(e){}off();return}   // a paused browser would keep the fade for later
    try{c.g.gain.cancelScheduledValues(t);c.g.gain.setTargetAtTime(0,t,FADE/3);c.src.stop(t+FADE)}catch(e){off()}};
  const later=ms=>{clearTimeout(timer);const n=++turn;timer=setTimeout(()=>go(n),ms)};
  const go=async n=>{const k=want,b=await load(k);if(n!==turn||!running||k!==want||cur)return;
    if(!b){later(AGAIN[Math.min(fails++,AGAIN.length-1)]);return}fails=0;
    const src=ctx.createBufferSource(),g=ctx.createGain(),t0=ctx.currentTime+.05,from=pos[k]||0;src.buffer=b;src.loop=true;src.loopStart=.1;src.loopEnd=.1+SECS[k];
    g.gain.setValueAtTime(0,t0);g.gain.setTargetAtTime(1,t0,.4);src.connect(g);g.connect(out);src.start(t0,.1+from);cur={piece:k,src,g,t0,from}};
  return{
    start(c,dest,b){base=b||base;if(!ctx){ctx=c;out=ctx.createBiquadFilter();out.type="lowpass";out.frequency.value=4200;out.Q.value=.5;out.connect(dest)}if(running)return;running=true;fails=0;later(0)},
    stop(){if(!running)return;running=false;turn++;clearTimeout(timer);end()},
    // the piece of the chosen song; the same one again changes nothing
    set(piece){const k=SECS[piece]?piece:"menu";if(k===want)return;want=k;fails=0;if(running){end();later(REST)}},
    cue(){},   // v1.1.1: kept so older calls stay harmless; the music does not answer fight events
    state:()=>({piece:want,playing:cur?cur.piece:null,running,at:cur?(cur.from+Math.max(0,ctx.currentTime-cur.t0))%SECS[cur.piece]:pos[want]||0})};
})();
const SFX_FILES={hit:4,skill:3,crit:4,hurt:4,shield:1,kill:1,death:1,boss:1,enrage:1,wave:1,stage:1,loot:1,rare:1,level:1,equip:1,fuse:1,book:1,save:1,
  ui_click:1,ui_open:1,ui_close:1,ui_tab:1,ui_toggle:1,ui_error:1,ui_confirm:1};
// v1.1.0c: every T1 school has its own blow ("body", from Kenney impacts) and its own element ("accent", synthesised).
// A T2 skill plays the body of its first parent school and the accent of the second.
const SCHOOL_SFX=["thunder","flame","void","iron","heaven","poison","mountain","star"];
const SFX_KIT_PARTS=["b0","b1","ba","x","xa","c"];
const SFX=(()=>{
  let prefs=getAudioPrefs(),ctx=null,master,gMusic,gSfx,gUi,unlocked=false;
  const bufs={},loading={};let duck=1,kit=null,lastUi=0;const kitCache={};
  const base=()=>{try{return new URL("assets/audio/",document.baseURI).href}catch(e){return"assets/audio/"}};
  const setG=(g,v)=>{if(g&&ctx)g.gain.setTargetAtTime(v,ctx.currentTime,0.05)};
  const apply=()=>{if(!ctx)return;setG(master,prefs.on?1:0);setG(gMusic,prefs.music*duck*0.45);setG(gSfx,prefs.sfx);setG(gUi,prefs.ui)};
  const init=()=>{if(ctx||!prefs.on)return!!ctx;try{ctx=new(window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.connect(ctx.destination);
    gMusic=ctx.createGain();gSfx=ctx.createGain();gUi=ctx.createGain();[gMusic,gSfx].forEach(g=>g.connect(master));
    const uiTone=ctx.createBiquadFilter();uiTone.type="lowpass";uiTone.frequency.value=3200;gUi.connect(uiTone);uiTone.connect(master);apply()}catch(e){ctx=null}return!!ctx};   // v1.1.0d: interface sounds pass a 3.2 kHz low-pass, so they never glare in headphones
  const load=name=>{if(bufs[name]||loading[name]||!ctx)return;loading[name]=1;
    fetch(base()+"sfx/"+name+".mp3").then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>ctx.decodeAudioData(b)).then(d=>{bufs[name]=d}).catch(()=>{}).finally(()=>{loading[name]=0})};
  const preload=()=>Object.entries(SFX_FILES).forEach(([k,n])=>{for(let i=0;i<n;i++)load(n>1?k+i:k)});
  const play=(name,gain,bus,rate)=>{const b=bufs[name];if(!b){load(name);return false}
    try{const src=ctx.createBufferSource();src.buffer=b;src.playbackRate.value=rate||1;let n=src;
      if(gain!=null&&gain!==1){const g=ctx.createGain();g.gain.value=gain;src.connect(g);n=g}n.connect(bus);src.start();return true}catch(e){return false}};
  const ready=()=>prefs.on&&unlocked&&init();
  const fire=(k,ui)=>{if(!ready())return;const n=SFX_FILES[k];if(!n)return;const name=n>1?k+Math.floor(Math.random()*n):k;
    play(name,1,ui?gUi:gSfx,ui?1:0.96+Math.random()*0.08)};
  // skill sounds by school
  const kitOf=move=>{if(!move||!move.id)return null;if(kitCache[move.id]!==undefined)return kitCache[move.id];let k=null;
    const S=typeof MARTIAL_SCHOOLS!=="undefined"?MARTIAL_SCHOOLS:[];
    if(move.parentA&&move.parentB){const a=S[move.parentA.school]?.id,b=S[move.parentB.school]?.id;if(SCHOOL_SFX.includes(a))k={a,b:SCHOOL_SFX.includes(b)?b:a}}
    else{const sc=S.find(x=>(x.moves||[]).some(m=>m.id===move.id));if(sc&&SCHOOL_SFX.includes(sc.id))k={a:sc.id,b:sc.id}}
    return kitCache[move.id]=k};
  const prepKit=k=>{if(!k||!ctx)return;[k.a,k.b].forEach(s=>SFX_KIT_PARTS.forEach(p=>load("school/"+s+"_"+p)))};
  const use=move=>{const k=kitOf(move);if(!k){kit=null;return}const t=move.type||"";
    kit={...k,aoe:!!move.aoe||/aoe/.test(t),dmg:(move.power||0)>0&&!/^buff|^def_shield|^heal|summon/.test(t),hit:false};if(ready())prepKit(kit)};
  const strike=crit=>{const k=kit;if(!k)return false;k.hit=true;const r=0.97+Math.random()*0.06;
    const ok=play("school/"+k.a+"_b"+(Math.random()<0.5?0:1),0.9,gSfx,r);play("school/"+k.b+"_x",0.62,gSfx,crit?1.08:1);
    if(crit&&ok)fire("crit");MUS.cue(crit?"crit":"act");return ok};
  const skill=()=>{if(!ready())return;const k=kit;if(!k){fire("skill");return}
    if(k.aoe&&k.dmg){play("school/"+k.a+"_ba",0.95,gSfx,1);play("school/"+k.b+"_xa",0.7,gSfx,1);k.hit=true;MUS.cue("act");return}
    if(!k.dmg){play("school/"+k.b+"_c",0.75,gSfx,1);MUS.cue("act");return}
    // single-target hit: the hit itself plays the sound; if no hit follows (dodged, special path) play it here
    k.hit=false;setTimeout(()=>{if(kit===k&&!k.hit&&ready())strike(false)},0)};
  // music: one theme played live (see MUS); it only runs while sound and music are on
  // what plays is the song the player chose, whatever is on the screen
  const sync=()=>{if(!ctx)return;MUS.set(songPiece(prefs.song));if(prefs.on&&prefs.music>0&&unlocked)MUS.start(ctx,gMusic,base());else MUS.stop()};
  // browsers allow sound only after a tap or key press
  const unlock=()=>{if(unlocked)return;unlocked=true;if(!prefs.on)return;init();try{ctx.resume()}catch(e){}preload();sync()};
  if(typeof window!=="undefined"){["pointerdown","keydown"].forEach(ev=>window.addEventListener(ev,unlock,{once:false,passive:true,capture:true}));
    document.addEventListener("visibilitychange",()=>{if(!ctx)return;if(document.hidden)ctx.suspend&&ctx.suspend();else if(prefs.on)ctx.resume&&ctx.resume()})}
  const setPrefs=p=>{const wasOn=prefs.on;prefs={...prefs,...p};try{localStorage.setItem("homa_audio",JSON.stringify(prefs))}catch(e){}
    if(prefs.on&&!wasOn&&unlocked){init();try{ctx.resume()}catch(e){}preload()}
    apply();sync()};
  return{
    hit:()=>{if(ready()&&!strike(false)){fire("hit");MUS.cue("act")}},crit:()=>{if(ready()&&!strike(true)){fire("crit");MUS.cue("crit")}},skill,use,
    prepare:martial=>{if(!ready()||!martial)return;(martial.moves||[]).forEach(m=>prepKit(kitOf(m)))},
    hurt:()=>fire("hurt"),shield:()=>fire("shield"),kill:()=>{fire("kill");if(ready())MUS.cue("kill")},
    die:()=>{fire("death");if(ready())MUS.cue("dead")},levelUp:()=>fire("level"),loot:()=>fire("loot"),rare:()=>fire("rare"),boss:()=>{fire("boss");if(ready())MUS.cue("boss")},wave:()=>{fire("wave");if(ready())MUS.cue("wave")},stage:()=>{fire("stage");if(ready())MUS.cue("stage")},
    equip:()=>fire("equip"),fuse:()=>fire("fuse"),save:()=>fire("save"),enrage:()=>fire("enrage"),book:()=>fire("book"),
    ui:k=>{const n=performance.now();if(n-lastUi<70)return;lastUi=n;fire("ui_"+k,true)},   // v1.1.0d: one sound per click, no stacking
    duck:v=>{duck=v;apply()},
    prefs:()=>({...prefs}),setPrefs,
    setSfxMuted:m=>setPrefs({on:!m}),isSfxMuted:()=>!prefs.on,
  };
})();
setEngineSfx((n,a)=>{if(SFX[n])SFX[n](a)});
