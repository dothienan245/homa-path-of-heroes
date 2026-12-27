// local test server: the Worker on Node with node:sqlite as D1
import http from "node:http";import fs from "node:fs";import { DatabaseSync } from "node:sqlite";
// v1.1.6j: a new best stage needs its battle. Most tests write clears down without having fought; for them the Worker is started without that one rule. BATTLES=1: the Worker as it is
const NO_FIGHT="const free = Math.max(",loose=f=>{if(process.env.BATTLES)return f;const t=fs.readFileSync(f,"utf8");if(!t.includes(NO_FIGHT))return f;const g=f.replace(/\.mjs$/,"")+".loose.mjs";fs.writeFileSync(g,t.replace(NO_FIGHT,NO_FIGHT+"1e6, "));return g};
const F=loose(process.argv[3]);let W=(await import(F)).default,W2=(await import(F+"?2")).default;   // Cloudflare runs many copies of a Worker over one database; ?copy=2 asks the second
const db=new DatabaseSync(":memory:");db.exec(fs.readFileSync(process.argv[2],"utf8"));if(process.argv[4])db.exec(fs.readFileSync(process.argv[4],"utf8"));
// v1.1.6g: heroes made for a test wear gear that never dropped. They count as heroes from before v1.1.6g, unless the test is about new ones (FRESH=1)
if(!process.env.FRESH)try{db.exec("CREATE TRIGGER older AFTER INSERT ON fresh BEGIN INSERT OR IGNORE INTO elders (hid) VALUES (NEW.hid); DELETE FROM fresh WHERE hid = NEW.hid; END")}catch(e){}
let ahead=0;const real=Date.now;Date.now=()=>real()+ahead;   // tests only: /__tick lets a minute pass
let down=false;const gate=()=>{if(down)throw new Error("D1_ERROR: Your account has exceeded D1's free tier daily row read limit.")};const seen=new Set();let trips=0;   // how often a request asks the database: on Cloudflare every one is a trip over the network
class Stmt{constructor(sql){this.sql=sql;this.args=[]}bind(...a){const s=new Stmt(this.sql);s.args=a.map(x=>x===undefined?null:typeof x==="boolean"?(x?1:0):x);return s}
  first(){trips++;try{gate()}catch(e){return Promise.reject(e)}seen.add(this.sql);return Promise.resolve(db.prepare(this.sql).get(...this.args)??null)}all(){trips++;try{gate()}catch(e){return Promise.reject(e)}seen.add(this.sql);return Promise.resolve({results:db.prepare(this.sql).all(...this.args)})}
  run(){trips++;try{gate()}catch(e){return Promise.reject(e)}seen.add(this.sql);return Promise.resolve(db.prepare(this.sql).run(...this.args))}}
const env={DB:{prepare:sql=>new Stmt(sql),batch:async st=>{const out=[];const n=trips;db.exec("BEGIN");try{for(const s of st)out.push(/^\s*SELECT/i.test(s.sql)?await s.all():await s.run());db.exec("COMMIT");trips=n+1}catch(e){db.exec("ROLLBACK");throw e}return out}}};
http.createServer(async(req,res)=>{let body="";for await(const c of req)body+=c;
  if(req.url.endsWith("/__dump")){res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({heroes:db.prepare("SELECT hid,pid,name,best,pw,status,why FROM heroes").all(),pvp:db.prepare("SELECT * FROM pvp").all(),duels:db.prepare("SELECT did,st,note,card IS NULL gone FROM duels").all()}));return}
  if(req.url.endsWith("/__all")){res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify(db.prepare(body).all()));return}   // tests only: read anything
  if(req.url.endsWith("/__sql")){db.exec(body);res.writeHead(200);res.end("{}");return}   // tests only: move the clock of a row
  if(req.url.endsWith("/__night")){await W.scheduled({},env);res.writeHead(200);res.end("{}");return}   // tests only: the nightly clean-up
  if(req.url.endsWith("/__tick")){ahead+=+body||60e3;res.writeHead(200);res.end("{}");return}   // tests only: a minute passes
  if(req.url.endsWith("/__load")){{const g=loose(body);W=(await import(g)).default;W2=(await import(g+"?2")).default}res.writeHead(200);res.end("{}");return}   // tests only: a new version of the Worker over the same database
  if(req.url.endsWith("/__down")){down=body==="1";res.writeHead(200);res.end("{}");return}   // tests only: the daily limit is reached
  if(req.url.endsWith("/__seen")){res.writeHead(200);res.end(JSON.stringify([...seen]));seen.clear();return}   // tests only: every statement asked since the last look
  trips=0;const t0=performance.now();const r=await(/[?&]copy=2/.test(req.url)?W2:W).fetch(new Request("http://w"+req.url,{method:req.method,headers:{origin:req.headers.origin||"",...(req.headers["x-ip"]?{"cf-connecting-ip":req.headers["x-ip"]}:{}),...(req.method==="POST"?{"content-type":"text/plain"}:{})},body:req.method==="POST"?body:undefined}),env);
  const h={};r.headers.forEach((v,k)=>h[k]=v);h["x-db"]=trips+" "+(performance.now()-t0).toFixed(1);res.writeHead(r.status,h);res.end(await r.text())}).listen(8799,()=>console.log("up"));
