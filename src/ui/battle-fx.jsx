// v1.1.7e: what a step of the battle has done, for the effects on the field and for the sounds: the state before it is compared with the state after it, so the engine knows
// nothing of them. The effects themselves are drawn in px-field.jsx and px-fx.js.
const FX_SKILL=["t","f","v","i","h","p","m","s","b","c","dr","ps"].flatMap(a=>[a+1,a+2,a+3]);
const isSkillPic=k=>FX_SKILL.includes(k),isThird=k=>isSkillPic(k)&&k.endsWith("3");   // the third skill is the loudest thing on the field
const skillPic=m=>{const own=m&&(m.parentA?MARTIAL_SCHOOLS[m.parentA.school]?.moves[m.parentA.slot]:MARTIAL_SCHOOLS.flatMap(s=>s.moves).find(x=>x.name===m.name));return own&&FX_SKILL.includes(own.id)?own.id:null};   // by name: a skill that was fused or rebuilt from a card has an id of its own
// v1.1.7j: the second art of a fused skill, for its colours, its mark and its sound. Fused with itself: self. A skill the fusion left alone has none
const skillSub=m=>{const b=m?.parentA&&m.parentB&&MARTIAL_SCHOOLS[m.parentB.school];return b?{id:b.id,self:m.parentB.school===m.parentA.school,pic:b.moves.map(x=>x.id)}:null};
// which skill a side has just used: its count has grown. Two skills of one art can share a name after a fusion; then the one on cooldown was it, or else the first
function skillUsed(moves,x,y){const l=(moves||[]).filter(m=>m&&(y?.[m.name]?.n||0)>(x?.[m.name]?.n||0));return l.length>1?l.find(m=>m.cd>0&&m.currentCd>=m.cd-1)||l[0]:l[0]}
const MARK_UP=["def_up","atk_up","enraged"],MARK_DOWN=["spd_down","atk_down","heal_block","def_break","def_down","shred"];
const markIds=l=>new Map(l.map(f=>[f.id,f.turns]));
const markNew=(ids,before,now)=>ids.some(k=>now.has(k)&&!before.has(k));          // only what was not there before: a debuff that is renewed every turn stays quiet
const markMore=(ids,before,now)=>ids.some(k=>now.has(k)&&(!before.has(k)||now.get(k)>before.get(k)));   // a boost is cast on purpose, so casting it again shows again
// where a skill is shown when it is not on the one who is hit: around the one who uses it (self), or once over all who are hit (field)
const FX_ON={v2:"self",i2:"self",m2:"self",ps2:"self",t2:"field",s2:"field",b2:"field",dr2:"field",v3:"field",i3:"field",h3:"field",s3:"field",c3:"field",ps3:"field"};
// whom a skill will reach, as the engine chooses them: all, the target and the first ones alive beside it, or the target alone
const reachOf=(m,E,at)=>{const up=E.filter(e=>e.hp>0),t=E[at];return m.aoe||m.type==="phantom_s3"?up:t?.hp>0?[t,...up.filter(e=>e!==t)].slice(0,m.semiAoe||1):[]};
const reachText=m=>m.aoe||m.type==="phantom_s3"?"All enemies":m.semiAoe?`Up to ${m.semiAoe} enemies`:m.power>0?"One enemy":"Yourself";
// → [{u: whose unit, k: picture, l: "hit" or "state"}]: at most one blow and one change of state for each figure
function skillMarks(k,hurt,aim,self,clone){const on=FX_ON[k];
  if(on==="self")return[{u:k==="ps2"&&clone||self,k,l:"self"},...hurt.map(u=>({u,k,l:"hit",wash:1}))];
  if(!hurt.length&&k==="ps3")return[{u:self,k,l:"self"}];   // no shadow yet: the skill calls one instead
  const us=hurt.length?hurt:aim!=null?[aim]:[];
  return on==="field"?us.length?[{u:us[0],us,k,l:"field"},...us.map(u=>({u,k,l:"hit",wash:1}))]:[]:us.map((u,i)=>({u,k,l:"hit",at:i,many:us.length>1?us:null}))}
function battleMarks(a,b){
  if(!a||!b||a===b||a.phase!=="combat"||b.phase==="dead"||a.mode!==b.mode||a.stage!==b.stage||a.wave!==b.wave||a.enemies.length!==b.enemies.length||a.enemies.some((e,i)=>e.id!==b.enemies[i]?.id))return[];
  const o=[],p=a._fx?.p||{},q=b._fx?.p||{},up=k=>(q[k]||0)>(p[k]||0);
  // a skill of the hero or of a rival: on everyone it has hurt, the one it kills too; over the whole group at once; or around the one who uses it (skillMarks)
  const ra=a._enemyDmgRecv||{},rb=b._enemyDmgRecv||{},hurt=b.enemies.filter(e=>(rb[e.id]||0)>(ra[e.id]||0)).map(e=>e.id),aim=a.enemies[a.targetIdx];
  const used=skillUsed(b.martial?.moves,a._fx?.sk?.p,b._fx?.sk?.p),mine=skillPic(used),late=mine?isThird(mine)?2:1:0;
  if(mine)o.push(...skillMarks(mine,used.power>0||used.type==="phantom_s3"?hurt:[],aim?.id,"p",up("clone")||b.clone?.hp>0?"clone":null).map(m=>({...m,sub:skillSub(used)})));
  // v1.1.7i: a branch that passes the poison or the shadow mark on to one more enemy. The engine takes the first one alive beside the target and says so in the log
  if(mine&&(used.spreadPoison||used.echoSpreadChance)){const at=hurt[0]??aim?.id,to=a.enemies.find(e=>e.hp>0&&e.id!==at),was=new Set((a.log||[]).map(l=>l.id));
    if(to&&(b.log||[]).some(l=>!was.has(l.id)&&/^(☠ Pandemic →|👻 Echo spreads to) /u.test(l.msg)))o.push({u:to.id,k:mine,l:"jump"})}
  // enemies strike with claws; a rival is a person and strikes with its own art, the picture turned towards you
  if(b.enemies.some(isRival)){const g=b.enemies.find(isRival).id,his=skillUsed(b.ghost?.martial?.moves,a._fx?.sk?.e,b._fx?.sk?.e),k=skillPic(his),hit=[...((b._statDmgReceived||0)>(a._statDmgReceived||0)||up("shield")?["p"]:[]),...(up("clone")?["clone"]:[])];
    if(k)o.push(...skillMarks(k,hit,"p",g,null).map(m=>({...m,turn:1,late,by:g,miss:!hit.length,sub:skillSub(his)})))}
  else{const by=strikers(a,b),go=new Map(),blow=(u,ids)=>{const E=ids.map(id=>b.enemies.find(e=>e.id===id)).filter(Boolean),ks=[...new Set(E.map(e=>blowPic(e.defId)))].slice(0,2);E.forEach(e=>go.set(e.id,[...(go.get(e.id)||[]),u]));(ks.length?ks:["foe"]).forEach((k,i)=>{const F=E.filter(e=>blowPic(e.defId)===k).map(e=>bodyOf(e.defId)[0]).sort((a,b)=>FRAMES[b].hit-FRAMES[a].hit);o.push({u,k,l:"hit",late,go:E.length>0,nth:i,by:F[0]})})};
    if((b._statDmgReceived||0)>(a._statDmgReceived||0)||up("shield"))blow("p",by.p);if(up("clone"))blow("clone",by.clone);
    // v1.1.7k: a turn spent on itself (a buff, healing, the open ring) is seen too: the enemy gathers its strength
    b.enemies.forEach(e=>{const w=a.enemies.find(x=>x.id===e.id),sk=e.hp>0&&w&&!go.has(e.id)&&(b._enemyTurns?.[e.id]||0)>(a._enemyTurns?.[e.id]||0)&&e.skills?.[foeSkillOf(w,e)];if(sk&&!sk.mult)go.set(e.id,[])});
    [...go].forEach(([u,on],i)=>o.push({u,l:"go",late,at:i,on,art:b.enemies.find(e=>e.id===u).defId}))}
  const x=markIds(playerEffects(a)),y=markIds(playerEffects(b)),healed=(b._statHealed||0)-(a._statHealed||0),guard=(b.shield||0)-(a.shield||0)+(q.shield||0)-(p.shield||0);   // what enemies have already taken from a new shield counts too
  const me=up("skip")?"stun":markNew(MARK_DOWN,x,y)?"down":guard>=b.maxHp*.01?"shield":healed>=b.maxHp*.04?"heal":markMore(MARK_UP,x,y)?"up":null;   // a trickle of regeneration is no event
  if(me&&!(o.some(m=>m.u==="p"&&m.l==="self")&&["up","shield"].includes(me)))o.push({u:"p",k:me,l:"state"});   // a skill that raises a wall already shows the shield
  // Auto takes your turn and theirs in one step: a stun that has already cost its turn is only left in the log
  const old=new Set((a.log||[]).map(l=>l.id)),lost=(b.log||[]).filter(l=>!old.has(l.id)&&/is stunned — skip!$/.test(l.msg)).map(l=>l.msg);
  const skipped=e=>{const i=lost.indexOf(`💫 ${e.name} is stunned — skip!`);if(i<0)return false;lost.splice(i,1);return true};
  b.enemies.forEach((e,i)=>{const w=a.enemies[i];if(e.hp<=0)return;const x=markIds(enemyEffects(w)),y=markIds(enemyEffects(e));
    const gone=skipped(e),k=!w.stunned&&(e.stunned||gone)?"stun":markNew(MARK_DOWN,x,y)?"down":(e.shield||0)-(w.shield||0)>=e.maxHp*.01?"shield":e.hp-w.hp>=e.maxHp*.03?"heal":markMore(MARK_UP,x,y)?"up":null;if(k)o.push({u:e.id,k,l:"state"})});
  return o}
// how long the answer of an enemy waits for the skill before it: n = 0 no skill, 1 a first or second, 2 a third. The sounds keep to the same times (audio.js)
const fxLate=(n,fast,slow)=>PX_PACE[fast?"fast":slow?"hand":"auto"].late[n];
// less motion was asked for: nothing on the field moves by itself
const fxStill=()=>["reduced","off"].includes(document.documentElement.dataset.motion)||!!window.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
const heldOf=(run,id)=>{const o=[],e=id==="p"?null:run.enemies.find(x=>String(x.id)===id);if(id!=="p"&&(!e||e.hp<=0))return o;if(e?e.stunned:run.pfx?.stun)o.push("stun");if(((e||run).shield||0)>0)o.push("shield");return o};
