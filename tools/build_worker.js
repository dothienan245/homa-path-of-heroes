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
// the tables that v1.1.6d, v1.1.6e, v1.1.6g, v1.1.6h, v1.1.6i and v1.1.6j add, taken from schema.sql
for(const[v,mark,n]of[["v1.1.6d","/*{{schema}}*/[]",6],["v1.1.6e","/*{{schema_e}}*/[]",1],["v1.1.6g","/*{{schema_g}}*/[]",7],["v1.1.6h","/*{{schema_h}}*/[]",7],["v1.1.6i","/*{{schema_i}}*/[]",1],["v1.1.6j","/*{{schema_j}}*/[]",1],["v1.1.7b","/*{{schema_k}}*/[]",1]]){
  const sql=((new RegExp(`-- >>> new in ${v}[^\\n]*\\n([\\s\\S]*?)-- <<<`).exec(fs.readFileSync(path.join(root,"server/schema.sql"),"utf8"))||[])[1]||"").replace(/^\s*--.*$/gm,"").split(";").map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);
  if(sql.length!==n||sql.some(x=>!/^CREATE (TABLE|INDEX) IF NOT EXISTS /.test(x)))throw new Error(`schema.sql: expected ${n} statements in the part of ${v}, found ${sql.length}`);
  out=put(out,mark,JSON.stringify(sql))}
fs.writeFileSync(path.join(root,"server/worker.js"),"// Built by tools/build_worker.js — edit server/worker.src.js and src/engine/, not this file.\n"+out);
console.log(`built server/worker.js: ${(out.length/1024).toFixed(0)} KB, engine ${E.ENGINE_VER}`);
