// v1.1.0 — SOUND: music, battle and interface effects, one volume per layer.
// Files live in assets/audio (sfx/ effects, music/ single instrument notes) and load only once sound is on and the player has touched the page.
const AUDIO_DEF={on:true,music:0.5,sfx:0.7,ui:0.5};
function getAudioPrefs(){try{const v=JSON.parse(localStorage.getItem("homa_audio")||"null");if(v&&typeof v==="object")return{...AUDIO_DEF,...v}}catch(e){}return{...AUDIO_DEF}}
// v1.1.0d — MUSIC: the theme "Đường Anh Hùng", played live on Vietnamese instruments.
//   đàn tranh — plucked string model with the Vietnamese ornaments: luyến (slide in), nhấn (press the string to raise the note), rung (vibrato)
//   đàn bầu   — one-string harmonic tone with the lever bends ("ò e")
//   sáo trúc  — recorded flute notes (FluidR3, CC BY 3.0) with a puff of bamboo air, láy grace notes and vuốt slides
//   t'rưng, trống cơm, trống đại, mõ (FluidR3 recordings) and cồng (synthesised)
// v1.1.1: one fixed piece per mode (menu, Story, Endless, Hunt, PvP), each its own key, tempo, lead instrument and drums.
// It plays on without reacting to the fight, and sits well under the effects. Everything is low-passed: no shrill highs.
const MUS=(()=>{
  const SCALES=[[0,2,4,7,9],[0,2,5,7,10],[0,3,5,7,10]];
  const TONIC=50;                                          // D3
  const A=[[0,6,0],[6,2,1],[8,8,2],[16,4,4],[20,4,3],[24,2,2],[26,2,1],[28,4,2],[32,4,0],[36,4,2],[40,8,3],[48,12,4],
    [64,4,5],[68,2,4],[70,2,3],[72,4,4],[76,4,2],[80,6,3],[86,2,2],[88,8,1],[96,2,2],[98,2,1],[100,4,0],[104,4,1],[108,4,-1],[112,16,0]];
  const B=[[0,4,3],[4,4,4],[8,6,5],[14,2,4],[16,8,3],[24,4,2],[28,4,3],[32,4,4],[36,2,5],[38,2,6],[40,8,7],[48,4,6],[52,4,5],[56,8,4],
    [64,6,5],[70,2,4],[72,4,3],[76,4,2],[80,4,3],[84,4,2],[88,8,1],[96,4,2],[100,4,1],[104,6,0],[110,2,-1],[112,16,0]];
  const ROOTS_A=[0,4,0,4,4,3,1,0],ROOTS_B=[3,3,2,1,4,3,0,0];
  const FORM=[["A",A,ROOTS_A],["A2",A,ROOTS_A],["B",B,ROOTS_B],["A",A,ROOTS_A]];
  const SAMPLES={sao:["C4","Eb4","Gb4","A4","C5","Eb5","Gb5","A5"],trung:["C4","Eb4","Gb4","A4","C5","Eb5","Gb5","A5","C6"],
    trong:["C2","G2"],trongcom:["D3","A3"],mo:["C5","G5"]};
  const PC={C:0,Db:1,D:2,Eb:3,E:4,F:5,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};
  const nm=s=>{const m=s.match(/^([A-G]b?)(-?\d)$/);return(+m[2]+1)*12+PC[m[1]]};
  let ctx=null,out=null,rev=null,bus={},noiseBuf=null,gongBuf=null,pcache={},smp={},loading=false,base="";
  let timer=null,running=false,nextT=0,step=0,ph=0,rnd=7,jump=null,cues=[],lastAct=-1;
  let want={piece:"menu"},cur={calm:true,i:0,boss:false,mode:0,key:0,bpm:64,low:false},bossHit=false;
  const R=()=>{rnd=(rnd*16807)%2147483647;return rnd/2147483647};
  const hz=m=>440*Math.pow(2,(m-69)/12);
  const midi=(deg,oct)=>{const sc=SCALES[cur.mode];const o=Math.floor(deg/5),k=((deg%5)+5)%5;return TONIC+cur.key+12*(oct+o)+sc[k]};
  // ---- recorded instruments ----
  const loadAll=()=>{if(loading||!ctx)return;loading=true;
    for(const inst in SAMPLES)for(const n of SAMPLES[inst]){const k=inst+"_"+n;
      fetch(base+"music/"+k+".mp3").then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>ctx.decodeAudioData(b)).then(d=>{smp[k]=d}).catch(()=>{})}};
  const nearest=(inst,m)=>{let best=null,bd=99;for(const n of SAMPLES[inst]){const b=smp[inst+"_"+n];if(!b)continue;const d=Math.abs(nm(n)-m);if(d<bd){bd=d;best={b,rate:Math.pow(2,(m-nm(n))/12)}}}return best};
  const sample=(inst,m,t,vel,dst,dur)=>{const s0=nearest(inst,m);if(!s0)return null;const s=ctx.createBufferSource();s.buffer=s0.b;s.playbackRate.value=s0.rate;
    const g=ctx.createGain();g.gain.setValueAtTime(vel,t);s.connect(g);g.connect(dst);s.start(t);
    if(dur){g.gain.setValueAtTime(vel,t+dur);g.gain.linearRampToValueAtTime(0.0001,t+dur+0.15);s.stop(t+dur+0.2)}return{s,g,rate:s0.rate}};
  const vib=(param,base0,t,depth,rate)=>{const l=ctx.createOscillator(),d=ctx.createGain();l.frequency.value=rate||5.2;d.gain.setValueAtTime(0,t);
    d.gain.linearRampToValueAtTime(base0*depth,t+0.35);l.connect(d);d.connect(param);l.start(t);return l};
  // ---- đàn tranh ----
  const pluckBuf=m=>{if(pcache[m])return pcache[m];const sr=ctx.sampleRate,f=hz(m),N=Math.max(2,Math.round(sr/f-0.5)),len=Math.floor(sr*(m<55?3.4:2.6));
    const b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0),w=new Float32Array(N);let s=m*7919+13;
    for(let i=0;i<N;i++){s=(s*16807)%2147483647;w[i]=(s/2147483647)*2-1}
    for(let k=0;k<3;k++)for(let i=1;i<N;i++)w[i]=(w[i]+w[i-1])*0.5;                      // a finger, not a pick: no bright edge
    const pp=Math.max(1,Math.floor(N/6)),w2=Float32Array.from(w);for(let i=0;i<N;i++)w[i]=w2[i]-0.6*w2[(i+pp)%N];   // plucked near the bridge end
    const rho=m>72?0.9994:0.9989;let p=0,pk=0;
    for(let i=0;i<len;i++){const q=(p+1)%N;const v=w[p];d[i]=v;w[p]=(v*0.55+w[q]*0.45)*rho;p=q;if(Math.abs(v)>pk)pk=Math.abs(v)}
    const fl=Math.floor(sr*0.2);for(let i=0;i<fl;i++)d[len-1-i]*=i/fl;
    for(let i=0;i<len;i++)d[i]=d[i]/(pk||1)*0.8;
    return pcache[m]={b,rate:f/(sr/(N+0.5))}};
  // orn: "luyen" slide in, "nhan" press up from a lower note, "rung" vibrato on a held note
  const tranh=(m,t,vel,dst,orn,dur)=>{const pb=pluckBuf(m);const s=ctx.createBufferSource();s.buffer=pb.b;const r=pb.rate;
    if(orn==="luyen"){s.playbackRate.setValueAtTime(r*Math.pow(2,-2/12),t);s.playbackRate.exponentialRampToValueAtTime(r,t+0.09)}
    else if(orn==="nhan"){s.playbackRate.setValueAtTime(r*Math.pow(2,-1/12),t);s.playbackRate.setValueAtTime(r*Math.pow(2,-1/12),t+0.1);s.playbackRate.exponentialRampToValueAtTime(r,t+0.24)}
    else s.playbackRate.value=r;
    const g=ctx.createGain();g.gain.value=vel;s.connect(g);g.connect(dst);s.start(t);
    let l=null;if(orn==="rung"||orn==="nhan"){l=vib(s.playbackRate,r,t+0.25,0.011,5.6)}
    const end=dur?t+dur:t+pb.b.duration;if(dur){g.gain.setValueAtTime(vel,end);g.gain.linearRampToValueAtTime(0.0001,end+0.35)}
    s.stop(end+0.4);if(l)l.stop(end+0.4)};
  // ---- đàn bầu: a soft harmonic tone; long notes lean up to the next scale note and come back ("ò e") ----
  const bau=(m,t,dur,vel,dst,bendTo,slideDown)=>{const f=hz(m),g=ctx.createGain(),lp=ctx.createBiquadFilter();lp.type="lowpass";lp.frequency.value=1700;lp.connect(g);g.connect(dst);
    const os=[[1,1],[2,0.16],[3,0.05]].map(([h,a])=>{const o=ctx.createOscillator(),og=ctx.createGain();o.type="sine";o.frequency.value=f*h;og.gain.value=a;o.connect(og);og.connect(lp);return o});
    const setF=(fn)=>os.forEach((o,i)=>fn(o.frequency,[1,2,3][i]));
    if(slideDown){setF((p,h)=>{p.setValueAtTime(f*h*Math.pow(2,7/12),t);p.exponentialRampToValueAtTime(f*h,t+dur*0.8)})}
    else if(bendTo&&dur>0.6){const f2=hz(bendTo);setF((p,h)=>{p.setValueAtTime(f*h,t+dur*0.4);p.exponentialRampToValueAtTime(f2*h,t+dur*0.4+0.18);
      p.setValueAtTime(f2*h,t+dur*0.62);p.exponentialRampToValueAtTime(f*h,t+dur*0.62+0.2)})}
    const ls=os.map((o,i)=>vib(o.frequency,f*(i+1),t+0.3,0.009,5));
    g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vel,t+0.012);g.gain.setTargetAtTime(vel*0.45,t+0.02,0.5);
    g.gain.setValueAtTime(vel*0.4,t+dur);g.gain.linearRampToValueAtTime(0.0001,t+dur+0.35);
    os.forEach(o=>{o.start(t);o.stop(t+dur+0.4)});ls.forEach(l=>l.stop(t+dur+0.4));
    const n=ctx.createBufferSource();n.buffer=noiseBuf;const nf=ctx.createBiquadFilter();nf.type="lowpass";nf.frequency.value=900;const ng=ctx.createGain();
    ng.gain.setValueAtTime(vel*0.25,t);ng.gain.exponentialRampToValueAtTime(0.0001,t+0.03);n.connect(nf);nf.connect(ng);ng.connect(dst);n.start(t);n.stop(t+0.05)};
  // ---- sáo trúc: recorded notes + a puff of air; láy (grace from above) and vuốt (slide up into the note) ----
  const sao=(m,t,dur,vel,dst,orn)=>{while(m>81)m-=12;
    if(orn==="lay"){const gm=m+2;const x=sample("sao",gm,t,vel*0.6,dst,0.06);if(x)t+=0.06}
    const x=sample("sao",m,t,vel,dst,Math.max(0.15,dur));if(!x)return;
    if(orn==="vuot"){x.s.playbackRate.setValueAtTime(x.rate*Math.pow(2,-1.5/12),t);x.s.playbackRate.exponentialRampToValueAtTime(x.rate,t+0.12)}
    if(dur>0.5){const l=vib(x.s.playbackRate,x.rate,t+0.3,0.007,5.4);l.stop(t+dur+0.2)}
    const n=ctx.createBufferSource();n.buffer=noiseBuf;const bp=ctx.createBiquadFilter();bp.type="bandpass";bp.frequency.value=Math.min(2400,hz(m)*1.5);bp.Q.value=1.2;
    const ng=ctx.createGain();ng.gain.setValueAtTime(0.0001,t);ng.gain.linearRampToValueAtTime(vel*0.16,t+0.03);ng.gain.exponentialRampToValueAtTime(0.0001,t+0.25);
    n.connect(bp);bp.connect(ng);ng.connect(dst);n.start(t);n.stop(t+0.3)};
  const trung=(m,t,vel)=>sample("trung",m,t,vel,bus.trung);
  const trongcom=(t,vel,hi)=>{const x=sample("trongcom",hi?TONIC+7+cur.key:TONIC+cur.key,t,vel,bus.drum)};
  const trong=(t,vel,lo)=>sample("trong",lo?TONIC-24+cur.key:TONIC-17+cur.key,t,vel,bus.drum);
  const mo=(t,vel,hi)=>sample("mo",hi?79:72,t,vel,bus.drum);
  const gong=(t,vel)=>{const s=ctx.createBufferSource();s.buffer=gongBuf;const g=ctx.createGain();g.gain.value=vel;s.connect(g);g.connect(bus.drum);s.start(t)};
  const makeGong=()=>{const sr=ctx.sampleRate,len=Math.floor(sr*4.5),b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0);
    const P=[[1,1,3.4],[1.5,0.45,2.2],[2.0,0.3,1.6],[2.7,0.15,1.0]];const f0=72;
    for(let i=0;i<len;i++){const t=i/sr;const bloom=Math.min(1,t/0.1);let v=0;
      for(const[r,a,dc]of P)v+=a*Math.sin(2*Math.PI*f0*r*(1-0.008*Math.min(t,2))*t)*Math.exp(-t/dc);d[i]=v*bloom*0.4}
    return b};
  const build=()=>{const sr=ctx.sampleRate;noiseBuf=ctx.createBuffer(1,sr,sr);const nd=noiseBuf.getChannelData(0);for(let i=0;i<sr;i++)nd[i]=Math.random()*2-1;
    gongBuf=makeGong();
    const tone=ctx.createBiquadFilter();tone.type="lowpass";tone.frequency.value=4200;tone.Q.value=0.5;tone.connect(out);   // no shrill highs
    rev=ctx.createConvolver();const il=Math.floor(sr*2.2),ir=ctx.createBuffer(2,il,sr);
    for(let c=0;c<2;c++){const x=ir.getChannelData(c);let lpv=0;for(let i=0;i<il;i++){lpv=lpv*0.7+(Math.random()*2-1)*0.3;x[i]=lpv*Math.pow(1-i/il,3)}}
    rev.buffer=ir;const rg=ctx.createGain();rg.gain.value=0.5;rev.connect(rg);rg.connect(tone);
    const mk=(name,pan,send)=>{const g=ctx.createGain();g.gain.value=0;let n=g;
      if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);n=p}
      n.connect(tone);const sg=ctx.createGain();sg.gain.value=send;n.connect(sg);sg.connect(rev);bus[name]=g};
    mk("tranh",-0.1,0.4);mk("acc",-0.3,0.3);mk("bau",0.1,0.45);mk("sao",0.28,0.45);mk("trung",-0.35,0.25);mk("drum",0,0.18)};
  // ---- v1.1.1: one fixed piece per mode. The music no longer follows the fight; it changes only when the mode changes. ----
  const PARTS={A:[A,ROOTS_A],A2:[A,ROOTS_A],B:[B,ROOTS_B]};
  const PIECES={
    menu:   {mode:0,key:0, bpm:64, form:["A","A2","B","A"],lead:"tranh",answer:"bau",  acc:"roll", drums:0,sao:0.22,trung:0},
    story:  {mode:0,key:0, bpm:80, form:["A","A2","B","A"],lead:"tranh",answer:"sao",  acc:"pluck",drums:1,sao:0.30,trung:0},
    endless:{mode:2,key:0, bpm:92, form:["B","A","B","A2"],lead:"tranh",answer:"sao",  acc:"trung",drums:2,sao:0.28,trung:0.34},
    hunt:   {mode:2,key:1, bpm:100,form:["B","B","A","A2"],lead:"bau",  answer:"tranh",acc:"trung",drums:3,sao:0.22,trung:0.34},
    pvp:    {mode:1,key:-2,bpm:108,form:["A","B","A2","B"],lead:"sao",  answer:"tranh",acc:"trung",drums:3,sao:0.32,trung:0.36}};
  let piece="menu",P=PIECES.menu;
  const lvl=()=>({tranh:0.55,acc:0.3,bau:0.42,sao:P.sao,trung:P.trung,drum:P.drums?0.6:0});
  const setBus=t=>{const L=lvl();for(const k in L)bus[k].gain.setTargetAtTime(L[k],t,0.35)};
  const phraseStart=t=>{piece=want.piece||"menu";P=PIECES[piece]||PIECES.menu;cur.mode=P.mode;cur.key=P.key;cur.bpm=P.bpm;cur.calm=piece==="menu";setBus(t)};
  const sixteenth=()=>60/cur.bpm/4;
  const tick=()=>{if(!ctx||ctx.state!=="running")return;
    const ahead=ctx.currentTime+0.2;if(nextT<ctx.currentTime-0.2)nextT=ctx.currentTime+0.05;
    while(nextT<ahead){play(nextT);adv()}};
  const adv=()=>{nextT+=sixteenth();step++;
    if(step>=128||(jump&&step%16===0)){if(jump==="top")ph=0;else if(step>=128)ph=(ph+1)%P.form.length;step=0;jump=null;phraseStart(nextT)}};
  const lead=(inst,m,t,d,len,orn)=>{if(inst==="bau")bau(m,t,len*0.95,0.5,bus.bau,d>=8?midi(0,1)+0:null,false);
    else if(inst==="sao")sao(m,t,len*0.92,0.5,bus.sao,d>=4&&R()<0.5?"vuot":d>=2&&R()<0.25?"lay":null);
    else tranh(m,t,0.62,bus.tranh,orn,null)};
  const play=t=>{const part=P.form[ph%P.form.length];const[mel,roots]=PARTS[part];const bar=Math.floor(step/16),st=step%16,root=roots[bar],s16=sixteenth(),calm=piece==="menu";
    if(step===0&&ph===0&&(piece==="hunt"||piece==="pvp"))gong(t,0.35);
    const inst=part==="B"?P.answer:P.lead;
    for(const[p,d,deg]of mel)if(p===step){const len=d*s16;const m=midi(deg,1);
      if(calm&&d<=2&&R()<0.5&&inst==="tranh")continue;
      const dark=cur.mode>0&&(((deg%5)+5)%5===1||((deg%5)+5)%5===4);
      const orn=d>=6?"rung":dark&&d>=3&&R()<0.6?"nhan":d>=4&&R()<0.3?"luyen":null;
      if(inst==="bau")bau(m,t,len*0.95,0.5,bus.bau,d>=8?midi(deg+1,1):null,false);else lead(inst,m,t,d,len,orn);
      if(d>=12){const other=inst==="tranh"?(calm?"bau":"sao"):"tranh";if(other==="bau")bau(m,t+s16*2,len*0.8,0.32,bus.bau,midi(deg+1,1),false);
        else if(other==="sao")sao(m,t+s16*2,len*0.7,0.32,bus.sao,"vuot")}}
    // sáo holds a soft counter-line in A2
    if(part==="A2"&&st===0&&bar%2===0&&P.sao>0)sao(midi(root+3,0)+12,t,s16*28,calm?0.22:0.26,bus.sao,null);
    // accompaniment
    if(P.acc==="roll"){if(st===0)[0,3,5].forEach((k,j)=>tranh(midi(root+k,0),t+j*0.07,0.3,bus.acc,null))}
    else if(P.acc==="pluck"){if(st%4===0)tranh(midi(root+(st===8?3:0),-1),t,0.4,bus.acc,null);if(st%4===2)tranh(midi(root+[3,5,3,5][st/2%4],0),t,0.26,bus.acc,null)}
    else{if(st%4===0)tranh(midi(root+(st===8?3:0),-1),t,0.4,bus.acc,null);const pat=[0,3,5,3,7,5,3,5];if(st%2===0)trung(midi(root+pat[st/2],1),t,st%4===0?0.46:0.32)}
    // drums: steady for the whole piece
    if(P.drums>=1&&(st===4||st===12))mo(t,0.26,false);
    if(P.drums>=1&&st===0)trongcom(t,0.45,false);
    if(P.drums>=2&&(st===6||st===8))trongcom(t,0.38,st===6);
    if(P.drums>=3){if(st===0&&bar%2===0)trong(t,0.45,true);if(st===11||st===14)trongcom(t,0.32,true);if((bar===3||bar===7)&&st>=12)trongcom(t,0.26+0.06*(st-12),true)}};
  const start=(c,dest,b)=>{if(running)return;base=b||base;if(!out){ctx=c;out=ctx.createGain();out.gain.value=0;out.connect(dest);build()}loadAll();
    running=true;out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setTargetAtTime(1,ctx.currentTime,0.8);
    nextT=ctx.currentTime+0.1;step=0;ph=0;phraseStart(nextT);clearInterval(timer);timer=setInterval(tick,40)};
  const stop=()=>{if(!running)return;running=false;clearInterval(timer);timer=null;if(out)out.gain.setTargetAtTime(0,ctx.currentTime,0.4)};
  // set({piece}) — a new mode starts its own piece from the top at the next bar; anything else is ignored
  const set=w=>{const np=w&&PIECES[w.piece]?w.piece:"menu";const was=want.piece;want={piece:np};if(running&&was!==np)jump="top"};
  const cue=()=>{};   // v1.1.1: kept so older calls stay harmless; the music no longer answers fight events
  // preview: render a timeline into an OfflineAudioContext (tools only); put() hands it the decoded instrument notes
  const bake=(c,dest,plan,secs)=>{ctx=c;out=ctx.createGain();out.connect(dest);pcache={};build();want={piece:(plan[0].w||{}).piece||"menu"};
    nextT=0.05;step=0;ph=0;phraseStart(0);let k=1;while(nextT<secs){while(k<plan.length&&plan[k].t<=nextT){running=true;if(plan[k].w)set(plan[k].w);running=false;k++}play(nextT);adv()}};
  return{start,stop,set,cue,bake,put:(k,b)=>{smp[k]=b},files:()=>Object.entries(SAMPLES).flatMap(([i,ns])=>ns.map(n=>i+"_"+n)),
    state:()=>({piece,bpm:cur.bpm,mode:cur.mode,running,calm:piece==="menu",phrase:P.form[ph%P.form.length],bar:Math.floor(step/16),loaded:Object.keys(smp).length})};
})();
const SFX_FILES={hit:4,skill:3,crit:4,hurt:4,shield:1,kill:1,death:1,boss:1,enrage:1,wave:1,stage:1,loot:1,rare:1,level:1,equip:1,fuse:1,book:1,save:1,
  ui_click:1,ui_open:1,ui_close:1,ui_tab:1,ui_toggle:1,ui_error:1,ui_confirm:1};
// v1.1.0c: every T1 school has its own blow ("body", from Kenney impacts) and its own element ("accent", synthesised).
// A T2 skill plays the body of its first parent school and the accent of the second.
const SCHOOL_SFX=["thunder","flame","void","iron","heaven","poison","mountain","star"];
const SFX_KIT_PARTS=["b0","b1","ba","x","xa","c"];
const SFX=(()=>{
  let prefs=getAudioPrefs(),ctx=null,master,gMusic,gSfx,gUi,unlocked=false;
  const bufs={},loading={};let music=null,duck=1,kit=null,lastUi=0;const kitCache={};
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
  const sync=()=>{if(!ctx)return;if(prefs.on&&prefs.music>0&&unlocked&&music){MUS.set(music);MUS.start(ctx,gMusic,base())}else MUS.stop()};
  const setMusic=w=>{music=w;if(w&&typeof MUS!=="undefined")MUS.set(w);sync()};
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
    ui:k=>{const n=performance.now();if(n-lastUi<70)return;lastUi=n;fire("ui_"+k,true)},music:setMusic,   // v1.1.0d: one sound per click, no stackingmood:m=>setMusic({piece:m==="calm"||!m?"menu":"story"}),
    duck:v=>{duck=v;apply()},
    prefs:()=>({...prefs}),setPrefs,
    setSfxMuted:m=>setPrefs({on:!m}),isSfxMuted:()=>!prefs.on,
  };
})();
setEngineSfx((n,a)=>{if(SFX[n])SFX[n](a)});
