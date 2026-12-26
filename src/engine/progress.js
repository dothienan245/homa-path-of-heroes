const _charBonus=[{hp:0,atk:0,def:0}];   // running totals per level, filled once
for(let i=1;i<=MAX_CHAR_LV;i++){const p=_charBonus[i-1];_charBonus.push({hp:p.hp+HP_PER_LV(i),atk:p.atk+ATK_PER_LV(i),def:p.def+DEF_PER_LV(i)})}
function charBonus(lv){return _charBonus[Math.max(0,Math.min(lv|0,MAX_CHAR_LV))]}
const REALM_RANK=lv=>Math.floor((Math.max(1,lv)-1)/10);

ELEMENTS.forEach(e=>e.masteryBonus.forEach(m=>{m.desc=bonusText(m.b)}));   // v1.1.4: every milestone only gives; what it gives is what it says
const ELEM_MAP=Object.fromEntries(ELEMENTS.map(e=>[e.id,e]));

function getElemTitle(elemId,mlv){
  const titles=ELEM_TITLES[elemId];if(!titles)return"";
  if(mlv>=100)return titles[4];if(mlv>=70)return titles[3];if(mlv>=40)return titles[2];if(mlv>=20)return titles[1];if(mlv>=10)return titles[0];return"";
}


