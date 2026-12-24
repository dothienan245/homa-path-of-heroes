#!/usr/bin/env node
// Puts the battle engine (src/engine/) into server/worker.src.js and writes server/worker.js, the server half of the Worker con-duong-anh-hung (see wrangler.jsonc).
// Run after any change in src/engine/ or server/worker.src.js:  npm run build:worker
const fs=require("fs"),path=require("path");const root=path.join(__dirname,"..");
const code=require("./engine_bundle.js")("ENGINE");
const E=new Function(code+"\nreturn ENGINE")();
const{duelSet}=require("../tests/engine/heroes.js");
const d=duelSet(E,12).filter(x=>x.res).sort((a,b)=>b.acts.length-a.acts.length)[0];
const w=fs.readFileSync(path.join(root,"server/worker.src.js"),"utf8");
const put=(t,mark,body)=>{const i=t.indexOf(mark);if(i<0)throw new Error("worker.src.js has no "+mark);return t.slice(0,i)+body+t.slice(i+mark.length)};
let out=put(w,"/*{{engine}}*/",code);// v1.1.5d: the version of the game, taken from its change log, so page and server can be compared
const ver=(/CHANGE_LOGS=\[\s*\{ver:"(v[\d.]+[a-z]?)"/.exec(fs.readFileSync(path.join(root,"src/ui/changelog.jsx"),"utf8"))||[])[1];if(!ver)throw new Error("changelog.jsx: no version found");
out=put(out,'/*{{ver}}*/""',JSON.stringify(ver));out=put(out,"/*{{warm}}*/null",JSON.stringify({atk:d.atk,def:d.def,seed:d.seed,acts:d.acts}));
// the tables that a new era starts empty, taken from schema.sql
const sql=fs.readFileSync(path.join(root,"server/schema.sql"),"utf8").replace(/--.*$/gm,"").split(";").map(x=>x.replace(/\s+/g," ").trim()).filter(x=>/^CREATE (TABLE|INDEX) IF NOT EXISTS (heroes|saves|clears|reports|duels)/.test(x)&&!/_1_1_\d/.test(x)).map(x=>x.replace(" IF NOT EXISTS",""));
if(sql.length!==12)throw new Error("schema.sql: expected 12 statements, found "+sql.length);
out=put(out,"/*{{schema}}*/[]",JSON.stringify(sql));
fs.writeFileSync(path.join(root,"server/worker.js"),"// Built by tools/build_worker.js — edit server/worker.src.js and src/engine/, not this file.\n"+out);
console.log(`built server/worker.js: ${(out.length/1024).toFixed(0)} KB, engine ${E.ENGINE_VER}`);
