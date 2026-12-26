#!/usr/bin/env node
// The trial room (server/room/): puts the engine, the page and twelve heroes to choose from into server/room/room.js, which is not kept in the repository.
const fs=require("fs"),path=require("path");const dir=path.join(__dirname,"../server/room");const L=require("./lab.js"),E=L.engine();
const read=f=>fs.readFileSync(path.join(dir,f),"utf8");
const code=require("./engine_bundle.js")("ENGINE",{more:["replayMatch","openMatch","matchTurn","matchSeen","matchCan","matchAuto","matchAct","matchMark"]});
E.seedEngine({uidPrefix:"r",world:1,user:1});const D=L.dice(2027),heroes=[];
for(const s of E.MARTIAL_SCHOOLS){const p=L.randomHero(E,D,{cl:100});p.martial=L.makeArt(E,s.id,null,{rarity:"legend",lv:12});p.equips=E.EQUIP_SLOTS.map((x,i)=>{let e=E.withDice(D.int(1,2e9),()=>E.makeEquip(60,"endless",{rarity:"legend",slot:x.id,setId:i<4?"dragon":"shadow"}));e={...e,q:D.int(1,2e9)};for(let z=12;z--;)e=E.upGear(e)||e;return e});heroes.push({n:s.name,c:E.heroCard(p)})}
const put=(t,mark,body)=>{const i=t.indexOf(mark);if(i<0)throw new Error("no "+mark);return t.slice(0,i)+body+t.slice(i+mark.length)};
const client=code+"\nconst HEROES="+JSON.stringify(heroes)+";\n"+read("client.src.js");
let out=put(read("room.src.js"),"/*{{engine}}*/",code);out=put(out,'/*{{page}}*/""',JSON.stringify(read("page.html")));out=put(out,'/*{{client}}*/""',JSON.stringify(client));
// a card is looked at with the very rules of the main server
const w=fs.readFileSync(path.join(__dirname,"../server/worker.src.js"),"utf8"),part=(from,to)=>{const i=w.indexOf(from),j=w.indexOf(to,i);if(i<0||j<0)throw new Error("worker.src.js has no "+from);return w.slice(i,j+to.length)};
out=put(out,"/*{{card}}*/",part("const RULES = {","};\n")+part("function cardProblem(c) {","\n}\n"));
fs.writeFileSync(path.join(dir,"room.js"),"// Built by tools/build_room.js\n"+out);console.log(`built server/room/room.js: ${(out.length/1024).toFixed(0)} KB, ${heroes.length} heroes`);
