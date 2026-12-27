// ===== v1.1.4 Encyclopedia → Basics: how the hero grows. The tables are worked out from the game's own numbers, so they cannot fall behind them. =====
// body: [title, text]; tb: a table {h:[heads], r:[[cells]]}
const bsPct=(v,t)=>{const p=v/t*100;return p<.05?"—":`${p<10?Math.round(p*10)/10:Math.round(p)}%`};
const CODEX_BASICS=[
  {k:"start",n:"How to play",i:"\uE052",body:[
    ["Fight","A stage is a few waves of monsters, and a boss waits in the last one. Every wave won gives EXP and items."],
    ["Grow","Wear better gear and raise it with dust. Read manuals to raise your skills. Rank up every 10 levels."],
    ["Losing","Everything you have found stays with you. Get stronger, then try again."],
    ["Modes","Story: 10 stages, played through once; clearing it opens the rest. Endless: no last stage. Hunts: drop the sets you pick. Hero Board: the season boss, and duels against other heroes."]],links:["b:words","b:level","b:gear","b:arts","b:loot"]},
  {k:"words",n:"Words you will meet",i:"\uE0A1",body:[
    ["S1, S2, S3","The three skills of your martial art. S1 needs no rest; S2 and S3 rest for a few turns after use."],
    ["CR","The gauge that decides whose turn it is. Faster units fill it sooner, and act at 100."],
    ["CRT and CDM","How often a hit is critical, and how much harder it then lands."],
    ["EFF and RES","EFF helps your effects, such as Burn or Stun, take hold. RES helps you shake off those of the enemy."],
    ["T1 and T2","T1 is an art as you find it. T2 is made by fusing two of them."],
    ["Dust","What gear leaves when it is taken apart. It raises other gear of the same slot."],
    ["Trophies","What Hunt bosses leave. Spend them in the Shop."]],links:["b:start","c:turns","c:damage"]},
  {k:"level",n:"Level",i:"\uE057",body:[
    ["EXP","Every wave gives EXP, more at higher stages. The highest level is 100."],
    ["What a level gives","Base HP, ATK and DEF. Percent bonuses from gear multiply them."],
    ["Every 10 levels","Levelling stops until you rank up. EXP you earn meanwhile is kept."]],
    tbT:"Base stats by level",tb:()=>({h:["Level","HP","ATK","DEF"],r:[10,30,50,70,100].map(l=>{const b=charBonus(l);return[l,`+${b.hp}`,`+${b.atk}`,`+${b.def}`]})}),links:["b:rank","b:power"]},
  {k:"rank",n:"Rank-up",i:"\uE085",body:[
    ["When","At level 10, 20, 30 and so on up to 90."],
    ["What it takes","One crest of your current rank. Stage bosses drop it every time, at the stages below."],
    ["What it gives","Levels rise again, and you choose one blessing out of three."]],
    tbT:"Who drops the crest",tb:()=>({h:["Level","Crest","Boss of stage"],r:PILL_NAMES.map((n,i)=>[(i+1)*10,n,i<8?`${i*2+1}–${i*2+2}`:"17+"])}),links:["c:blessings","b:level"]},
  {k:"power",n:"Total Power",i:"\uE058",fx:["power"],body:[
    ["What it is","One number for how strong the hero is: how hard you hit, how often, and how much you can take."],
    ["Recommended Power","The Power at which most heroes clear that stage. Green: you have it. Red: more than 15% short."]],
    tbT:"Recommended Power",tb:()=>({h:["Endless","Recommended Power"],r:[1,10,20,30,40,50,60].map(s=>[`Stage ${s}`,recPower("endless",s)])}),links:["b:gear","b:upgrade","b:arts"]},
  {k:"gear",n:"Gear and rarity",i:"\uE028",body:[
    ["Six slots","Sword always has ATK, Helmet HP, Armor DEF. Ring, Amulet and Boots can have other main stats; only Boots can have SPD."],
    ["Main stat and substats","The main stat grows with every level. Substats are drawn when the piece drops."],
    ["Rarity","Decides how high the main stat goes, how many substats there are and the highest level."],
    ["Sets","Two pieces of one set already give a bonus; four and six give more. Warlord starts at three."],
    ["Loadouts","The hero keeps two loadouts, each with six pieces and a martial art. Both may use the same piece. What belongs to a loadout is never taken apart."]],
    tbT:"By rarity",tb:()=>({h:["Rarity","Main stat","Substats","Level"],r:RARITIES.map(r=>[R_NAME[r],`${Math.round(MAIN_RAR[r]*100)}%`,r==="epic"?"3, the 4th at +12":RARITY_CONFIG[r].subCount,`+${RARITY_CONFIG[r].maxLv}`])}),links:["b:upgrade","b:enhance","b:reforge","cat:sets"]},
  {k:"upgrade",n:"Upgrading gear",i:"⚒",body:[
    ["Dust","Taking a piece apart gives dust for its slot: a Sword gives dust for Swords only."],
    ["Every level","The main stat grows."],
    ["Every 3 levels","One substat, drawn by luck, grows too. The dots behind a substat count how often it grew."]],
    tbT:"What it costs",tb:()=>{const c=t=>DUST_COST.slice(1,t+1).reduce((a,b)=>a+b,0);return{h:["Level","Dust in all","Substat growths"],r:[3,6,9,12,15].map(l=>[`+${l}`,c(l),l/3])}},links:["b:enhance","b:gear","b:bag"]},
  {k:"enhance",n:"Enhancing",i:"\uE05F",fx:["enhance"],body:[
    ["What it does","Every line of a +15 piece becomes 8% higher, the main stat too. Once per piece."],
    ["Enhance Stone","Drops from waves, from Endless milestones and in the Shop."]],
    tbT:"Stones for one piece",tb:()=>({h:["Rarity","Stones"],r:["epic","legend","mythic"].map(r=>[R_NAME[r],enhanceCost({rarity:r})])}),links:["b:upgrade","b:reforge"]},
  {k:"reforge",n:"Reforging",i:"\uE060",body:[
    ["What it does","Turns one line of a +15 piece into the stat you choose. Costs one Reforge Stone."],
    ["How much","Each stat shows the range it can land in. The new line is never worth more than the line was at first."],
    ["One line","Only one line per piece can be reforged. The first time you choose any stat; after that the line changes only between the stat it had and the one you chose, as often as you like."],
    ["What to reforge","A line with a high number and many growths, but a stat you do not need."]],links:["b:enhance","b:upgrade"]},
  {k:"arts",n:"Martial arts and skills",i:"\uE0A1",fx:["manual"],body:[
    ["Three skills","S1 is always ready. S2 and S3 are stronger and need turns to come back."],
    ["What it scales from","Each art hits with one stat: ATK, SPD, DEF or HP. Choose gear with that stat."],
    ["Manuals","One manual raises one skill by 1 level, up to +15. Manual 1 is for S1, 2 for S2, 3 for S3. Taking an art apart gives two manuals."],
    ["Branches","At +5, +10 and +15 you choose one of two upgrades for that skill."]],
    tbT:"Skill power by rarity",tb:()=>({h:["Rarity","Skill power"],r:Object.entries(RARITY_MULT).map(([r,m])=>[R_NAME[r],`×${m}`])}),links:["b:auto","c:fusion","c:damage"]},
  {k:"auto",n:"Auto",i:"⏩",body:[
    ["What it does","Auto picks a skill and a target every turn. In a series of repeats it also goes on from wave to wave."],
    ["Auto order","A skill left to the AI is used when it is worth most. You can give a skill a rule instead, such as “when HP is below 50%”: skills with a rule go first, in the order you set."]],links:["b:arts","c:turns"]},
  {k:"prof",n:"Faction and proficiency",i:"\uE0A2",body:[
    ["Element",`You hit the faction yours counters ${Math.round((ELEM_UP-1)*100)}% harder, and the one that counters you ${Math.round((1-ELEM_DOWN)*100)}% weaker. Monsters hit you equally hard whatever their faction.`],
    ["Proficiency","Every wave raises it, more at higher stages. Every 10th level gives a bonus for good, up to level 100."],
    ["Changing faction","Takes one Attunement Stone. Each faction keeps the level you reached in it."],
    ...Object.values(FACTION_INFO).map(f=>[f.name,f.line])],links:["b:start","c:damage"]},
  {k:"bag",n:"Bag and taking apart",i:"\uE029",body:[
    ["Room",`${BAG_CAP.equip} pieces of gear and ${BAG_CAP.martial} martial arts. When it is full, the weakest piece that is neither locked nor worn is taken apart.`],
    ["Lock","A locked piece is never taken apart."],
    ["Taking apart","Gear gives dust, more for higher rarity and level. Arts give two manuals."],
    ["At once","In the clean-up box you can have new finds up to a rarity taken apart as they drop."]],links:["b:upgrade","b:loot"]},
  {k:"season",n:"Season boss",i:"\uE053",body:[
    ["Who it is",SEASON_TEXT.who],["The aim",SEASON_TEXT.how[0][1]],["Element",SEASON_TEXT.how[1][1]],["Control",SEASON_TEXT.how[2][1]],["Its strength",SEASON_TEXT.how[3][1]],
    ["Recording","The server fights every battle again before it goes on the board. Your best one can be watched by others."],
    ["Reward for first place","A profile picture only the winner has. The ranking closes at the end of 15 January 2027."],
    ["Cheating","An edited save or a sped-up page keeps the browser off the Hero Board until the season is over, and what the hero reached no longer counts. Battles that keep ending differently cost a week."]],
    tbT:"Its turns",tb:()=>({h:["Turn","Skill","What it does"],r:SEASON_ORDER.map((s,i)=>[i+1,SEASON_SKILLS[s].name,SEASON_WHAT[i]])}),links:["c:turns","fx:def_break"]},
  {k:"loot",n:"What drops",i:"\uE053",body:[
    ["Every wave","One item, sometimes two (35%). Of 100 items about 66 are gear, 22 martial arts, 6 manuals, 5 Reforge Stones and 1 or 2 Enhance Stones."],
    ["Bosses","Also a rank crest, and an Attunement Stone 8% of the time. From Endless 50 on, the last digit of the stage also says what the boss always drops."],
    ["Hunts","Only the boss drops: gear of the set you picked."]],
    preT:"What the boss always drops, from Endless 50 on",pre:()=>({h:["Last digit","The boss always drops"],r:[1,2,3,4,5,6,7,9,0].map(d=>[d===7?"7, 8":d,MAIN_DROPS.find(x=>x.k===lootMain("endless",50+d)).n])}),
    tbT:"Chances by rarity",tb:()=>{const row=(m,s,a)=>rarityRow(s,m,a).slice(2).map(v=>bsPct(v,100)),two=(l,m,s)=>[[`${l} · gear`,...row(m,s)],[`${l} · arts`,...row(m,s,true)]];
      const hr=i=>{const w=HUNT_RARITY[i],t=w.reduce((x,y)=>x+y,0);return w.slice(2).map(v=>bsPct(v,t))};
      return{h:["Rarity","Rare","Epic","Legendary","Mythic"],r:[...two("Story 1","normal",1),...two("Story 10","normal",10),...two("Endless 50","endless",50),...two("Endless 100","endless",100),...HUNT_DIFF.map((d,i)=>[`Hunt, ${d.name}`,...hr(i)])]}},links:["c:hunt","c:endless","b:rank"]},
];
function BasicsPage({c}){const t=c.tb&&c.tb(),p=c.pre&&c.pre();
  return <React.Fragment>{(c.fx||[]).map(f=><CxFx key={f} k={f}/>)}<CxFacts rows={c.body}/>{p&&<CxFrame t={c.preT}><CxTable {...p}/></CxFrame>}{t&&<CxFrame t={c.tbT}><CxTable {...t}/></CxFrame>}</React.Fragment>}
// "?" on a screen: the page about it opens on top, without leaving the screen
function openHelp(k){try{window.dispatchEvent(new CustomEvent("homa:help",{detail:k}))}catch(e){}}
function HelpBtn({k}){return <button type="button" className="btn hq" onClick={e=>{e.stopPropagation();openHelp(k)}} title="Help" aria-label="Help">?</button>}
function HelpHost(){const[h,setH]=useState([]);const cur=h[h.length-1],box=useRef(null);
  useEffect(()=>{const f=e=>setH([e.detail]),x=()=>setH([]);window.addEventListener("homa:help",f);window.addEventListener("homa:codex",x);return()=>{window.removeEventListener("homa:help",f);window.removeEventListener("homa:codex",x)}},[]);
  useEffect(()=>{if(box.current)box.current.scrollTop=0},[cur]);
  if(!cur)return null;const close=()=>setH([]);
  return <Win title="Help" over="hq-o" cls="hq-m" onClose={close} foot={<React.Fragment>{h.length>1&&<button className="btn" onClick={()=>setH(h.slice(0,-1))}>← Back</button>}<button className="btn" onClick={()=>openCodex(cur)}>Open in the Encyclopedia</button></React.Fragment>}>
    <div className="hq-b" ref={box}><CodexCtx.Provider value={{go:k=>k.startsWith("cat:")?openCodex(k):setH([...h,k])}}><CodexPage k={cur}/></CodexCtx.Provider></div></Win>}
