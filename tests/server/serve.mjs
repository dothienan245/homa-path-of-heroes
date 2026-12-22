// local test server: the Worker on Node with node:sqlite as D1
import http from "node:http";import fs from "node:fs";import { DatabaseSync } from "node:sqlite";
const W=(await import(process.argv[3])).default;
const db=new DatabaseSync(":memory:");db.exec(fs.readFileSync(process.argv[2],"utf8"));db.exec("DROP TABLE IF EXISTS duels");   // the Worker makes this table itself
class Stmt{constructor(sql){this.sql=sql;this.args=[]}bind(...a){const s=new Stmt(this.sql);s.args=a.map(x=>x===undefined?null:typeof x==="boolean"?(x?1:0):x);return s}
  first(){return Promise.resolve(db.prepare(this.sql).get(...this.args)??null)}all(){return Promise.resolve({results:db.prepare(this.sql).all(...this.args)})}
  run(){return Promise.resolve(db.prepare(this.sql).run(...this.args))}}
const env={DB:{prepare:sql=>new Stmt(sql),batch:async st=>{const out=[];for(const s of st)out.push(await s.run());return out}}};
http.createServer(async(req,res)=>{let body="";for await(const c of req)body+=c;
  if(req.url.endsWith("/__dump")){res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({heroes:db.prepare("SELECT hid,pid,name,best,pw,status,why FROM heroes").all(),clears:db.prepare("SELECT COUNT(*) n, SUM(brk) b FROM clears").get(),pvp:db.prepare("SELECT * FROM pvp").all(),duels:db.prepare("SELECT did,st,note,card IS NULL gone FROM duels").all()}));return}
  if(req.url.endsWith("/__sql")){db.exec(body);res.writeHead(200);res.end("{}");return}   // tests only: move the clock of a row
  const r=await W.fetch(new Request("http://w"+req.url,{method:req.method,headers:{origin:req.headers.origin||"",...(req.method==="POST"?{"content-type":"text/plain"}:{})},body:req.method==="POST"?body:undefined}),env);
  const h={};r.headers.forEach((v,k)=>h[k]=v);res.writeHead(r.status,h);res.end(await r.text())}).listen(8799,()=>console.log("up"));
