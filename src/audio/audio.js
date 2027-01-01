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
    state:()=>({piece:want,playing:cur?cur.piece:null,running,at:cur?(cur.from+Math.max(0,ctx.currentTime-cur.t0))%SECS[cur.piece]:pos[want]||0})};
})();
const SFX_FILES={hit:4,kill:1,death:1,boss:1,wave:1,stage:1,loot:1,rare:1,level:1,equip:1,fuse:1,book:1,save:1,shield:1,"art/hurt":3,"art/crit":1,"art/rage":1,
  ui_click:1,ui_open:1,ui_close:1,ui_tab:1,ui_toggle:1,ui_error:1,ui_confirm:1};
// v1.1.7f: every one of the 36 skills has a sound of its own (assets/audio/sfx/art/<id>.mp3, tools/sfx_skills.py), named like its painting. A fused skill sounds like the skill it is
// built on, just as it looks. The blow falls SFX_BLOW seconds into the file; the painting is at its strongest at that same moment, so the file starts a little further in when the pace is 2×.
const SFX_BLOW=k=>k.endsWith("3")?.15:.1;
const SFX=(()=>{
  let prefs=getAudioPrefs(),ctx=null,master,gMusic,gSfx,gUi,unlocked=false;
  const bufs={},loading={};let duck=1,lastUi=0,cur=null,voice=null,seen={fast:false,slow:true,clone:false};
  const base=()=>{try{return new URL("assets/audio/",document.baseURI).href}catch(e){return"assets/audio/"}};
  const setG=(g,v)=>{if(g&&ctx)g.gain.setTargetAtTime(v,ctx.currentTime,0.05)};
  const apply=()=>{if(!ctx)return;setG(master,prefs.on?1:0);setG(gMusic,prefs.music*duck*0.45);setG(gSfx,prefs.sfx);setG(gUi,prefs.ui)};
  const init=()=>{if(ctx||!prefs.on)return!!ctx;try{ctx=new(window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.connect(ctx.destination);
    gMusic=ctx.createGain();gSfx=ctx.createGain();gUi=ctx.createGain();gMusic.connect(master);
    const soft=ctx.createDynamicsCompressor();soft.threshold.value=-15;soft.ratio.value=5;soft.attack.value=.004;soft.release.value=.14;gSfx.connect(soft);soft.connect(master);   // several blows at once never add up to a bang
    const uiTone=ctx.createBiquadFilter();uiTone.type="lowpass";uiTone.frequency.value=3200;gUi.connect(uiTone);uiTone.connect(master);apply()}catch(e){ctx=null}return!!ctx};   // v1.1.0d: interface sounds pass a 3.2 kHz low-pass, so they never glare in headphones
  // v1.1.7j: how loud the loudest 50 ms of a skill are, and its first moments turned round: the layer of a second art is set by the first, the swell before a third skill is the second
  const weigh=d=>{const x=d.getChannelData(0),n=Math.floor(d.sampleRate*.05),a=Math.floor(d.sampleRate*(d.t0+.05)),w=Math.floor(d.sampleRate*.34);let m=0;for(let i=0;i+n<x.length;i+=n>>1){let s=0;for(let j=0;j<n;j+=2)s+=x[i+j]**2;m=Math.max(m,s)}d.loud=Math.sqrt(m/n*2);
    if(x.length>=a+w){d.back=ctx.createBuffer(1,w,d.sampleRate);const y=d.back.getChannelData(0);for(let j=0;j<w;j++)y[j]=x[a+w-1-j]}};
  const load=name=>{if(bufs[name]||loading[name]||!ctx)return;loading[name]=1;
    fetch(base()+"sfx/"+name+".mp3").then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>ctx.decodeAudioData(b)).then(d=>{const x=d.getChannelData(0);let i=0;while(i<x.length&&Math.abs(x[i])<2e-4)i++;d.t0=i<x.length?i/d.sampleRate:0;if(/^art\/[a-z]+[1-3]$/.test(name))weigh(d);bufs[name]=d}).catch(()=>{}).finally(()=>{loading[name]=0})};
  const preload=()=>Object.entries(SFX_FILES).forEach(([k,n])=>{for(let i=0;i<n;i++)load(n>1?k+i:k)});
  // wait: seconds until it starts · from: seconds into the file · len: seconds after which it fades. Some browsers leave the silence an MP3 begins with in place: t0 skips it
  const play=(name,gain,bus,rate,{wait=0,from=0,len=0}={})=>{const b=bufs[name];if(!b){load(name);return null}
    try{const src=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime+wait;src.buffer=b;src.playbackRate.value=rate||1;g.gain.setValueAtTime(gain==null?1:gain,t);src.connect(g);g.connect(bus);
      if(from>.01){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain==null?1:gain,t+.006)}if(len)g.gain.setTargetAtTime(0,t+len,.05);
      src.onended=()=>{src.disconnect();g.disconnect()};src.start(t,(b.t0||0)+from);return{g,src}}catch(e){return null}};
  const ready=()=>prefs.on&&unlocked&&init();
  const fire=(k,ui,wait)=>{if(!ready())return;const n=SFX_FILES[k];if(!n)return;const name=n>1?k+Math.floor(Math.random()*n):k;
    play(name,1,ui?gUi:gSfx,ui?1:0.96+Math.random()*0.08,{wait:wait||0})};
  // skills. use() comes first and names the skill; skill(), hit() and crit() follow in the same breath and say how it went
  const picOf=k=>k==="ps3"&&!seen.clone?"ps0":k,file=k=>"art/"+k;                                       // without a shadow the third skill of the Phantom calls one
  const now=()=>performance.now(),fresh=()=>cur&&now()-cur.t<250?cur:null;                               // the skill this moment belongs to
  const blowIn=k=>PX_PACE[seen.fast?"fast":seen.slow?"hand":"auto"][/3$|^ps0/.test(k)?3:1][0]/1000;       // when its picture lands (px-field.jsx)
  const cast=(k,gain,wait)=>{const from=Math.max(0,SFX_BLOW(k)-blowIn(k)),v=play(file(k),gain,gSfx,.985+Math.random()*.03,{wait:Math.max(0,blowIn(k)-SFX_BLOW(k))+(wait||0),from,len:seen.fast?k.endsWith("3")?.5:.34:0});return v};
  // v1.1.7j: a fused skill is its main art's sound with a short, darker touch of the second art right after the blow, from that art's first skill: no file of its own. Fused with itself it
  // echoes twice. Before a third skill the touch swells up, played backwards, unless the pace is 2×. All of it keeps below the skill itself, so nothing gets louder
  const layer=(b,t,from,len,gain,low)=>{const s=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=low;s.buffer=b;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.006);g.gain.setValueAtTime(gain,t+len*.45);g.gain.linearRampToValueAtTime(0,t+len);
    s.connect(g);g.connect(f);f.connect(gSfx);s.onended=()=>{s.disconnect();g.disconnect();f.disconnect()};s.start(t,from);s.stop(t+len+.02)};
  const touch=(k,sub,gain,wait)=>{if(!sub)return;const M=bufs[file(k)],b=bufs[file(sub.pic[0])];if(!M||!b){if(!b)load(file(sub.pic[0]));return}if(!M.loud||!b.loud)return;
    try{const hit=ctx.currentTime+(wait||0)+blowIn(k),three=k.endsWith("3"),db=x=>Math.min(4,M.loud/b.loud)*gain*10**(x/20),from=(b.t0||0)+.06;
      if(sub.self){layer(b,hit+.13,from,.3,db(-9),2000);if(!seen.fast)layer(b,hit+.26,from,.3,db(-14),1400)}else layer(b,hit+.07,from,seen.fast?.22:.34,db(three?-6:-7),2400);
      const d=Math.min(.34,blowIn(k));if(three&&b.back&&d>=.14)layer(b.back,hit-d,.34-d,d,db(-13),1600)}catch(e){}};
  const speak=crit=>{const c=cur;if(!c||!c.k)return false;if(c.said){if(crit)play("art/crit",.8,gSfx,1,{wait:blowIn(c.k)});return true}c.said=true;
    if(voice)try{voice.g.gain.cancelScheduledValues(ctx.currentTime);voice.g.gain.setTargetAtTime(0,ctx.currentTime,.045)}catch(e){}   // the skill before this one makes room
    voice=cast(c.k,1);touch(c.k,c.sub,1);if(crit)play("art/crit",.8,gSfx,1,{wait:blowIn(c.k)});return true};
  // in a duel the engine plays the turn of the other hero in the same step and names its skills too; those are heard through rival(), when its picture comes
  let step=false,other=false;const has=(l,m)=>!!l?.some(x=>x?.id===m?.id);
  const use=move=>{other=step||has(seen.foe,move)&&(!has(seen.mine,move)||seen.foe.includes(move));if(!step){step=true;Promise.resolve().then(()=>{step=false;other=false})}if(other)return;
    const k=typeof skillPic!=="undefined"?skillPic(move):null;cur={k:k&&picOf(k),t:now(),said:false,sub:k?skillSub(move):null}};
  const skill=()=>{if(!other&&ready()&&!speak(false))fire("hit")};
  const answer=()=>{const c=fresh();return c&&c.k?fxLate(/3$|^ps0/.test(c.k)?2:1,seen.fast,seen.slow)/1000:0};   // an enemy strikes back when the skill has burned out, as on the field
  // music: one theme played live (see MUS); it only runs while sound and music are on
  // what plays is the song the player chose, whatever is on the screen
  const sync=()=>{if(!ctx)return;MUS.set(songPiece(prefs.song));if(prefs.on&&prefs.music>0&&unlocked)MUS.start(ctx,gMusic,base());else MUS.stop()};
  // browsers allow sound only after a tap or key press. Safari may refuse ("Failed to start the audio device"): the next tap asks again
  const wake=()=>{try{const p=ctx&&ctx.resume&&ctx.resume();p&&p.catch&&p.catch(()=>{})}catch(e){}};
  const unlock=()=>{if(unlocked){if(prefs.on&&ctx&&ctx.state!=="running"&&!document.hidden)wake();return}unlocked=true;if(!prefs.on)return;init();wake();preload();sync()};
  if(typeof window!=="undefined"){["pointerdown","keydown"].forEach(ev=>window.addEventListener(ev,unlock,{once:false,passive:true,capture:true}));
    document.addEventListener("visibilitychange",()=>{if(!ctx)return;if(document.hidden)ctx.suspend&&ctx.suspend();else if(prefs.on)wake()})}
  const setPrefs=p=>{const wasOn=prefs.on;prefs={...prefs,...p};try{localStorage.setItem("homa_audio",JSON.stringify(prefs))}catch(e){}
    if(prefs.on&&!wasOn&&unlocked){init();wake();preload()}
    apply();sync()};
  return{
    use,skill,hit:skill,crit:()=>{if(!other&&ready()&&!speak(true)){fire("hit");fire("art/crit")}},
    prepare:martial=>{if(!ready()||!martial)return;(martial.moves||[]).forEach(m=>{const k=skillPic(m);const b=k&&skillSub(m);if(b)load(file(b.pic[0]));if(k){load(file(k));if(k==="ps3")load(file("ps0"))}})},
    see:run=>{seen={fast:run?.autoSpeed===2,slow:run?.autoSpeed!==2&&!run?.autoMode,clone:(run?.clone?.hp||0)>0,mine:run?.martial?.moves,foe:run?.ghost?.martial?.moves}},                 // the pace and the shadow, as they were before the next skill
    rival:(k,sub)=>{if(ready()&&k){cast(k,.8,answer());touch(k,sub,.8,answer())}},                                                                                // the other hero in a duel strikes with its own art
    show:m=>{if(!ready())return;const k=skillPic(m),b=skillSub(m),was=seen;if(!k)return;seen={...seen,fast:false,slow:true};if(voice)try{voice.g.gain.setTargetAtTime(0,ctx.currentTime,.045)}catch(e){}voice=cast(k,.9);touch(k,b,.9);seen=was},   // a skill tried out on the Fusion page
    hurt:()=>fire("art/hurt",false,(PXS.hurtIn||120)/1000),shield:()=>fire("shield"),
    kill:()=>{const c=fresh();fire("kill",false,c&&c.k?blowIn(c.k)+.06:0)},
    die:()=>fire("death"),levelUp:()=>fire("level"),loot:()=>fire("loot"),rare:()=>fire("rare"),boss:()=>fire("boss"),
    wave:()=>{const c=fresh();fire("wave",false,c&&c.k?seen.fast?.25:.5:0)},stage:()=>{const c=fresh();fire("stage",false,c&&c.k?seen.fast?.25:.5:0)},
    equip:()=>fire("equip"),fuse:()=>fire("fuse"),save:()=>fire("save"),enrage:()=>fire("art/rage",false,answer()),book:()=>fire("book"),
    ui:k=>{const n=performance.now();if(n-lastUi<70)return;lastUi=n;fire("ui_"+k,true)},   // v1.1.0d: one sound per click, no stacking
    duck:v=>{duck=v;apply()},
    prefs:()=>({...prefs}),setPrefs,
    setSfxMuted:m=>setPrefs({on:!m}),isSfxMuted:()=>!prefs.on,
  };
})();
setEngineSfx((n,a)=>{if(SFX[n])SFX[n](a)});
