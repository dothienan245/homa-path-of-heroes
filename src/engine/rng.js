// v1.1.2c: ids were the clock modulo 100000 plus a counter, so a later session could hand out an id already in the bag;
// two items with one id made the bag draw ghost cells and show the wrong item. Now: a per-session prefix + counter.
let _uid=0,_uidP="e";
const uid=()=>_uidP+(++_uid).toString(36);
// v6.6.5: Seeded RNG — mulberry32
function mulberry32(seed){let t=seed|0;return function(){t=t+0x6D2B79F5|0;let z=t;z=Math.imul(z^(z>>>15),z|1);z^=z+Math.imul(z^(z>>>7),z|61);return((z^(z>>>14))>>>0)/4294967296}}
function hash32(str){let h=0;for(let i=0;i<str.length;i++){h=Math.imul(31,h)+str.charCodeAt(i)|0}return h>>>0}
function createRNG(seed){const gen=mulberry32(typeof seed==='string'?hash32(seed):seed);return{next:()=>gen(),int:(a,b)=>a+Math.floor(gen()*(b-a+1)),pick:(arr)=>arr[Math.floor(gen()*arr.length)],chance:(pct)=>gen()*100<pct,shuffle:(arr)=>{const b=[...arr];for(let i=b.length-1;i>0;i--){const j=Math.floor(gen()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}}}
// Global RNG — reseeded per run/battle with deterministic seed
// v1.1.3: fixed at load; the browser gives fresh seeds once (state/boot.js), a duel uses the seed it was given
let _battleSeed=1;
let _userDefinedSeed=1;
let _globalRng=createRNG(_battleSeed);
function seedEngine({uidPrefix,world,user}){_uidP=uidPrefix;_battleSeed=world;_userDefinedSeed=user;_globalRng=createRNG(world);_combatRng=createRNG(world)}
function setUserSeed(s){_userDefinedSeed=s}
// starts a battle on this seed: the same seed and the same actions always give the same battle
function seedBattle(s){_battleSeed=s;freezeCombatRng(0)}
const rng=(a,b)=>_globalRng.int(a,b);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const shuffle=a=>_globalRng.shuffle(a);
// v6.6.7: Frozen combat RNG — deterministic per action regardless of autoSpeed/click timing
let _combatRng=createRNG(_battleSeed);
function freezeCombatRng(seq){_combatRng=createRNG(hash32(`${_battleSeed}:combat:${seq}`))}
function combatChance(pct){return _combatRng.chance(pct)}
function combatInt(a,b){return _combatRng.int(a,b)}
function lootRNG(stage,wave){return createRNG(hash32(`${_battleSeed}:loot:${stage}:${wave}`))}
function equipRNG(dropId){return createRNG(hash32(`${_battleSeed}:equip:${dropId||uid()}`))}

