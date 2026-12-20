// v1.1.1: copies the item and hero limits the Hero Board server checks from the game source into server/worker.js
// (between "// RULES-BEGIN" and "// RULES-END"). Run after a balance change: node tools/board_rules.js
const fs=require("fs"),path=require("path");
const root=path.join(__dirname,"..");const src=fs.readFileSync(path.join(root,"src/index.src.html"),"utf8");
function lit(name){const i=src.indexOf(`const ${name}=`);if(i<0)throw new Error(name);let j=src.indexOf("=",i)+1;while(src[j]===" ")j++;
  const open=src[j],close=open==="{"?"}":"]";let d=0,k=j;for(;k<src.length;k++){if(src[k]===open)d++;else if(src[k]===close){d--;if(!d)break}}
  return src.slice(j,k+1)}
const ev=t=>Function(`return (${t})`)();
const num=name=>+src.match(new RegExp(`const ${name}=(\\d+)`))[1];
const sets=[...lit("EQUIP_SETS").matchAll(/\{id:"(\w+)"[^]*?(b2:)?/g)].map(m=>m[1]);
const schoolsSrc=lit("MARTIAL_SCHOOLS");const schools=[...schoolsSrc.matchAll(/\n  \{id:"(\w+)",name:"[^"]+"/g)].map(m=>m[1]);
const rules={RARITY_CONFIG:ev(lit("RARITY_CONFIG")),BASE_SUB:ev(lit("BASE_SUB")),STAT_INCREASE:ev(lit("STAT_INCREASE")),SLOT_MAIN:ev(lit("SLOT_MAIN")),SLOT_SUBS:ev(lit("SLOT_SUBS")),
  SETS:sets.filter(x=>x!=="vitality"),SCHOOLS:schools,BUFFS:[...lit("BUFF_POOL").matchAll(/id:"(bf_\w+)"/g)].map(m=>m[1]),ELEMS:["fire","water","wood","metal","earth"],
  MAX_CL:num("MAX_CHAR_LV"),MAX_ML:num("MAX_MASTERY")};
if(rules.SCHOOLS.length<8)throw new Error("schools: "+rules.SCHOOLS);
const wf=path.join(root,"server/worker.js");let w=fs.readFileSync(wf,"utf8");
const a=w.indexOf("// RULES-BEGIN"),b=w.indexOf("// RULES-END");if(a<0||b<0)throw new Error("markers");
w=w.slice(0,a)+"// RULES-BEGIN (made by tools/board_rules.js from the game source; do not edit by hand)\nconst RULES="+JSON.stringify(rules)+";\n"+w.slice(b);
fs.writeFileSync(wf,w);console.log("rules:",Object.keys(rules).join(", "),"schools",rules.SCHOOLS.length,"sets",rules.SETS.length,"buffs",rules.BUFFS.length);
