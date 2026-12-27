#!/usr/bin/env node
/*
 * Path of Heroes build — joins the modules in src/ into the published index.html.
 *
 *   npm install            (once — installs @babel/standalone)
 *   npm run build          → writes index.html at the repo root (GitHub Pages serves it)
 *
 * src/files.json lists the modules in the order they are joined. src/page.html is the page around them.
 * All modules share one script, so a function can be used from any of them; only the order of `const` matters.
 * src/engine/ is the battle engine: it must not use the page (no document, storage, sound, React) because
 * tools/build_worker.js puts the same files into server/worker.js.
 *
 * Edit src/, never index.html.
 */
const fs=require("fs"),path=require("path");
const Babel=require("@babel/standalone");
const root=path.join(__dirname,".."),dir=path.join(root,"src");
const read=f=>fs.readFileSync(path.join(dir,f),"utf8").replace(/\n$/,"");
const files=JSON.parse(read("files.json"));
const put=(t,mark,body)=>{const i=t.indexOf(mark);if(i<0)throw new Error("page.html has no "+mark);return t.slice(0,i)+body+t.slice(i+mark.length)};
const jsx=[...files.engine,...files.js].map(read).join("\n");
// v1.1.6k: all modules share one scope, so of two functions with one name only the last is left. That broke every sheet about a skill or an effect on phones in v1.1.6i
{const at={};for(const f of[...files.engine,...files.js])for(const m of read(f).matchAll(/^(?:async )?(?:function\*?|const|let|var|class)\s+([\w$]+)/gm)){if(at[m[1]])throw new Error(`the name ${m[1]} is used twice: ${at[m[1]]} and ${f}`);at[m[1]]=f}}
const t0=Date.now();
const out=Babel.transform("\n"+jsx+"\n",{presets:[["react",{runtime:"classic"}]],compact:false,comments:false,sourceType:"script"}).code;
let html=put(read("page.html"),"/*{{css}}*/",files.css.map(read).join("\n"));
html=put(html,'<script type="text/babel">\n/*{{js}}*/\n',"<script>\n"+out+"\n");
// the page does not need Babel in the browser
html=html.replace(/<script src="https:\/\/unpkg\.com\/@babel\/standalone@[^"]+"><\/script>\n?/,"");
html=html.replace("<!DOCTYPE html>","<!DOCTYPE html>\n<!-- Built by tools/build.js from src/ — edit the source, not this file. -->");
fs.writeFileSync(path.join(root,"index.html"),html);
// v1.1.6c: the version by itself: an open tab reads it to learn that there is a newer one (src/net/update.js)
const ver=(/CHANGE_LOGS=\[\s*\{ver:"(v[\d.]+[a-z]?)"/.exec(read("ui/changelog.jsx"))||[])[1];if(!ver)throw new Error("changelog.jsx: no version found");
fs.writeFileSync(path.join(root,"version.json"),JSON.stringify({v:ver})+"\n");
console.log(`built index.html: ${(html.length/1024).toFixed(0)} KB from ${files.js.length} scripts and ${files.css.length} style sheets, compiled in ${Date.now()-t0} ms`);
