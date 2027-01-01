// v1.1.4c: what lies under an open window is not drawn again until the window closes
class Still extends React.Component{shouldComponentUpdate(n){return !(n.on&&this.props.on)}render(){return this.props.children}}
function App(){
  // v1.0.9: with a save the game opens on the main menu; a damaged save opens the repair screen
  const[boot]=useState(()=>readSave());
  const[screen,setScreen]=useState(()=>boot.player?"menu":boot.broken!=null?"save_error":"char_select");
  const[player,setPlayer]=useState(()=>boot.player||null);const[run,setRun]=useState(null);
  const[balNote,setBalNote]=useState(()=>takeBalNote());   // v1.1.5b: old fused arts came apart
  const[eraNote,setEraNote]=useState(()=>!boot.player&&eraNoteDue());   // v1.1.4: the new start
  const[saveIssue,setSaveIssue]=useState(()=>boot.broken!=null?{broken:boot.broken,backup:boot.backup}:null);
  const[askNewChar,setAskNewChar]=useState(false);const[askDel,setAskDel]=useState(false);
  const[showBoard,setShowBoard]=useState(false);
  const[findQ,setFindQ]=useState([]);
  // v1.1.2: first-find marks live in their own key — the hub's "seen" state rewrote homa_seen and wiped them, so the cards came back
  useEffect(()=>{if(!run||run.mode==="pvp"||run.mode==="season")return;let seen=loadFound();
    if(!seen){seen={};let old=null;try{old=JSON.parse(localStorage.getItem("homa_seen")||"null")}catch(e){}
      Object.keys(FIRST_FIND).forEach(k=>{if(old&&old[k])seen[k]=1});
      [...(run.inventory||[]),...(run.equips||[]),run.martial].forEach(it=>{const k=findKey(it);if(k)seen[k]=1});saveFound(seen)}   // what a hero already owns is not new
    const add=[];[...(run.pendingLoot||[]),...(run.inventory||[]),...(run.pills||[])].forEach(it=>{const k=findKey(it);if(k&&!seen[k]&&!add.includes(k))add.push(k)});
    if(add.length){add.forEach(k=>seen[k]=1);saveFound(seen);setFindQ(q=>[...q,...add.filter(k=>!q.includes(k))])}},[run?.pendingLoot,run?.inventory,run?.pills]);const pvpHome=useRef(null);const pvpSent=useRef(null);   // v1.1.1 Hero Board and duels
  const[askRestart,setAskRestart]=useState(false); // v1.0.9b: Start again from Stage 1 asks first

  const[anim,setAnim]=useState(null);const[castFx,setCastFx]=useState(null);
  const[tab,setTab]=useState("battle");   // v1.0.3: which view the top icon bar shows
  const[showMenu,setShowMenu]=useState(false);   // v1.0.4: settings + menu popover
  const[dismTarget,setDismTarget]=useState(null);const[askOff,setAskOff]=useState(false),[bulkUp,setBulkUp]=useState(false);const[hoverEquip,setHoverEquip]=useState(null);
  const[heroPane,setHeroPane]=useState("gear");
  // v6.6.5: Universal Upgrade Dropbox state
  const[upgradeTarget,setUpgradeTarget]=useState(null); // {item, source:'equip'|'inv', idx}
  // v1.1.7d: while a series runs, every other tab shows the hero as it was when you left the series: the bag no longer moves under your hand. seen = what those tabs draw.
  // Looking, comparing and filtering go on; what changes gear waits. onLive = the few things that may still change at once (locks, rank-up, buying); the picture is taken anew after them
  const still=useRef(null),[,redraw]=useState(0);const farmLook=!!run?.farm&&screen==="run"&&tab!=="battle"&&!["farm_done","dead"].includes(run.phase);
  if(!farmLook)still.current=null;else if(!still.current||still.current.farm.id!==run.farm.id||still.current.charId!==run.charId)still.current=run;
  const seenRun=farmLook?still.current:run,newLook=()=>{still.current=null;redraw(n=>n+1)},onLive=f=>farmLook?(...a)=>{f(...a);newLook()}:f;
  // Keep upgradeTarget synced with live run state
  const liveUpgradeTarget=useMemo(()=>{
    if(!upgradeTarget||!seenRun)return null;
    const{source,idx}=upgradeTarget;
    // v1.0.1: inventory items are tracked by id, because consuming a stone can shift indexes
    const liveIdx=source==="inv"?(seenRun.inventory||[]).findIndex(x=>x.id===upgradeTarget.item?.id):idx;
    const liveItem=source==="equip"?seenRun.equips[idx]:seenRun.inventory?.[liveIdx];
    if(!liveItem||liveItem.type!=="equip")return null;
    return{...upgradeTarget,idx:liveIdx,item:liveItem};
  },[upgradeTarget,seenRun?.equips,seenRun?.inventory]);
  const[showTransition,setShowTransition]=useState(null);
  // v1.0.8: the stage banner lasts 1.5 s, then combat starts (timer lives here so other tabs do not stall it)
  useEffect(()=>{if(!showTransition)return;const t=setTimeout(()=>{setShowTransition(null);setRun(prev=>{
        if(!prev||prev.phase!=="transition")return prev;
        const mart=prev.martial?{...prev.martial,moves:prev.martial.moves.map(m=>({...m,currentCd:0}))}:prev.martial;
        const ns={...prev,phase:"combat",martial:mart,_roundNum:0,_lastActor:null,combatSeq:0};
        return resolveEnemyPhase(ns)})},run?.autoSpeed===2?750:1500);return()=>clearTimeout(t)},[showTransition]);
  const[savedPlayer,setSavedPlayer]=useState(()=>boot.player||null);
  const[toast,setToast]=useState(null);const[bless,setBless]=useState(null);
  const[pausedRun,setPausedRun]=useState(()=>boot.run||null);const[skillBranch,setSkillBranch]=useState(null);
  const[showEncyclopedia,setShowEncyclopedia]=useState(false);
  const[showEquipRec,setShowEquipRec]=useState(false);const[showElemChange,setShowElemChange]=useState(false);
  const[aud,setAudState]=useState(()=>SFX.prefs());
  const setAud=useCallback(p=>{SFX.setPrefs(p);setAudState(SFX.prefs())},[]);
  // v1.0.3: language — null until the player picks one on first launch
  const[lang,setLangState]=useState(_lang);
  const setLang=useCallback(l=>{applyLang(l);setLangState(l)},[]);
  useEffect(()=>{if(_lang)applyLang(_lang);
    const on=()=>setLangState(_lang);window.addEventListener("homa-lang",on);return()=>window.removeEventListener("homa-lang",on)},[]);
  // v1.0.7: two colour sets — Giấy Dó (light, default) and Kim Dạ (dark); motion setting for screen transitions
  const[showChangelog,setShowChangelog]=useState(false);const[showCredits,setShowCredits]=useState(false);
  const[theme,setThemeState]=useState(getTheme);const setTheme=useCallback(t=>{applyTheme(t);setThemeState(t)},[]);
  const[motion,setMotionState]=useState(getMotion);const setMotion=useCallback(m=>{applyMotion(m);setMotionState(m)},[]);
  const[lootPop,setLootPopState]=useState(getLootPop);const setLootPop=useCallback(v=>{setLootPopLS(v);setLootPopState(v)},[]);
  useEffect(()=>{applyTheme(getTheme());applyMotion(getMotion())},[]);
  const rail=useMedia("(max-height:500px) and (orientation:landscape)");
  const[hubTab,setHubTab]=useState("home");const[huntPrep,setHuntPrep]=useState(null);
  const[previewMove,setPreviewMove]=useState(null);   // v1.0.7: skill under the pointer → HP ghost on its targets
  const tip=useTip();

  const flash=useCallback((msg,ms=1800)=>{setToast(msg);setTimeout(()=>setToast(t=>t===msg?null:t),ms)},[]);
  useEffect(()=>{try{if(!window.homaMoving&&sessionStorage.getItem("homa_moved_in")){sessionStorage.removeItem("homa_moved_in");flash(boot.player?"The game has a new address. Your hero came along; save this page":"The game has a new address. Save this page",7000)}}catch(e){}},[]);
  // v1.1.3: told once, on the first touch of a screen that has something to hold
  useEffect(()=>{const f=e=>{if(e.pointerType!=="touch"||!e.target.closest(".icell,.skill2,.unit,.actor-card"))return;document.removeEventListener("pointerdown",f);
    try{if(localStorage.getItem("homa_hold"))return;localStorage.setItem("homa_hold","1")}catch(e){return}flash("Press and hold gear, a skill, an effect or an enemy to read about it",4200)};
    document.addEventListener("pointerdown",f);return()=>document.removeEventListener("pointerdown",f)},[flash]);
  // v1.1.6c: the tab brings itself up to date (net/update.js). Only the main menu is a place where that may happen: which of its tabs is open, or nothing
  const calm=useRef(null);calm.current=()=>screen==="menu"&&player&&(!run||run.mode==="camp")?hubTab:null;useEffect(()=>UPDATE.watch(()=>calm.current()),[]);
  const playAnim=useCallback(type=>{setAnim(type);setTimeout(()=>setAnim(null),400/getSpeedPref())},[]);

  const onCreateChar=useCallback((elemId,art,hero)=>{
    const p=newPlayer(elemId,hero);p.martial=art;// v6.4.2: No pre-existing equipment
    setPausedRun(null);setPlayer(p);setScreen("menu");SFX.levelUp()},[]);
  const onLoadSave=useCallback(()=>{const p=loadFromLS(); // v1.0.1: legacy keys handled inside loadFromLS
      if(p){setPlayer(p);setSavedPlayer(p);setScreen("menu")}},[]);
  // v1.0.7: the character as the hub sees it (the camp run holds the newest gear while Character / Martial Arts is open)
  const hubPlayer=useMemo(()=>run?.mode==="camp"?runToPlayer(run):player,[run,player]);
  // v1.0.8: open an Encyclopedia page from anywhere (info pop-ups, right-click on marked things)
  const[codexReq,setCodexReq]=useState(null);
  const codexRef=useRef({});
  useEffect(()=>{const h=ev=>{const k=codexRef.current;const key=ev.detail;if(!key||k.screen==="run"&&k.run?.replay)return;setCodexReq({key,n:Date.now()});
      if(k.screen==="run"&&k.run?.replay)return;if(k.screen==="run"&&k.run&&k.run.mode!=="camp")k.goTab("book");else if(k.screen==="menu")k.goHub("book")};
    const ctx=ev=>{const el=ev.target.closest?.("[data-codex]");if(!el)return;ev.preventDefault();openCodex(el.dataset.codex)};
    window.addEventListener("homa:codex",h);document.addEventListener("contextmenu",ctx);
    return()=>{window.removeEventListener("homa:codex",h);document.removeEventListener("contextmenu",ctx)}},[]);
  // v1.0.8: red dots
  const[seen,setSeen]=useState(loadSeen);
  const newsSrc=screen==="run"&&run&&run.mode!=="camp"&&!run.replay?seenRun:hubPlayer;
  const sig=useMemo(()=>newsSigs(newsSrc),[newsSrc]);
  const markSeen=useCallback(keys=>{if(!sig)return;setSeen(prev=>{const n={...(prev||{}),c:{...(prev?.c||{})}};const mine={...(n.c[sig.cid]||{})};
    keys.forEach(k=>{if(SEEN_CHAR.includes(k))mine[k]=sig[k];else n[k]=sig[k]});n.c[sig.cid]=mine;saveSeen(n);return n})},[sig]);
  // first time for a character: everything it has counts as seen; on the very first run the change log and encyclopedia marks show after an update
  const hadSave=useRef((()=>{try{return!!localStorage.getItem(SAVE_KEY)}catch(e){return false}})()); // slot 1 = an older player
  useEffect(()=>{if(!sig||(seen&&seen.c&&seen.c[sig.cid]))return;
    const n={...(seen||{}),c:{...(seen?.c||{})}};SEEN_CHAR.forEach(k=>delete n[k]);
    n.c[sig.cid]=Object.fromEntries(SEEN_CHAR.map(k=>[k,sig[k]]));
    if(!seen)n.log=hadSave.current?"":sig.log;
    setSeen(n);saveSeen(n)},[sig,seen]);
  const news=useMemo(()=>newsOf(sig,seenView(seen,sig?.cid)),[sig,seen]);
  const activeTab=screen==="run"&&run?.mode!=="camp"?tab:hubTab;
  const boardHero=useMemo(()=>tab!=="board"||!run||run.mode==="camp"?null:(run.mode==="pvp"||run.mode==="season")&&pvpHome.current?pvpHome.current:runToPlayer(run),[tab,run?.charId,run?.mode]);
  useEffect(()=>{if(SEEN_CHAR.includes(activeTab)&&newsStale(sig,seenView(seen,sig?.cid),activeTab))markSeen([activeTab])},[activeTab,sig,seen,markSeen]);
  useEffect(()=>{if(showChangelog&&news.log)markSeen(["log"])},[showChangelog,news.log,markSeen]);
  const onSelectMode=useCallback((mode,ev,opt)=>{if(!hubPlayer||storyShut(hubPlayer,mode))return;const cur=hubPlayer;
    const p=mode?.startsWith?.("hunt_")?{...cur,_huntDiff:opt?.diff||0,_hunt:opt?{set:opt.set,boss:opt.boss,seals:opt.seals||[]}:null}:cur;
    const startStage=mode==="endless"?endlessFrom(p):mode==="normal"?storyFrom(p):1;
    const r=startRun(p,mode,startStage);
    withTransition("zoom",()=>{setPlayer(cur);setPausedRun(null);setRun(r);setScreen("run");setTab("battle");setHubTab("home");setShowMenu(false)},ev?.currentTarget);SFX.boss()},[hubPlayer]);
  // v1.1.6: an Endless stage chosen in the stage window, from the main menu or after a series: laps = how many wins to repeat it for, 0 = climb on from it
  const[stagePick,setStagePick]=useState(false);
  const[lastRun,setLastRun]=useState(null);
  const startStageAt=useCallback((stage,laps,ev)=>{const own=run&&ownRun(run),cur=own?heroOfRun(run).hero:hubPlayer;if(!cur)return;
    const r=laps?farmRun(cur,stage,laps):startRun(cur,"endless",stage);if(laps)r.autoMode=true
    withTransition(own?"fade":"zoom",()=>{setStagePick(false);setPlayer(cur);setPausedRun(null);setRun(r);setScreen("run");setTab("battle");setHubTab("home");setShowMenu(false)},own?null:ev?.currentTarget);SFX.boss()},[hubPlayer,run]);
  // v1.1.6d: a Hunt repeats like an Endless stage, with the same choices (set, boss, seals)
  const startHunts=useCallback((mode,opt,laps,ev)=>{const own=run&&ownRun(run),cur=own?heroOfRun(run).hero:hubPlayer;if(!cur)return;const r=huntFarm(cur,mode,opt,laps);r.autoMode=true;
    withTransition(own?"fade":"zoom",()=>{setHuntPrep(null);setPlayer(cur);setPausedRun(null);setRun(r);setScreen("run");setTab("battle");setHubTab("home");setShowMenu(false)},own?null:ev?.currentTarget);SFX.boss()},[hubPlayer,run]);
  const farmAgain=ev=>{const n=run.farm.n;run.mode==="endless"?startStageAt(run.stage,n,ev):startHunts(run.mode,{diff:run.huntDiff||0,set:run.hunt?.set,boss:run.hunt?.boss||0,seals:run.hunt?.seals||[]},n,ev)};
  // another stage of Endless, or the choices of this Hunt once more
  const farmOther=()=>{if(run.mode==="endless"){setStagePick(true);return}const g=run.mode;onReturnMenu("drop");setTimeout(()=>setHuntPrep(g),450)};
  const stopFarm=()=>setRun(s=>s&&s.farm&&!["dead","farm_done"].includes(s.phase)?{...(s.phase==="loot"?takeLoot(s):s),phase:"farm_done",farm:{...s.farm,off:1}}:s);
  // v6.6.5: Hunt replay — restart same hunt with same difficulty
  useEffect(()=>{setUpgradeTarget(null)},[tab,hubTab]);   // v1.1.2c: the upgrade window belongs to the page it was opened on
  const doHuntReplay=useCallback(()=>{
    if(!run||!player)return;
    // v1.0.7: the replay keeps everything won so far (Essence, clears, arts in the fusion slots) and the same Hunt setup
    const syncP={...runToPlayer(run),_huntDiff:run.huntDiff||0,_hunt:run.hunt||null};
    setPlayer(runToPlayer(run));
    const r=startRun(syncP,run.mode);r.autoMode=!!run.autoMode;setRun(r)},[run,player]);   // v1.1.2c: the replay keeps your battle settings
  // v1.0.7: runToPlayer returns the arts waiting in the fusion slots (they used to be lost here)
  // v1.1.1: a duel works on a copy of the hero; leaving it gives the hero back exactly as it was
  // v1.1.3: the server gives the seed and the opponent's card, then fights the duel again from the skills pressed and records its own result
  const[duelCheck,setDuelCheck]=useState(null);   // null | "wait" | "ok" | "no" | "off"
  // v1.1.4: the season boss works the same way: a copy of the hero fights, the server gives the seed and checks the result. Without the server it is practice
  const[showAv,setShowAv]=useState(false);const[askSea,setAskSea]=useState(null);const[askQuit,setAskQuit]=useState(null);const[askDrop,setAskDrop]=useState(null);const[sea,setSea]=useState(null);   // {check:"wait"|"ok"|"no"|"off", why, saved}
  const startSeason=useCallback(async(ev,anyway)=>{setAskSea(null);const base=pvpHome.current&&run?.mode==="season"?pvpHome.current:hubPlayer;if(!base)return;
    if(pausedRun){flash("Finish or abandon the unfinished battle first");return}   // v1.1.4b
    if(!base.martial){flash("Wear a martial art first");return}
    const j=!BOARD.on()?{error:"l2"}:seaLeft()<=0?{error:"over"}:await BOARD.boss(base);if(j?.error==="rate"){flash("Too many battles this hour — try again later");return}
    if(j?.error==="left"){flash("Too many battles left unfinished this hour — try again later",4200);return}
    // v1.1.6b: a battle that will not be recorded says so before it begins (it used to be told after the last blow). Without shared data the board says it already
    const why=j?.ok?null:j?.error||"net";if(why&&anyway!==true&&why!=="over"){setAskSea(why);return}   // v1.1.6c: without shared data as well: the result came as a surprise
    const r=newSeason(base,{sid:j?.ok?j.sid:null,seed:j?.ok?j.seed:(Date.now()>>>0)});if(!r){flash("This hero card cannot be rebuilt");return}
    r.autoSpeed=getSpeedPref();r.sea.cid=base.charId;r.sea.why=why;setSea(null);pvpHome.current=base;pvpSent.current=null;
    withTransition("zoom",()=>{setPlayer(base);setRun(r);setScreen("run");setTab("battle");setShowMenu(false)},ev?.currentTarget);SFX.boss()},[hubPlayer,run,pausedRun,flash]);
  useEffect(()=>{if(run?.mode!=="season"||run.phase!=="season_end"||pvpSent.current===run)return;pvpSent.current=run;const v=run.sea,r=run.seaResult;SFX.levelUp();
    if(run.replay){setSea({check:r.dmg===run.replay.dmg&&v.acts===run.replay.acts?"same":"diff"});return}
    if(!v.sid){setSea({check:"off",why:v.why});return}
    setSea({check:"wait"});BOARD.strike(v,r.dmg).then(j=>setSea(j?.ok?{check:"ok",saved:j}:j?.kept?{check:"keep"}:{check:"no",why:j?.error}))},[run]);
  // watch the best battle of a hero again: this browser fights it itself from the same card, seed and skills, so the number on the board can be checked by anyone
  const watchSeason=useCallback(async(x,ev)=>{const base=pvpHome.current&&run?.mode==="season"?pvpHome.current:hubPlayer;if(!base)return;
    const j=await BOARD.run(x.hid);if(!j?.ok){flash(j?.error==="none"?"No battle has been kept for this hero":"The Hero Board cannot be reached");return}
    if(j.eng!==ENGINE_VER){flash("Reload the page to get the newest version");return}
    const r=newSeason({...base,heroName:x.name,heroCode:x.code,av:x.card?.av||null},{card:j.card,seed:j.seed,max:j.acts.length});if(!r){flash("This hero card cannot be rebuilt");return}
    r.autoSpeed=getSpeedPref();r.autoMode=true;r.replay={acts:j.acts,dmg:j.dmg,name:x.name,code:x.code,hid:x.hid,x};setSea(null);pvpHome.current=base;pvpSent.current=null;
    withTransition("zoom",()=>{setPlayer(base);setRun(r);setScreen("run");setTab("battle");setShowMenu(false)},ev?.currentTarget);SFX.boss()},[hubPlayer,run,flash]);
  const pickAvatar=useCallback(id=>{const a=AVATAR_MAP[id];if(!a)return;const put=p=>p&&a.ok(p)?{...p,av:id}:p;setPlayer(put);setPausedRun(put);setRun(r=>r?.mode==="camp"?put(r):r);SFX.equip()},[]);
  const startDuel=useCallback(async(x,ev)=>{const base=pvpHome.current&&run?.mode==="pvp"?pvpHome.current:hubPlayer;if(!base)return;if(pausedRun){flash("Finish or abandon the unfinished battle first");return}
    const j=await BOARD.duel(base.charId,x.hid);
    if(!j?.ok||!j.card){flash(j?.error==="rate"?"Too many duels this hour — try again later":j?.error==="version"?"Reload the page to get the newest version":"The Hero Board cannot be reached");return}
    const r=newDuel(base,j.card,{hid:x.hid,did:j.did||null,seed:j.seed||(Date.now()>>>0),now:Date.now()});if(!r){flash("This hero card cannot be rebuilt");return}
    r.autoSpeed=getSpeedPref();
    setDuelCheck(null);
    pvpHome.current=base;pvpSent.current=null;
    withTransition("zoom",()=>{setPlayer(base);setRun(r);setScreen("run");setTab("battle");setShowBoard(false);setShowMenu(false)},ev?.currentTarget);SFX.boss()},[hubPlayer,run,pausedRun,flash]);
  const leaveDuel=useCallback(toBoard=>{const p=pvpHome.current;if(!p)return;
    withTransition("back",()=>{setPlayer(p);setRun(null);setScreen("menu");setHubTab(toBoard?"board":"home");setShowMenu(false)})},[]);
  useEffect(()=>{if(run?.mode!=="pvp"||run.phase!=="pvp_end"||pvpSent.current===run)return;pvpSent.current=run;
    const r=run.pvpResult||{};
    if(!run.pvp?.did)setDuelCheck("off");
    else{setDuelCheck("wait");BOARD.battle(run.pvp,r.win).then(j=>setDuelCheck(j?.ok?"ok":"no"))}
    r.win?SFX.levelUp():SFX.die()},[run]);
  const onReturnMenu=useCallback(drop=>{if(run?.mode==="pvp"||run?.mode==="season"){leaveDuel(false);return}if(run){
    // v1.1.4d: loot still on the table comes along, and a stage whose last wave has fallen is finished: the next one waits, and after the last stage of Story the other modes open
    // v1.1.7d: that next stage is not a battle left open (settleRun in state/save.js): every tab stays open
    const{hero:p,r}=settleRun(run);
    withTransition("back",()=>{setPausedRun(r&&drop!=="drop"?{...returnMergeSlots(r),_seed:_battleSeed}:null);setPlayer(p);setRun(null);setScreen("menu");setHubTab("home");setShowMenu(false)})}},[run]);
  // v1.1.6b: giving up ends the battle at once. What was earned stays, as with "Abandon it" on the main menu; a duel or a season battle ends without a result. Auto rests while the question stands
  const askGiveUp=()=>{setAskQuit({auto:!!run?.autoMode});setRun(r=>r&&r.autoMode?{...r,autoMode:false}:r)};
  const keepOn=()=>{const a=askQuit?.auto;setAskQuit(null);if(a)setRun(r=>r&&r.phase!=="dead"&&r.phase!=="season_end"&&r.phase!=="pvp_end"?{...r,autoMode:true}:r)};
  const giveUp=()=>{setAskQuit(null);if(run?.mode==="pvp"||run?.mode==="season")leaveDuel(true);else onReturnMenu("drop")};
  const onResumeGame=useCallback(ev=>{if(pausedRun){const{_seed,...r}=pausedRun;if(_seed!=null)seedBattle(_seed);
    withTransition("zoom",()=>{setRun(r);setPausedRun(null);if(r.phase==="transition")setShowTransition({stage:r.stage,mode:r.mode});setScreen("run");setTab("battle");setHubTab("home")},ev?.currentTarget)}},[pausedRun]);
  // v1.0.9b: starting again from Stage 1 keeps everything this run earned (it used to fall back to the character as it was when the run began)
  const onRetry=useCallback(()=>{if(run&&!storyShut(run,run.mode)){
    const cur=runToPlayer(run);setPlayer(cur);
    const p={...cur,_huntDiff:run.huntDiff||0,_hunt:run.hunt||null};
    const r=startRun(p,run.mode);setRun(r)}},[run]);
  const onRetryStage=useCallback(()=>{if(!run||storyShut(run,run.mode))return;TEL.again("choice",run.charId,{c:"retry",mode:run.mode,stage:run.stage});
    setRun(s=>retryRun(s.phase==="dead"?{...s,reports:keepLog(s)}:s))},[run]);
  // v6.6.5: Reset skill CDs when transitioning to endless
  const onVictoryEndless=useCallback(()=>{if(!run)return;const p=runToPlayer({...run,storyCleared:true});
    if(p.martial)p.martial={...p.martial,moves:p.martial.moves.map(m=>({...m,currentCd:0}))};
    setPlayer(p);const r=startRun(p,"endless",endlessFrom(p));setRun(r)},[run]);
  const doSave=useCallback(()=>{if(player){saveGame(player,pausedRun);flash("Saved!");SFX.save()}},[player,pausedRun,flash]);
  // v1.1.3c: a hero brought back with its recovery code (not an imported file: it is the server's own copy)
  const[showRcv,setShowRcv]=useState(false);
  const applyRestored=useCallback(p=>{setShowRcv(false);setLastRun(null);setPausedRun(null);setRun(null);setPlayer(p);setSavedPlayer(p);saveToLS(p);setBalNote(takeBalNote());setHubTab("home");setScreen("menu");setMoved(false);setSaveIssue(null);flash("Your hero is back")},[flash]);
  // v1.1.6c: the hero was taken to another device
  const[moved,setMoved]=useState(false),movedNo=useRef(false);
  const keepHere=useCallback(chain=>{const put=p=>p?{...p,...(chain?{boardChain:chain}:{})}:p;setPlayer(put);setPausedRun(put);setRun(put);setMoved(false);flash("You go on with this device")},[flash]);
  // v1.0.7: hub tabs — Character / Martial Arts open a camp run; leaving them writes it back to the character
  const goHub=useCallback(k=>{if(k===hubTab)return;tip.hide();const order=HUB_TABS.map(t=>t.k);
    withTransition(order.indexOf(k)>order.indexOf(hubTab)?"push-l":"push-r",()=>{
      const camp=k==="hero"||k==="arts";setUpgradeTarget(null);setShowMenu(false);
      if(run?.mode==="camp"&&!camp){setPlayer(runToPlayer(run));setRun(null)}
      else if(camp&&!pausedRun&&run?.mode!=="camp"&&player)setRun(campRun(player));
      setHubTab(k)})},[hubTab,run,player,pausedRun]);
  const goHubRef=useRef(goHub);goHubRef.current=goHub;
  // v1.1.4c: the pictures of this hero, fetched while the game is idle
  const own=run||hubPlayer||player;
  // after an update: the same tab again, and one line that says so as soon as somebody looks
  useEffect(()=>{const u=UPDATE.done();if(!u)return;if(u.tab&&u.tab!=="home"&&player&&HUB_TABS.some(t=>t.k===u.tab))setTimeout(()=>goHubRef.current(u.tab),0);
    const say=()=>{if(document.hidden)return;document.removeEventListener("visibilitychange",say);flash(`Updated to ${u.v}`,3600)};document.addEventListener("visibilitychange",say);say()},[]);
  // v1.1.7h: a series that is over, or a hero that fell, is no battle any more: a press on a tab ends it and opens that tab of the main menu. The window with the result used to lie over the bar on every tab.
  // A series that ends while you look at another tab leaves you there; its result waits on the Adventure tab (lastRun)
  const leaveOver=(k,keep)=>{const p=settleRun(run).hero,to=k==="battle"?"home":k;if(run.phase==="dead"&&!keep)TEL.l2("choice",run.charId,{c:"menu",mode:run.mode,stage:run.stage});
    setLastRun(keep?{...run,reports:keepLog(run)}:null);setPausedRun(null);setPlayer(p);setRun(to==="hero"||to==="arts"?campRun(p):null);setScreen("menu");setHubTab(to);setShowMenu(false)};
  const runOver=!!run&&screen==="run"&&ownRun(run)&&["dead","farm_done"].includes(run.phase),leaveRef=useRef(leaveOver);leaveRef.current=leaveOver;
  const goTab=useCallback(k=>{if(k===tab)return;if(runOver){tip.hide();leaveRef.current(k);return}if(run?.replay){if(k==="board")leaveDuel(true);return}tip.hide();const order=NAV_TABS.map(t=>t.k);
    withTransition(order.indexOf(k)>order.indexOf(tab)?"push-l":"push-r",()=>{setTab(k);setShowMenu(false)})},[tab,run,leaveDuel,runOver]);
  // v1.1.3c: a paused battle changes faction too; it used to bring the old one back when it was resumed
  const changeFactionHub=useCallback(newElemId=>{const turn=p=>{if(!p||(p.resetPills||0)<=0||newElemId===p.elemId)return p;
    const fl={...(p.factionLevels||{fire:0,water:0,wood:0,earth:0,metal:0})};const lv=Math.max(0,fl[newElemId]||0);
    return{...p,elemId:newElemId,elem:ELEM_MAP[newElemId],masteryLv:lv,masteryExp:0,factionLevels:fl,resetPills:(p.resetPills||0)-1}};
    setPlayer(turn);setPausedRun(pr=>{if(!pr)return pr;const n=turn(pr);return n===pr?pr:{...n,mastery:getMasteryBonuses(n.elemId,n.masteryLv)}});
    flash("Faction changed")},[flash]);
  // v1.1.7k: n of the same at once. Each piece of gear is drawn from the ticket as if it had been bought alone; the bag is put in order once, at the end, and never gives up what has just been bought
  const shopGive=(p,what,price,n=1)=>{const cost=price*n;if(!p||(p.essence||0)<cost)return p;const e={...p,essence:(p.essence||0)-cost};
      if(what.buy){let tk=p.tk;const got=[];for(let i=0;i<n;i++){const b=buyGear({...p,tk},what.buy);tk=b.tk;got.push(b.item)}return capBag({...e,tk,_apart:0,inventory:[...(p.inventory||[]),...got]},got.map(x=>x.id))}
      return what.subtype==="reset_pill"?{...e,resetPills:(p.resetPills||0)+n}:{...e,inventory:addToInv(p.inventory||[],{...what,count:n})}};
  // v1.1.7j: a full bag gives up its weakest piece for the new one, and the notice says so
  const shopSay=(p,item,n)=>{const k=item.buy&&p?bagPlan(p,"equip",n).out.length:0;flash(`${item.buy?gearLabel({type:"equip",slot:item.buy.slot,setId:item.buy.setId}):gearLabel(item)}${n>1?` · ×${n}`:""}${k?` · The bag was full · ${k} taken apart`:""}`,k?3600:undefined)};
  const setAutoDis=useCallback((type,v)=>setRun(s=>s&&({...s,autoDis:{...(s.autoDis||{}),[type]:v}})),[]);
  const buyHub=useCallback((item,price,n=1)=>{const give=p=>shopGive(p,item,price,n);
    setPlayer(give);setPausedRun(pr=>pr?give(pr):pr);SFX.equip();shopSay(player,item,n)},[flash,player]);
  // v1.0.8: buying during a run puts the item in this run's bag (it goes home with the run)
  const buyRun=useCallback((item,price,n=1)=>{setRun(r=>shopGive(r,item,price,n));SFX.equip();shopSay(run,item,n)},[flash,run]);
  // the camp run is saved like the character
  // v1.1.4d: and so is every battle, all the time: at most 0.4 s after a change, and at once when the page is hidden or closed
  const snap=useRef({t:0,run:null});
  const snapNow=useCallback(()=>{const s=snap.current;clearTimeout(s.t);s.t=0;const r=s.run;s.run=null;if(r&&!window.homaMoving)saveRun(r)},[]);
  useEffect(()=>{if(!run||run.mode!=="camp"&&!ownRun(run))return;const s=snap.current;s.run=run;if(run.mode==="camp")snapNow();else if(!s.t)s.t=setTimeout(snapNow,400)},[run]);   // between battles every change is a click of yours: written at once
  useEffect(()=>{const f=()=>{if(document.hidden)snapNow()};document.addEventListener("visibilitychange",f);window.addEventListener("pagehide",snapNow);window.addEventListener("beforeunload",snapNow);
    return()=>{document.removeEventListener("visibilitychange",f);window.removeEventListener("pagehide",snapNow);window.removeEventListener("beforeunload",snapNow)}},[]);

    const doEquip=useCallback(idx=>setRun(s=>{
    if(s.phase==="combat")return s;let{inventory,equips,martial,hp}=s;const item=inventory[idx];if(!item)return s;
    inventory=[...inventory];inventory.splice(idx,1);equips=[...equips];
    // Reset pill
    if(item.subtype==="reset_pill"){
      const rp=(s.resetPills||0)+(item.count||1);
      return{...s,inventory,resetPills:rp,log:[...s.log.slice(-60),{id:uid(),msg:"🔮 Attunement Stone stored!",cls:"merge"}]}}
    // Skill book
    if(item.subtype==="skillbook"&&martial){
      const ti=item.tier-1;const mv=martial.moves[ti];if(!mv)return s;
      // Consume 1 from stack
      if((item.count||1)>1){inventory=s.inventory.map((x,i)=>i===idx?{...x,count:x.count-1}:x)}
      else{inventory=[...s.inventory];inventory.splice(idx,1)}
      const newLv=(mv.skillLv||0)+1;if(newLv>15)return{...s,log:[...s.log.slice(-60),{id:uid(),msg:'⚠ Skill already max +15',cls:'sys'}]};const upd={...mv,skillLv:newLv,power:+(mv.power*1.08).toFixed(3)};
      // Check skill branch
      // v1.0.3 (option B): fused T2 arts use the T2 branch table; T1 arts use their school's table
      const brTable=martialBranches(martial);
      if(brTable?.[ti]?.[newLv]){
        setSkillBranch({skillName:mv.name,tier:ti,level:newLv,branches:brTable[ti][newLv],base:upd,art:martial});   // v1.1.2b: the skill as it is after this level
        const nm=[...martial.moves];nm[ti]=upd;
        return{...s,inventory,martial:{...martial,moves:nm},log:[...s.log.slice(-60),{id:uid(),msg:`📗 ${mv.name} +${newLv}`,cls:"merge"}]}}
      const nm=[...martial.moves];nm[ti]=upd;SFX.equip();
      return{...s,inventory,martial:{...martial,moves:nm},log:[...s.log.slice(-60),{id:uid(),msg:`📗 ${mv.name} +${newLv}`,cls:"merge"}]}}
    // Stackable handling
    if(item.stackable){if((item.count||1)>1)inventory=s.inventory.map((x,i)=>i===idx?{...x,count:x.count-1}:x).filter(x=>x);
      else{inventory=[...s.inventory];inventory.splice(idx,1)}}
    else{inventory=[...s.inventory];inventory.splice(idx,1)}
    if(item.type==="equip"){
      const si=EQUIP_SLOTS.findIndex(sl=>sl.id===item.slot);
      if(si>=0){const old=equips[si];equips[si]=item;if(old)inventory.push(old)}}
    else if(item.type==="martial"){// v1.1.3g: a lock never stops wearing or taking off
    if(martial)inventory.push(martial);martial=item}
    else return s;
    // v6.6.5: Track achievements
    const ach={...(s.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};
    if(item.type==="martial")ach.arts=(ach.arts||0)+1;
    const cl=s.cl||1;const maxHp=calcMaxHp(equips,s.stage,cl,s.buffs,s.mastery);
    SFX.equip();
    return{...s,equips,martial,inventory,maxHp,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp)),achievements:ach,
      log:[...s.log.slice(-60),{id:uid(),msg:`✦ Equipped ${gearLabel(item)}`,cls:"sys"}]}
    }),[]);  const doUneqEquip=useCallback(i=>setRun(s=>{if(s.phase==="combat")return s;const equips=[...s.equips];const e=equips[i];if(!e)return s;
    equips[i]=null;const maxHp=calcMaxHp(equips,s.stage,s.cl||1,s.buffs,s.mastery);
    return{...s,equips,maxHp,hp:Math.max(1,Math.min(s.hp,maxHp)),inventory:[...s.inventory,e]}}),[]);
  // v1.1.4c: all gear off with one click, and on again with a second one as long as every piece is still in the bag
  const offRef=useRef(null);const doUneqAll=useCallback(()=>setRun(s=>{if(s.phase==="combat"||!s.equips.some(Boolean))return s;offRef.current=s.equips.map(e=>e&&e.id);
    const equips=s.equips.map(()=>null),maxHp=calcMaxHp(equips,s.stage,s.cl||1,s.buffs,s.mastery);return{...s,equips,maxHp,hp:Math.max(1,Math.min(s.hp,maxHp)),inventory:[...s.inventory,...s.equips.filter(Boolean)]}}),[]);
  const doWearBack=useCallback(()=>{SFX.equip();setRun(s=>{const ids=offRef.current;if(s.phase==="combat"||!ids||s.equips.some(Boolean))return s;const by=new Map(s.inventory.map(x=>[x.id,x])),equips=ids.map(id=>id&&by.get(id)||null),on=new Set(ids);
    const maxHp=calcMaxHp(equips,s.stage,s.cl||1,s.buffs,s.mastery);return{...s,equips,maxHp,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp)),inventory:s.inventory.filter(x=>!on.has(x.id))}})},[]);
  // v1.1.6i: the other loadout goes on
  const doKit=useCallback(n=>{const s=run;if(!s||s.phase==="combat"||kitNo(s)===n)return;const r=swapKit(returnMergeSlots(s));setRun(x=>x&&x.phase!=="combat"&&kitNo(x)!==n?swapKit(returnMergeSlots(x)).s:x);SFX.equip();setUpgradeTarget(null);
    if(r.first)flash("Loadout 2 starts as a copy of loadout 1. Change any piece or art and it stays in loadout 2",5200);else if(r.gone)flash(`${r.gone} pieces of this loadout are gone; you keep what you wore`,4200)},[run]);
  const inKit=item=>{if(!run||!item||!kitIds(run).has(item.id))return false;flash(`This belongs to loadout ${3-kitNo(run)}, so it cannot be taken apart`,2600);return true};
  const doUneqMartial=useCallback(()=>setRun(s=>{if(!s.martial)return s;return{...s,inventory:[...s.inventory,s.martial],martial:null,log:[...s.log.slice(-60),{id:uid(),msg:"📜 Martial unequipped — using basic Action",cls:"sys"}]}}),[]);

  // v6.3: Fix — upgrade milestone actually increases substat value
  const doUpgradeEquip=useCallback(si=>setRun(s=>{
    if(s.phase==="combat")return s;const e=s.equips[si];if(!e)return s;
    const cfg=RARITY_CONFIG[e.rarity];if(!cfg||e.level>=cfg.maxLv)return s;
    const cost=DUST_COST[e.level+1];if((s.dustStore[e.slot]||0)<cost)return s;
    const upd=upGear(e),nLv=e.level+1;if(!upd)return s;   // the rolls: engine/source.js
    const equips=[...s.equips];equips[si]=upd;const dustStore={...s.dustStore,[e.slot]:(s.dustStore[e.slot]||0)-cost};
    const maxHp=calcMaxHp(equips,s.stage,s.cl||1,s.buffs,s.mastery);
    return{...s,equips,dustStore,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp)),maxHp,
      log:[...s.log.slice(-60),{id:uid(),msg:`⬆ ${gearLabel(e)} +${nLv}`,cls:"sys"}]}}),[]);

  // v1.0.1: one code path for gear in an equip slot or in the inventory
  // loc = {source:"equip", idx:slot} | {source:"inv", idx:inventoryIndex}
  const doEnhanceAt=useCallback(loc=>setRun(s=>{
    if(s.phase==="combat"||!loc)return s;
    const e=loc.source==="equip"?s.equips[loc.idx]:s.inventory[loc.idx];
    if(!e||e.type!=="equip"||e.level<15||e.enhanced)return s;
    if(!s.inventory.some(x=>x.subtype==="enhance_stone"))return s;
    const cost=enhanceCost(e);if(invCount(s.inventory,"enhance_stone")<cost)return s;
    const upd={...e,enhanced:true,cp:Math.round(e.cp*1.15)};   // v1.1.4: the +8% is added when the lines are read
    const placed=placeGear(s,loc,upd);let inv=placed.inventory;for(let i=0;i<cost;i++)inv=consumeStack(inv,"enhance_stone");
    SFX.fuse();
    const maxHp=calcMaxHp(placed.equips,s.stage,s.cl||1,s.buffs,s.mastery);
    // v6.6.5: Track enhances
    const ach={...(s.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};ach.enhances=(ach.enhances||0)+1;
    return{...s,equips:placed.equips,inventory:inv,maxHp,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp)),achievements:ach,
      log:[...s.log.slice(-60),{id:uid(),msg:`💎 Enhanced ${gearLabel(upd)}!`,cls:"merge"}]};
  }),[]);
  const doReforgeAt=useCallback((loc,subIdx,newKey)=>setRun(s=>{
    if(s.phase==="combat"||!loc)return s;
    const e=loc.source==="equip"?s.equips[loc.idx]:s.inventory[loc.idx];
    if(!canReforge(e,subIdx,newKey))return s;
    if(!s.inventory.some(x=>x.subtype==="reforge_stone"))return s;
    const upd=rfGear(e,subIdx,newKey);   // v1.1.4: by the quality of the line (see reforgeRange)
    const placed=placeGear(s,loc,upd);const inv=consumeStack(placed.inventory,"reforge_stone");
    SFX.fuse();
    const maxHp=calcMaxHp(placed.equips,s.stage,s.cl||1,s.buffs,s.mastery);
    return{...s,equips:placed.equips,inventory:inv,maxHp,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp)),
      log:[...s.log.slice(-60),{id:uid(),msg:`🔄 Reforged ${gearLabel(upd)} sub!`,cls:"merge"}]};
  }),[]);
  const doEnhance=useCallback(si=>doEnhanceAt({source:"equip",idx:si}),[doEnhanceAt]);
  const doReforge=useCallback((si,subIdx,newKey)=>doReforgeAt({source:"equip",idx:si},subIdx,newKey),[doReforgeAt]);
  const doUpgradeInv=useCallback((invIdx)=>setRun(s=>{
    if(s.phase==="combat")return s;const item=s.inventory[invIdx];
    if(!item||item.type!=="equip")return s;
    const cfg=RARITY_CONFIG[item.rarity];if(!cfg||item.level>=cfg.maxLv)return s;
    const cost=DUST_COST[item.level+1];if((s.dustStore[item.slot]||0)<cost)return s;
    const upd=upGear(item),nLv=item.level+1;if(!upd)return s;
    const inv=[...s.inventory];inv[invIdx]=upd;
    const dustStore={...s.dustStore,[item.slot]:(s.dustStore[item.slot]||0)-cost};
    return{...s,inventory:inv,dustStore,log:[...s.log.slice(-60),{id:uid(),msg:`⬆ ${gearLabel(upd)} +${nLv}`,cls:"sys"}]};
  }),[]);
  const doBulkUp=useCallback((ids,to,n)=>{setRun(s=>s.phase==="combat"?s:bulkUpgrade(s,ids,to));SFX.fuse();flash(`${n} pieces upgraded`)},[flash]);
  const doToggleLock=useCallback(si=>setRun(s=>{
    const e=s.equips[si];if(!e)return s;const equips=[...s.equips];equips[si]={...e,locked:!e.locked};return{...s,equips}}),[]);
  // v6.4.4.2: Toggle lock for inventory items
  // v6.6.5: Lock martial arts
  const doToggleLockMartial=useCallback(()=>{
    setRun(s=>{if(!s||!s.martial)return s;
      return{...s,martial:{...s.martial,locked:!s.martial.locked},
        log:[...s.log.slice(-60),{id:uid(),msg:s.martial.locked?"🔓 Art unlocked":"🔒 Art locked",cls:"sys"}]}})
  },[]);
  const doToggleLockInv=useCallback(idx=>setRun(s=>{
    const item=s.inventory[idx];if(!item)return s;
    const inventory=[...s.inventory];inventory[idx]={...item,locked:!item.locked};
    return{...s,inventory}}),[]);

  const doDismantle=useCallback(idx=>setRun(s=>{
    if(s.phase==="combat")return s;const item=s.inventory[idx];if(!item||item.locked||kitIds(s).has(item.id))return s;
    return takeApart({...s,inventory:s.inventory.filter((_,i)=>i!==idx)},[item])}),[]);

  // v6.3: Bulk sell up to mythic
  // v1.1.1b: exactly the pieces the clean-up bar counted; locked ones never
  const doBulkSell=useCallback(idList=>setRun(s=>{if(s.phase==="combat")return s;const own=kitIds(s),ids=new Set(idList.filter(id=>!own.has(id)));
    const out=s.inventory.filter(it=>ids.has(it.id)&&!it.locked&&(it.type==="equip"||it.type==="martial")),go=new Set(out.map(x=>x.id));
    return takeApart({...s,inventory:s.inventory.filter(it=>!go.has(it.id))},out)}),[]);

  const selMerge=useCallback(slot=>setRun(s=>({...s,selMergeSlot:slot})),[]);
  const cancMerge=useCallback(()=>setRun(s=>{const ret=[];if(s.mergeA)ret.push(s.mergeA);if(s.mergeB)ret.push(s.mergeB);
    return{...s,mergeA:null,mergeB:null,selMergeSlot:null,inventory:ret.length?[...s.inventory,...ret]:s.inventory}}),[]);
  const pickMerge=useCallback(idx=>setRun(s=>{
    if(s.selMergeSlot===null)return s;const item=s.inventory[idx];if(!item||item.type!=="martial")return s;
    const why=fusionBlock(item);if(why)return{...s,selMergeSlot:null,log:[...s.log.slice(-60),{id:uid(),msg:`⚠ ${why}`,cls:"sys"}]};
    const inventory=[...s.inventory];inventory.splice(idx,1);const slotIsA=s.selMergeSlot===0;
    const displaced=slotIsA?s.mergeA:s.mergeB;if(displaced)inventory.push(displaced);
    return{...s,mergeA:slotIsA?item:s.mergeA,mergeB:slotIsA?s.mergeB:item,inventory,selMergeSlot:null}}),[]);
  const doFuse=useCallback(()=>setRun(s=>{
    if(s.phase==="combat"||!s.mergeA||!s.mergeB)return s;
    const r=fuseArts(s.mergeA,s.mergeB);
    // v1.0.7: only the 8% roll consumes both arts; a refused fusion puts them back in the library
    if(!r.success&&!r.failed)return{...returnMergeSlots(s),log:[...s.log.slice(-60),{id:uid(),msg:`⚠ ${r.log}`,cls:"sys"}]};
    if(!r.success)return{...s,mergeA:null,mergeB:null,selMergeSlot:null,log:[...s.log.slice(-60),{id:uid(),msg:r.log,cls:"sys"}]};
    let inventory=[...s.inventory],martial=s.martial;
    if(martial&&martial.id===s.mergeA.id)martial=r.result;else inventory=[...inventory,r.result];
    // v6.6.5: Track fusions
    const ach={...(s.achievements||{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:0})};ach.fusions=(ach.fusions||0)+1;
    const kit=s.kit&&[s.mergeA.id,s.mergeB.id].includes(s.kit.art)?{...s.kit,art:r.result.id}:s.kit;   // v1.1.6i: the other loadout follows its art into the fusion
    return{...s,kit,martial,inventory,mergeA:null,mergeB:null,selMergeSlot:null,achievements:ach,log:[...s.log.slice(-60),{id:uid(),msg:`⚗ ${r.log}`,cls:"merge"}]}}),[]);

  const doTarget=useCallback(idx=>setRun(s=>s.replay?s:{...s,targetIdx:idx}),[]);
  // v1.1.4: the blessing tree. bless = null | {rankUp: the rank being reached, if any}
  const doBreakthrough=useCallback(()=>{if(!run||run.mode==="season"||run.mode==="pvp")return;const cl=run.cl||1;if(cl%10!==0||cl>=MAX_CHAR_LV)return;const rank=REALM_RANK(cl);
    if(!(run.pills||[]).some(p=>p.rank===rank))return;TEL.l2("break",run.charId,{cl});setBless({rankUp:rank+1})},[run]);
  const doPickBless=useCallback((id,rankUp)=>{setRun(s=>{if(!s||(s.phase==="combat"&&!rankUp)||s.mode==="season"||s.mode==="pvp")return s;let cl=s.cl||1,pills=s.pills,log=s.log,exp=s.exp;const n=BLESS_MAP[id];if(!n)return s;
      if(rankUp){const rank=REALM_RANK(cl);const i=(s.pills||[]).findIndex(p=>p.rank===rank);if(i<0||cl%10!==0||n.tier!==rank+1)return s;
        pills=[...s.pills];pills.splice(i,1);cl++;exp=0;SFX.levelUp();
        log=[...log.slice(-60),{id:uid(),msg:`🌟 BREAKTHROUGH! → ${REALMS[REALM_RANK(cl)]}`,cls:"merge"},{id:uid(),msg:`✦ ${n.name}`,cls:"merge"}]}
      const buffs=pickBlessing(s.buffs,id);const maxHp=calcMaxHp(s.equips,s.stage,cl,buffs,s.mastery);
      return{...s,buffs,cl,pills,exp,log,maxHp,hp:Math.max(1,Math.min(maxHp,s.hp+(maxHp-s.maxHp)))}});if(rankUp)setBless(null)},[]);
  const doPickSkillBranch=useCallback(branch=>{if(!skillBranch)return;
    setRun(s=>{if(!s||!s.martial)return s;const ti=skillBranch.tier;const mv=s.martial.moves[ti];if(!mv)return s;
      const upgraded={...branch.f(mv),br:{...(mv.br||{}),[mv.skillLv||0]:branch.n}};const nm=[...s.martial.moves];nm[ti]=upgraded;   // v1.1.1: the pick is kept for the hero card
      return{...s,martial:{...s.martial,moves:nm},log:[...s.log.slice(-60),{id:uid(),msg:`⚡ ${mv.name} → ${branch.n}: ${branchText(branch,mv)}`,cls:"merge"}]}});
    setSkillBranch(null);SFX.levelUp()},[skillBranch]);

  const doAutoToggle=useCallback(()=>setRun(s=>s.replay?s:{...s,autoMode:!s.autoMode}),[]);
  const doAutoSpeed=useCallback(sp=>{setSpeedPref(sp);setRun(s=>({...s,autoSpeed:sp}))},[]);
  // v1.0.5: one Skill Settings panel replaces the GOAP / Manual switch (the plan is stored on the equipped art)
  const[showSkillPlan,setShowSkillPlan]=useState(false);
  const setSkillPlan=useCallback(plan=>setRun(s=>s&&s.martial?{...s,martial:{...s.martial,plan}}:s),[]);

  // v6.3: Auto-equip based on priorities
  // v1.0.9: Gear Advisor applies a previewed loadout; Undo puts the previous one back
  const advUndo=useRef(null);
  const doApplyLoadout=useCallback(newEq=>{if(!run||run.phase==="combat")return;TEL.l2("advisor",run.charId,{cl:run.cl||1,stage:run.stage||0});advUndo.current={equips:run.equips,inventory:run.inventory};
    setRun(s=>{if(!s||s.phase==="combat")return s;const pool=new Map([...s.equips.filter(Boolean),...s.inventory].map(x=>[x.id,x]));
      const eq=newEq.map((x,i)=>x?(pool.get(x.id)||s.equips[i]):null);const ids=new Set(eq.filter(Boolean).map(x=>x.id));
      const inv=s.inventory.filter(it=>!ids.has(it.id));s.equips.forEach(old=>{if(old&&!ids.has(old.id))inv.push(old)});
      const maxHp=calcMaxHp(eq,s.stage,s.cl||1,s.buffs,s.mastery);
      return{...s,equips:eq,inventory:inv,maxHp,hp:Math.max(1,Math.min(s.hp+(maxHp-s.maxHp),maxHp))}});SFX.equip()},[run]);
  const doUndoLoadout=useCallback(()=>{const u=advUndo.current;if(!u)return;advUndo.current=null;
    setRun(s=>{if(!s||s.phase==="combat")return s;const maxHp=calcMaxHp(u.equips,s.stage,s.cl||1,s.buffs,s.mastery);
      return{...s,equips:u.equips,inventory:u.inventory,maxHp,hp:Math.max(1,Math.min(s.hp,maxHp))}})},[]);

  const doChangeElem=useCallback(newElemId=>{
    setRun(s=>{if(!s||s.phase==="combat")return s;
      if((s.resetPills||0)<=0)return{...s,log:[...s.log.slice(-60),{id:uid(),msg:'⚠ No Attunement Stones',cls:'sys'}]};
      const newElem=ELEM_MAP[newElemId];if(!newElem)return s;
      if(newElemId===s.elemId)return s;
      const fl2={...(s.factionLevels||{fire:0,water:0,wood:0,earth:0,metal:0})};const inheritLv=Math.max(0,fl2[newElemId]||0);return{...s,elemId:newElemId,elem:newElem,masteryLv:inheritLv,masteryExp:0,factionLevels:fl2,mastery:getMasteryBonuses(newElemId,inheritLv),
        resetPills:(s.resetPills||0)-1,
        log:[...s.log.slice(-60),{id:uid(),msg:`🔮 Path changed to ${newElem.icon} ${newElem.name}!`,cls:"merge"}]}});
    setShowElemChange(false)},[]);

  const doSkill=useCallback(mi=>{if(run?.replay)return;   // a battle being watched plays by itself
    playAnim(mi===0?"attacking":"casting");
    if(run?.martial?.moves[mi])setCastFx({move:run.martial.moves[mi]});setTimeout(()=>setCastFx(null),900/getSpeedPref());
    setRun(s=>{if(s.phase!=="combat"||s.phase==="transition"||s.pCR<100)return s;return executeSkill(s,mi)})},[run]);

  const doNext=useCallback(()=>setRun(s=>{const n=nextWave(s);if(n.phase==="transition"){setShowTransition({stage:n.stage,mode:n.mode});SFX.boss()}return n}),[]);
  // v1.1.3e: after the boss of a Hunt there is no next wave — the hunt is complete at once, with Replay and Main menu
  useEffect(()=>{if(run&&(run.mode?.startsWith?.("hunt_")&&!run.farm)&&run.phase==="loot_ready"&&run.wave>=run.tw)doNext()},[run?.phase,run?.wave,doNext]);

  const collectLoot=useCallback(()=>setRun(s=>s.phase==="loot"?takeLoot(s):s),[]);
  // v1.0.9: collect without a window unless the drop is rare (see the Loot window setting); a short note says what came in
  // v1.1.0: the window only opens on the Battle tab with Auto off; on other tabs (or with Auto on) loot is collected with a note,
  // so an old wave window can no longer wait behind another tab and pop up later
  const lootWin=!!run&&run.phase==="loot"&&lootNeedsWindow(run.pendingLoot,lootPop)&&!run.farm&&screen==="run"&&tab==="battle"&&!run.autoMode;
  useEffect(()=>{if(!run||run.phase!=="loot"||lootWin||run.farm)return;
    const n=(run.pendingLoot||[]).length;const best=[...(run.pendingLoot||[])].sort((a,b)=>RARITIES.indexOf(b.rarity)-RARITIES.indexOf(a.rarity))[0];
    const rare=best&&RARITIES.indexOf(best.rarity)>=RARITIES.indexOf("legend");
    const cut=(run.pendingLoot||[]).filter(x=>autoApart(run,x)).length;collectLoot();if(rare)SFX.rare();else if(n)SFX.loot();
    flash(`+${run._lootExp||0} EXP${n?` · ${n} item${n>1?"s":""}`:""}${cut?` · ${cut} taken apart`:""}${rare?` · ★ ${gearLabel(best)}`:""}`)},[run?.phase,run?.pendingLoot,lootWin,collectLoot,flash]);

  // Auto-combat
  useEffect(()=>{
    if(!run||run.phase!=="combat"||run.pCR>=100||run.autoMode)return;
    var t=setTimeout(()=>{setRun(s=>{
      if(!s||s.phase!=="combat"||s.pCR>=100)return s;
      var r=resolveEnemyPhase(s);return r.phase==="combat"?checkCleared(r):r;
    })},run.autoSpeed===2?150:300);return()=>clearTimeout(t);   // v1.1.3b: 2× also counts when you fight by hand
  },[run?.phase,run?.pCR,run?.autoMode]);

  // v1.1.6d: a series runs by itself, without the battlefield: as many actions as time has passed for (one every 180 ms, the pace of Auto at 2×). A tab out of sight gets
  // fewer beats from the browser and catches up at the next one, at most five minutes at a time. No sounds; what it brings stands in the small window (ui/series.jsx)
  const farmOn=!!run&&!!run.farm&&screen==="run"&&!["farm_done","dead"].includes(run.phase);
  useEffect(()=>{if(!farmOn)return;let t=performance.now();const id=setInterval(()=>{const now=performance.now(),n=Math.min(1600,Math.floor((now-t)/180));if(n<1)return;t=now-t>3e5?now:t+n*180;
      setRun(s=>{if(!s||!s.farm)return s;let x=s;_battleSeed=s.bt?s.bt.sd:_battleSeed;hush(()=>{for(let i=0;i<n&&x.phase!=="farm_done"&&x.phase!=="dead";){const free=x.phase==="loot";x=stepRun(x,autoChoose,takeLoot);if(!free)i++}});return x})},200);return()=>clearInterval(id)},[farmOn]);

  useEffect(()=>{if(!run?.autoMode||run.farm)return;const delay=run?.autoSpeed===2?180:400;
    let pending=false;
    const id=setInterval(()=>{
      if(pending)return;pending=true;
      setRun(s=>{
      pending=false;
      if(!s||!s.autoMode||s.phase==="transition")return s;
      if(s.phase==="loot")return takeLoot(s);
      if(s.phase!=="combat")return s;
      if(s.pCR<100){var er=resolveEnemyPhase(s);return er.phase==="combat"?checkCleared(er):er}
      const aliveIdx=s.enemies.map((e,i)=>e.hp>0?i:-1).filter(i=>i>=0);
      if(aliveIdx.length===0)return checkCleared(s);
      if(s.replay){const mi=+s.replay.acts[(s.sea.acts||"").length],n=mi>=0?executeSkill(s,mi):s;return n===s?{...s,phase:"season_end",autoMode:false,seaResult:{dmg:seasonDmg(s),turns:s._playerTurns||0}}:n}
      const ac=autoChoose(s);
      return executeSkill({...s,targetIdx:ac.targetIdx},ac.mi)})},delay);return()=>clearInterval(id)},[run?.autoMode,run?.autoSpeed,!!run?.farm]);

  useEffect(()=>{if(run?.martial)SFX.prepare(run.martial);if(run?.ghost?.martial)SFX.prepare(run.ghost.martial)},[run?.martial?.id,run?.ghost?.martial?.id]);
  useEffect(()=>{SFX.duck(run&&run.phase==="dead"?0.35:1)},[run?.phase]);
  // v1.1.0: sounds for what happens in a fight, read from the state changes
  const sndRef=useRef({});
  const farmTold=f=>{if(!f.n)return;TEL.l2("stage",f.cid,{mode:f.mode||"endless",stage:f.stage,sec:Math.max(1,Math.round(f.sec/f.n)),hpLost:Math.round(100*(1-f.low)),tries:0,...f.info,farm:f.n});f.n=0;f.sec=0;f.low=1};
  useEffect(()=>{if(!run||run.mode==="camp"){if(sndRef.current.farm)farmTold(sndRef.current.farm);sndRef.current={};return}const o=sndRef.current;
    const loud=!run.farm;if(loud&&o.wave!=null&&run.stage===o.stage&&run.wave!==o.wave&&run.wave===run.tw)SFX.boss();
    const his=loud&&o.sk&&run.ghost?.martial&&skillUsed(run.ghost.martial.moves,o.sk,run._fx?.sk?.e),foe=his&&skillPic(his);if(foe)SFX.rival(foe,skillSub(his));
    else if(loud&&o.hp!=null&&run.hp<o.hp&&run.stage===o.stage&&run.wave===o.wave)SFX.hurt();
    const dead=(run.enemies||[]).filter(e=>e.hp<=0).length;if(loud&&o.dead!=null&&dead>o.dead&&run.wave===o.wave)SFX.kill();
    if(o.phase!==run.phase){if(run.phase==="dead")SFX.die();else if(run.phase==="farm_done")SFX.wave();else if(!loud);else if(run.phase==="loot"||(run.phase==="loot_ready"&&o.phase==="combat"))SFX.wave();
      else if(run.phase==="transition")SFX.stage();else if(run.phase==="victory")SFX.levelUp()}
    if(o.cl!=null&&run.cl>o.cl)SFX.levelUp();
    // v1.1.0 play data (level 2): a stage's time, HP lost and tries; falls
    const tel=o.tel||{};
    if(run.phase==="combat"&&(tel.stage!==run.stage||tel.mode!==run.mode))Object.assign(tel,{stage:run.stage,mode:run.mode,t0:Date.now(),minHp:run.hp,tries:tel.fk===run.mode+run.stage+(run.huntDiff||0)?tel.fn||0:0});
    if(run.phase==="combat"&&tel.t0)tel.minHp=Math.min(tel.minHp??run.hp,run.hp);
    // v1.1.2d: a stage counts as cleared the moment its last wave falls (the Stages counter goes up), not when the next stage starts,
    // so a player who goes to the main menu right after clearing a stage still logs it (Endless 20 was never logged that way)
    const stc=run.achievements?.stages||0;
    const doneStage=tel.t0&&tel.stage!=null&&(run.stage>tel.stage||run.phase==="victory"||run.phase==="hunt_complete"||(o.stc!=null&&stc>o.stc&&run.stage===tel.stage));
    const sendCopy=ch=>{const cp=ch?{...runToPlayer(run),boardChain:ch}:runToPlayer(run);setTimeout(()=>BOARD.cloud(cp,false,true),4000)};   // v1.1.3c: the copy for the recovery code, after the board has the clear
    // v1.1.6: a series is told as one line when it ends (farmTold). The clear log of the board gets its first win and the first win after a change of gear or art,
    // so what the hero wears always counts as "seen in a clear"
    const lap=run.farm&&o.stc!=null&&stc>o.stc?stc-o.stc:0;if(o.farm&&(o.farm.id!==run.farm?.id||run.phase==="dead"))farmTold(o.farm);
    const fm=run.farm?(o.farm&&o.farm.id===run.farm.id?o.farm:{id:run.farm.id,cid:run.charId,stage:run.stage,mode:run.mode,n:0,sec:0,low:1,t0:Date.now()}):null;
    if(fm){if(run.phase==="combat"){fm.low=Math.min(fm.low,run.hp/Math.max(1,run.maxHp));if(!fm.t0)fm.t0=Date.now()}
      if(lap){fm.n+=lap;fm.sec+=(Date.now()-fm.t0)/1000;fm.t0=0;fm.info={art:run.martial?.schoolId||"",cl:run.cl||1,cp:powerOf(run),auto:!!run.autoMode,sp:2,...(run.mode.startsWith("hunt_")?{diff:run.huntDiff||0}:{})};if(run.farm.done>=run.farm.n)farmTold(fm)}}
    const build=lap?cardHash(heroCard(runToPlayer(run))):null,newBuild=!!build&&(build!==fm.build||fm.bn<2);if(newBuild){fm.bn=build===fm.build?fm.bn+1:1;fm.build=build}   // v1.1.6b: the first two wins, not one: when the chain of clears was broken the server passes over the first one, and the gear stayed unknown for the whole series
    const doneOne=doneStage&&!run.farm;
    if(doneOne&&run.mode!=="pvp"&&run.mode!=="season"&&!(tel.mode==="endless"&&BOARD.on()))sendCopy();
    if((doneOne||newBuild)&&tel.mode==="endless"&&BOARD.on()&&run.mode==="endless"){const ch=BOARD.clear(runToPlayer(run),tel.stage);setRun(s=>s&&s.charId===run.charId?{...s,boardChain:ch}:s);sendCopy(ch);
      // a new season best of a hero that stands on the board updates the entry (the server allows one update per 10 minutes)
      // v1.1.2c: the first clear of stage 20+ enters the hero; a new season best updates it (the server allows one update per 10 minutes)
      const pub=BOARD.published(run.charId);const isNew=!pub||pub.season!==PVP_SEASON;
      // v1.1.5: a new hero and a new faction go up at once, new bests at most every ten minutes; opening the board always brings the entry up to date
      const since=Date.now()-BOARD.lastPub(run.charId);
      if(tel.stage>=PVP_RULES.boardFrom&&(isNew?TEL.agreedVer(2)>="1.1.2c":pub.elem!==run.elemId)&&since>3e3&&!BOARD.pubHeld())
        {const pp={...runToPlayer(run),boardChain:ch};
        setTimeout(()=>BOARD.publish(pp).then(j=>{if(j?.ok&&isNew)flash("Your hero now stands on the Hero Board");
          else if(j?.error==="rate"&&j.wait<15e3)setTimeout(()=>BOARD.publish(pp),j.wait+300)}),1500)}}
    if(doneOne){TEL.l2("stage",run.charId,{mode:tel.mode,stage:tel.stage,sec:Math.round((Date.now()-tel.t0)/1000),hpLost:Math.round(100*(1-(tel.minHp||0)/Math.max(1,run.maxHp||1))),
        art:run.martial?.schoolId||"",cl:run.cl||1,cp:powerOf(run),auto:!!run.autoMode,sp:run.autoSpeed||1,tries:tel.tries||0,...(run.mode.startsWith("hunt_")?{diff:run.huntDiff||0}:{})});tel.t0=0}
    if(o.phase!==run.phase&&run.phase==="dead"){TEL.death(run.charId);{const k=run.mode+run.stage+(run.huntDiff||0);tel.fn=tel.fk===k?(tel.fn||0)+1:1;tel.fk=k}tel.t0=0;tel.stage=null;   // v1.1.4: falls on a stage are counted again (the count was always 0)
     
      TEL.again("death",run.charId,{mode:run.mode,stage:run.stage,wave:run.wave,boss:run.wave===run.tw,auto:!!run.autoMode,cl:run.cl||1})}
    SFX.see(run);sndRef.current={sk:run._fx?.sk?.e,stage:run.stage,wave:run.wave,hp:run.hp,dead,phase:run.phase,cl:run.cl,tel,stc,farm:fm}},[run]);
  // v1.1.0 play data (level 1): play time while the game is in view, and a short summary every 10 minutes and when the tab is left
  useEffect(()=>{if(!runOver||!run.farm||tab==="battle")return;const f=run.farm;flash(run.phase==="dead"?`Fallen after ${f.done} of ${f.n} wins`:f.done?farmPlace(run,f.done):"Series stopped",3200);leaveRef.current(tab,true)},[runOver,tab]);   // after the effect above has written the last battle down
  const telP=useRef(null);telP.current=run&&run.mode!=="camp"?runToPlayer(run):(hubPlayer||player);
  useEffect(()=>{let n=0;const id=setInterval(()=>{const p=telP.current;if(!p||document.hidden)return;TEL.tick(p.charId,30);if(++n%20===0)TEL.l1(p)},30000);
    const vis=()=>{if(document.hidden&&telP.current){TEL.l1(telP.current);if(TEL.dueEv())TEL.flush()}};document.addEventListener("visibilitychange",vis);
    return()=>{clearInterval(id);document.removeEventListener("visibilitychange",vis)}},[]);
  // v1.1.6d: the next ticket reaches the hero wherever it is; every half a minute the game asks itself whether the parcel should go
  useEffect(()=>BOARD.onTicket((cid,j,sent)=>{const put=p=>p&&p.charId===cid?{...p,tk:takeTicket(p.tk,j,sent)}:p;setPlayer(put);setPausedRun(put);setRun(r=>r&&(r.mode==="pvp"||r.mode==="season")?r:put(r));if(pvpHome.current)pvpHome.current=put(pvpHome.current)}),[]);
  useEffect(()=>{const go=()=>BOARD.tick(telP.current),a=setTimeout(go,2500),id=setInterval(go,30e3);return()=>{clearTimeout(a);clearInterval(id)}},[]);
  const[barred,setBarred]=useState(null);const barSeen=useRef(null);const[oddAsk,setOddAsk]=useState(null);const oddSeen=useRef(null);const[s2,setS2]=useState(false);const[won,setWon]=useState(false);
  useEffect(()=>{const see=()=>{const cid=telP.current?.charId,w=cid&&BOARD.off(cid);if(w&&!["progress","network"].includes(w)&&barSeen.current!==cid){barSeen.current=cid;setBarred(w)}
    const o=cid&&!w&&BOARD.odd(cid);if(o&&oddSeen.current!==cid){oddSeen.current=cid;setOddAsk(o)}};see();return BOARD.onOff(see)},[player?.charId]);
  // v1.1.6h: the game opens with the agreement to share play data (TelGate). It is kept in this browser, so a server that is away keeps nobody out
  const[agreed,setAgreed]=useState(()=>TEL.netOk());const[showData,setShowData]=useState(false);const[showFb,setShowFb]=useState(false);
  const quiet=screen==="menu"&&hubPlayer&&!showMenu&&!askDel&&!barred&&!oddAsk&&!moved&&!showChangelog;   // room for news on the main menu
  useEffect(()=>{if(!quiet||s2||won||!S2NEWS.due(hubPlayer))return;const t=setTimeout(()=>{S2NEWS.seen();setS2(true)},2600);return()=>clearTimeout(t)},[quiet,s2,won,hubPlayer]);
  useEffect(()=>{if(!quiet||seaLeft()>0)return;let on=true;const t=setTimeout(()=>BOARD.finale(hubPlayer.charId).then(w=>{if(on&&w)setWon(true)}),1500);return()=>{on=false;clearTimeout(t)}},[quiet,hubPlayer?.charId]);
  const agree=()=>{const p=hubPlayer||player;TEL.consentAll(true,{best:p?.achievements?.endlessBest||0,story:!!p?.storyCleared});TEL.l1(p);setAgreed(true);if(p)BOARD.sync(p,{now:1})};
  // the hero stays in the browser; everything on the server goes. The game closes to its first question
  const stopAll=()=>{const p=hubPlayer||player,bar=!!p&&BOARD.shutNow(p.charId);BOARD.forgetLocal();setPlayer(q=>q&&{...q,tk:null});setPausedRun(null);TEL.forget(bar).then(ok=>{setShowData(false);setAgreed(false);flash(ok?"Your data was deleted from the server":"The server cannot be reached. Your data is deleted as soon as you open the game again",5000)})};
  const fbCtx={info:{v:CHANGE_LOGS[0].ver,w:window.innerWidth,h:window.innerHeight,lang,screen,mode:run?.mode||"",stage:run?.stage||0,wave:run?.wave||0,cl:(hubPlayer||player)?.cl||0},
    save:()=>{try{return JSON.stringify({...(run&&run.mode!=="camp"?runToPlayer(run):(hubPlayer||player)),saveVersion:SAVE_VERSION})}catch(e){return null}}};
  useEffect(()=>{if(screen==="menu"&&player){clearTimeout(snap.current.t);snap.current.t=0;snap.current.run=null;saveGame(run?.mode==="camp"?runToPlayer(run):player,pausedRun);if(savedPlayer!==player)setSavedPlayer(player)}},[screen,player,pausedRun]);
  useEffect(()=>{if(screen==="menu"&&hubPlayer)BOARD.cloud(hubPlayer)},[screen,hubPlayer]);   // v1.1.6c: what is done on the Character and Martial Arts tabs counts too
  // v1.1.6c: the newest state goes out when the page is hidden or closed, and the game asks whether the hero is still here when it opens and after five minutes away
  const heroId=(run&&run.mode!=="camp"?run.charId:player?.charId)||null;
  useEffect(()=>{if(!heroId)return;movedNo.current=false;let away=0;const mine=hid=>hid===BOARD.hid(heroId);
    const off=BOARD.onMoved(hid=>{if(!mine(hid)||movedNo.current)return;setMoved(true);if(keyRef.current.screen==="run"&&!movedNo.now){movedNo.now=true;flash("This hero is on another device now. What you do here is not saved to the server",6000)}});
    setMoved(BOARD.cloudInfo(heroId).moved);BOARD.where(heroId);
    const go=()=>{const p=telP.current;if(p&&p.charId===heroId)BOARD.leave(p)},vis=()=>{if(document.hidden){away=Date.now();go()}else if(away&&Date.now()-away>=300e3)BOARD.where(heroId)};
    document.addEventListener("visibilitychange",vis);window.addEventListener("pagehide",go);return()=>{off();document.removeEventListener("visibilitychange",vis);window.removeEventListener("pagehide",go)}},[heroId]);

  // v1.1.4e: the hero goes from this browser with its copy, its battle and its achievements, and leaves the Hero Board. Whoever shares play data leaves one nameless copy for the balance
  const doDeleteChar=()=>{const p=hubPlayer||player;if(!p)return;setAskDel(false);clearTimeout(snap.current.t);snap.current={t:0,run:null};
    TEL.l2("choice",p.charId,{c:"delete",stage:p.achievements?.endlessBest||0,cl:p.cl||1});TEL.l1(p);const sent=BOARD.retire(p);wipeHero(p.charId);
    pvpHome.current=null;setPausedRun(null);setRun(null);setPlayer(null);setLastRun(null);setSavedPlayer(null);setSeen(loadSeen());setBless(null);setUpgradeTarget(null);setHubTab("home");setShowMenu(false);setScreen("char_select");
    flash("The character was deleted",2600);sent.then(j=>{if(j&&!j.ok)flash("The character was deleted here. It leaves the Hero Board as soon as the server can be reached",5000)})};
  const inCombat=run?.phase==="combat"||farmLook;
  // v1.0.3: keyboard — 1/2/3 cast skills, Space goes to the next wave (Battle view only)
  const keyRef=useRef({});keyRef.current={screen,tab,run,doSkill,doNext,doHuntReplay,doAutoToggle,setTab:goTab,showMenu,setShowMenu,goHub};codexRef.current={screen,run,goTab,goHub};
  // v1.0.6: Esc closes the top dialog / the ⚙ menu anywhere; Q W E R switch the main tabs during a run
  useEffect(()=>{const h=ev=>{if(ev.target&&/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)&&!(ev.key==="Escape"&&ev.target.type==="checkbox"))return;if(ev.ctrlKey||ev.metaKey||ev.altKey)return;
    if(ev.key==="Escape"){const x=[...document.querySelectorAll("[data-close]")].filter(b=>b.getBoundingClientRect().width>0).pop();
      if(x){ev.preventDefault();x.click()}else if(keyRef.current.showMenu){ev.preventDefault();keyRef.current.setShowMenu(false)}return}
    const k=keyRef.current;
    if(k.screen==="menu"){if(document.querySelector("[data-close]:not(.bag-dx):not([data-dock])"))return;const i=TAB_ROW.indexOf(tabKey(ev));if(i>=0&&HUB_TABS[i]){ev.preventDefault();k.goHub(HUB_TABS[i].k)}return}
    if(k.screen!=="run"||!k.run||k.run.mode==="camp")return;
    if(document.querySelector("[data-close]:not(.bag-dx):not([data-dock])"))return;   // a dialog is open: tab keys wait
    const t=TAB_KEYS[tabKey(ev)];if(t&&tabIn(k.run,t)){ev.preventDefault();k.setTab(t);k.setShowMenu(false)}};
    window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[]);
  useEffect(()=>{const h=ev=>{const k=keyRef.current;if(k.screen!=="run"||k.tab!=="battle"||!k.run)return;
    if(ev.target&&/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName))return;
    if(k.run.replay){if(ev.key===" "&&ev.target?.closest?.(".controls"))ev.preventDefault();return}
    if(["1","2","3"].includes(ev.key)&&k.run.phase==="combat"&&k.run.pCR>=100){const mi=+ev.key-1;const m=k.run.martial?.moves?.[mi]||(mi===0?DEFAULT_S1:null);
      if(m&&!(m.currentCd>0)){ev.preventDefault();k.doSkill(mi)}}
    // v1.1.4d: A is Auto, Space is the way on (next wave, next stage, the same Hunt again). Space never presses the Auto or speed button that was clicked last
    else if(ev.key===" "){const go=k.run.phase==="loot_ready"?k.doNext:k.run.phase==="hunt_complete"?k.doHuntReplay:null;
      if(go||ev.target?.closest?.(".controls")){ev.preventDefault();if(go&&!ev.repeat)go()}}
    else if(ev.code==="KeyA"&&!ev.repeat&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&!document.querySelector("[data-close]")){ev.preventDefault();k.doAutoToggle()}};
    window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[]);

  if(!agreed)return<><PxOpen/><TelGate back={!!(hubPlayer||player||saveIssue)} onYes={agree}/>{toast&&<div className="toast">{toast}</div>}</>;
  const rcvModal=showRcv&&<RecoverModal player={screen==="menu"?hubPlayer:null} replaces={savedPlayer} flash={flash} onClose={()=>setShowRcv(false)} onRestored={applyRestored} onMoved={()=>{setShowRcv(false);setMoved(true)}}/>;
  if(screen==="save_error"&&saveIssue){const keep=()=>{try{localStorage.setItem(brokenKey(),saveIssue.broken)}catch(e){}};
    return<><SaveErrorScreen backup={saveIssue.backup} onRestore={()=>{const p=saveIssue.backup;keep();saveToLS(p);setSaveIssue(null);setPlayer(p);setSavedPlayer(p);setBalNote(takeBalNote());setScreen("menu")}}
      onCode={()=>{keep();setShowRcv(true)}} onNew={()=>{keep();try{localStorage.removeItem(SAVE_KEY)}catch(e){}setSaveIssue(null);setSavedPlayer(null);setScreen("char_select")}}/>{rcvModal}{toast&&<div className="toast">{toast}</div>}</>}
  if(screen==="char_select")return<><PxOpen/><CharSelectModal onStart={onCreateChar} savedPlayer={savedPlayer} onLoadSave={onLoadSave} onRecover={()=>setShowRcv(true)}/>{rcvModal}{eraNote&&<EraModal onClose={()=>{eraNoteDone();setEraNote(false)}}/>}{toast&&<div className="toast">{toast}</div>}</>;
  // v1.0.5 + v1.0.7: the Character and Martial Arts views — shown in a run (tabs W/E) and in the hub (camp run)
  const fresh=kind=>farmOn?<SeriesNew run={run} seen={seenRun} kind={kind} onNew={newLook}/>:null;
  const heroView=run&&(<div className={`grid-hero gh2${heroPane==="stat"?" pane-stat":""}`}>
            <div className="panel hero-left">
              <Section title="Rank & Factions" help="b:rank"><PathPanel run={seenRun} onChangeElem={()=>setShowElemChange(true)} onBreakthrough={doBreakthrough}/></Section>
              <Section title="Stats" open={typeof window==="undefined"||window.innerWidth>720}><StatsPanel run={seenRun} hoverEquip={hoverEquip} showLv={false}/></Section>
              <Section title="Blessing tree"><BlessSummary run={seenRun} onOpen={()=>setBless({})}/></Section>
            </div>
            <div className="hero-mid">
              <div className="panel"><div className="panel-t gh-t"><span className="gh-tt">Equipment</span><HelpBtn k="b:gear"/><span className="seg gh-seg">{[["gear","Gear"],["stat","Stats"]].map(([k,l])=><button key={k} className={`btn btn--sm${heroPane===k?" is-sel":""}`} aria-pressed={heroPane===k} onClick={()=>setHeroPane(k)}>{l}</button>)}</span>
                <span className="kit" role="group" aria-label="Loadout"><span className="kit-l">Loadout</span><span className="kit-i" data-notr aria-hidden="true">{SLOT_ICON.armor}</span><span className="seg">{[1,2].map(n=>{const on=kitNo(seenRun)===n;return <button key={n} className={`btn btn--sm${on?" is-sel":""}`} disabled={inCombat} aria-pressed={on} aria-label={`Loadout ${n}`} title={`Loadout ${n}: six pieces of gear and a martial art`} onClick={()=>doKit(n)} data-notr>{n}</button>})}</span></span>
                {(()=>{const any=seenRun.equips.some(Boolean),ids=(offRef.current||[]).filter(Boolean),back=!any&&ids.length>0&&ids.every(id=>seenRun.inventory.some(x=>x.id===id));
                  return <button className="btn btn--sm gh-off" disabled={inCombat||!any&&!back} onClick={any?()=>setAskOff(true):doWearBack} title={back?"Wear the same pieces again":"Take off all six pieces"}>{back?"Wear again":"Take all off"}</button>})()}
                <button className="btn btn--sm gh-adv" aria-label="Gear Advisor" onClick={()=>setShowEquipRec(true)}><span className="gh-lg">Gear Advisor</span><span className="gh-sm">Advisor</span></button></div>
                <EquipPanel run={seenRun} series={farmOn} onUneq={doUneqEquip} onEquip={doEquip} onUpgrade={doUpgradeEquip} onEnhance={doEnhance} onReforge={doReforge} tip={tip} locked={inCombat} setHoverEquip={setHoverEquip} onToggleLock={doToggleLock}
                onSelectForUpgrade={(item,idx)=>setUpgradeTarget({item,source:"equip",idx})} onSelChange={()=>setUpgradeTarget(null)}/>
              </div>
              {/* v1.1.2: upgrading opens over the screen, so nothing has to be scrolled to reach it */}
              {liveUpgradeTarget&&<UniversalUpgradeBox item={liveUpgradeTarget.item} source={liveUpgradeTarget.source} idx={liveUpgradeTarget.idx} run={seenRun} locked={inCombat}
                onClose={()=>setUpgradeTarget(null)}
                onUpgrade={(eqIdx,invIdx)=>{if(eqIdx!==null)doUpgradeEquip(eqIdx);else if(invIdx!==null)doUpgradeInv(invIdx)}}
                onEnhance={(eqIdx,invIdx)=>{if(eqIdx!==null)doEnhanceAt({source:"equip",idx:eqIdx});else if(invIdx!==null&&invIdx!==undefined)doEnhanceAt({source:"inv",idx:invIdx})}}
                onReforge={(eqIdx,subIdx,newKey,invIdx)=>{if(eqIdx!==null)doReforgeAt({source:"equip",idx:eqIdx},subIdx,newKey);else if(invIdx!==null&&invIdx!==undefined)doReforgeAt({source:"inv",idx:invIdx},subIdx,newKey)}}/>}
            </div>
            <div className="panel hero-right" role="region" aria-label="Inventory">
              <InvPanel run={seenRun} fresh={fresh("equip")} onEquip={doEquip} onUnequipSlot={doUneqEquip} onPickMerge={pickMerge} onUpgradeInv={doUpgradeInv}
                onDismantle={idx=>{const item=seenRun.inventory[idx];if(item&&!inCombat&&!item.locked&&item.subtype!=="enhance_stone"&&item.subtype!=="reforge_stone"&&item.subtype!=="skillbook"&&!inKit(item))setDismTarget({item,idx})}}
                onBulkSell={doBulkSell} onAutoDis={onLive(setAutoDis)} onToggleLockInv={doToggleLockInv} tip={tip} locked={inCombat} setHoverEquip={setHoverEquip}
                onSelectForUpgrade={(item,idx)=>setUpgradeTarget({item,source:"inv",idx})} onSelChange={()=>setUpgradeTarget(null)} onBulkUp={()=>setBulkUp(true)}/>
            </div>
            {askOff&&<ConfirmModal title="Take off all gear?" confirmLabel="Take all off" danger={false} onCancel={()=>setAskOff(false)} onConfirm={()=>{setAskOff(false);doUneqAll()}}><p>{`${seenRun.equips.filter(Boolean).length} pieces go back to the bag. “Wear again” puts the same pieces on.`}</p></ConfirmModal>}
            {bulkUp&&<BulkUpModal run={seenRun} locked={inCombat} onRun={doBulkUp} onClose={()=>setBulkUp(false)}/>}
          </div>);
  const artsView=run&&<ArtsView run={seenRun} fresh={fresh("martial")} locked={inCombat} tip={tip} onEquip={doEquip} onUneq={doUneqMartial} onLock={onLive(doToggleLockMartial)} onLockInv={doToggleLockInv}
    onRead={t=>{const i=(seenRun.inventory||[]).findIndex(x=>x.subtype==="skillbook"&&x.tier===t);if(i>=0)doEquip(i)}} onPickMerge={pickMerge} onSelMerge={selMerge} onMerge={doFuse} onCancelMerge={cancMerge} onPlan={onLive(setSkillPlan)}
    onBulkSell={doBulkSell} onAutoDis={onLive(setAutoDis)} onDismantle={idx=>{const item=seenRun.inventory[idx];if(item&&!inCombat&&!item.locked&&!inKit(item))setDismTarget({item,idx})}}/>;
  // dialogs both the run screen and the hub can open
  const sharedModals=<React.Fragment>
    {stagePick&&(run||hubPlayer)&&<StagePick at={typeof stagePick==="number"?{st:stagePick}:run?.farm?{st:run.stage,laps:run.farm.n}:null} player={run&&ownRun(run)?runToPlayer(run):hubPlayer} onRepeat={startStageAt} onClimb={(st,ev)=>startStageAt(st,0,ev)} onClose={()=>setStagePick(false)}/>}
    {balNote&&screen==="menu"&&<BalModal note={balNote} onClose={()=>{balNoteDone();setBalNote(null)}}/>}
    {findQ.length>0&&(!run||run.phase!=="combat"&&!run.farm||!run.autoMode||run.phase==="farm_done")&&<FirstFindModal k={findQ[0]} onClose={()=>setFindQ(q=>q.slice(1))}/>}
      {run&&dismTarget&&<DismantleModal item={dismTarget.item} onConfirm={()=>{doDismantle(dismTarget.idx);setDismTarget(null)}} onCancel={()=>setDismTarget(null)}/>}
      {run&&bless&&<BlessModal run={seenRun} rankUp={bless.rankUp} locked={inCombat} onPick={onLive(doPickBless)} onClose={()=>setBless(null)}/>}
      {run&&skillBranch&&<SkillBranchModal skillName={skillBranch.skillName} level={skillBranch.level} branches={skillBranch.branches} base={skillBranch.base} art={skillBranch.art} onPick={doPickSkillBranch}/>}
      {run&&showEquipRec&&<EquipRecModal tip={tip} onClose={()=>setShowEquipRec(false)} run={seenRun} onApply={doApplyLoadout} onUndo={doUndoLoadout} locked={inCombat}/>}
      {showChangelog&&<ChangelogModal onClose={()=>setShowChangelog(false)}/>}
      {showCredits&&<CreditsModal onClose={()=>setShowCredits(false)}/>}
      {showSkillPlan&&run?.martial&&<SkillPlanModal art={run.martial} onChange={setSkillPlan} onClose={()=>setShowSkillPlan(false)}
        run={run}/>}
      {run&&showElemChange&&<ElemChangeModal onSelect={doChangeElem} onCancel={()=>setShowElemChange(false)} currentElem={run.elemId}/>}
      {showData&&<DataModal onClose={()=>setShowData(false)} onStop={stopAll}/>}
      {rcvModal}
      {moved&&screen==="menu"&&hubPlayer&&!showRcv&&<MovedModal player={hubPlayer} flash={flash} onTaken={applyRestored} onKeep={keepHere} onCode={()=>{movedNo.current=true;setMoved(false);setShowRcv(true)}} onClose={()=>{movedNo.current=true;setMoved(false)}}/>}
      {s2&&<NewFactionsModal onClose={()=>setS2(false)}/>}
      {won&&quiet&&!s2&&<WonModal player={hubPlayer} onClose={()=>setWon(false)} onPicture={()=>{setWon(false);setShowAv(true)}}/>}
      {oddAsk&&!barred&&screen==="menu"&&hubPlayer&&!askDel&&<OddModal list={oddAsk} onClose={()=>setOddAsk(null)} onGear={()=>{setOddAsk(null);setHubTab("character")}}/>}
      {barred&&screen==="menu"&&hubPlayer&&!askDel&&<BarredModal why={barred} player={hubPlayer} onStay={()=>setBarred(null)} onNew={()=>{setBarred(null);setAskDel(true)}} onSay={()=>{setBarred(null);setShowFb(true)}}/>}
      {showFb&&<FeedbackModal onClose={()=>setShowFb(false)} flash={flash} ctx={fbCtx}/>}
      {toast&&<div className="toast">{toast}</div>}
      <Tooltip tip={tip.tip} pos={tip.pos} equipped={tip.tipEq} who={run||hubPlayer}/>
  </React.Fragment>;
  // v1.0.9b: one confirmation for New character, used by the main menu and the battle screen
  const seaConfirm=askSea&&<ConfirmModal title="This battle will not be recorded" danger={false} confirmLabel="Fight for practice" onCancel={()=>setAskSea(null)} onConfirm={ev=>startSeason(ev,true)}><p>{SEASON_OFF[askSea]||SEASON_OFF.net}</p></ConfirmModal>;
  const pve=run&&run.mode!=="pvp"&&run.mode!=="season";
  const quitConfirm=askQuit&&run&&["combat","loot","loot_ready","transition"].includes(run.phase)&&<ConfirmModal title="Give up this battle?" confirmLabel="Give up" onCancel={keepOn} onConfirm={giveUp}><p>{pve?"Your level, gear and items are kept.":run.mode==="season"?"The damage of this battle will not be recorded.":"The duel ends without a result."}</p></ConfirmModal>;
  // v1.1.7c: a waiting battle is given up only after the same question
  const dropConfirm=askDrop&&pausedRun&&<ConfirmModal title="Give up this battle?" confirmLabel="Give up" onCancel={()=>setAskDrop(null)} onConfirm={()=>{askDrop.f();setAskDrop(null)}}><p>{pausedRun.mode==="season"?"The damage of this battle will not be recorded.":"Your level, gear and items are kept."}</p></ConfirmModal>;
  const newCharConfirm=askNewChar&&<ConfirmModal title="Start a new character?" confirmLabel="Start a new character" onCancel={()=>setAskNewChar(false)}
    onConfirm={()=>{setAskNewChar(false);setShowMenu(false);setRun(null);setPlayer(null);setPausedRun(null);setScreen("char_select")}}>
    <p className="mb-2">The character saved in this browser is replaced once the new one starts. Its recovery code can bring it back.</p>
    {hubPlayer&&BOARD.rc(hubPlayer.charId)&&<p className="mb-2"><b className="rcv-v can-copy" data-notr>{showCode(BOARD.rc(hubPlayer.charId))}</b></p>}
    {run&&run.mode!=="camp"&&<p className="mb-2">The battle in progress ends too.</p>}</ConfirmModal>;
  const settingsProps={onData:()=>setShowData(true),onFeedback:()=>setShowFb(true),lang,setLang,aud,setAud,theme,setTheme,motion,setMotion,lootPop,setLootPop,onChangelog:()=>setShowChangelog(true),onCredits:()=>setShowCredits(true),onClose:()=>setShowMenu(false),logNew:news.log};

  // v1.1.6i: no header any more. Settings is a plain sign apart from the tabs: at the far right on computers, at the foot of the rail on phones, on every screen.
  // The button of a newer version follows the last tab; on phones it stands on the main menu (HubHome)
  const navEnd=<div className="nav-end">{!rail&&(!run||screen==="menu"||!run.replay&&run.mode!=="pvp"&&run.mode!=="season")&&<NewVer/>}
    {(!run||screen==="menu"||tabIn(run,"book"))&&(()=>{const on=screen==="menu"?hubTab==="book":tab==="book";return <button className={`btn nav-book${on?" on":""}`} onClick={()=>screen==="menu"?goHub("book"):goTab("book")} title="Encyclopedia" aria-label="Encyclopedia" aria-keyshortcuts="Y" aria-current={on?"page":undefined}><span className="ht-i">{HUB_TABS.find(t=>t.k==="book").i}</span></button>})()}
    <button data-menu-btn className={`btn nav-set has-dot${showMenu?" on":""}`} onClick={()=>setShowMenu(v=>!v)} title="Settings" aria-label="Settings">{NAV_ICON.settings}{news.log&&<span className="dot-new" aria-label="New"/>}</button></div>;
  // v1.0.7: the hub (main menu)
  if(screen==="menu"&&player){
    const hp=hubPlayer;
    const campTab=hubTab==="hero"||hubTab==="arts";
    return(<div className="menu-screen hub">
      <div className={`hub-view hv-${hubTab}`} key={hubTab}>
        {hubTab==="home"&&<HubHome rail={rail} player={hp} hasPausedRun={!!pausedRun} at={pausedRun} onResume={onResumeGame} onAbandon={()=>setAskDrop({f:()=>setPausedRun(null)})}
          onMode={onSelectMode} onPick={n=>setStagePick(n||true)} onHunt={id=>setHuntPrep(id)}

          onSave={doSave} onChangelog={()=>setShowChangelog(true)} onBoard={()=>goHub("board")} onRecover={()=>setShowRcv(true)} onBless={()=>{goHub("hero");setBless({})}} onAvatar={()=>setShowAv(true)} flash={flash}/>}
        {campTab&&pausedRun&&<div className="panel hub-note"><div className="fs-md b mb-2">An unfinished battle is waiting.</div>
          <div className="fs-sm c-2 mb-3">Gear and arts can be changed here once that battle is finished or abandoned.</div>
          <div className="row gap-2 jc-c"><button className="btn btn--primary" onClick={onResumeGame}>⚔ Resume Battle</button><button className="btn" onClick={()=>setAskDrop({f:()=>{setPausedRun(null);setRun(campRun(player))}})}>Abandon it</button></div></div>}
        {campTab&&!pausedRun&&run?.mode==="camp"&&(hubTab==="hero"?<Still key="hero" on={!!bless}>{heroView}</Still>:<React.Fragment key="arts">{artsView}</React.Fragment>)}
        {hubTab==="faction"&&<FactionView player={hp} onChangeFaction={changeFactionHub} onNews={()=>setS2(true)}/>}
        {hubTab==="shop"&&<ShopView player={hp} onBuy={buyHub}/>}
        {hubTab==="book"&&<EncyclopediaModal inline onClose={()=>goHub("home")} run={run||hp} openKey={codexReq}/>}
        {hubTab==="board"&&<HeroBoardView player={hp} onChallenge={x=>startDuel(x)} onSeason={startSeason} onWatch={watchSeason} paused={pausedRun?{resume:onResumeGame,abandon:()=>setAskDrop({f:()=>setPausedRun(null)})}:null} flash={flash} onRecover={()=>setShowRcv(true)}/>}
      </div>
      <nav className="hub-nav" aria-label="Main menu" style={{"--n":HUB_TABS.filter(t=>!t.sign).length}}>
        {HUB_TABS.map((t,i)=>t.sign?null:<button key={t.k} className={`btn hub-tab t-${t.k}${hubTab===t.k?" on":""}`} onClick={()=>goHub(t.k)} aria-label={t.l} title={t.l} aria-keyshortcuts={TAB_ROW[i].toUpperCase()} aria-current={hubTab===t.k?"page":undefined}>
          <span className="ht-i">{t.i}</span><span className="ht-l">{t.l}</span><span className="ht-s" aria-hidden="true" data-notr>{t.s}</span><kbd className="nav-k" data-notr>{TAB_ROW[i].toUpperCase()}</kbd>
          <TabMark n={(news[t.k]||0)+(lastRun&&t.k==="home"&&hubTab!=="home"?1:0)}/></button>)}
        {navEnd}
      </nav>
      {lastRun&&hubTab==="home"&&!stagePick&&(()=>{const r=lastRun,f=r.farm,shut=()=>setLastRun(null),opt={diff:r.huntDiff||0,set:r.hunt?.set,boss:r.hunt?.boss||0,seals:r.hunt?.seals||[]},pick=()=>{shut();r.mode==="endless"?setStagePick(r.stage):setHuntPrep(r.mode)};
        return r.phase==="dead"?<DeathModal elem={r.elem?.id} stage={r.stage} farm={f} mode={r.mode} onPick={pick} onMenu={shut} onClose={shut} onRetryStage={ev=>{shut();r.mode==="endless"?startStageAt(r.stage,0,ev):onSelectMode(r.mode,ev,opt)}} report={(r.reports||[]).filter(x=>x.lost).slice(-1)[0]}/>
          :<FarmDoneModal run={r} onMenu={shut} onClose={shut} onPick={pick} onAgain={ev=>{shut();r.mode==="endless"?startStageAt(r.stage,f.n,ev):startHunts(r.mode,opt,f.n,ev)}}/>})()}
      {huntPrep&&<HuntPrepModal groupId={huntPrep} player={hp} onClose={()=>setHuntPrep(null)} onGear={()=>{setHuntPrep(null);goHub("hero")}}
        onStart={(opt,e)=>{setHuntPrep(null);onSelectMode(huntPrep,e,opt)}} onRepeat={(opt,n,e)=>startHunts(huntPrep,opt,n,e)}/>}
      {sharedModals}
      {showAv&&<AvatarModal player={hp} flash={flash} onPick={pickAvatar} onClose={()=>setShowAv(false)}/>}
      {showMenu&&<SettingsMenu {...settingsProps} onNewChar={()=>setAskNewChar(true)} onDelChar={()=>setAskDel(true)} onCode={()=>setShowRcv(true)}/>}
      {newCharConfirm}{seaConfirm}{dropConfirm}
      {askDel&&<DeleteCharModal p={hp} shares={TEL.state(2)==="yes"} onCancel={()=>setAskDel(false)} onConfirm={doDeleteChar}/>}
    </div>);
  }

  if(screen==="run"&&run&&run.mode!=="camp"){
    return(<div className="menu-screen hub run-screen">
      <nav className="hub-nav" aria-label="Battle menu" style={{"--n":NAV_TABS.filter(tb=>tb.k!=="book"&&tabIn(run,tb.k)).length}}>
        {NAV_TABS.filter(tb=>tb.k!=="book"&&tabIn(run,tb.k)).map(tb=><button key={tb.k} onClick={()=>goTab(tb.k)} className={`btn hub-tab t-${tb.k}${tab===tb.k?" on":""}${farmOn&&tb.k==="battle"?" sv-tab":""}`} aria-label={farmOn&&tb.k==="battle"?"Back to the series":tb.l} title={farmOn&&tb.k==="battle"?"Back to the series":`${tb.l} (${tb.key})`} aria-keyshortcuts={tb.key} aria-current={tab===tb.k?"page":undefined}>
          <span className="ht-i">{tb.k==="battle"?NAV_ICON.battle:HUB_TABS.find(h=>h.k===tb.k)?.i}</span>{farmOn&&tb.k==="battle"?<SeriesTab run={run}/>:<React.Fragment><span className="ht-l">{tb.l}</span><span className="ht-s" aria-hidden="true" data-notr>{tb.k==="battle"?"Battle":HUB_TABS.find(h=>h.k===tb.k)?.s}</span></React.Fragment>}<kbd className="nav-k" data-notr>{tb.key}</kbd>
          <TabMark n={news[tb.k]}/></button>)}
        {navEnd}
      </nav>
      {/* v1.1.7h: a tab opened during a battle stands in the hub view just as it does in the menu. It used to have one more box around it, which the rules of the pixel layout did not know: the Character tab ran off a phone */}
      <div className={`hub-view ${tab==="battle"?"rv-battle":"hv-"+tab}`} key={tab}>
        {tab==="battle"&&<div className="view">
          {run.farm&&<SeriesView run={run} onStop={stopFarm}/>}
          {!run.farm&&<BattleView run={run} anim={anim} castFx={castFx} onSkill={doSkill} onNext={doNext} onTarget={doTarget} onMenu={onReturnMenu}
            onBreakthrough={doBreakthrough} onGiveUp={askGiveUp} onAutoToggle={doAutoToggle} onAutoSpeed={doAutoSpeed}
            onHuntReplay={doHuntReplay} onPreviewSkill={setPreviewMove} previewMove={previewMove}
            onShowSkillPlan={()=>setShowSkillPlan(v=>!v)} stageBanner={showTransition}/>}
        </div>}
        {/* v1.0.5: Character and Gear are one screen — stats once (left), equipped (middle), bag (right) */}
        {tab==="hero"&&<Still on={!!bless}>{heroView}</Still>}
        {tab==="arts"&&artsView}
        {tab==="faction"&&<FactionView player={seenRun}/>}
        {tab==="shop"&&<ShopView player={seenRun} now={run} onBuy={onLive(buyRun)}/>}
        {tab==="board"&&boardHero&&<HeroBoardInRun player={boardHero} flash={flash} locked/>}
        {tab==="book"&&<EncyclopediaModal inline onClose={()=>goTab("battle")} run={seenRun} openKey={codexReq}/>}
      </div>
      {run.phase==="loot"&&lootWin&&<LootModal elem={run.elem?.id} loots={run.pendingLoot} expGain={run._lootExp||0} masteryGain={run._lootMastery||0} essence={run._lootEssence||0} onCollect={collectLoot} report={(run.reports||[]).slice(-1)[0]}/>}
      {run.phase==="farm_done"&&!stagePick&&<FarmDoneModal over="ovl-run" run={run} onMenu={onReturnMenu} onPick={farmOther} onAgain={farmAgain}/>}
      {run.phase==="dead"&&!askRestart&&!stagePick&&<DeathModal over="ovl-run" elem={run.elem?.id} stage={run.stage} farm={run.farm} mode={run.mode} onPick={farmOther} onMenu={()=>{TEL.l2("choice",run.charId,{c:"menu",mode:run.mode,stage:run.stage});onReturnMenu()}} onRetry={()=>setAskRestart(true)} onRetryStage={onRetryStage} report={keepLog(run).filter(r=>r.lost).slice(-1)[0]}/>}
      {run.phase==="victory"&&<VictoryModal onMenu={onReturnMenu} onEndless={onVictoryEndless}/>}
      {run.phase==="season_end"&&<SeasonResultModal run={run} check={sea?.check} why={sea?.why} saved={sea?.saved} onAgain={run.replay?ev=>watchSeason(run.replay.x,ev):startSeason} onBoard={()=>leaveDuel(true)} onMenu={()=>leaveDuel(false)}/>}
      {run.phase==="pvp_end"&&<PvpResultModal run={run} onBoard={()=>leaveDuel(true)} onMenu={()=>leaveDuel(false)} onAgain={()=>startDuel({hid:run.pvp.defHash})} check={duelCheck}/>}
      {showEncyclopedia&&<EncyclopediaModal onClose={()=>setShowEncyclopedia(false)} run={run}/>}
      {sharedModals}
      {showMenu&&<SettingsMenu {...settingsProps} onReturnMenu={onReturnMenu} onNewChar={()=>setAskNewChar(true)}/>}
      {newCharConfirm}{seaConfirm}{dropConfirm}{quitConfirm}
      {askRestart&&<ConfirmModal title={`Start ${MODES[run.mode]?.name||""} again from Stage 1?`} danger={false} confirmLabel="Start from Stage 1"
        onCancel={()=>setAskRestart(false)} onConfirm={()=>{setAskRestart(false);TEL.l2("choice",run.charId,{c:"restart",mode:run.mode,stage:run.stage});onRetry()}}>
        <p className="mb-2">{`You fell on Stage ${run.stage}. This run ends and a new one starts at Stage 1.`}</p>
        <p>Your level, gear, items and martial arts stay as they are now.</p>{run.mode==="endless"&&<p className="mt-2">Endless then goes on from the new run. You can still go back to any stage you have reached with “Choose a stage”.</p>}</ConfirmModal>}
    </div>)}
  return null;
}
