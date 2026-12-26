// v1.1.6e — one file for every martial art (thunder.js, flame.js…): its three skills, its upgrade branches and what it adds to a fusion as the second art.
// Changing one art means changing one file. The order of the files in files.json is part of the saves (fused skills name their parents by number): add new arts at the end.
// v1.1.5b — the upgrade branches of the eleven common arts, one table for every skill. A fused skill uses the table of the main art, because its body is that art's skill.
// The first branch of a milestone is power, the second is a mechanic. A mechanic that is worth less than power alone brings half of the usual power with it (half).
const _pow=q=>m=>({...m,power:+(m.power*(1+q/100)).toFixed(3)});
// the words the tables are written with: set a field, add to it, shorten the cooldown, several at once
const ART_KIT=(()=>{
  const set=o=>m=>({...m,...o}),add=(k,v,from=0)=>m=>({...m,[k]:(m[k]||from)+v}),less=(n,min=1)=>m=>({...m,cd:Math.max(min,m.cd-n)}),all=(...f)=>m=>f.reduce((x,g)=>g(x),m);
  const crit=(a,b)=>all(add("bonusCrit",a),add("bonusCritD",b)),eff=(id,c)=>set({eff:id,effChance:c}),eff2=(id,c)=>set({eff2:id,eff2Chance:c}),area=q=>all(set({aoe:true}),_pow(q));
  const HALF={5:8,10:15,15:25},half=f=>({half:f});
  // one skill: for +5, +10 and +15 the two branches as name, what it does (a number = that much power), name, what it does
  const tbl=(...rows)=>Object.fromEntries(rows.map(([n1,a,n2,b],i)=>{const L=[5,10,15][i],f=x=>typeof x==="number"?_pow(x):x.half?all(x.half,_pow(HALF[L])):x;return[L,[{n:n1,f:f(a)},{n:n2,f:f(b)}]]}));
  const art=(s1,s2,s3)=>({0:s1,1:s2,2:s3});
  return{set,add,less,all,crit,eff,eff2,area,HALF,half,tbl,art}})();
const MARTIAL_SCHOOLS=[];
