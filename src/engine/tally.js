// v1.1.3: what happened in a battle, counted where it happens (the wave report and the duel report read it).
// p = your hero, e = the other side. A ghost's turn runs the same skill code with the sides swapped, so _fxFlip swaps them back.
//   sk.p / sk.e      skill → {n uses, dmg, heal}
//   p / e            counters: land:<effect>, res:<effect>, burn, poison, shield, clone, dodge, counterN, counter, reflect, hit, crit,
//                    dual, extra, fortify, revive, skip, regen
//   dot              enemy id → damage over time it took
let _fx=null,_fxFlip=false,_fxSkill=null;
function newFx(){return{sk:{p:{},e:{}},p:{},e:{},dot:{}}}
function copyFx(f){if(!f)return newFx();const sk=o=>{const r={};for(const k in o)r[k]={...o[k]};return r};
  return{sk:{p:sk(f.sk.p),e:sk(f.sk.e)},p:{...f.p},e:{...f.e},dot:{...f.dot}}}
// runs one step of a battle and hands back the state with its counts; the state passed in is never changed
function withFx(st,fn){if(_fx)return fn(st);_fx=copyFx(st._fx);
  try{const r=fn(st);return r===st?st:{...r,_fx}}finally{_fx=null;_fxFlip=false;_fxSkill=null}}
const fxSide=me=>me!==_fxFlip?"p":"e";          // me = the side whose skill code is running
function fxAdd(me,key,n=1){if(!_fx||!n)return;const o=_fx[fxSide(me)];o[key]=(o[key]||0)+n}
function fxUse(name){if(!_fx)return;const o=_fx.sk[fxSide(true)];_fxSkill=o[name]=o[name]||{n:0,dmg:0,heal:0};_fxSkill.n++}
function fxDmg(n){if(_fx&&_fxSkill&&n>0)_fxSkill.dmg+=Math.floor(n)}
function fxHeal(n){if(_fx&&_fxSkill&&n>0)_fxSkill.heal+=Math.floor(n)}
function fxDot(id,kind,n){if(!_fx||!n)return;fxAdd(true,kind,n);_fx.dot[id]=(_fx.dot[id]||0)+n}
// one wave (or the wave you fell in) as a report; the last 10 stay with the run
function waveReport(s,extra){const f=_fx||s._fx||newFx();const es=s._entityStats||{},er=s._enemyDmgRecv||{},et=s._enemyTurns||{};
  return{k:uid(),stage:s.stage,wave:s.wave,tw:s.tw,mode:s.mode,dmg:(s._statDmgDealt||0)+(f.p.burn||0)+(f.p.poison||0),recv:(s._statDmgReceived||0)+(f.e.burn||0)+(f.e.poison||0),heal:s._statHealed||0,turns:s._playerTurns||0,
    enemies:(s._waveEnemies||s.enemies||[]).map(e=>({defId:e.defId,name:e.name,dmg:(es[e.id]||{}).dmg||0,recv:(er[e.id]||0)+(f.dot[e.id]||0),turns:et[e.id]||0})),
    fx:copyFx(f),...extra}}
// every wave counts from zero (until v1.1.2f the numbers of a run kept adding up, and later waves listed the first wave's enemies)
function freshCounts(enemies){return{_statDmgDealt:0,_statDmgReceived:0,_statHealed:0,_entityStats:{},_enemyDmgRecv:{},_playerTurns:0,_enemyTurns:{},_waveEnemies:(enemies||[]).map(e=>({...e})),_fx:null}}
