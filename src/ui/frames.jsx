// v1.1.7f: the six frames. A frame is a box in metres, by tier and by size; every picture of the frame fills the box, so two bodies of one frame are equally large and an effect needs
// one size for each frame. A new creature takes one of the six, never a size of its own. Bosses are one tier: story, hunt and season alike.
// w, h = the box. The effects of a frame, in metres as well: s = size of a first, second and third skill, hit = size of a blow its bodies deal, ring = width of the ring of a stun,
// z = size of the single strokes of a state (1 = on a person). The size of a painting is the side of the square with its area: a long flat one and a round one weigh the same
const FRAMES={
  small:{w:1.26,h:1.2,s:[1.25,1.5,1.95],hit:1.1,ring:.65,z:.8},      // common, small
  large:{w:1.83,h:1.7,s:[1.7,2.05,2.65],hit:1.35,ring:.8,z:1},       // common, large
  hero:{w:1.35,h:1.8,s:[1.7,2.05,2.65],hit:1.35,ring:.7,z:1},        // the five heroes, a rival, a shadow: 1.7 m of body in a picture with a margin
  elite:{w:1.47,h:2,s:[1.85,2.2,2.85],hit:1.55,ring:.75,z:1.1},      // elite
  tall:{w:3.15,h:4.2,s:[2.9,3.4,4.2],hit:2,ring:1.6,z:1.5},          // boss, narrow
  wide:{w:4.03,h:4.2,s:[2.9,3.4,4.2],hit:2,ring:1.8,z:1.5}};         // boss, broad
const FX_LONG=1.4;   // no painting is longer than this many times its size
const skillRank=k=>+k.slice(-1)-1;   // t1 → 0, t2 → 1, t3 → 2
// A picture that misses the shape of its box by a little is drawn to it, by at most 6% (nobody sees that). One that misses it by more is only made as large as the box allows: it waits for a new painting (frameMiss tells which)
const FRAME_BEND=.06,FRAME_MISS=.11;
const frameMiss=(id,r)=>{const f=FRAMES[bodyOf(id)[0]];return Math.log(f.w/f.h/r)};
const frameFit=(id,r)=>{const f=FRAMES[bodyOf(id)[0]],d=frameMiss(id,r),q=Math.abs(d)>FRAME_MISS?r:r*Math.exp(Math.max(-FRAME_BEND,Math.min(FRAME_BEND,d))),h=Math.min(f.h,f.w/q);return{r:q,h}};   // → width/height as it is drawn, height of the whole picture in metres
// id: [frame, middle of the trunk across, middle of the trunk down, half its width, half its height, the point it strikes with: across, down, its blow, its movement]. Shares of the picture.
// The trunk is what a blow lands on: without wings, tail, cloak, shield or staff. Measured on the pictures
const BODY={
  // small
  sprite:["small",.425,.51,.19,.255,.31,.5,"foe","dive"],bat:["small",.48,.53,.15,.24,.38,.8,"foe","dive"],hawk:["small",.38,.66,.18,.18,.17,.87,"foe","dive"],leech:["small",.37,.5,.22,.42,.09,.32,"bite","bite"],serpent:["small",.19,.42,.15,.38,.02,.08,"bite","bite"],
  // large
  shade:["large",.55,.32,.24,.26,.1,.82,"foe","dash"],nightmare:["large",.42,.45,.3,.3,.1,.5,"chill","drift"],archer:["large",.5,.45,.12,.2,.02,.32,"shot","cast"],golem:["large",.47,.36,.3,.34,.12,.85,"slam","slam"],
  // hero
  hero:["hero",.51,.38,.18,.25,.75,.42,"cut","step"],
  // elite
  e_assassin:["elite",.44,.38,.17,.2,.04,.12,"cut","dash"],e_healer:["elite",.52,.41,.17,.2,.1,.13,"force","cast"],e_mage:["elite",.54,.42,.24,.33,.04,.27,"force","cast"],e_knight:["elite",.52,.38,.3,.33,.12,.4,"slam","step"],
  // tall
  celestial:["tall",.48,.42,.18,.26,.04,.41,"force","cast"],hb_guardian:["tall",.5,.36,.33,.34,.1,.4,"slam","slam"],hb_wind:["tall",.46,.4,.21,.3,.3,.4,"force","cast"],hb_shadow:["tall",.52,.42,.27,.32,.1,.35,"cut","step"],thunder_g:["tall",.57,.47,.26,.32,.1,.52,"slam","step"],
  // wide
  wolf:["wide",.48,.48,.3,.17,.06,.2,"foe","leap"],tiger:["wide",.47,.39,.38,.26,.08,.35,"foe","leap"],dragon:["wide",.42,.62,.3,.16,.05,.27,"foe","leap"],hb_drake:["wide",.42,.42,.25,.24,.06,.2,"foe","leap"],hb_wyvern:["wide",.45,.63,.25,.15,.05,.72,"foe","leap"],hb_tortoise:["wide",.56,.55,.38,.25,.04,.42,"slam","slam"],boss_season:["wide",.53,.5,.3,.19,.1,.4,"foe","leap"],phoenix:["wide",.4,.48,.14,.2,.11,.13,"foe","bite"],hb_phoenix:["wide",.43,.57,.17,.2,.2,.84,"foe","dive"],hb_wraith:["wide",.52,.4,.3,.34,.08,.73,"chill","drift"],wraith:["wide",.5,.42,.24,.36,.05,.46,"chill","drift"],wind:["wide",.46,.42,.17,.27,.12,.45,"shot","cast"],void_g:["wide",.43,.36,.25,.34,.07,.42,"cut","step"],ancient:["wide",.5,.42,.33,.36,.12,.82,"slam","slam"]};
// a picture that is not in the table: a person
const bodyOf=art=>BODY[art]||BODY.hero,frameOf=art=>FRAMES[bodyOf(art)[0]];
const FX_BLOWS=["foe"];   // the blows that are painted; the others strike with the claws until their picture is there
const blowPic=art=>{const k=bodyOf(art)[7];return FX_BLOWS.includes(k)?k:"foe"};
// How a body strikes. Metres towards the other side, metres up, degrees (minus = leans forward for one who looks to the left), share of the time; a body that is 4 m tall takes the longer steps of its size
const FRAME_MOVE={
  cast:[[-.06,0,2.5,.28],[.12,0,-2.5,.44],[.08,0,-1.5,.62]],   // strikes from afar: stays where it stands
  step:[[-.07,0,1,.22],[.34,0,-3,.45],[.28,0,-2,.6]],
  slam:[[-.1,.06,3.5,.32],[.26,0,-5,.46],[.24,-.02,-4.5,.66]],
  dash:[[-.12,-.03,2,.2],[.85,.02,-5,.42],[.7,0,-3,.55]],
  leap:[[-.16,-.03,2.5,.25],[.6,.17,-4,.4],[.72,0,-2,.5]],
  dive:[[-.14,.3,5,.28],[.8,-.12,-11,.46],[.6,.05,-4,.62]],
  bite:[[-.06,.03,5,.3],[.2,-.02,-13,.42],[.16,0,-10,.55]],
  drift:[[-.1,.08,1.5,.3],[.42,.05,-3,.5],[.36,.02,-2,.68]]};
// who struck, from the lines a step has written into the log: "Name [skill]: 12", "Name → 🔷 Shield: -12", "Name [skill] → 👻 Clone: 12 absorbed" → {p: ids that hit the hero, clone: ids that hit the shadow}
function strikers(a,b){const old=new Set((a.log||[]).map(l=>l.id)),o={p:[],clone:[]},turns=e=>(b._enemyTurns?.[e.id]||0)-(a._enemyTurns?.[e.id]||0);
  const free=b.enemies.filter(e=>turns(e)>0),take=(n,side)=>{const same=free.filter(e=>e.name===n),e=same.find(e=>!o.p.includes(e.id)&&!o.clone.includes(e.id))||same[0];if(e&&!o[side].includes(e.id))o[side].push(e.id)};
  const L=(b.log||[]).filter(l=>!old.has(l.id));let shield=null;
  L.forEach(l=>{let m;if((m=l.msg.match(/^(.+) \[.+\] → 👻 Clone: /)))take(m[1],"clone");else if((m=l.msg.match(/^(.+) → 🔷 Shield: /))){take(m[1],"p");shield=m[1]}
    else if((m=l.msg.match(/^(.+) \[.+\]: \d/))){if(shield!==m[1])take(m[1],"p");shield=null}});
  return o}
