// Random but legal heroes for engine tests (shared by node and the browser page)
function testHero(E,R,seed){
  E.seedEngine({uidPrefix:"t"+seed,world:seed,user:seed});
  const sc=R.pick(E.MARTIAL_SCHOOLS),el=R.pick(E.ELEMENTS),cl=R.int(20,95);
  const s1=R.pick(E.EQUIP_SETS).id,s2=R.pick(E.EQUIP_SETS).id;
  const card={v:1,season:E.PVP_SEASON,name:"Test "+seed,code:String(1000+seed%9000),elem:el.id,cl,ml:Math.min(100,cl),buffs:[],
    art:{s:sc.id,a:null,b:null,t:1,f:0,r:R.pick(["rare","epic","legend"]),lv:R.int(0,20),plan:null,
      mv:[0,1,2].map(i=>({k:"t1:"+i,lv:R.int(0,15),br:{}}))},
    eq:E.EQUIP_SLOTS.map((sl,i)=>{const e=E.makeEquip(40,"endless",{slot:sl.id,rarity:R.pick(["epic","legend","mythic"]),setId:i<4?s1:s2});
      return{sl:e.slot,r:e.rarity,ms:e.mainStat,lv:R.int(6,15),en:0,set:e.setId||null,sub:(e.allSubStats||[]).map(x=>[x.key,x.val,x.rolls||0])}})};
  // v1.1.4: one random blessing for every rank the hero has reached
  const path=R.int(1,3);for(let t=1;t<=Math.floor((cl-1)/10)&&t<=9;t++){const c=E.BLESS_NODES.filter(n=>n.tier===t&&(!n.path||n.path===path));card.buffs.push((t===1?c[path-1]:R.pick(c)).id)}
  // take the branch names from the game's own table: one branch at +5, +10, +15
  const br=sc.branches||null;if(br)card.art.mv.forEach((m,i)=>{[5,10,15].forEach(L=>{if(m.lv<L)return;const o=(br[i]&&(br[i][L]||br[i][String(L)]))||null;if(Array.isArray(o)&&o.length)m.br[L]=R.pick(o).n})});
  return card}
function playDuel(E,atk,def,seed){let s=E.newDuel({},def,{atk,seed});let g=0;
  while(s&&s.phase==="combat"&&g++<500){const c=E.autoChoose(s);const r=E.executeSkill({...s,targetIdx:c.targetIdx},c.mi);if(r===s)return null;s=r}
  return s&&s.phase==="pvp_end"?s:null}
function duelSet(E,n,from=1){const R=E.createRNG(777);const out=[];
  for(let i=0;i<n;i++){const atk=testHero(E,R,from+i*2),def=testHero(E,R,from+i*2+1),seed=E.hash32("duel"+i);
    const s=playDuel(E,atk,def,seed);out.push({atk,def,seed,acts:s?s.pvp.acts:null,res:s?s.pvpResult:null,fx:s?s._fx:null})}
  return out}
if(typeof module!=="undefined")module.exports={testHero,playDuel,duelSet};
