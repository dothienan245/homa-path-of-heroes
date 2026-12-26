// v1.1.6e — the laboratory: the game's own engine with random but lawful heroes, for simulations (tests/engine/golden.js, tools/art_table.js).
// The same numbers in, the same battles out: nothing here uses the clock or Math.random.
const path=require("path");
const engine=(root)=>new Function(require("./engine_bundle.js")("ENGINE",{all:true,root})+"\nreturn ENGINE")();
function dice(seed){let r=(seed>>>0)%2147483646+1;const R=()=>{r=(Math.imul(r,48271)>>>0)%2147483647;return r/2147483647};return{R,int:(a,b)=>a+Math.floor(R()*(b-a+1)),pick:a=>a[Math.floor(R()*a.length)],mix:a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}}}
// an art of the school a, or the fusion of a and b. lv: level of the three skills (a number, or a function of the slot); pick(i,L,options): which branch
function makeArt(E,a,b,{rarity="mythic",lv=15,pick=(i,L,o)=>o[0]}={}){
  const plain=id=>{const s=E.SCHOOL_MAP[id];return{id:E.uid(),type:"martial",schoolId:id,name:s.name,rarity,scaleStat:s.scaleStat,tags:s.tags||[],moves:s.moves.map(m=>({...m,currentCd:0,skillLv:0})),baseMoves:s.moves.map(m=>({...m})),level:0,fusionCount:0,cp:0}};
  let r=plain(a);if(b)for(let z=0;;z++){const f=E.withDice(E.seedOf("fuse",a,b,z),()=>E.fuseSchools(plain(a),plain(b)));if(f.success){r=f.result;break}if(f.invalid||z>200)return null}
  return levelArt(E,r,lv,pick)}
function levelArt(E,r,lv,pick){const T=E.martialBranches(r);
  return{...r,moves:r.moves.map((m,i)=>{const l=typeof lv==="function"?lv(i):lv,br={};for(const L of Object.keys(T?.[i]||{}))br[L]=pick(i,+L,T[i][L]).n;return{...E.levelMove(m,i,l,br,T),id:m.id}})}}
// one hero out of the dice: any faction, level, art, gear, blessings
function randomHero(E,D,o={}){const ids=E.MARTIAL_SCHOOLS.map(s=>s.id),cl=o.cl||D.pick([20,40,60,80,100,100]),el=o.elem||D.pick(E.ELEMENTS).id,sets=[D.pick(E.EQUIP_SETS).id,D.pick(E.EQUIP_SETS).id];
  let art=null;while(!art)art=makeArt(E,D.pick(ids),D.R()<.6?D.pick(ids):null,{rarity:D.pick(E.RARITIES),lv:()=>D.int(0,15),pick:(i,L,x)=>D.pick(x)});
  if(D.R()<.3)art.plan={order:D.mix([0,1,2]),freq:[D.pick(["always","lowhp"]),"always",D.pick(["always","lowhp"])]};
  const buffs=[];for(const n of D.mix(E.BLESS_NODES))if(!E.blessProblem([...buffs,n.id],cl))buffs.push(n.id);
  const equips=E.EQUIP_SLOTS.map((s,i)=>{let e=E.withDice(D.int(1,2e9),()=>E.makeEquip(D.pick([5,60,200]),"endless",{rarity:D.pick(["rare","epic","legend","mythic"]),slot:s.id,setId:sets[i<4?0:1]}));
    e={...e,q:D.int(1,2e9)};for(let z=D.int(0,15);z--;){const v=E.upGear(e);if(!v)break;e=v}return e.level>=15&&D.R()<.4?{...e,enhanced:true}:e});
  return{charId:"c",heroName:"A",heroCode:"0001",elemId:el,elem:E.ELEM_MAP[el],cl,exp:D.int(0,500),masteryLv:D.pick([0,30,70,100]),masteryExp:0,factionLevels:{},pills:[],inventory:[],dustStore:{},essence:0,
    achievements:{kills:0,items:0,arts:0,stages:0,fusions:0,enhances:0,endlessBest:400},huntClears:Object.fromEntries(E.HUNT_GROUPS.map(g=>[g.id,3])),martial:art,buffs:buffs.map(id=>({id})),equips}}
module.exports={engine,dice,makeArt,randomHero,root:path.join(__dirname,"..")};
