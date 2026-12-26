// v1.1.6e — A MATCH BETWEEN TWO PEOPLE. The same battle as a duel, but the second hero gets its orders from outside instead of from the AI.
// One order at a time: matchTurn says whose word is needed, matchAct carries it out and runs on to the next word that is needed.
// THE DICE ARE HIDDEN. A duel has one seed, so a browser can work out the whole battle beforehand. In a match every order comes with dice of its own, drawn by the
// server after the order was given: nobody knows the outcome before choosing. The same heroes, orders and dice always give the same match (replayMatch).
// Nothing in the game uses this yet: it is the ground for PvP.
const MATCH_VER=1;
const matchTurn=s=>s&&s.phase==="combat"?s.pvp.turn||"a":null;            // "a", "b" or null (over)
const openMatch=(a,b,dice)=>{const s=newDuel({},b,{atk:a,seed:dice,two:1});return s&&{...s,pvp:{...s.pvp,orders:[]}}};
// what the second hero sees when it is his turn: itself as the hero, the other one as the enemy. The effects at the start of the turn have already run down
const matchSeen=(s,by)=>by==="b"?ghostView(s,s,s.enemies[0]).M:s;
const canUse=(v,mi)=>{const m=v.martial?.moves?v.martial.moves[mi]:mi===0?DEFAULT_S1:null;return!!m&&!((m.currentCd||0)>0)&&!(m.type==="phantom_s2"&&!(v.clone?.hp>0))};
const matchCan=(s,by)=>{if(matchTurn(s)!==by)return[];const v=matchSeen(s,by);return[0,1,2].filter(mi=>canUse(v,mi))};
const matchAuto=s=>autoChoose(matchSeen(s,matchTurn(s))).mi;               // for a player who is gone or out of time
// an order that is not allowed changes nothing: null
function matchAct(s,by,mi,dice){if(matchTurn(s)!==by||!matchCan(s,by).includes(mi)||!whole(dice,1,4294967295))return null;
  const x={...s,_fx:null,pvp:{...s.pvp,seed:dice,orders:[...s.pvp.orders,by+mi]}},r=by==="a"?executeSkill(x,mi):resolveEnemyPhase({...x,pvp:{...x.pvp,cmd:{mi},first:x.pvp.first||"def"}});return r===x?null:r}
// a short mark of everything that counts: two browsers and the server compare it after every order
const matchMark=s=>hash28(JSON.stringify([s.phase,s.pvp.turn,s.hp,s.shield,Math.round(s.pCR*1e6),s.pfx,s.clone,s._playerTurns||0,(s.martial?.moves||[]).map(m=>m?.currentCd||0),
  s.enemies.map(e=>[e.hp,e.shield||0,Math.round((e.cr||0)*1e6)]),s.ghost.pfx,s.ghost._playerTurns||0,(s.ghost.martial?.moves||[]).map(m=>m?.currentCd||0)])).slice(0,12);
// fights a whole match again. dice[0] opens it, dice[i+1] belongs to order i
function replayMatch({a,b,dice,orders}){if(!Array.isArray(orders)||orders.length>500||!Array.isArray(dice)||dice.length!==orders.length+1)return{error:"form"};
  let s=openMatch(a,b,dice[0]);if(!s)return{error:"card"};
  for(let i=0;i<orders.length;i++){const m=/^([ab])([0-2])$/.exec(String(orders[i]));s=m&&matchAct(s,m[1],+m[2],dice[i+1]);if(!s)return{error:"order",at:i}}
  return{ok:true,over:s.phase!=="combat",res:s.pvpResult||null,mark:matchMark(s),s}}
