// The battle engine as one closed script: the same files the game uses, wrapped so nothing leaks out.
// Used by tools/build_worker.js (server), tools/lab.js (simulations) and tests/engine/ (tests).
const fs=require("fs"),path=require("path");
const Babel=require("@babel/standalone");
const EXPORTS=["ENGINE_VER","PVP_SEASON","PVP_RULES","replayDuel","SEASON","newSeason","replaySeason","seasonOpen","seasonPart","seasonPack","SEASON_ACTS","seasonCut","newDuel","executeSkill","resolveEnemyPhase","autoChoose","pvpPower","powerOf","heroCard","heroFromCard","cardHash","cardFps","seedEngine",
  "RARITY_CONFIG","BASE_SUB","STAT_INCREASE","SLOT_MAIN","SLOT_SUBS","EQUIP_SETS","MARTIAL_SCHOOLS","BLESS_NODES","blessProblem","ELEMENTS","MAX_CHAR_LV","MAX_MASTERY",
  "skillBranches","getT2Skills","cardDoubt","cardForged","progressDoubt","progressNeed","spentDoubt","saveProblems","saveForged","readLog","readKey","replayBattle","replayOpen","replayPart","replayPack","replayOpenPack","pieceOf","sameGear","seedOf","oldKey","fuseArts","nextWave","stepRun","sourceOf","sourcesOf","trophies","buyGear","newTicket","ticketVer","takeTicket","upGear","rfGear","huntFarm","farmRun","stageWaves","checkCleared",
  "makeEquip","EQUIP_SLOTS","RARITIES","createRNG","hash32","uid","MODES","newRun"];
// all: every name of the engine is handed out, for simulations and tests. root: another folder with a src/ (an older version to compare with)
module.exports=function bundle(name="ENGINE",{all=false,root,more=[]}={}){const dir=root?path.join(root,"src"):path.join(__dirname,"..","src");
  const files=JSON.parse(fs.readFileSync(path.join(dir,"files.json"),"utf8")).engine;
  const src=files.map(f=>fs.readFileSync(path.join(dir,f),"utf8").replace(/\n$/,"")).join("\n");
  // the engine may not reach for anything a server does not have
  let free,names;
  const code=Babel.transform(src,{sourceType:"script",comments:false,compact:false,plugins:[()=>({visitor:{Program:{exit(p){free=Object.keys(p.scope.globals);names=Object.keys(p.scope.bindings)}}}})]}).code;
  const std=new Set(["Math","JSON","Object","Array","Set","Map","String","Number","isFinite","isNaN","parseInt","parseFloat","undefined","Infinity","NaN","Boolean","WeakMap","Error"]);
  const bad=free.filter(x=>!std.has(x));if(bad.length)throw new Error("src/engine/ uses things outside the engine: "+bad.join(", "));
  if(/Math\.(random|pow|exp|log|sin|cos|tan)\b/.test(code.replace(/Math\.pow\(1\.055/g,"")))throw new Error("src/engine/ uses a Math function that is random or may differ between browsers");
  return`const ${name}=(()=>{\n${code}\nreturn{${(all?names:[...EXPORTS,...more]).join(",")}};\n})();`};
