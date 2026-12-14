#!/usr/bin/env node
/*
 * HoMa build (v1.0.6) — turns src/index.src.html into the published index.html.
 * The JSX inside <script type="text/babel"> is compiled here, once, instead of in every
 * player's browser, and the 3 MB Babel download is dropped from the page.
 *
 *   npm install            (once — installs @babel/standalone)
 *   npm run build          → writes index.html at the repo root (GitHub Pages serves it)
 *
 * Edit src/index.src.html, never index.html.
 */
const fs=require("fs"),path=require("path");
const Babel=require("@babel/standalone");
const root=path.join(__dirname,"..");
const src=fs.readFileSync(path.join(root,"src","index.src.html"),"utf8");
const open='<script type="text/babel">',close="</script>";
const a=src.indexOf(open);if(a<0)throw new Error("no text/babel script in src/index.src.html");
const b=src.indexOf(close,a);
const jsx=src.slice(a+open.length,b);
const t0=Date.now();
const out=Babel.transform(jsx,{presets:[["react",{runtime:"classic"}]],compact:false,comments:false,sourceType:"script"}).code;
let html=src.slice(0,a)+"<script>\n"+out+"\n"+src.slice(b);
// the page no longer needs Babel in the browser
html=html.replace(/<script src="https:\/\/unpkg\.com\/@babel\/standalone@[^"]+"><\/script>\n?/,"");
html=html.replace("<!DOCTYPE html>","<!DOCTYPE html>\n<!-- Built by tools/build.js from src/index.src.html — edit the source, not this file. -->");
fs.writeFileSync(path.join(root,"index.html"),html);
console.log(`built index.html: ${(html.length/1024).toFixed(0)} KB, JSX compiled in ${Date.now()-t0} ms`);
