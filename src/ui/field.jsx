// ===== v1.1.4: the battle field as one map =====
// Every place is a vector on the ground: x = percent of the width from the left edge, d = depth (0 = front line, 1 = far line). A unit stands on its
// vector with the point between its feet, whatever its picture looks like. The places are the same in every mode and every stage: nobody moves when
// someone falls, and a number always means the same place. Two sides face each other; the enemies stand 1 – 2 – 1: front, far, near, rear.
// The four enemy places were chosen by measuring: random waves of the real pictures on a computer and a phone field, least covered figures and tags.
const FIELD={
  hero:[21,.3],clone:[34,0],rival:[79,.3],            // the rival mirrors the hero
  foe:[[52,.36],[67.5,.95],[77.5,0],[91,.12]],       // 1 front, 2 far, 3 near, 4 rear: an elite always takes the rear
  boss:[75,.08],guard:[53,0]};                        // the elite that escorts a boss stands before it
function foeSpot(i,run){const e=run.enemies[i];if(isRival(e))return FIELD.rival;if(e.isBoss)return FIELD.boss;
  if(run.enemies.some(x=>x.isBoss))return FIELD.guard;if(e.isElite)return FIELD.foe[3];
  return FIELD.foe[Math.min(3,run.enemies.slice(0,i).filter(x=>!x.isElite).length)]}
const spotStyle=([x,d])=>({"--x":x,"--d":d,zIndex:20-Math.round(d*10)});
// How big: one ruler in metres for everybody on the field, the hero included, the same as in the size chart. A grown person is 1.7 m.
// The CSS turns metres into pixels (--mt = one metre, see foe.css). v1.1.4b: that metre is the same in every battle on one screen. It is chosen so that the
// tallest creature (TALLEST) stands inside the field; the hero never changes size from one stage or mode to the next.
const PERSON_M=1.7;
// Pictures of enemies, made by tools/foe_import.py and measured one by one:
// v = the painting, when it is not the first one: a new painting takes a new file name (wolf2_fire.webp), because a browser may go on showing the old file for a while, and it would be stretched to the new shape
// e = the elements there is a picture for · r = width / height
// full = the whole picture stays under the boss bar (its crown is the point of it) · b = share of the picture's height that is the body, when a bow, a staff or a ring of drums rises above the head
// f = where the feet are, h = where the head is (share of the width from the left) · l = metres above the ground
// o = the head for the ring of a stun: [middle, top of the skull without horns and ears, width], shares of the width, the height and the width of the picture
const FOE_ALL=["fire","water","wood","metal","earth"],hbE=x=>[x,...FOE_ALL.filter(e=>e!==x)];
const FOE_ART={
  sprite:{e:FOE_ALL,r:1.062,f:.51,h:.4,l:.55,o:[.38,.25,.28]},bat:{e:FOE_ALL,r:1.122,f:.51,h:.42,l:.75,o:[.42,.3,.2]},leech:{e:FOE_ALL,r:1.048,f:.6,h:.42,o:[.2,.1,.3]},hawk:{e:FOE_ALL,r:.989,f:.48,h:.45,l:.6,o:[.2,.46,.22]},
  serpent:{e:FOE_ALL,r:1.028,f:.45,h:.22,o:[.16,0,.26]},shade:{e:FOE_ALL,r:1.191,f:.5,h:.33,o:[.31,0,.18]},nightmare:{e:FOE_ALL,r:.982,f:.46,h:.25,l:.3,o:[.14,.22,.3]},archer:{v:2,e:FOE_ALL,r:1.077,b:.86,f:.53,h:.48,o:[.48,.15,.14]},golem:{e:FOE_ALL,r:.968,f:.48,h:.38,o:[.38,.06,.18]},
  e_assassin:{v:2,e:FOE_ALL,r:.687,f:.45,h:.42,o:[.41,.05,.19]},e_healer:{v:2,e:FOE_ALL,r:.739,b:.91,f:.52,h:.54,o:[.54,.1,.19]},e_mage:{e:FOE_ALL,r:.728,f:.54,h:.5,o:[.5,.05,.17]},e_knight:{e:FOE_ALL,r:.747,f:.56,h:.48,o:[.48,0,.22]},
  // the bosses of the ten stages. Every element: in Endless they come back in another one
  wolf:{v:2,e:hbE("fire"),r:.966,f:.54,h:.2,o:[.23,.06,.24]},tiger:{e:hbE("water"),r:1.002,b:.892,f:.52,h:.12,o:[.15,.14,.28]},wraith:{e:hbE("wood"),r:.865,f:.58,h:.38,o:[.39,.01,.22]},wind:{e:hbE("metal"),r:.958,b:.849,f:.48,h:.38,o:[.41,.15,.15]},dragon:{v:2,e:hbE("earth"),r:.96,f:.44,h:.18,o:[.21,.11,.2]},
  thunder_g:{e:hbE("fire"),r:.822,b:.85,f:.61,h:.55,o:[.56,.15,.14]},phoenix:{e:hbE("water"),r:.983,f:.4,h:.27,o:[.27,.03,.13]},celestial:{v:2,e:hbE("wood"),r:.756,f:.47,h:.48,o:[.47,.1,.13]},void_g:{e:hbE("metal"),r:.959,f:.44,h:.45,o:[.42,0,.16]},ancient:{e:hbE("earth"),r:.921,f:.57,h:.3,o:[.3,.18,.17]},
  // Hunt bosses come in every element (the first is the one shown outside battle). Wings, sails and the pavilion rise above the body (b)
  hb_drake:{v:2,e:hbE("fire"),r:.967,f:.53,h:.14,o:[.17,.04,.24]},hb_wyvern:{e:hbE("metal"),r:.984,b:.56,f:.43,h:.14,o:[.1,.53,.2]},
  hb_guardian:{e:hbE("wood"),r:.68,f:.51,h:.48,o:[.49,0,.17]},hb_tortoise:{e:hbE("water"),r:1.021,b:.71,f:.5,h:.12,o:[.1,.36,.17]},
  hb_phoenix:{e:hbE("fire"),r:1.05,b:.69,f:.5,h:.3,l:.2,o:[.29,.34,.17]},hb_wind:{e:hbE("metal"),r:.714,b:.935,f:.44,h:.49,o:[.44,.09,.13]},
  boss_season:{e:["void"],r:.929,full:1,b:.735,f:.52,h:.17,o:[.17,.29,.2]},
  hb_shadow:{e:hbE("earth"),r:.765,b:.93,f:.43,h:.48,o:[.5,.08,.15]},hb_wraith:{e:hbE("wood"),r:.991,f:.6,h:.32,o:[.32,.08,.2]}};
// v1.1.7f: how large each is comes from its frame (frames.jsx), not from the creature
for(const k in FOE_ART){const a=FOE_ART[k],f=frameFit(k,a.r);a.r=f.r;a.m=f.h*(a.b||1)}   // m = height of the body in metres
const HERO_HEAD=[.5,.04,.15];
const TALLEST=4.4;   // metres; --tall in foe.css. A new picture must not be higher
const picM=id=>{const a=FOE_ART[id];return a.m/(a.b||1)};   // height of the whole picture in metres
const foeVars=e=>{if(isRival(e))return null;const a=FOE_ART[e.defId];if(!a)return{"--m":e.isBoss?4:e.isElite?1.75:1};   // an enemy without a picture keeps its sign
  const R=x=>Math.round(x*1000)/1000,h=picM(e.defId);return{"--m":R(h),"--ar":a.r,"--fx":a.f,"--hx":a.h,"--lf":R((a.l||0)/h)}};
// v1.1.5: the size of the field in pixels, for arena.css. Measured here because not every tablet browser recounts container units when it is turned
const useFieldSize=()=>{const ref=useRef(null);useLayoutEffect(()=>{const el=ref.current;if(!el)return;
  const set=()=>{const w=el.clientWidth,h=el.clientHeight;if(w&&h){el.style.setProperty("--cwp",`${w/100}px`);el.style.setProperty("--chp",`${h/100}px`)}};set();
  if(typeof ResizeObserver==="undefined"){window.addEventListener("resize",set);return()=>window.removeEventListener("resize",set)}
  const o=new ResizeObserver(set);o.observe(el);return()=>o.disconnect()},[]);return ref};
// the painted ground of each mode: one ink picture by day (Giấy Dó) and one by night (Kim Dạ), only the one in use is loaded
const FIELD_BG={normal:"story",endless:"endless",hunt_atk:"lair",hunt_def:"palace",hunt_spd:"spire",hunt_mix:"abyss",pvp:"duel",season:"abyss"};
const ArenaGround=React.memo(function ArenaGround({mode}){const b=FIELD_BG[mode]||"story";
  return <div className="ar-bg" aria-hidden="true" data-bg={b} style={{"--day":`url(assets/bg/${b}_day.webp)`,"--night":`url(assets/bg/${b}_night.webp)`}}/>});
