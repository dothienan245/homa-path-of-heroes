// v1.1.1 — THE FIVE REACHES (Ngũ Vực). Five currents meet; monsters climb out of the Rift. Heroes earn their rank by deeds.
// Each element has an order that heroes join. Identity only for now: deeper faction systems come with the story.
const FACTION_INFO={
  fire: {name:"Order of the Sacred Flame",role:"Attack · Burn",bars:[5,2,3],line:"Keepers of the fire at the edge of the Rift. Attack is their defence: strike first, strike hard, and let the flames finish the rest."},
  water:{name:"Riverbond League",role:"Healing · Endurance",bars:[2,4,3],line:"Traders and seafarers who know every river of the Five Reaches. They outlast the fight and mend what it breaks."},
  wood: {name:"Greenwood Wardens",role:"Effects · Damage over time",bars:[3,3,5],line:"Rangers of the old forests. They wear foes down with poison, fire and lingering curses."},
  metal:{name:"Silverforge Guild",role:"Critical hits · Pierce",bars:[4,3,2],line:"Smiths who fight with the blades they forge. Discipline and steel: strikes that find the gap in any armour."},
  earth:{name:"Stonehold Clans",role:"Defence · Control",bars:[2,5,3],line:"Miners and wall-keepers of the mountains. They hold the line, stun the reckless and outlast everyone."},
};
// v1.1.1 — each hero gets a Vietnamese name and a #code when the journey starts. Fixed for this version (no renaming).
const VN_HO=[["Nguyễn",38],["Trần",11],["Lê",9],["Phạm",7],["Hoàng",5],["Huỳnh",4],["Phan",4],["Vũ",4],["Võ",3],["Đặng",2],["Bùi",2],["Đỗ",2],["Hồ",2],["Ngô",2],["Dương",1],["Lý",1],["Đinh",1],["Trương",1],["Lâm",1],["Mai",1],["Tạ",1],["Đoàn",1]];
const VN_DEM=["Minh","Thanh","Quang","Gia","Hải","Bảo","Đức","Khánh","Ngọc","An","Hoài","Xuân","Thiên","Nhật","Tuấn","Phúc","Hữu","Kim","Trúc","Bình"];
const VN_TEN=["An","Bình","Khang","Phong","Vân","Long","Nhiên","Lâm","Hà","Sơn","Dương","Khoa","Linh","Châu","Huy","Nam","Thảo","Tùng","Vy","Trí","Hưng","Mai","Quân","Yên","Tâm","Đạt","Hạnh","Kiên","Nguyên","Uyên","Thắng","Hiền","Lộc","Như","Phát","Giang"];
function heroNameFrom(seedStr){let h=2166136261;const st=String(seedStr||"");for(let i=0;i<st.length;i++){h^=st.charCodeAt(i);h=Math.imul(h,16777619)}
  const r=()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return(h>>>0)/4294967296};
  const tot=VN_HO.reduce((a,x)=>a+x[1],0);let x=r()*tot,ho=VN_HO[0][0];for(const[n,w]of VN_HO){if((x-=w)<0){ho=n;break}}
  const dem=VN_DEM[Math.floor(r()*VN_DEM.length)];let ten=VN_TEN[Math.floor(r()*VN_TEN.length)];if(ten===dem)ten=VN_TEN[(VN_TEN.indexOf(ten)+1)%VN_TEN.length];
  return{name:`${ho} ${dem} ${ten}`,code:String(Math.floor(r()*10000)).padStart(4,"0")}}
// the epithet under the name follows the fighting style (a fused T2 style takes its first parent's)
const STYLE_EPITHET={thunder:"Thunder Swordsman",flame:"Flame Palm Fighter",void:"Void Walker",iron:"Iron Guardian",heaven:"Canon Chanter",poison:"Venom Master",mountain:"Mountain Warden",star:"Star Seer"};
function heroEpithet(p){const m=p?.martial;if(!m)return"Wanderer";if(STYLE_EPITHET[m.schoolId])return STYLE_EPITHET[m.schoolId];
  const pa=m.moves?.find(x=>x.parentA);const id=pa?MARTIAL_SCHOOLS[pa.parentA.school]?.id:null;return STYLE_EPITHET[id]||"Wanderer"}
// v1.1.1 — Power (Lực chiến): one number from the stats a fight really uses. Same formula for PvE, the Hero Board and the server check.
function powerOf(p){if(!p)return 0;const m=getMasteryBonuses(p.elemId,p.masteryLv||0);const cl=p.cl||1;const eq=p.equips||[];
  const hp=calcMaxHp(eq,1,cl,p.buffs,m),atk=calcAtk(eq,1,cl,p.buffs,m),def=calcDef(eq,cl,p.buffs,m),spd=playerSpdOf(eq,p.buffs,m,p.martial);
  const cr=Math.min(100,calcCritR(eq,p.buffs,m))/100,cd=calcCritD(eq,p.buffs,m)/100,eff=calcEff(eq,p.buffs,m),res=calcEffRes(eq,p.buffs,m);
  const cs=combatStats(eq,p.buffs,m);
  const off=artStat(p.martial?.scaleStat||"atk",{atk,spd,def,hp},null)*(1+cr*Math.max(0,cd-1))*(1+(cs.dmgPct||0)/100)*(1+(cs.pierce||0)/200)*(spd/100);
  const ehp=hp*(1+def/HERO_DEF_K)/(1-Math.min(0.5,(cs.dmgReduce||0)/100));
  const util=(eff+res)*8+(cs.lifesteal||0)*20+(cs.dodge||0)*25+(p.martial?.level||0)*40;
  // v1.1.4: a blessing whose effect is not a stat counts as 2%
  const mech=1+blessPicks(p.buffs).filter(n=>n&&n.mech).length*0.02;
  return Math.max(1,Math.round((off*2+ehp*0.2+util)*mech))}
// recommended Power, measured with the progression bot (median Power of bot heroes when they cleared that stage; rounded)
const STORY_REC=[120,450,710,920,1180,1520,1870,2120,2330,2970];
function recPower(mode,stage){const s=Math.max(1,stage|0);if(mode==="normal")return STORY_REC[Math.min(9,s-1)];
  const v=3000+55*s+9.7*s*s;return Math.round(v/50)*50}
