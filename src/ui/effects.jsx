// v1.0.6: effect chips — every lasting buff/debuff is one square with its icon and the turns left,
// drawn inside the unit's HP card. Gold frame = buff, red frame = debuff. Data comes from EFFECTS.
// v1.1.7i: where a floating note may hold on to: the box of its button, or null once that button is hidden or gone. A hidden button measures 0, and the note used to jump to the top left corner
const anchorBox=el=>{const r=el&&el.isConnected?el.getBoundingClientRect():null;return r&&r.width>0&&r.height>0?r:null};
// biểu tượng của một hiệu ứng: hình pixel khi bật phong cách pixel, chữ của phông biểu tượng khi tắt
const EffIcon=({id})=>{const u=PXN.url(id);return u?<img className="px-ic" src={u} alt="" draggable={false}/>:EFFECTS[id]?.icon||"?"};
// dấu của một hiệu ứng, chỉ để nhìn: không trỏ, không chạm, không có cửa sổ riêng. Dùng trên ô chiêu và trong bảng mô tả
const FxMark=({id})=><span className={`fxc sm mk ${EFFECTS[id]?.kind==="debuff"?"bad":"good"}`} aria-hidden="true"><span className="fxc-i"><EffIcon id={id}/></span></span>;
function EffectChip({fx,size}){
  const ef=EFFECTS[fx.id]||{name:fx.id,icon:"?",kind:"buff"};
  const[open,setOpen]=useState(false);const t=useRef(null);const tipRef=useRef(null);const chipRef=useRef(null);
  // v1.1.2e: the description is drawn on top of the page (a portal with fixed position), so no frame can cut it,
  // and it is placed above the chip, or below when there is no room, always inside the browser window
  const place=useCallback(()=>{const el=tipRef.current,c=chipRef.current;if(!el||!c)return;
    const r=anchorBox(c),W=window.innerWidth,H=window.innerHeight,w=el.offsetWidth,h=el.offsetHeight;if(!r){setOpen(false);return}
    let x=r.left+r.width/2-w/2;x=Math.max(6,Math.min(x,W-w-6));
    let y=r.top-h-6;if(y<6)y=r.bottom+6;if(y+h>H-6)y=Math.max(6,H-h-6);
    el.style.left=`${Math.round(x)}px`;el.style.top=`${Math.round(y)}px`;el.style.visibility="visible"},[]);
  useLayoutEffect(()=>{if(!open)return;place();const f=()=>place();window.addEventListener("resize",f);window.addEventListener("scroll",f,true);
    const ro=typeof ResizeObserver!=="undefined"&&tipRef.current?new ResizeObserver(f):null;if(ro)ro.observe(tipRef.current);   // the text can change size once translated
    return()=>{window.removeEventListener("resize",f);window.removeEventListener("scroll",f,true);if(ro)ro.disconnect()}},[open,place]);
  const enter=()=>{clearTimeout(t.current);window.dispatchEvent(new CustomEvent("homa:onetip",{detail:chipRef.current}));setOpen(true)};
  // mỗi lúc chỉ một bảng mô tả: mở bảng này thì bảng khác tự đóng
  useEffect(()=>{if(!open)return;const f=e=>{if(e.detail!==chipRef.current)setOpen(false)};window.addEventListener("homa:onetip",f);return()=>window.removeEventListener("homa:onetip",f)},[open]);const leave=()=>{clearTimeout(t.current);t.current=setTimeout(()=>setOpen(false),220)};
  useEffect(()=>()=>clearTimeout(t.current),[]);
  return <span ref={el=>{chipRef.current=el;if(el)el.__hold=()=>effectSheet(fx)}} className={`fxc ${ef.kind==="debuff"?"bad":"good"}${size==="sm"?" sm":""}`} tabIndex={0} data-codex={EFFECTS[fx.id]?"fx:"+fx.id:undefined}
    onMouseEnter={()=>{if(!byTouch())enter()}} onMouseLeave={leave} onClick={e=>{e.stopPropagation();if(byTouch())openSheet(effectSheet(fx));else if(open)setOpen(false);else enter()}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
    aria-label={ef.name}>
    <span className="fxc-i"><EffIcon id={fx.id}/></span>
    {fx.turns>0&&<span className="fxc-t">{fx.turns}</span>}
    {fx.stacks>1&&<span className="fxc-s">{`×${fx.stacks}`}</span>}
    {open&&ReactDOM.createPortal(<span className="fxc-tip" role="tooltip" ref={tipRef} onMouseEnter={enter} onMouseLeave={leave}
      onClick={e=>e.stopPropagation()} onMouseDown={e=>e.preventDefault()}>
      <span><b>{ef.name}</b>{fx.turns>0&&<span className="c-2">{` · ${fx.turns}t`}</span>}</span>
      {fx.chance>0&&<span className="fxc-d">{`Chance ${fx.chance}%`}</span>}
      <span className="fxc-d">{fx.desc||ef.desc}</span>
      {EFFECTS[fx.id]&&<button className="btn btn--sm cx-open" onMouseDown={e=>e.preventDefault()} onClick={e=>{e.stopPropagation();setOpen(false);openCodex("fx:"+fx.id)}}>📖 Encyclopedia</button>}</span>,document.body)}
  </span>;
}
function EffectRow({list}){
  if(!list.length)return <div className="fxrow empty"/>;
  const good=list.filter(f=>(EFFECTS[f.id]?.kind)!=="debuff"),bad=list.filter(f=>(EFFECTS[f.id]?.kind)==="debuff");
  return <div className="fxrow">{good.map(f=><EffectChip key={f.id} fx={f}/>)}{good.length&&bad.length?<span className="fxsep"/>:null}{bad.map(f=><EffectChip key={f.id} fx={f}/>)}</div>;
}
// what is on a unit right now, as {id, turns, stacks, desc}
function playerEffects(run){
  const p=run.pfx||{};const o=[];const add=(id,turns,stacks,desc)=>o.push({id,turns:turns||0,stacks:stacks||0,desc});
  if(run.defBuff>0)add("def_up",run.defBuff);
  if((p.atkUp||0)>0)add("atk_up",p.atkUp,0,"Damage +10%");
  if((p.regenTurns||0)>0)add("regen",p.regenTurns,0,`Heals ${p.regenPct}% max HP at the start of each turn`);
  if((run.shield||0)>0)add("shield",0,0,`Absorbs ${run.shield} DMG before HP`);
  if(run.clone&&run.clone.hp>0)add("clone",0,0,`Shadow ${run.clone.hp}/${run.clone.maxHp} HP · takes hits for you`);   // v1.1.1b: the shadow is an effect too
  if(run.dodge)add("dodge_eff",0,typeof run.dodge==="number"?run.dodge:0,"Evade the next incoming attack");
  if(run.reflectActive)add("reflect",0,0,`Return ${run.reflectPct||28}% of the next hit to the attacker`);
  if((p.fortify||0)>0)add("eff_resist",p.fortify,0,"Immune to enemy debuffs");
  if(p.stun)add("stun",1,0,"Your next turn is skipped");
  if((p.spdDown||0)>0)add("spd_down",p.spdDown,0,"SPD −20%");
  if((p.atkDown||0)>0)add("atk_down",p.atkDown,0,"Your damage −12%");
  if((p.healBlock||0)>0)add("heal_block",p.healBlock,0,"You cannot heal");
  if((p.burnTurns||0)>0)add("burn",p.burnTurns,0,`${p.burnDmg} DMG at the start of each turn`);
  if((p.poisonStacks||0)>0)add("poison",p.poisonDur,p.poisonStacks,`${p.poisonDmg}×${p.poisonStacks} DMG at the start of each turn`);
  return o;
}
function enemyEffects(e){
  const o=[];const add=(id,turns,stacks,desc)=>o.push({id,turns:turns||0,stacks:stacks||0,desc});
  if(e.enraged)add("enraged",0,0,"ATK increased by 50%");
  if((e.defBuff||0)>0)add("def_up",e.defBuff,0,"DEF +50%");
  if((e.atkUp||0)>0)add("atk_up",e.atkUp,0,"Damage +10%");
  if((e.shield||0)>0)add("shield",0,0,`Absorbs ${e.shield} DMG before HP`);
  if(e.stunned)add("stun",1,0,"Loses its next turn");
  if((e.provoked||0)>0)add("provoke",1,0,"Basic attack only on its next turn");
  if(e.dotTurns>0)add("burn",e.dotTurns,0,"Takes burn DMG each turn");
  if((e.poisonStacks||0)>0)add("poison",e.poisonDur,e.poisonStacks,`${e.poisonStacks} stacks — DMG scales with stack count`);
  if((e.afterimageStacks||0)>0)add("afterimage",e.afterimageDur,e.afterimageStacks,"Marks the target for Clone Bomb bonus DMG");
  if(e.spdDown>0)add("spd_down",e.spdDown,0,"SPD −20%");
  if((e.defBreakTurns||0)>0)add("def_break",e.defBreakTurns,0,"All incoming DMG +50%");
  if((e.defDown||0)>0)add("def_down",e.defDownTurns,0,`DEF −${e.defDown}%`);
  if((e.atkDown||0)>0)add("atk_down",e.atkDown,0,`Attacks deal ${e.atkDownPct||12}% less`);
  if((e.healBlock||0)>0)add("heal_block",e.healBlock,0,"Cannot heal");
  if((e.shred||0)>0)add("shred",0,e.shred,`DEF reduced by ${e.shred} shred stacks`);
  // v1.0.7: boss specials show as passive chips
  if(e.hasDualAtk)add("dual_atk",0,0,BOSS_SPECIALS.dual_atk.desc);if(e.hasAoeResist)add("aoe_resist",0,0,BOSS_SPECIALS.aoe_resist.desc);
  if(e.hasRevive&&!e.revived)add("revive",0,0,BOSS_SPECIALS.revive.desc);if(e.hasReflect)add("reflect",0,0,BOSS_SPECIALS.reflect.desc);
  return o;
}
// effects a move can apply, for skill cards (same chips, no counter)
// v1.0.7: one rule per move key → one entry of EFFECTS (no guessing: heal is Heal, drain is Lifesteal, regen is Regen)
function moveEffects(m){
  const o=[];if(!m)return o;const t=m.type||"";
  const add=(id,desc,chance)=>{if(EFFECTS[id]&&!o.some(x=>x.id===id))o.push({id,turns:0,desc:desc||EFFECTS[id].desc,chance:chance||0})};
  if(m.eff)add(m.eff,null,m.effChance);
  if(m.eff2)add(m.eff2,null,m.eff2Chance);if(m.eff3)add(m.eff3,null,m.eff3Chance);
  if(t.includes("poison"))add("poison");if(t.includes("burn"))add("burn");if(t.includes("stun"))add("stun");
  if(t.includes("pierce")||t==="true_drain"||m.defIgnore)add("pierce");
  if(t.includes("drain")||m.drain||m.drainPct)add("lifesteal");
  if(m.proactiveHeal||m.healPct||m.selfHeal||m.healOnKill)add("heal");
  if(m.regen||m.hpRegen)add("regen");
  if(m.proactiveShield||m.shieldPct||t==="buff_reflect_shield")add("shield");
  if(t==="def_shield")add("def_shield");
  if(t.startsWith("buff"))add("def_up");
  if(t.startsWith("buff_reflect")||m.reflectPct)add("reflect");
  if(t==="dodge_pierce"||m.doubleDodge)add("dodge_eff");
  if(m.crDelay)add("cr_delay");if(m.crPush)add("cr_push");
  if(m.taunt||m.provoke)add("provoke");
  if(m.defShred)add("def_down");if(m.atkDebuff)add("atk_down");
  if(m.multiDebuff)["spd_down","atk_down","def_break"].forEach(id=>add(id,"35% chance: one of SPD Down, ATK Down or DEF Break"));
  if(m.detonates||m.detonateAll||t==="detonate")add("detonate");
  if(m.cleanse)add("cleanse");if(m.execute)add("execute");if(m.counterChance)add("counter_atk");if(m.revive)add("revive");
  if(m.dmgReduce||m.afterimageDmgReduce||m.cloneDmgReduce)add("dmg_reduce");   // v1.1.2
  if(t==="phantom_s3"||m.deathBombPct)add("clone_bomb");if(t==="sacrifice")add("hp_cost");
  return o;
}
// skill tags shown on fusion previews and in the Encyclopedia
const TARGET_TAGS={single:"Single",aoe:"AoE","semi-aoe":"Semi-AoE",burst:"Burst"};
function genSkillTags(m){const t=[];
  if(m.aoe)t.push("aoe");else if(m.semiAoe)t.push("semi-aoe");else if(m.power>0)t.push("single");
  if(m.power>=1.5)t.push("burst");
  moveEffects(m).forEach(f=>t.push(f.id));
  return t;
}
function skillTagName(t){return TARGET_TAGS[t]||EFFECTS[t]?.name||t}
